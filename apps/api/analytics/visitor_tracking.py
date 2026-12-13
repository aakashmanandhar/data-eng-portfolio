"""Privacy-first visitor analytics.

Ingestion  : one anonymous record per browser tab session. No IP address is ever stored. The country comes from the
             Cloudflare `CF-IPCountry` header, the device class from the User-Agent, and "returning" from a random id the
             browser keeps in localStorage (hashed here with the server secret). Visitors who send Do-Not-Track or
             Global Privacy Control get no persistent id at all.
Aggregates : `build_analytics()` turns the raw rows into the numbers the /analytics page shows: KPIs, a country table for
             the globe, daily trend, engagement tiers, a weekday x hour heat map and a 7-day forecast.
Model      : a small regression (trend + weekday seasonality) with an 80 % interval and a hold-out back-test, so the page
             can say how far to trust it instead of just drawing a line.
"""
import math
import hashlib
import re
from collections import Counter, defaultdict
from datetime import timedelta, timezone as dt_tz

import numpy as np
from django.conf import settings
from django.core.cache import cache
from django.db import IntegrityError
from django.db.models import F
from django.utils import timezone

from .geo_data import COUNTRIES
from .models import PageView, VisitorSession

ONLINE_SECONDS = 45  # the browser pings every 15 s
RETURNING_GAP = timedelta(minutes=30)  # an earlier session this long ago makes a new session a "return"
PRIVATE_PATHS = ('/aakashtodolist',)  # never recorded, never shown
MIN_FORECAST_DAYS = 7  # complete days of history before the page shows a forecast
CACHE_KEY = 'visitor_analytics_v1'
CACHE_SECONDS = 60

BOT_RE = re.compile(
    r'bot|crawl|spider|slurp|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python-requests|httpclient|'
    r'preview|facebookexternalhit|embedly|scrapy|axios|node-fetch|go-http',
    re.I,
)

SEARCH_HOSTS = ('google.', 'bing.', 'duckduckgo.', 'ecosia.', 'yahoo.', 'brave.', 'qwant.', 'startpage.', 'yandex.', 'baidu.')


# ---------------------------------------------------------------- ingestion helpers

def client_country(meta):
    code = (meta.get('HTTP_CF_IPCOUNTRY') or '').strip().upper()
    return code if code in COUNTRIES else ''  # 'XX' (unknown) and 'T1' (Tor) fall out here


def client_city(meta):
    # only present when the "Add visitor location headers" Cloudflare transform is on
    return (meta.get('HTTP_CF_IPCITY') or '').strip()[:80]


def classify_device(ua):
    u = (ua or '').lower()
    if not u:
        return ''
    if 'ipad' in u or 'tablet' in u or ('android' in u and 'mobile' not in u):
        return 'tablet'
    if 'mobi' in u or 'iphone' in u or 'android' in u:
        return 'mobile'
    return 'desktop'


def referrer_bucket(host):
    h = str(host or '').strip().lower()[:80]
    if h.startswith('www.'):
        h = h[4:]
    if not h or h.endswith('aakashmanandhar.tech') or h in ('localhost', '127.0.0.1'):
        return 'Direct'
    if any(h.startswith(s) or ('.' + s) in h for s in SEARCH_HOSTS):
        return 'Search'
    if 'linkedin.' in h or h == 'lnkd.in':
        return 'LinkedIn'
    if h.endswith('github.com') or h.endswith('github.io'):
        return 'GitHub'
    if h in ('x.com', 't.co') or 'twitter.' in h:
        return 'X / Twitter'
    if 'ycombinator.' in h:
        return 'Hacker News'
    if 'reddit.' in h:
        return 'Reddit'
    if any(s in h for s in ('facebook.', 'instagram.', 'whatsapp.', 'telegram.', 'discord.', 'youtube.', 'medium.')):
        return 'Social'
    return h


def visitor_hash(raw):
    return hashlib.sha256(f'{settings.SECRET_KEY}:visitor:{raw}'.encode()).hexdigest()[:32]


def clean_path(value):
    p = str(value or '').split('?')[0].split('#')[0].strip()[:120]
    if not p.startswith('/'):
        return ''
    if any(p == x or p.startswith(x + '/') for x in PRIVATE_PATHS):
        return ''
    return p


