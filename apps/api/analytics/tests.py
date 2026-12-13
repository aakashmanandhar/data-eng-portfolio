import json
from datetime import timedelta

from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from .models import PageView, VisitorSession
from .visitor_tracking import (build_analytics, classify_device, clean_path, forecast_series,
                               referrer_bucket)

UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15'
HB = '/api/visitor-heartbeat/'


class IngestTests(TestCase):
    def setUp(self):
        self.c = APIClient()

    def beat(self, sid, vid='v1', path='/', ref='', **extra):
        return self.c.post(HB, {'session_id': sid, 'visitor_id': vid, 'path': path, 'referrer': ref},
                           format='json', HTTP_USER_AGENT=UA, **extra)

    def test_country_comes_from_cloudflare_header_and_no_ip_is_stored(self):
        self.beat('s1', HTTP_CF_IPCOUNTRY='de', REMOTE_ADDR='203.0.113.9')
        s = VisitorSession.objects.get(session_id='s1')
        self.assertEqual(s.country, 'DE')
        stored = ' '.join(str(getattr(s, f.name)) for f in s._meta.fields)
        self.assertNotIn('203.0.113.9', stored)
        self.assertEqual(len(s.visitor_hash), 32)
        self.assertNotIn('v1', s.visitor_hash)

    def test_unknown_and_tor_country_are_dropped(self):
        self.beat('s1', HTTP_CF_IPCOUNTRY='XX')
        self.beat('s2', HTTP_CF_IPCOUNTRY='T1')
        self.assertEqual(set(VisitorSession.objects.values_list('country', flat=True)), {''})

    def test_bots_are_accepted_but_not_stored(self):
        r = self.c.post(HB, {'session_id': 'b'}, format='json', HTTP_USER_AGENT='Googlebot/2.1')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(VisitorSession.objects.count(), 0)

    def test_missing_session_id_is_rejected(self):
        self.assertEqual(self.c.post(HB, {}, format='json').status_code, 400)

    def test_do_not_track_and_gpc_remove_the_persistent_id(self):
        self.beat('s1', HTTP_DNT='1')
        self.beat('s2', HTTP_SEC_GPC='1')
        self.assertEqual(set(VisitorSession.objects.values_list('visitor_hash', flat=True)), {''})

    def test_heartbeat_refreshes_last_seen(self):
        self.beat('s1')
        old = timezone.now() - timedelta(minutes=5)
        VisitorSession.objects.filter(session_id='s1').update(last_seen=old)
        self.beat('s1')
        self.assertGreater(VisitorSession.objects.get(session_id='s1').last_seen, old + timedelta(minutes=4))
        self.assertEqual(self.c.get('/api/visitor-count/').json()['active_visitors'], 1)

    def test_page_changes_are_counted_once_and_private_paths_skipped(self):
        self.beat('s1', path='/')
        self.beat('s1', path='/')
        self.beat('s1', path='/architecture')
        self.beat('s1', path='/aakashtodolist')
        s = VisitorSession.objects.get(session_id='s1')
        self.assertEqual(s.pages, 2)
        self.assertEqual(list(PageView.objects.order_by('id').values_list('path', flat=True)), ['/', '/architecture'])

    def test_returning_visitor_needs_an_earlier_session(self):
        self.beat('s1', vid='same')
        self.beat('s2', vid='same')  # second tab right away: still the same visit
        self.assertFalse(VisitorSession.objects.get(session_id='s2').is_returning)
        VisitorSession.objects.filter(session_id='s1').update(created_at=timezone.now() - timedelta(days=2))
        self.beat('s3', vid='same')
        self.assertTrue(VisitorSession.objects.get(session_id='s3').is_returning)
        self.beat('s4', vid='someone-else')
        self.assertFalse(VisitorSession.objects.get(session_id='s4').is_returning)

    def test_helpers(self):
        self.assertEqual(classify_device('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile'), 'mobile')
        self.assertEqual(classify_device('Mozilla/5.0 (iPad; CPU OS 17_0)'), 'tablet')
        self.assertEqual(classify_device(UA), 'desktop')
        self.assertEqual(referrer_bucket('www.google.com'), 'Search')
        self.assertEqual(referrer_bucket('www.linkedin.com'), 'LinkedIn')
        self.assertEqual(referrer_bucket(''), 'Direct')
        self.assertEqual(referrer_bucket('aakashmanandhar.tech'), 'Direct')
        self.assertEqual(clean_path('/career?x=1#y'), '/career')
        self.assertEqual(clean_path('javascript:alert(1)'), '')


