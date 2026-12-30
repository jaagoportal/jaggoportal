"""
Regression tests for JAAGO-024: login throttling must not be bypassable by
rotating a client-controlled X-Forwarded-For header.

Only invalid credentials / invalid demo roles are used, against the test DB.
"""
import copy
import os

from django.conf import settings
from django.core.cache import cache
from django.test import SimpleTestCase, override_settings
from rest_framework.test import APIClient, APITestCase

from config.settings import _parse_num_proxies

LOGIN_URL = "/api/auth/login/"
TEACHER_LOGIN_URL = "/api/teachers/login/"
DEMO_LOGIN_URL = "/api/auth/demo-login/"
REAL_ADDR = "10.0.0.1"


def rest_framework_with(num_proxies):
    conf = copy.deepcopy(settings.REST_FRAMEWORK)
    conf["NUM_PROXIES"] = num_proxies
    return conf


def login_limit():
    return int(settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]["login"].split("/")[0])


class ParseNumProxiesTests(SimpleTestCase):
    def test_unset_or_blank_defaults_to_zero(self):
        for raw in (None, "", "   "):
            self.assertEqual(_parse_num_proxies(raw), 0)

    def test_valid_integers_accepted(self):
        self.assertEqual(_parse_num_proxies("0"), 0)
        self.assertEqual(_parse_num_proxies("1"), 1)
        self.assertEqual(_parse_num_proxies(" 2 "), 2)

    def test_invalid_values_rejected(self):
        for raw in ("abc", "-1", "1.5", "one", "None"):
            with self.assertRaises(RuntimeError, msg=raw):
                _parse_num_proxies(raw)

    def test_loaded_setting_matches_environment(self):
        expected = _parse_num_proxies(os.environ.get("DRF_NUM_PROXIES"))
        self.assertEqual(settings.REST_FRAMEWORK["NUM_PROXIES"], expected)
        self.assertIsNotNone(settings.REST_FRAMEWORK["NUM_PROXIES"])


class ThrottleBase(APITestCase):
    url = LOGIN_URL
    body = {"username": "no_such_user", "password": "wrong-pass-1"}

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)

    def fire(self, n, xff=None, remote=REAL_ADDR):
        codes = []
        for i in range(n):
            extra = {"HTTP_X_FORWARDED_FOR": xff(i)} if xff else {}
            client = APIClient(REMOTE_ADDR=remote)
            codes.append(client.post(self.url, self.body, format="json", **extra).status_code)
        return codes

    def rotating(self, i):
        return f"203.0.113.{i + 1}"


class LoginThrottleDefaultTests(ThrottleBase):
    """Tests A, B, C: default (unset) and explicit 0 configuration."""

    def test_C_returns_429_after_limit(self):
        limit = login_limit()
        codes = self.fire(limit + 2)
        self.assertNotIn(429, codes[:limit])
        self.assertEqual(codes[limit:], [429, 429])

    def test_A_unset_env_rotating_xff_does_not_bypass(self):
        with override_settings(REST_FRAMEWORK=rest_framework_with(_parse_num_proxies(None))):
            limit = login_limit()
            codes = self.fire(limit + 3, xff=self.rotating)
        self.assertEqual(codes[limit:], [429, 429, 429])

    def test_B_zero_proxies_share_identity_regardless_of_headers(self):
        with override_settings(REST_FRAMEWORK=rest_framework_with(0)):
            limit = login_limit()
            codes = self.fire(limit + 3, xff=self.rotating)
        self.assertEqual(codes[limit:], [429, 429, 429])

    def test_B_zero_proxies_different_remote_addr_is_separate(self):
        with override_settings(REST_FRAMEWORK=rest_framework_with(0)):
            limit = login_limit()
            self.fire(limit + 1, remote="10.0.0.1")
            other = self.fire(1, remote="10.0.0.2")
        self.assertEqual(other, [401])

    def test_B_mixed_forwarded_header_values_do_not_reset_limit(self):
        with override_settings(REST_FRAMEWORK=rest_framework_with(0)):
            limit = login_limit()
            self.fire(limit)
            for value in ("1.2.3.4", "", "garbage, 5.6.7.8", "::1"):
                self.assertEqual(self.fire(1, xff=lambda i, v=value: v), [429])


class TeacherLoginThrottleTests(ThrottleBase):
    """Test D."""

    url = TEACHER_LOGIN_URL
    body = {"user_id": "NOSUCH001", "password": "wrong-pass-1"}

    def test_D_teacher_login_rotating_xff_does_not_bypass(self):
        with override_settings(REST_FRAMEWORK=rest_framework_with(0)):
            limit = login_limit()
            codes = self.fire(limit + 3, xff=self.rotating)
        self.assertNotIn(429, codes[:limit])
        self.assertEqual(codes[limit:], [429, 429, 429])


class DemoLoginThrottleTests(ThrottleBase):
    """Test E: demo login enabled, invalid role so no demo users are created."""

    url = DEMO_LOGIN_URL
    body = {"role": "NOT_A_ROLE"}

    @override_settings(DEMO_MODE=True)
    def test_E_demo_login_rotating_xff_does_not_bypass(self):
        with override_settings(REST_FRAMEWORK=rest_framework_with(0)):
            limit = login_limit()
            codes = self.fire(limit + 3, xff=self.rotating)
        self.assertNotIn(429, codes[:limit])
        self.assertEqual(codes[limit:], [429, 429, 429])


class TrustedProxyTests(ThrottleBase):
    """Test F: explicit NUM_PROXIES=1 keeps working as intended."""

    def test_F_spoofed_prefix_ignored_with_trusted_proxy(self):
        # Proxy appends the real client IP as the last entry; the attacker's
        # forged leading entries must not change the throttle identity.
        with override_settings(REST_FRAMEWORK=rest_framework_with(1)):
            limit = login_limit()
            codes = self.fire(
                limit + 2, xff=lambda i: f"203.0.113.{i + 1}, 198.51.100.7"
            )
        self.assertEqual(codes[limit:], [429, 429])

    def test_F_distinct_real_clients_behind_proxy_are_separate(self):
        with override_settings(REST_FRAMEWORK=rest_framework_with(1)):
            limit = login_limit()
            self.fire(limit + 1, xff=lambda i: "198.51.100.7")
            other = self.fire(1, xff=lambda i: "198.51.100.8")
        self.assertEqual(other, [401])