def record_heartbeat(request):
    """Create or refresh the anonymous session record. Returns False only when the payload is unusable."""
    data = request.data
    sid = str(data.get('session_id') or '')[:64]
    if not sid:
        return False
    meta = request.META
    ua = meta.get('HTTP_USER_AGENT', '')
    if BOT_RE.search(ua):
        return True  # accepted, not counted

    now = timezone.now()
    path = clean_path(data.get('path'))
    opted_out = meta.get('HTTP_DNT') == '1' or meta.get('HTTP_SEC_GPC') == '1'
    raw_id = '' if opted_out else str(data.get('visitor_id') or '')[:64]

    session = VisitorSession.objects.filter(session_id=sid).first()
    if session is None:
        vh = visitor_hash(raw_id) if raw_id else ''
        returning = bool(vh) and VisitorSession.objects.filter(visitor_hash=vh, created_at__lt=now - RETURNING_GAP).exists()
        try:
            session = VisitorSession.objects.create(
                session_id=sid, created_at=now, last_seen=now, visitor_hash=vh,
                country=client_country(meta), city=client_city(meta), device=classify_device(ua),
                referrer=referrer_bucket(data.get('referrer')), landing_path=path, last_path=path,
                pages=1 if path else 0, is_returning=returning,
            )
            if path:
                PageView.objects.create(session=session, path=path, country=session.country, created_at=now)
            return True
        except IntegrityError:  # two tabs raced on the same id
            session = VisitorSession.objects.filter(session_id=sid).first()
            if session is None:
                return True

    changes = {'last_seen': now}
    if path and path != session.last_path:
        PageView.objects.create(session=session, path=path, country=session.country, created_at=now)
        changes.update(last_path=path, pages=F('pages') + 1)
    VisitorSession.objects.filter(pk=session.pk).update(**changes)
    return True


# ---------------------------------------------------------------- forecast

def forecast_series(y, start_weekday, horizon=7):
    """Trend + weekday regression on a daily series (oldest first). `start_weekday` is the weekday of y[0] (Mon=0)."""
    y = np.asarray(y, dtype=float)
    n = len(y)

    def design(idx, use_week):
        cols = [np.ones(len(idx)), np.asarray(idx, dtype=float)]
        if use_week:
            wd = (start_weekday + np.asarray(idx)) % 7
            cols += [(wd == k).astype(float) for k in range(1, 7)]
        return np.column_stack(cols)

    def fit_predict(train, idx_future, use_week):
        x = design(np.arange(len(train)), use_week)
        lam = 0.5  # light ridge keeps the weekday terms sane on short histories
        pen = np.eye(x.shape[1]) * lam
        pen[0, 0] = 0
        beta = np.linalg.solve(x.T @ x + pen, x.T @ train)
        resid = train - x @ beta
        dof = max(1, len(train) - x.shape[1])
        sd = float(np.sqrt((resid ** 2).sum() / dof))
        return np.maximum(0, design(idx_future, use_week) @ beta), sd

    if n < 7:
        base = float(y.mean()) if n else 0.0
        sd = float(y.std()) if n > 1 else max(1.0, base * 0.5)
        yhat = np.full(horizon, base)
        method, use_week = 'average', None
    else:
        use_week = n >= 21
        method = 'trend + weekday pattern' if use_week else 'linear trend'
        yhat, sd = fit_predict(y, np.arange(n, n + horizon), use_week)

    sd = max(sd, 0.75)
    band = 1.28 * sd  # ~80 % interval
    out = {
        'method': method,
        'history_days': int(n),
        'yhat': [round(float(v), 2) for v in yhat],
        'lo': [round(float(max(0, v - band)), 2) for v in yhat],
        'hi': [round(float(v + band), 2) for v in yhat],
        'expected_week_total': round(float(yhat.sum()), 1),
        'mae': None, 'baseline_mae': None, 'beats_baseline': None,
    }
    if n >= 21:  # hold out the last 7 days, predict them, compare with "same as the last week's average"
        train, test = y[:-7], y[-7:]
        pred, _ = fit_predict(train, np.arange(len(train), len(train) + 7), len(train) >= 21)
        mae = float(np.abs(pred - test).mean())
        base = float(np.abs(train[-7:].mean() - test).mean())
        out.update(mae=round(mae, 2), baseline_mae=round(base, 2), beats_baseline=bool(mae <= base))
    out['confidence'] = 'high' if n >= 45 else 'medium' if n >= 21 else 'low'
    return out


