"""
Regression tests for JAAGO-032 (part B): when the shared cache (e.g. Redis) is
unavailable, DRF throttling must fail closed with a deliberate HTTP 503 and the
protected view must not run. Redis connect/socket timeouts must be configured.

Nothing here connects to Redis: the cache failure is simulated.
"""
from unittest import mock

from django.core.cache import cache
from django.conf import settings
from django.test import SimpleTestCase
from django.urls import URLPattern, URLResolver, get_resolver, reverse
from rest_framework.test import APITestCase
from rest_framework.views import APIView

from accounts.tests_throttle import login_limit
from config.tests_cache_settings import caches_for
from config.throttling import FailClosedScopedRateThrottle

SECRET_URL = "redis://:s3cr3t-pass@cache.internal:6379/2"


class DownCache:
    """Stands in for an unreachable Redis; the message carries a secret on purpose."""

    def get(self, *args, **kwargs):
        raise ConnectionError(f"cannot reach {SECRET_URL}")

    set = get


RESET_KWARGS = {"uidb64": "MQ", "token": "abc-0123456789abcdef"}

# (url name, view class path, request body[, url kwargs]) for every throttled view.
THROTTLED = [
    ("login", "accounts.views.LoginView", {"username": "x", "password": "y"}),
    ("demo-login", "accounts.demo.DemoLoginView", {"role": "student"}),
    ("forgot-password", "accounts.views.PasswordResetRequestView", {"email": "a@example.com"}),
    ("volunteer-request-access", "admin2.volunteer_access_views.VolunteerRequestAccessView", {}),
    ("teacher-register", "teachers.views.TeacherRegistrationView", {}),
    ("teacher-login", "teachers.views.TeacherLoginView", {"username": "x", "password": "y"}),
    ("reset-password-confirm", "accounts.views.PasswordResetConfirmView",
     {"password": "New-pass-12345", "new_password": "New-pass-12345"}, RESET_KWARGS),
]


class ThrottleCacheFailureTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)

    def _post_with_cache_down(self, name, view_path, body, kwargs=None):
        with mock.patch("config.throttling.default_cache", DownCache()), \
                mock.patch(f"{view_path}.post") as view:
            with self.assertLogs(level="ERROR") as logs:
                response = self.client.post(reverse(name, kwargs=kwargs), body, format="json")
        return response, view, logs

    def test_cache_failure_returns_503_and_view_does_not_run(self):
        for entry in THROTTLED:
            with self.subTest(view=entry[0]):
                response, view, _ = self._post_with_cache_down(*entry)
                self.assertEqual(response.status_code, 503)
                self.assertEqual(response.json(), {"detail": "Service temporarily unavailable."})
                view.assert_not_called()

    def test_503_and_logs_do_not_leak_connection_details(self):
        for entry in THROTTLED:
            with self.subTest(view=entry[0]):
                response, _, logs = self._post_with_cache_down(*entry)
                log_text = "\n".join(logs.output)
                self.assertIn("ConnectionError", log_text)
                for secret in ("s3cr3t", "cache.internal", "redis://", "6379"):
                    self.assertNotIn(secret, response.content.decode())
                    self.assertNotIn(secret, log_text)

    def test_cache_write_failure_also_fails_closed(self):
        class WriteDown:
            def get(self, key, default=None):
                return default

            def set(self, *a, **k):
                raise ConnectionError("down")

        with mock.patch("config.throttling.default_cache", WriteDown()), \
                mock.patch("accounts.views.LoginView.post") as view:
            response = self.client.post(reverse("login"), {"username": "x", "password": "y"}, format="json")
        self.assertEqual(response.status_code, 503)
        view.assert_not_called()


def _iter_views(patterns):
    for pattern in patterns:
        if isinstance(pattern, URLResolver):
            yield from _iter_views(pattern.url_patterns)
        elif isinstance(pattern, URLPattern):
            view_class = getattr(pattern.callback, "cls", None) or getattr(pattern.callback, "view_class", None)
            if view_class is not None:
                yield view_class


class ThrottleSafeguardTests(SimpleTestCase):
    def test_every_throttled_view_uses_the_fail_closed_throttle(self):
        throttled = {v for v in _iter_views(get_resolver().url_patterns)
                     if issubclass(v, APIView) and v.throttle_classes}
        expected = {path for _, path, *_ in THROTTLED}
        found = {f"{v.__module__}.{v.__name__}" for v in throttled}
        self.assertEqual(found, expected, "throttled views and the cache-failure test list differ")
        for view in throttled:
            with self.subTest(view=view.__name__):
                for throttle in view.throttle_classes:
                    self.assertTrue(issubclass(throttle, FailClosedScopedRateThrottle), throttle)

    def test_no_global_default_throttle_bypasses_the_wrapper(self):
        for throttle in settings.REST_FRAMEWORK.get("DEFAULT_THROTTLE_CLASSES", []):
            self.assertIn("FailClosedScopedRateThrottle", str(throttle))


class NormalThrottlingStillWorksTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)

    def test_login_is_still_rate_limited_with_a_healthy_cache(self):
        body = {"username": "no_such_user", "password": "wrong-pass-1"}
        statuses = [self.client.post(reverse("login"), body, format="json").status_code
                    for _ in range(login_limit() + 1)]
        self.assertNotIn(503, statuses)
        self.assertTrue(all(code != 429 for code in statuses[:-1]))
        self.assertEqual(statuses[-1], 429)


class RedisTimeoutSettingsTests(SimpleTestCase):
    def test_redis_cache_has_short_connect_and_socket_timeouts(self):
        default = caches_for(CACHE_REDIS_URL="redis://localhost:6379/1")["default"]
        options = default["OPTIONS"]
        for key in ("socket_connect_timeout", "socket_timeout"):
            self.assertIsInstance(options[key], (int, float))
            self.assertTrue(0 < options[key] <= 5, key)

    def test_locmem_default_is_unchanged_and_has_no_redis_options(self):
        default = caches_for(CACHE_REDIS_URL="")["default"]
        self.assertEqual(default, {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"})
