from django.test import TestCase

# Create your tests here.


class ContactSecurityTests(TestCase):
    """The contact form sends an automatic reply to any address, so it is rate limited and its input is bounded."""

    def setUp(self):
        from django.core.cache import cache
        cache.clear()

    def _post(self, **extra):
        from rest_framework.test import APIClient
        data = {'name': 'Ada', 'email': 'ada@example.com', 'message': 'Hello there'}
        data.update(extra.pop('data', {}))
        return APIClient().post('/api/contact/', data, format='json', **extra)

    def test_fifth_message_in_an_hour_is_rejected(self):
        codes = [self._post(REMOTE_ADDR='203.0.113.7').status_code for _ in range(5)]
        self.assertEqual(codes[:4], [201, 201, 201, 201])
        self.assertEqual(codes[4], 429)

    def test_other_visitors_are_not_affected(self):
        for _ in range(5):
            self._post(REMOTE_ADDR='203.0.113.7')
        self.assertEqual(self._post(REMOTE_ADDR='203.0.113.99').status_code, 201)

    def test_oversized_message_is_rejected_and_is_read_cannot_be_set(self):
        self.assertEqual(self._post(data={'message': 'x' * 4001}).status_code, 400)
        r = self._post(REMOTE_ADDR='203.0.113.50', data={'is_read': True})
        self.assertEqual(r.status_code, 201)
        self.assertFalse(r.json()['is_read'])
