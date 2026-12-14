"""Per-visitor rate limits for the public, write-capable endpoints.

Keyed on the real visitor IP (Cloudflare header first), not the reverse proxy's address, so one noisy client
cannot use up everyone else's allowance. Limits are per worker process, which is plenty for a personal site.
"""
from rest_framework.throttling import SimpleRateThrottle

from rag.chat_logic import client_ip


class ClientIpThrottle(SimpleRateThrottle):
    rate_value = '60/min'

    def get_rate(self):
        return self.rate_value

    def get_ident(self, request):
        return client_ip(request.META)

    def get_cache_key(self, request, view):
        return self.cache_format % {'scope': self.scope, 'ident': self.get_ident(request)}


class ContactHourlyThrottle(ClientIpThrottle):
    scope = 'contact_hour'
    rate_value = '4/hour'


class ContactDailyThrottle(ClientIpThrottle):
    scope = 'contact_day'
    rate_value = '12/day'


class TodoVerifyThrottle(ClientIpThrottle):
    scope = 'todo_verify'
    rate_value = '8/min'


class HeartbeatThrottle(ClientIpThrottle):
    scope = 'visitor_heartbeat'
    rate_value = '90/min'