class AggregateTests(TestCase):
    def seed(self, days=40):
        now = timezone.now()
        n = 0
        for d in range(days):
            for i in range(1 + (d % 4)):
                n += 1
                t = now - timedelta(days=d, hours=i * 3 + 1)
                VisitorSession.objects.create(
                    session_id=f's{n}', visitor_hash=f'h{n % 25}', created_at=t, last_seen=t + timedelta(seconds=40 * (i + 1)),
                    country=['DE', 'NP', 'US', 'IN', 'SE'][n % 5], device=['desktop', 'mobile'][n % 2], referrer=['', 'Search', 'LinkedIn'][n % 3],
                    landing_path='/', last_path='/', pages=1 + n % 5, is_returning=n % 3 == 0)

    def test_empty_database_still_returns_a_valid_payload(self):
        d = build_analytics()
        self.assertEqual(d['totals']['visitors_all'], 0)
        self.assertEqual(len(d['daily']), 30)
        self.assertTrue(d['forecast']['insufficient'])
        json.dumps(d)

    def test_payload_shape_and_no_identifiers(self):
        self.seed()
        d = build_analytics()
        txt = json.dumps(d)
        self.assertNotIn('visitor_hash', txt)
        self.assertNotIn('session_id', txt)
        self.assertEqual(len(d['daily']), 30)
        self.assertEqual(len(d['heat']), 7)
        self.assertEqual(len(d['heat'][0]), 24)
        self.assertEqual({c['code'] for c in d['countries']}, {'DE', 'NP', 'US', 'IN', 'SE'})
        self.assertAlmostEqual(sum(c['share'] for c in d['countries']), 100, delta=0.6)
        fc = d['forecast']
        self.assertEqual(len(fc['yhat']), 7)
        self.assertEqual(len(fc['dates']), 7)
        self.assertTrue(all(lo <= y <= hi for lo, y, hi in zip(fc['lo'], fc['yhat'], fc['hi'])))
        self.assertEqual(fc['method'], 'trend + weekday pattern')
        self.assertIsNotNone(fc['mae'])
        self.assertTrue(d['insights'])
        self.assertEqual(set(d['engagement']), {'bounced', 'engaged', 'deep'})

    def test_forecast_waits_for_a_week_of_history(self):
        now = timezone.now()
        for i in range(3):
            VisitorSession.objects.create(session_id=f'f{i}', created_at=now - timedelta(days=i), last_seen=now - timedelta(days=i))
        fc = build_analytics()['forecast']
        self.assertTrue(fc['insufficient'])
        self.assertNotIn('yhat', fc)

    def test_cities_need_two_sessions(self):
        now = timezone.now()
        for i, city in enumerate(['Berlin', 'Berlin', 'Rare']):
            VisitorSession.objects.create(session_id=f'c{i}', city=city, country='DE', created_at=now, last_seen=now)
        self.assertEqual([c['city'] for c in build_analytics()['cities']], ['Berlin'])

    def test_endpoint(self):
        self.seed(10)
        r = APIClient().get('/api/visitor-analytics/')
        self.assertEqual(r.status_code, 200)
        self.assertIn('totals', r.json())
        self.assertEqual(set(APIClient().get('/api/visitor-stats/').json()), {'today', 'this_week', 'this_month'})


class ForecastTests(TestCase):
    def test_tiny_history_uses_average_and_low_confidence(self):
        f = forecast_series([3, 4, 5], 0)
        self.assertEqual(f['method'], 'average')
        self.assertEqual(f['confidence'], 'low')
        self.assertEqual(len(f['yhat']), 7)

    def test_all_zero_history(self):
        f = forecast_series([0] * 30, 2)
        self.assertTrue(all(v >= 0 for v in f['yhat'] + f['lo']))

    def test_learns_a_weekly_pattern(self):
        y = [10 if (i % 7) in (5, 6) else 2 for i in range(56)]  # day 0 is a Monday: weekends high
        f = forecast_series(y, 0)
        # the next 7 days start on Monday again
        self.assertGreater(f['yhat'][5], f['yhat'][0] + 4)
        self.assertEqual(f['confidence'], 'high')
        self.assertTrue(f['beats_baseline'])


class HighlightsTests(TestCase):
    """The memorable-facts block: continents, distance and recent activity, country level only."""

    def test_highlights_shape_and_values(self):
        from .visitor_tracking import build_analytics
        now = timezone.now()
        for i, cc in enumerate(['DE', 'NP', 'NP', 'AU']):
            VisitorSession.objects.create(session_id=f'h{i}', visitor_hash=f'v{i}', created_at=now - timedelta(hours=2),
                                          last_seen=now - timedelta(hours=1), country=cc, device='desktop',
                                          landing_path='/', last_path='/career', pages=2)
        hl = build_analytics()['highlights']
        self.assertEqual(hl['continents'][0]['name'], 'Asia')
        self.assertEqual(hl['farthest']['code'], 'AU')
        self.assertGreater(hl['reach_km'], 0)
        self.assertEqual(hl['new_vs_returning']['new'] + hl['new_vs_returning']['returning'], 4)
        self.assertEqual(len(hl['recent']), 4)
        self.assertNotIn('visitor_hash', hl['recent'][0])
        self.assertNotIn('session_id', hl['recent'][0])

    def test_highlights_empty(self):
        from .visitor_tracking import build_analytics
        hl = build_analytics()['highlights']
        self.assertEqual(hl['continents'], [])
        self.assertIsNone(hl['farthest'])
        self.assertEqual(hl['recent'], [])