def yesterday_check(y):
    if len(y) < 8:
        return None
    hist = np.asarray(y[-8:-1], dtype=float)
    mean, sd = float(hist.mean()), float(hist.std())
    z = (y[-1] - mean) / max(sd, 1.0)
    return {'value': int(y[-1]), 'expected': round(mean, 1), 'z': round(float(z), 2),
            'status': 'high' if z >= 2 else 'low' if z <= -2 else 'normal'}


# ---------------------------------------------------------------- aggregation

def _n(n, one, many):
    return f'{n} {one if n == 1 else many}'


def _pct(cur, prev):
    return None if not prev else round((cur - prev) / prev * 100)


def _key(r):
    return r['visitor_hash'] or r['session_id']


def build_analytics(now=None):
    now = (now or timezone.now()).astimezone(dt_tz.utc)
    today0 = now.replace(hour=0, minute=0, second=0, microsecond=0)
    horizon_start = today0 - timedelta(days=89)

    rows = list(VisitorSession.objects.filter(created_at__gte=horizon_start).values(
        'session_id', 'visitor_hash', 'created_at', 'last_seen', 'country', 'city', 'device',
        'referrer', 'landing_path', 'last_path', 'pages', 'is_returning'))
    for r in rows:
        r['created_at'] = r['created_at'].astimezone(dt_tz.utc)
        r['last_seen'] = r['last_seen'].astimezone(dt_tz.utc)

    def window(days=None, since=None):
        lo = since if since is not None else now - timedelta(days=days)
        return [r for r in rows if r['created_at'] >= lo]

    uniq = lambda rs: len({_key(r) for r in rs})
    w_today, w7, w30 = window(since=today0), window(7), window(30)
    w_prev7 = [r for r in rows if now - timedelta(days=14) <= r['created_at'] < now - timedelta(days=7)]
    w_prev30 = [r for r in rows if now - timedelta(days=60) <= r['created_at'] < now - timedelta(days=30)]

    # ---- all-time totals straight from the database
    sessions_all = VisitorSession.objects.count()
    visitors_all = (VisitorSession.objects.exclude(visitor_hash='').values('visitor_hash').distinct().count()
                    + VisitorSession.objects.filter(visitor_hash='').count())
    first_session = VisitorSession.objects.order_by('created_at').values_list('created_at', flat=True).first()
    first_geo = (VisitorSession.objects.exclude(country='').order_by('created_at')
                 .values_list('created_at', flat=True).first())

    # ---- live
    live = VisitorSession.objects.filter(last_seen__gte=now - timedelta(seconds=ONLINE_SECONDS))
    online_by_country = Counter(c for c in live.values_list('country', flat=True) if c)

    # ---- daily series (UTC days, oldest first)
    days = [(today0 - timedelta(days=i)).date() for i in range(29, -1, -1)]
    per_day = defaultdict(list)
    for r in rows:
        per_day[r['created_at'].date()].append(r)
    daily = []
    for d in days:
        rs = per_day.get(d, [])
        ret = sum(1 for r in rs if r['is_returning'])
        daily.append({'d': d.isoformat(), 'sessions': len(rs), 'visitors': uniq(rs), 'returning': ret, 'new': len(rs) - ret})

    # ---- countries (last 90 days)
    by_cc = defaultdict(lambda: {'sessions': 0, 'keys': set(), 'returning': 0})
    for r in rows:
        if r['country']:
            c = by_cc[r['country']]
            c['sessions'] += 1
            c['keys'].add(_key(r))
            c['returning'] += 1 if r['is_returning'] else 0
    located = sum(c['sessions'] for c in by_cc.values())
    countries = []
    for code, c in sorted(by_cc.items(), key=lambda kv: -kv[1]['sessions'])[:60]:
        name, lat, lng, continent = COUNTRIES[code]
        countries.append({'code': code, 'name': name, 'continent': continent, 'lat': lat, 'lng': lng, 'sessions': c['sessions'],
                          'visitors': len(c['keys']), 'returning': c['returning'],
                          'share': round(c['sessions'] / located * 100, 1) if located else 0,
                          'online': online_by_country.get(code, 0)})

    # ---- cities with at least two sessions, so a single person is never singled out
    city_counts = Counter((r['city'], r['country']) for r in rows if r['city'])
    cities = [{'city': c, 'country': cc, 'sessions': n} for (c, cc), n in city_counts.most_common(8) if n >= 2]

    # ---- engagement (rows written by the current tracker only: they have a landing path)
    v2 = [r for r in w30 if r['landing_path']]
    durations = [(r['last_seen'] - r['created_at']).total_seconds() for r in v2]
    tiers = Counter()
    for r, dur in zip(v2, durations):
        if r['pages'] >= 4 or dur >= 120:
            tiers['deep'] += 1
        elif r['pages'] >= 2 or dur >= 15:
            tiers['engaged'] += 1
        else:
            tiers['bounced'] += 1
    tracked = [r for r in w30 if r['visitor_hash']]
    returning_rate = round(sum(1 for r in tracked if r['is_returning']) / len(tracked) * 100) if tracked else None

    devices = Counter((r['device'] or 'unknown') for r in w30)
    sources = Counter((r['referrer'] or 'Direct') for r in w30)
    since30 = now - timedelta(days=30)
    page_counts = Counter(PageView.objects.filter(created_at__gte=since30).values_list('path', flat=True))

    # ---- weekday x hour heat map (UTC)
    heat = [[0] * 24 for _ in range(7)]
    for r in w30:
        heat[r['created_at'].weekday()][r['created_at'].hour] += 1
    flat = [(heat[d][h], d, h) for d in range(7) for h in range(24)]
    peak = max(flat) if any(v for v, _, _ in flat) else None

    # ---- forecast from complete days only
    first_day = first_session.astimezone(dt_tz.utc).date() if first_session else today0.date()
    series_days = [(today0 - timedelta(days=i)).date() for i in range(60, 0, -1)]
    series_days = [d for d in series_days if d > first_day]  # drop the first (partial) day
    series = [uniq(per_day.get(d, [])) for d in series_days]
    forecast = {'insufficient': True, 'history_days': len(series), 'needed': MIN_FORECAST_DAYS}
    if len(series) >= MIN_FORECAST_DAYS:  # a line through a handful of days would be decoration, not a forecast
        forecast = forecast_series(series, series_days[0].weekday())
        forecast['dates'] = [(today0.date() + timedelta(days=i)).isoformat() for i in range(0, 7)]
    anomaly = yesterday_check(series)
    if anomaly:
        anomaly['date'] = series_days[-1].isoformat()

    # ---- plain-language insights from the numbers above (rule based, no LLM)
    insights = []
    if countries:
        top = countries[0]
        insights.append({'icon': 'globe', 'text': f"{top['name']} sends {top['share']:.0f}% of located visits; "
                                                   f"{_n(len(countries), 'country', 'countries')} seen in the last 90 days."})
    if returning_rate is not None:
        insights.append({'icon': 'repeat', 'text': f'{returning_rate}% of visits in the last 30 days came from someone who had visited before.'})
    d7 = _pct(uniq(w7), uniq(w_prev7))
    if d7 is not None:
        insights.append({'icon': 'trend', 'text': f"Unique visitors are {'up' if d7 >= 0 else 'down'} {abs(d7)}% on the previous 7 days."})
    if peak:
        wd = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'][peak[1]]
        insights.append({'icon': 'clock', 'text': f'Busiest slot so far: {wd} around {peak[2]:02d}:00 UTC.'})
    if sources:
        name, n = max(((k, v) for k, v in sources.items() if k != 'Direct'), key=lambda kv: kv[1], default=(None, 0))
        if name:
            insights.append({'icon': 'link', 'text': f'Top referrer: {name} ({_n(n, "visit", "visits")} in 30 days).'})

    return {
        'generated_at': now.isoformat(),
        'data_since': first_session.isoformat() if first_session else None,
        'geo_since': first_geo.isoformat() if first_geo else None,
        'online': live.count(),
        'online_countries': dict(online_by_country),
        'totals': {
            'sessions_all': sessions_all, 'visitors_all': visitors_all,
            'today': len(w_today), 'this_week': len(w7), 'this_month': len(w30),
            'visitors_today': uniq(w_today), 'visitors_7d': uniq(w7), 'visitors_30d': uniq(w30),
            'visitors_7d_change': _pct(uniq(w7), uniq(w_prev7)),
            'visitors_30d_change': _pct(uniq(w30), uniq(w_prev30)),
            'countries_90d': len(by_cc), 'located_share': round(located / len(rows) * 100) if rows else 0,
            'returning_rate': returning_rate,
            'avg_pages': round(sum(r['pages'] for r in v2) / len(v2), 1) if v2 else None,
            'median_visit_s': int(np.median(durations)) if durations else None,
            'bounce_rate': round(tiers['bounced'] / len(v2) * 100) if v2 else None,
        },
        'daily': daily,
        'countries': countries,
        'cities': cities,
        'engagement': {k: tiers.get(k, 0) for k in ('bounced', 'engaged', 'deep')},
        'devices': {k: devices.get(k, 0) for k in ('desktop', 'mobile', 'tablet', 'unknown')},
        'sources': [{'name': k, 'sessions': v} for k, v in sources.most_common(8)],
        'pages': [{'path': k, 'views': v} for k, v in page_counts.most_common(8)],
        'heat': heat,
        'peak': {'weekday': peak[1], 'hour_utc': peak[2], 'sessions': peak[0]} if peak else None,
        'forecast': forecast,
        'anomaly': anomaly,
        'insights': insights,
        'highlights': build_highlights(rows, countries, daily, now),
    }


HOME = (51.0, 9.0)  # Germany centroid; matches the globe's home marker


def _km(lat1, lng1, lat2, lng2):
    """Great-circle distance (haversine), kilometres."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    a = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lng2 - lng1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(a))


def build_highlights(rows, countries, daily, now):
    """Memorable, human-sized facts. Country level only; nothing here can single out a person."""
    out = {}
    cont = Counter()
    for c in countries:
        cont[c['continent']] += c['sessions']
    total = sum(cont.values())
    out['continents'] = [{'name': k, 'sessions': v, 'share': round(v / total * 100, 1)} for k, v in cont.most_common()] if total else []
    if countries:
        far = max(countries, key=lambda c: _km(HOME[0], HOME[1], c['lat'], c['lng']))
        out['farthest'] = {'name': far['name'], 'code': far['code'], 'km': round(_km(HOME[0], HOME[1], far['lat'], far['lng']), -1)}
        reach = sum(_km(HOME[0], HOME[1], c['lat'], c['lng']) * c['sessions'] for c in countries)
        out['reach_km'] = int(round(reach, -2))
        out['around_world'] = round(reach / 40075, 1)
    else:
        out['farthest'] = None
        out['reach_km'] = 0
        out['around_world'] = 0
    best = max(daily, key=lambda d: d.get('visitors', 0), default=None) if daily else None
    out['busiest_day'] = {'date': best['d'], 'visitors': best['visitors']} if best and best.get('visitors') else None
    tracked = [r for r in rows if r['visitor_hash']]
    ret = sum(1 for r in tracked if r['is_returning'])
    out['new_vs_returning'] = {'new': len(tracked) - ret, 'returning': ret}
    out['recent'] = []
    for r in sorted((r for r in rows if r['country'] and r['landing_path']), key=lambda r: r['last_seen'], reverse=True)[:8]:
        code = r['country']
        out['recent'].append({'code': code, 'name': COUNTRIES[code][0], 'path': r['last_path'] or r['landing_path'],
                              'device': r['device'] or 'unknown', 'seconds_ago': max(0, int((now - r['last_seen']).total_seconds()))})
    return out


def get_analytics():
    data = cache.get(CACHE_KEY)
    if data is None:
        data = build_analytics()
        cache.set(CACHE_KEY, data, CACHE_SECONDS)
    return data
