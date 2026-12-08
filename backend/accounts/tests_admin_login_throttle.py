"""
Regression tests for JAAGO-025: /admin/login/ must rate-limit attempts per
client IP (REMOTE_ADDR only) and per username, reserving each attempt
atomically *before* authentication, and must log failed logins.

All accounts are created in the test database with random passwords. Window
timing is pinned with a fake clock so nothing depends on wall-clock boundaries.
"""
import asyncio
import os
import secrets
import subprocess
import sys
import threading
import time
from pathlib import Path
from unittest import mock

from django import forms
from django.conf import settings
from django.contrib import admin
from django.contrib.admin.forms import AdminAuthenticationForm
from django.contrib.auth import aauthenticate, authenticate
from django.contrib.auth.backends import ModelBackend
from django.contrib.auth.models import User, update_last_login
from django.contrib.auth.signals import user_logged_in, user_login_failed
from django.core.cache import cache
from django.core.exceptions import ImproperlyConfigured
from django.db import connections
from django.test import Client, RequestFactory, SimpleTestCase, TestCase, TransactionTestCase, override_settings
from django.urls import set_script_prefix
from rest_framework.test import APIClient

from accounts import admin_login_protection as protection

LOGIN = "/admin/login/?next=/admin/"
LOGGER = "jaago.security.admin_login"
IP_LIMIT = protection.DEFAULT_IP_LIMIT      # 10 / minute
USER_LIMIT = protection.DEFAULT_USER_LIMIT  # 5 / 15 minutes
BACKEND_DIR = Path(__file__).resolve().parent.parent
FAKE_NOW = 1_000_030.0  # mid-bucket for both the 60 s and the 900 s windows


class FrozenClockMixin:
    def freeze_clock(self):
        patcher = mock.patch.object(protection, "_now", return_value=FAKE_NOW)
        self.clock = patcher.start()
        self.addCleanup(patcher.stop)


FAST_HASHER = override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])  # speed only


@FAST_HASHER
class AdminLoginBase(FrozenClockMixin, TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.freeze_clock()
        self.password = secrets.token_urlsafe(18)
        self.staff = User.objects.create_superuser(
            "probe_staff", "staff@example.invalid", self.password
        )

    def attempt(self, username="probe_staff", password=None, remote="10.0.0.1", xff=None, path=LOGIN, **extra):
        if xff:
            extra["HTTP_X_FORWARDED_FOR"] = xff
        client = Client(REMOTE_ADDR=remote)
        return client.post(
            path,
            {"username": username, "password": password or "wrong-" + secrets.token_hex(4), "next": "/admin/"},
            **extra,
        )

    def fail(self, n, **kw):
        """n failed attempts, each with a different username unless one is given."""
        out = []
        for _ in range(n):
            kw2 = dict(kw)
            kw2.setdefault("username", f"nobody_{secrets.token_hex(4)}")
            out.append(self.attempt(**kw2).status_code)
        return out


class IpLimitTests(AdminLoginBase):
    def test_1_ten_failures_allowed_eleventh_blocked(self):
        self.assertEqual(self.fail(IP_LIMIT), [200] * IP_LIMIT)
        self.assertEqual(self.attempt(username="another").status_code, 429)

    def test_2_x_forwarded_for_does_not_bypass(self):
        for i in range(IP_LIMIT):
            self.attempt(username=f"u{i}", xff=f"203.0.113.{i + 1}")
        self.assertEqual(self.attempt(username="fresh_user", xff="198.51.100.250").status_code, 429)

    def test_3_different_remote_addr_is_independent(self):
        self.fail(IP_LIMIT, remote="10.0.0.1")
        self.assertEqual(self.attempt(username="x1", remote="10.0.0.1").status_code, 429)
        self.assertEqual(self.attempt(username="x2", remote="10.0.0.2").status_code, 200)

    def test_5_get_requests_do_not_count(self):
        client = Client(REMOTE_ADDR="10.0.0.1")
        for _ in range(IP_LIMIT * 3):
            self.assertEqual(client.get(LOGIN).status_code, 200)
        self.assertEqual(protection.current_counts("10.0.0.1", ""), (0, 0))
        self.assertEqual(self.fail(IP_LIMIT), [200] * IP_LIMIT)
        self.assertEqual(self.attempt(username="more").status_code, 429)

    def test_7_blocked_ip_gets_429_even_with_correct_password(self):
        self.fail(IP_LIMIT)
        r = self.attempt(username="probe_staff", password=self.password)
        self.assertEqual(r.status_code, 429)
        self.assertNotIn("sessionid", r.cookies)
        ok = self.attempt(username="probe_staff", password=self.password, remote="10.0.0.9")
        self.assertEqual(ok.status_code, 302)

    def test_blocked_requests_do_not_inflate_the_counter(self):
        self.fail(IP_LIMIT)
        for _ in range(5):
            self.assertEqual(self.attempt(username="spam").status_code, 429)
        self.assertEqual(protection.current_counts("10.0.0.1", "")[0], IP_LIMIT)


class UsernameLimitTests(AdminLoginBase):
    def test_4_username_limit_applies_when_ip_changes(self):
        for i in range(USER_LIMIT):
            self.assertEqual(self.attempt(remote=f"10.1.0.{i + 1}").status_code, 200)
        self.assertEqual(self.attempt(remote="10.1.0.200").status_code, 429)
        self.assertEqual(self.attempt(password=self.password, remote="10.1.0.201").status_code, 429)
        self.assertEqual(self.attempt(username="someone_else", remote="10.1.0.200").status_code, 200)

    def test_username_block_does_not_consume_ip_budget(self):
        for i in range(USER_LIMIT):
            self.attempt(remote=f"10.1.1.{i + 1}")
        for _ in range(IP_LIMIT):  # blocked by username limit from one IP
            self.assertEqual(self.attempt(remote="10.1.1.200").status_code, 429)
        self.assertEqual(protection.current_counts("10.1.1.200", "")[0], 0)
        self.assertEqual(self.attempt(username="other", remote="10.1.1.200").status_code, 200)

    def test_username_case_and_whitespace_share_a_counter(self):
        variants = ["probe_staff", "PROBE_STAFF", " Probe_Staff ", "probe_STAFF", "Probe_staff"]
        for i, name in enumerate(variants):
            self.assertEqual(self.attempt(username=name, remote=f"10.2.0.{i + 1}").status_code, 200)
        self.assertEqual(self.attempt(username="probe_staff", remote="10.2.0.99").status_code, 429)

    def test_429_does_not_reveal_whether_username_exists(self):
        for name in ("probe_staff", "no_such_account_xyz"):
            for i in range(USER_LIMIT):
                self.attempt(username=name, remote=f"10.3.{len(name)}.{i + 1}")
        existing = self.attempt(username="probe_staff", remote="10.3.250.1")
        unknown = self.attempt(username="no_such_account_xyz", remote="10.3.250.2")
        self.assertEqual((existing.status_code, unknown.status_code), (429, 429))
        self.assertEqual(existing.content, unknown.content)
        self.assertEqual(existing.headers.get("Content-Type"), unknown.headers.get("Content-Type"))


class SuccessAndOtherPagesTests(AdminLoginBase):
    def test_6_successful_login_works_and_does_not_consume_a_slot(self):
        self.fail(IP_LIMIT - 1)
        ok = self.attempt(username="probe_staff", password=self.password)
        self.assertEqual(ok.status_code, 302)
        self.assertEqual(ok.headers["Location"], "/admin/")
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff"), (IP_LIMIT - 1, 0))
        self.assertEqual(self.attempt(username="late_guess").status_code, 200)
        self.assertEqual(self.attempt(username="too_many").status_code, 429)

    def test_many_successful_logins_never_exhaust_the_limits(self):
        for _ in range(IP_LIMIT * 2):
            self.assertEqual(self.attempt(username="probe_staff", password=self.password).status_code, 302)
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff"), (0, 0))

    def test_10_other_admin_pages_unaffected_while_ip_blocked(self):
        self.fail(IP_LIMIT)
        self.assertEqual(self.attempt(username="blocked_now").status_code, 429)
        self.assertEqual(Client(REMOTE_ADDR="10.0.0.1").get(LOGIN).status_code, 200)
        client = Client(REMOTE_ADDR="10.0.0.1")
        client.force_login(self.staff)
        self.assertEqual(client.get("/admin/").status_code, 200)
        self.assertEqual(client.get("/admin/auth/user/").status_code, 200)

    def test_drf_login_is_unaffected_and_uses_its_own_throttle(self):
        self.fail(IP_LIMIT)
        r = APIClient(REMOTE_ADDR="10.0.0.1").post("/api/auth/login/", {"username": "x", "password": "y"}, format="json")
        self.assertEqual(r.status_code, 401)

    def test_drf_login_failures_do_not_touch_admin_counters(self):
        for _ in range(3):
            APIClient(REMOTE_ADDR="10.0.0.1").post("/api/auth/login/", {"username": "probe_staff", "password": "y"}, format="json")
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff"), (0, 0))


class PathMatchingTests(AdminLoginBase):
    """Issue 2: recognise the login POST with and without a mount prefix."""

    def test_normal_path_is_recognised(self):
        req = RequestFactory().post("/admin/login/")
        self.assertTrue(protection.is_admin_login_request(req))

    def test_prefix_mounted_path_is_recognised(self):
        set_script_prefix("/app/")
        self.addCleanup(set_script_prefix, "/")
        req = RequestFactory().post("/admin/login/", SCRIPT_NAME="/app")
        self.assertEqual(req.path, "/app/admin/login/")
        self.assertEqual(req.path_info, "/admin/login/")
        self.assertTrue(protection.is_admin_login_request(req))

    def test_lookalike_and_other_paths_are_not_recognised(self):
        set_script_prefix("/app/")
        self.addCleanup(set_script_prefix, "/")
        for path in ("/admin/login/extra/", "/admin/login", "/admin/", "/admin/loginx/",
                     "/admin/auth/user/", "/other/admin/login/", "/api/auth/login/", "/ADMIN/login/"):
            with self.subTest(path=path):
                self.assertFalse(protection.is_admin_login_request(RequestFactory().post(path, SCRIPT_NAME="/app")))

    def test_prefix_mounted_login_is_rate_limited_end_to_end(self):
        set_script_prefix("/app/")
        self.addCleanup(set_script_prefix, "/")
        codes = [self.attempt(username=f"p{i}", path="/admin/login/", SCRIPT_NAME="/app").status_code
                 for i in range(IP_LIMIT)]
        self.assertEqual(codes, [200] * IP_LIMIT)
        self.assertEqual(self.attempt(username="p99", path="/admin/login/", SCRIPT_NAME="/app").status_code, 429)

    def test_prefix_mounted_other_endpoints_and_get_unaffected(self):
        set_script_prefix("/app/")
        self.addCleanup(set_script_prefix, "/")
        for _ in range(IP_LIMIT * 2):
            self.assertEqual(Client(REMOTE_ADDR="10.0.0.1").get("/admin/login/", SCRIPT_NAME="/app").status_code, 200)
        self.assertEqual(protection.current_counts("10.0.0.1", ""), (0, 0))
        r = Client(REMOTE_ADDR="10.0.0.1").post("/admin/login/extra/", {"username": "a", "password": "b"}, SCRIPT_NAME="/app")
        self.assertNotEqual(r.status_code, 429)
        self.assertEqual(protection.current_counts("10.0.0.1", ""), (0, 0))

    def test_query_string_and_percent_encoding_are_still_limited(self):
        for i in range(IP_LIMIT):
            self.attempt(username=f"q{i}", path="/admin/%6Cogin/?a=1&next=/admin/")
        self.assertEqual(self.attempt(username="q99", path="/admin/login/?x=2").status_code, 429)

    def test_non_matching_variants_never_reach_authentication(self):
        self.fail(IP_LIMIT)
        for path in ("/admin/login", "/admin/./login/", "/admin/login/x"):
            with self.subTest(path=path):
                self.assertNotEqual(self.attempt(username="probe_staff", password=self.password, path=path).status_code, 200)


class ReservationAccountingTests(AdminLoginBase):
    """Issue 1 (accounting): one reservation per request, never double-counted."""

    def test_failed_attempt_is_counted_exactly_once(self):
        self.attempt(username="probe_staff")
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff"), (1, 1))

    def test_receivers_registered_exactly_once(self):
        failed = [r for r in user_login_failed.receivers if r[0][0] == "jaago-admin-login-failed"]
        succeeded = [r for r in user_logged_in.receivers if r[0][0] == "jaago-admin-login-succeeded"]
        self.assertEqual((len(failed), len(succeeded)), (1, 1))

    def test_get_leaves_counters_empty_and_success_refunds(self):
        Client(REMOTE_ADDR="10.0.0.1").get(LOGIN)
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff"), (0, 0))
        self.attempt(username="probe_staff", password=self.password)
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff"), (0, 0))

    @override_settings(ADMIN_LOGIN_IP_LIMIT=2)
    def test_limits_are_configurable(self):
        self.fail(2)
        self.assertEqual(self.attempt(username="z").status_code, 429)

    def test_release_only_touches_the_reservations_own_window(self):
        old, _ = protection.reserve("10.7.7.7", "someone")
        self.clock.return_value = FAKE_NOW + 10_000  # far beyond every window
        new, _ = protection.reserve("10.7.7.7", "someone")
        self.assertEqual(protection.current_counts("10.7.7.7", "someone"), (1, 1))
        protection.release(old)
        self.assertEqual(protection.current_counts("10.7.7.7", "someone"), (1, 1))  # untouched
        protection.release(new)
        self.assertEqual(protection.current_counts("10.7.7.7", "someone"), (0, 0))

    def test_release_is_idempotent(self):
        res, _ = protection.reserve("10.7.7.8", "someone")
        other, _ = protection.reserve("10.7.7.8", "someone")
        protection.release(res)
        protection.release(res)
        self.assertEqual(protection.current_counts("10.7.7.8", "someone"), (1, 1))
        protection.release(other)

    def test_counters_reset_when_the_window_passes(self):
        self.fail(IP_LIMIT)
        self.assertEqual(self.attempt(username="a1").status_code, 429)
        self.clock.return_value = FAKE_NOW + protection.DEFAULT_IP_WINDOW
        self.assertEqual(self.attempt(username="a2").status_code, 200)
        for i in range(USER_LIMIT):
            self.attempt(username="probe_staff", remote=f"10.4.0.{i + 1}")
        self.assertEqual(self.attempt(username="probe_staff", remote="10.4.0.99").status_code, 429)
        self.clock.return_value = FAKE_NOW + protection.DEFAULT_USER_WINDOW
        self.assertEqual(self.attempt(username="probe_staff", password=self.password, remote="10.4.0.99").status_code, 302)

    def test_counter_keys_really_expire_in_the_cache(self):
        with override_settings(ADMIN_LOGIN_IP_WINDOW=1):
            res, _ = protection.reserve("10.8.8.8", "")
            self.assertEqual(cache.get(res.keys[0]), 1)
            time.sleep(2.3)  # entries live for 2 x window
            self.assertIsNone(cache.get(res.keys[0]))
        protection.release(res)  # expired key: must not raise


class LoggingTests(AdminLoginBase):
    def test_8_failed_login_logs_username_and_ip(self):
        with self.assertLogs(LOGGER, level="WARNING") as cm:
            self.attempt(username="probe_staff", remote="10.9.8.7")
        text = "\n".join(cm.output)
        self.assertIn("probe_staff", text)
        self.assertIn("10.9.8.7", text)

    def test_ip_logged_is_remote_addr_not_forwarded_header(self):
        with self.assertLogs(LOGGER, level="WARNING") as cm:
            self.attempt(remote="10.9.8.7", xff="203.0.113.77")
        text = "\n".join(cm.output)
        self.assertIn("10.9.8.7", text)
        self.assertNotIn("203.0.113.77", text)

    def test_9_logs_never_contain_the_password(self):
        secret = "S3cret-" + secrets.token_hex(8)
        with self.assertLogs(LOGGER, level="DEBUG") as cm:
            self.attempt(username="probe_staff", password=secret)
            for i in range(IP_LIMIT):  # also covers the "blocked" log line
                self.attempt(username=f"v{i}", password=secret)
            self.attempt(username="probe_staff", password=secret)
        self.assertGreater(len(cm.output), 1)
        for line in cm.output:
            self.assertNotIn(secret, line)

    def test_log_injection_is_neutralised(self):
        with self.assertLogs(LOGGER, level="WARNING") as cm:
            self.attempt(username="evil\nFAKE LOG LINE")
        self.assertEqual(len(cm.output), 1)
        self.assertNotIn("\n", cm.output[0])


class FlakyCache:
    """Delegates to the real cache but raises on chosen operations."""

    def __init__(self, real, fail_add_on_call=None, fail_decr=False, fail_all_add=False):
        self._real, self._adds = real, 0
        self.fail_add_on_call, self.fail_decr, self.fail_all_add = fail_add_on_call, fail_decr, fail_all_add

    def add(self, *a, **k):
        self._adds += 1
        if self.fail_all_add or self._adds == self.fail_add_on_call:
            raise ConnectionError("cache down")
        return self._real.add(*a, **k)

    def decr(self, *a, **k):
        if self.fail_decr:
            raise ConnectionError("cache down")
        return self._real.decr(*a, **k)

    def __getattr__(self, name):
        return getattr(self._real, name)


class CacheFailureTests(AdminLoginBase):
    def test_reservation_failure_fails_closed_for_login_post_only(self):
        with mock.patch.object(protection, "cache", FlakyCache(cache, fail_all_add=True)):
            with self.assertLogs(LOGGER, level="ERROR"):
                r = self.attempt(username="probe_staff", password=self.password)
            self.assertEqual(r.status_code, 503)
            self.assertNotIn("sessionid", r.cookies)
            self.assertEqual(Client(REMOTE_ADDR="10.0.0.1").get(LOGIN).status_code, 200)

    def test_partial_reservation_is_given_back_when_second_step_fails(self):
        with mock.patch.object(protection, "cache", FlakyCache(cache, fail_add_on_call=2)):
            with self.assertLogs(LOGGER, level="ERROR"):
                r = self.attempt(username="probe_staff")
        self.assertEqual(r.status_code, 503)
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff"), (0, 0))

    def test_refund_failure_after_success_is_logged_not_a_500(self):
        with mock.patch.object(protection, "cache", FlakyCache(cache, fail_decr=True)):
            with self.assertLogs(LOGGER, level="ERROR"):
                r = self.attempt(username="probe_staff", password=self.password)
        self.assertEqual(r.status_code, 302)  # login itself still works


class CacheBackendTests(AdminLoginBase):
    """Issue 3: only atomic, expiry-preserving backends are accepted."""

    @staticmethod
    def caches_for(backend, **extra):
        return {"default": {"BACKEND": backend, **extra}}

    def test_supported_backends_pass_validation(self):
        for backend in sorted(protection.SUPPORTED_CACHE_BACKENDS):
            with self.subTest(backend=backend), override_settings(CACHES=self.caches_for(backend, LOCATION="x")):
                protection.validate_cache_backend()

    def test_unsupported_backends_are_rejected(self):
        for backend in ("django.core.cache.backends.dummy.DummyCache",
                        "django.core.cache.backends.db.DatabaseCache",
                        "django.core.cache.backends.filebased.FileBasedCache",
                        "some.third.party.Cache", ""):
            with self.subTest(backend=backend), override_settings(CACHES=self.caches_for(backend, LOCATION="x")):
                with self.assertRaises(ImproperlyConfigured) as cm:
                    protection.validate_cache_backend()
                self.assertNotIn("LOCATION", str(cm.exception))

    def test_extra_backend_can_be_opted_in_explicitly(self):
        caches = self.caches_for("django.core.cache.backends.dummy.DummyCache")
        with override_settings(CACHES=caches, ADMIN_LOGIN_EXTRA_ATOMIC_CACHE_BACKENDS=("django.core.cache.backends.dummy.DummyCache",)):
            with self.assertLogs(LOGGER, level="WARNING"):  # opt-in always warns
                protection.validate_cache_backend()

    def test_dummy_cache_does_not_silently_disable_protection(self):
        with override_settings(CACHES=self.caches_for("django.core.cache.backends.dummy.DummyCache")):
            with self.assertLogs(LOGGER, level="ERROR"):
                codes = [self.attempt(username=f"d{i}").status_code for i in range(3)]
            self.assertEqual(codes, [503, 503, 503])
            self.assertEqual(Client(REMOTE_ADDR="10.0.0.1").get(LOGIN).status_code, 200)

    def test_non_atomic_backends_fail_closed_at_request_time(self):
        for backend in ("django.core.cache.backends.db.DatabaseCache",
                        "django.core.cache.backends.filebased.FileBasedCache"):
            with self.subTest(backend=backend), override_settings(CACHES=self.caches_for(backend, LOCATION="x")):
                with self.assertLogs(LOGGER, level="ERROR"):
                    r = self.attempt(username="probe_staff", password=self.password)
                self.assertEqual(r.status_code, 503)
                self.assertNotIn("sessionid", r.cookies)

    def test_default_project_cache_is_locmem_and_supported(self):
        self.assertEqual(protection.configured_cache_backend(), "django.core.cache.backends.locmem.LocMemCache")
        self.assertTrue(protection.cache_backend_supported())


class CustomBackendWarningTests(SimpleTestCase):
    """D2: opting in to a custom cache backend must be loud, never silent."""

    CUSTOM = "custom.cache.AtomicBackend"
    SECRET = "s3cr3t-pw-" + secrets.token_hex(6)

    def caches(self, backend, **extra):
        return {"default": {"BACKEND": backend, **extra}}

    def test_no_custom_backend_means_no_warning(self):
        for extra in ((), [], frozenset()):
            with self.subTest(extra=extra), override_settings(
                ADMIN_LOGIN_EXTRA_ATOMIC_CACHE_BACKENDS=extra
            ):
                with self.assertNoLogs(LOGGER, level="WARNING"):
                    protection.validate_cache_backend()  # default LocMemCache
        with self.assertNoLogs(LOGGER, level="WARNING"):  # setting not defined at all
            protection.validate_cache_backend()

    def test_every_supported_backend_without_opt_in_does_not_warn(self):
        for backend in sorted(protection.SUPPORTED_CACHE_BACKENDS):
            with self.subTest(backend=backend), override_settings(CACHES=self.caches(backend, LOCATION="x")):
                with self.assertNoLogs(LOGGER, level="WARNING"):
                    protection.validate_cache_backend()

    def test_opt_in_emits_a_security_warning_and_still_starts(self):
        with override_settings(CACHES=self.caches(self.CUSTOM), ADMIN_LOGIN_EXTRA_ATOMIC_CACHE_BACKENDS=(self.CUSTOM,)):
            with self.assertLogs(LOGGER, level="WARNING") as cm:
                protection.validate_cache_backend()  # must not raise
        self.assertEqual(len(cm.output), 1)
        text = cm.output[0]
        self.assertIn("SECURITY WARNING", text)
        self.assertIn(self.CUSTOM, text)
        for responsibility in ("responsible", "atomic", "add/incr/decr", "expiry", "concurrent"):
            self.assertIn(responsibility, text)

    def test_warning_names_every_opted_in_backend(self):
        extras = ("b.second.Backend", "a.first.Backend")
        with override_settings(CACHES=self.caches(extras[0]), ADMIN_LOGIN_EXTRA_ATOMIC_CACHE_BACKENDS=extras):
            with self.assertLogs(LOGGER, level="WARNING") as cm:
                protection.validate_cache_backend()
        for backend in extras:
            self.assertIn(backend, cm.output[0])

    def test_warning_never_contains_cache_settings_or_secrets(self):
        caches = self.caches(
            self.CUSTOM,
            LOCATION=f"redis://:{self.SECRET}@cache.internal.example:6379/0",
            OPTIONS={"PASSWORD": self.SECRET},
            KEY_PREFIX=self.SECRET,
        )
        with override_settings(CACHES=caches, ADMIN_LOGIN_EXTRA_ATOMIC_CACHE_BACKENDS=(self.CUSTOM,)):
            with self.assertLogs(LOGGER, level="DEBUG") as cm:
                protection.validate_cache_backend()
        for line in cm.output:
            self.assertNotIn(self.SECRET, line)
            self.assertNotIn("cache.internal.example", line)

    def test_opt_in_for_one_backend_does_not_allow_another(self):
        caches = self.caches("django.core.cache.backends.dummy.DummyCache")
        with override_settings(CACHES=caches, ADMIN_LOGIN_EXTRA_ATOMIC_CACHE_BACKENDS=(self.CUSTOM,)):
            with self.assertLogs(LOGGER, level="WARNING"):
                with self.assertRaises(ImproperlyConfigured):
                    protection.validate_cache_backend()
            self.assertFalse(protection.cache_backend_supported())

    def test_unknown_backend_without_opt_in_is_still_rejected_without_warning(self):
        with override_settings(CACHES=self.caches(self.CUSTOM)):
            with self.assertNoLogs(LOGGER, level="WARNING"):
                with self.assertRaises(ImproperlyConfigured):
                    protection.validate_cache_backend()

    def test_single_string_is_treated_as_one_backend_not_as_characters(self):
        with override_settings(CACHES=self.caches(self.CUSTOM), ADMIN_LOGIN_EXTRA_ATOMIC_CACHE_BACKENDS=self.CUSTOM):
            self.assertEqual(protection.extra_atomic_backends(), frozenset({self.CUSTOM}))
            with self.assertLogs(LOGGER, level="WARNING") as cm:
                protection.validate_cache_backend()
        self.assertIn(self.CUSTOM, cm.output[0])


class StartupValidationTests(SimpleTestCase):
    """The app must refuse to start on an unsupported cache (checked for real)."""

    PROBE = (
        "import dotenv; dotenv.load_dotenv = lambda *a, **k: False\n"
        "from django.conf import settings\n"
        "settings.CACHES = {'default': {'BACKEND': %r}}\n"
        "import django; django.setup()\n"
        "print('STARTED')\n"
    )

    def run_with_backend(self, backend):
        env = {k: v for k, v in os.environ.items() if k not in ("DEBUG", "DEMO_MODE", "ALLOW_DEMO_IN_PRODUCTION")}
        env.update(SECRET_KEY="unit-test-key-not-a-real-secret", USE_SQLITE="true",
                   DJANGO_SETTINGS_MODULE="config.settings", PYTHONDONTWRITEBYTECODE="1")
        return subprocess.run([sys.executable, "-c", self.PROBE % backend], cwd=BACKEND_DIR,
                              env=env, capture_output=True, text=True, timeout=90)

    def test_startup_refused_for_dummy_and_non_atomic_caches(self):
        for backend in ("django.core.cache.backends.dummy.DummyCache",
                        "django.core.cache.backends.db.DatabaseCache",
                        "django.core.cache.backends.filebased.FileBasedCache"):
            with self.subTest(backend=backend):
                p = self.run_with_backend(backend)
                self.assertNotEqual(p.returncode, 0)
                self.assertIn("ImproperlyConfigured", p.stderr)
                self.assertNotIn("STARTED", p.stdout)

    def test_startup_succeeds_for_locmem(self):
        p = self.run_with_backend("django.core.cache.backends.locmem.LocMemCache")
        self.assertEqual(p.returncode, 0, p.stderr[-500:])
        self.assertIn("STARTED", p.stdout)
        self.assertNotIn("SECURITY WARNING", p.stderr)  # no opt-in, no warning

    def test_startup_with_opt_in_warns_on_stderr_and_still_starts(self):
        probe = self.PROBE.replace(
            "import django;",
            "settings.ADMIN_LOGIN_EXTRA_ATOMIC_CACHE_BACKENDS = ('custom.cache.AtomicBackend',)\nimport django;",
        )
        env = {k: v for k, v in os.environ.items() if k not in ("DEBUG", "DEMO_MODE", "ALLOW_DEMO_IN_PRODUCTION")}
        env.update(SECRET_KEY="unit-test-key-not-a-real-secret", USE_SQLITE="true",
                   DJANGO_SETTINGS_MODULE="config.settings", PYTHONDONTWRITEBYTECODE="1")
        p = subprocess.run([sys.executable, "-c", probe % "custom.cache.AtomicBackend"], cwd=BACKEND_DIR,
                           env=env, capture_output=True, text=True, timeout=90)
        self.assertEqual(p.returncode, 0, p.stderr[-500:])
        self.assertIn("STARTED", p.stdout)
        self.assertIn("SECURITY WARNING", p.stderr)
        self.assertIn("custom.cache.AtomicBackend", p.stderr)


class MiddlewareValidationTests(SimpleTestCase):
    """M1: the throttle must be present exactly once and after CSRF (checked at startup)."""

    OURS = protection.THROTTLE_MIDDLEWARE_PATH
    CSRF = protection.CSRF_MIDDLEWARE_PATH

    def base(self):
        return [m for m in settings.MIDDLEWARE if m not in (self.OURS, self.CSRF)]

    def assert_rejected(self, middleware, *fragments):
        with override_settings(MIDDLEWARE=middleware):
            with self.assertRaises(ImproperlyConfigured) as cm:
                protection.validate_middleware_order()
        for fragment in fragments:
            self.assertIn(fragment, str(cm.exception))

    def test_committed_settings_are_valid(self):
        protection.validate_middleware_order()  # must not raise

    def test_correct_configuration_passes_with_other_middleware_between(self):
        with override_settings(MIDDLEWARE=[self.CSRF, "x.Other", self.OURS, "y.Other"]):
            protection.validate_middleware_order()

    def test_missing_throttle_is_rejected(self):
        self.assert_rejected(self.base() + [self.CSRF], "missing", "rate limited")

    def test_missing_csrf_is_rejected(self):
        self.assert_rejected(self.base() + [self.OURS], "missing", "CsrfViewMiddleware")

    def test_throttle_before_csrf_is_rejected(self):
        self.assert_rejected([self.OURS, self.CSRF] + self.base(), "listed before")

    def test_duplicate_throttle_is_rejected(self):
        self.assert_rejected([self.CSRF, self.OURS, self.OURS] + self.base(), "2 times")

    def test_duplicate_before_and_after_csrf_is_rejected(self):
        self.assert_rejected([self.OURS, self.CSRF, self.OURS], "2 times", "listed before")

    def test_error_does_not_leak_settings_values(self):
        with override_settings(MIDDLEWARE=[self.OURS, self.CSRF]):
            with self.assertRaises(ImproperlyConfigured) as cm:
                protection.validate_middleware_order()
        self.assertNotIn(settings.SECRET_KEY, str(cm.exception))

    def test_list_is_rejected_not_corrected(self):
        bad = [self.OURS, self.CSRF]
        with override_settings(MIDDLEWARE=bad):
            with self.assertRaises(ImproperlyConfigured):
                protection.validate_middleware_order()
            self.assertEqual(list(settings.MIDDLEWARE), [self.OURS, self.CSRF])

    def test_ready_runs_the_check(self):
        from django.apps import apps
        config = apps.get_app_config("accounts")
        with override_settings(MIDDLEWARE=[self.OURS, self.CSRF]):
            with self.assertRaises(ImproperlyConfigured):
                config.ready()
        config.ready()  # valid again: no error


class MiddlewareStartupTests(StartupValidationTests):
    """Real django.setup() in a subprocess with a bad MIDDLEWARE (environment-style override)."""

    OURS = protection.THROTTLE_MIDDLEWARE_PATH
    CSRF = protection.CSRF_MIDDLEWARE_PATH
    PROBE = (
        "import dotenv; dotenv.load_dotenv = lambda *a, **k: False\n"
        "from django.conf import settings\n"
        "ours, csrf, variant = %r, %r, %r\n"
        "mw = [m for m in settings.MIDDLEWARE if m not in (ours, csrf)]\n"
        "settings.MIDDLEWARE = {\n"
        "  'valid': [csrf, ours] + mw, 'missing': [csrf] + mw, 'no_csrf': [ours] + mw,\n"
        "  'before': [ours, csrf] + mw, 'dup': [csrf, ours, ours] + mw,\n"
        "}[variant]\n"
        "import django; django.setup()\n"
        "print('STARTED')\n"
    )

    def run_variant(self, variant):
        return self.run_with_backend((self.OURS, self.CSRF, variant))

    def test_valid_configuration_starts(self):
        p = self.run_variant("valid")
        self.assertEqual(p.returncode, 0, p.stderr[-500:])
        self.assertIn("STARTED", p.stdout)

    def test_invalid_configurations_refuse_to_start(self):
        for variant in ("missing", "no_csrf", "before", "dup"):
            with self.subTest(variant=variant):
                p = self.run_variant(variant)
                self.assertNotEqual(p.returncode, 0)
                self.assertIn("ImproperlyConfigured", p.stderr)
                self.assertIn("JAAGO-025", p.stderr)
                self.assertNotIn("STARTED", p.stdout)

    # The inherited cache-backend tests belong to StartupValidationTests only.
    test_startup_refused_for_dummy_and_non_atomic_caches = None
    test_startup_succeeds_for_locmem = None
    test_startup_with_opt_in_warns_on_stderr_and_still_starts = None


@FAST_HASHER
class ConcurrencyTests(FrozenClockMixin, TransactionTestCase):
    """Issue 1: simultaneous attempts must not all slip past the limits."""

    N = 40

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.freeze_clock()
        self.password = secrets.token_urlsafe(18)
        User.objects.create_superuser("probe_staff", "staff@example.invalid", self.password)

    def burst(self, jobs):
        """Run (remote_addr, username, password) jobs simultaneously; return status codes."""
        results, barrier = [], threading.Barrier(len(jobs))

        def worker(remote, username, password):
            try:
                client = Client(REMOTE_ADDR=remote)
                barrier.wait()
                results.append(client.post(LOGIN, {"username": username, "password": password, "next": "/admin/"}).status_code)
            except Exception as exc:  # surface thread errors in the assertion message
                results.append(f"ERROR {type(exc).__name__}: {exc}")
            finally:
                connections.close_all()

        threads = [threading.Thread(target=worker, args=job) for job in jobs]
        [t.start() for t in threads]
        [t.join() for t in threads]
        return results

    def test_burst_from_one_ip_is_capped_at_the_ip_limit(self):
        codes = self.burst([("10.0.0.77", f"user{i}", "wrong") for i in range(self.N)])
        self.assertEqual(len(codes), self.N)
        self.assertEqual(codes.count(200), IP_LIMIT)
        self.assertEqual(codes.count(429), self.N - IP_LIMIT)
        self.assertEqual(protection.current_counts("10.0.0.77", "")[0], IP_LIMIT)

    def test_burst_on_one_username_from_many_ips_is_capped_at_the_username_limit(self):
        codes = self.burst([(f"10.6.{i}.1", "probe_staff", "wrong") for i in range(self.N)])
        self.assertEqual(codes.count(200), USER_LIMIT)
        self.assertEqual(codes.count(429), self.N - USER_LIMIT)
        self.assertEqual(protection.current_counts("10.6.0.1", "probe_staff")[1], USER_LIMIT)
        # blocked requests gave their IP reservations back
        self.assertEqual(sum(protection.current_counts(f"10.6.{i}.1", "")[0] for i in range(self.N)), USER_LIMIT)

    @override_settings(SESSION_ENGINE="django.contrib.sessions.backends.signed_cookies")
    def test_correct_password_bursts_within_limits_all_succeed_and_refund(self):
        # SQLite cannot take concurrent writes, so keep the success path off the
        # database (cookie sessions, no last_login update). Reservations/refunds
        # live in the cache and are what is under test.
        user_logged_in.disconnect(update_last_login, dispatch_uid="update_last_login")
        self.addCleanup(user_logged_in.connect, update_last_login, dispatch_uid="update_last_login")
        codes = self.burst([("10.0.0.88", "probe_staff", self.password) for _ in range(USER_LIMIT)])
        self.assertEqual(codes, [302] * USER_LIMIT)
        self.assertEqual(protection.current_counts("10.0.0.88", "probe_staff"), (0, 0))

    def test_mixed_burst_failures_are_capped_and_a_success_still_works_afterwards(self):
        self.burst([("10.0.0.99", f"user{i}", "wrong") for i in range(self.N)])
        r = Client(REMOTE_ADDR="10.0.0.100").post(LOGIN, {"username": "probe_staff", "password": self.password, "next": "/admin/"})
        self.assertEqual(r.status_code, 302)


# ----------------------------------------------------------------------------
# D3: reserve only for real authentication attempts, and only after CSRF passes
# ----------------------------------------------------------------------------

def _post_with_csrf_token(remote, data):
    """A POST that passes CSRF (token fetched with a GET, as a browser would)."""
    client = Client(REMOTE_ADDR=remote, enforce_csrf_checks=True)
    client.get(LOGIN)
    data = {**data, "csrfmiddlewaretoken": client.cookies["csrftoken"].value}
    return client.post(LOGIN, data)


def _csrf_rejected_post(remote, data):
    return Client(REMOTE_ADDR=remote, enforce_csrf_checks=True).post(LOGIN, data)


class ReservationPredicateTests(AdminLoginBase):
    """The reservation predicate must equal 'Django really calls authenticate()'."""

    NUL = chr(0)
    CASES = [
        ("empty POST", {}),
        ("username only", {"username": "probe_staff"}),
        ("password only", {"password": "x"}),
        ("blank username + password", {"username": "   ", "password": "x"}),
        ("username + whitespace-only password", {"username": "probe_staff", "password": "   "}),
        ("username + empty password", {"username": "probe_staff", "password": ""}),
        ("wrong password", {"username": "probe_staff", "password": "nope"}),
        ("unknown user", {"username": "nobody", "password": "nope"}),
        ("NUL in username", {"username": "bad" + NUL + "name", "password": "x"}),
        ("NUL in password", {"username": "probe_staff", "password": "bad" + NUL + "pw"}),
        ("151-char username", {"username": "a" * 151, "password": "x"}),
        ("NFKC expansion (150 chars -> more)", {"username": "\ufdfa" * 10, "password": "x"}),
        ("full-width spelling of a real username", {"username": "ｐｒｏｂｅ＿ｓｔａｆｆ", "password": "x"}),
        ("duplicate username params", {"username": ["zzz", "probe_staff"], "password": "x"}),
        ("duplicate password params (last one empty)", {"username": "probe_staff", "password": ["x", ""]}),
    ]

    def run_case(self, post, **client_kwargs):
        """Return (predicted, authenticate_ran, counters) for one submission."""
        cache.clear()
        ran = []
        real = __import__("django.contrib.auth", fromlist=["authenticate"]).authenticate

        def spy(*a, **k):
            ran.append(1)
            return real(*a, **k)

        predicted = protection.submission_will_authenticate(RequestFactory().post("/admin/login/", post, **client_kwargs))
        with mock.patch("django.contrib.auth.forms.authenticate", spy):
            Client(REMOTE_ADDR="10.20.0.1").post(LOGIN, post, **client_kwargs)
        return predicted, bool(ran), protection.current_counts("10.20.0.1", "probe_staff")

    def test_predicate_matches_whether_authenticate_runs(self):
        for name, post in self.CASES:
            with self.subTest(case=name):
                predicted, ran, counts = self.run_case(post)
                self.assertEqual(predicted, ran, "predicate disagrees with Django's behaviour")
                self.assertEqual(counts[0], 1 if ran else 0)  # exactly one slot, never two

    def test_json_and_multipart_submissions(self):
        body = '{"username": "probe_staff", "password": "x"}'
        cache.clear()
        r = Client(REMOTE_ADDR="10.20.0.2").post(LOGIN, data=body, content_type="application/json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(protection.current_counts("10.20.0.2", "probe_staff"), (0, 0))  # no form fields -> no attempt
        garbage = Client(REMOTE_ADDR="10.20.0.3").post(
            LOGIN, data=b"--x\r\ngarbage", content_type="multipart/form-data; boundary=x"
        )
        self.assertNotEqual(garbage.status_code, 429)
        self.assertEqual(protection.current_counts("10.20.0.3", "probe_staff"), (0, 0))
        # a genuine multipart form (the test client default) with both fields is an attempt
        Client(REMOTE_ADDR="10.20.0.4").post(LOGIN, {"username": "probe_staff", "password": "x"})
        self.assertEqual(protection.current_counts("10.20.0.4", "probe_staff"), (1, 1))

    def test_whitespace_only_password_is_an_attempt_and_is_never_stripped(self):
        # Django authenticates with "   " as the password, so it must be rate limited.
        req = RequestFactory().post("/admin/login/", {"username": "probe_staff", "password": "   "})
        self.assertTrue(protection.submission_will_authenticate(req))
        for i in range(IP_LIMIT):
            self.attempt(username=f"ws{i}", password="   ")
        self.assertEqual(self.attempt(username="ws_next", password="   ").status_code, 429)

    def test_full_width_username_shares_the_counter_of_the_real_username(self):
        Client(REMOTE_ADDR="10.20.0.5").post(LOGIN, {"username": "ｐｒｏｂｅ＿ｓｔａｆｆ", "password": "x"})
        self.assertEqual(protection.current_counts("10.20.0.5", "probe_staff")[1], 1)


class SubmissionsThatAreNotAttemptsTests(AdminLoginBase):
    def test_empty_and_username_only_posts_leave_counters_unchanged(self):
        for _ in range(IP_LIMIT * 3):
            Client(REMOTE_ADDR="10.0.0.1").post(LOGIN, {})
            Client(REMOTE_ADDR="10.0.0.1").post(LOGIN, {"username": "probe_staff"})
            Client(REMOTE_ADDR="10.0.0.1").post(LOGIN, {"username": "probe_staff", "password": ""})
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff"), (0, 0))
        # and the real administrator is not locked out
        self.assertEqual(self.attempt(username="probe_staff", password=self.password).status_code, 302)

    def test_username_only_posts_from_many_ips_cannot_lock_an_account(self):
        for i in range(USER_LIMIT * 4):
            Client(REMOTE_ADDR=f"10.21.0.{i + 1}").post(LOGIN, {"username": "probe_staff"})
        self.assertEqual(self.attempt(password=self.password, remote="10.21.9.9").status_code, 302)


class CsrfOrderingTests(AdminLoginBase):
    def test_throttle_middleware_is_listed_after_csrf_in_settings(self):
        from django.conf import settings

        order = list(settings.MIDDLEWARE)
        csrf = order.index("django.middleware.csrf.CsrfViewMiddleware")
        ours = order.index("accounts.admin_login_protection.AdminLoginThrottleMiddleware")
        self.assertGreater(ours, csrf, "the admin login throttle must come after CsrfViewMiddleware")

    def test_csrf_rejected_posts_do_not_reserve_slots(self):
        for data in ({"username": "probe_staff", "password": "x"}, {"password": "x"}, {"username": "probe_staff"}, {}):
            with self.subTest(data=sorted(data)):
                r = _csrf_rejected_post("10.30.0.1", data)
                self.assertEqual(r.status_code, 403)
        self.assertEqual(protection.current_counts("10.30.0.1", "probe_staff"), (0, 0))

    def test_five_csrf_rejected_attempts_do_not_lock_out_the_administrator(self):
        for _ in range(USER_LIMIT + IP_LIMIT):
            self.assertEqual(_csrf_rejected_post("10.30.0.2", {"username": "probe_staff", "password": "x"}).status_code, 403)
        ok = self.attempt(username="probe_staff", password=self.password, remote="10.30.0.2")
        self.assertEqual(ok.status_code, 302)

    def test_a_valid_csrf_token_with_a_wrong_password_is_still_counted(self):
        r = _post_with_csrf_token("10.30.0.3", {"username": "probe_staff", "password": "wrong-pw"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(protection.current_counts("10.30.0.3", "probe_staff"), (1, 1))

    def test_a_valid_csrf_token_with_the_correct_password_logs_in_and_refunds(self):
        r = _post_with_csrf_token("10.30.0.4", {"username": "probe_staff", "password": self.password})
        self.assertEqual(r.status_code, 302)
        self.assertEqual(protection.current_counts("10.30.0.4", "probe_staff"), (0, 0))

    def test_wrong_order_would_let_csrf_rejected_posts_consume_slots(self):
        """Documents why order matters: listed before CSRF, rejected POSTs reserve again."""
        from django.conf import settings

        order = [m for m in settings.MIDDLEWARE if not m.endswith("AdminLoginThrottleMiddleware")]
        ours = "accounts.admin_login_protection.AdminLoginThrottleMiddleware"
        order.insert(order.index("django.middleware.csrf.CsrfViewMiddleware"), ours)
        with override_settings(MIDDLEWARE=order):
            r = _csrf_rejected_post("10.30.0.5", {"username": "probe_staff", "password": "x"})
        self.assertEqual(r.status_code, 403)
        self.assertEqual(protection.current_counts("10.30.0.5", "probe_staff"), (1, 1))


class AccountTypeBehaviourTests(AdminLoginBase):
    def setUp(self):
        super().setUp()
        self.plain_password = secrets.token_urlsafe(14)
        User.objects.create_user("plain_user", "plain@example.invalid", self.plain_password)
        User.objects.create_user("inactive_staff", "i@example.invalid", self.plain_password, is_staff=True, is_active=False)

    def test_wrong_password_keeps_its_reservation(self):
        self.attempt(username="probe_staff")
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff"), (1, 1))

    def test_correct_staff_password_refunds(self):
        self.assertEqual(self.attempt(username="probe_staff", password=self.password).status_code, 302)
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff"), (0, 0))

    def test_non_staff_account_with_correct_password_is_counted_and_not_logged_in(self):
        r = self.attempt(username="plain_user", password=self.plain_password)
        self.assertEqual(r.status_code, 200)
        self.assertNotIn("sessionid", r.cookies)
        # authenticate() succeeded but no signal fired: the reservation must stay
        self.assertEqual(protection.current_counts("10.0.0.1", "plain_user"), (1, 1))
        wrong = self.attempt(username="plain_user", password="wrong-pw", remote="10.0.0.2")
        self.assertEqual(wrong.status_code, 200)
        self.assertEqual(r.content.count(b"errornote"), wrong.content.count(b"errornote"))  # same generic error

    def test_inactive_staff_account_is_counted(self):
        r = self.attempt(username="inactive_staff", password=self.plain_password)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(protection.current_counts("10.0.0.1", "inactive_staff"), (1, 1))


class CustomLoginForm(AdminAuthenticationForm):
    """A custom admin login form the stock predicate cannot understand: the
    secret arrives in a field named ``pw``, so the middleware sees no password
    and does not reserve. Only the pre-authentication backend can protect it."""

    pw = forms.CharField(required=False, strip=False)
    password = forms.CharField(required=False, strip=False)

    def clean(self):
        username, secret = self.cleaned_data.get("username"), self.cleaned_data.get("pw")
        if username and secret:
            self.user_cache = authenticate(self.request, username=username, password=secret)
            if self.user_cache is None:
                raise self.get_invalid_login_error()
            self.confirm_login_allowed(self.user_cache)
        return self.cleaned_data


class DoubleAuthForm(CustomLoginForm):
    """Authenticates twice in one request."""

    def clean(self):
        username, secret = self.cleaned_data.get("username"), self.cleaned_data.get("pw")
        authenticate(self.request, username=username, password="first-" + secret)
        return super().clean()


class VerificationSpy:
    """Counts how many times a real backend actually verifies credentials."""

    def __init__(self):
        self.calls, self._lock = 0, threading.Lock()

    def __enter__(self):
        original, spy = ModelBackend.authenticate, self

        def counting(backend, request, username=None, password=None, **kwargs):
            with spy._lock:
                spy.calls += 1
            return original(backend, request, username=username, password=password, **kwargs)

        self._patch = mock.patch.object(ModelBackend, "authenticate", counting)
        self._patch.start()
        return self

    def __exit__(self, *exc):
        self._patch.stop()


class CustomFormMixin:
    FORM = CustomLoginForm

    def custom_form(self):
        patcher = mock.patch.object(admin.site, "login_form", self.FORM)
        patcher.start()
        self.addCleanup(patcher.stop)

    def custom_attempt(self, username="probe_staff", secret=None, remote="10.0.0.1", **client_kw):
        return Client(REMOTE_ADDR=remote, **client_kw).post(
            LOGIN, {"username": username, "pw": secret or "wrong-" + secrets.token_hex(4), "next": "/admin/"}
        )


class BackendReservationTests(CustomFormMixin, AdminLoginBase):
    """M2: a pre-authentication backend reserves when the middleware did not."""

    def setUp(self):
        super().setUp()
        self.plain_password = secrets.token_urlsafe(18)
        User.objects.create_user("plain_user", "plain@example.invalid", self.plain_password)

    def test_settings_list_the_backend_first(self):
        self.assertEqual(settings.AUTHENTICATION_BACKENDS[0], protection.BACKEND_PATH)
        self.assertIn("django.contrib.auth.backends.ModelBackend", settings.AUTHENTICATION_BACKENDS)

    def test_stock_form_reserves_exactly_once(self):
        with mock.patch.object(protection, "reserve", wraps=protection.reserve) as spy:
            r = self.attempt(username="probe_staff")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(spy.call_count, 1)  # middleware only; the backend saw the reservation
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff"), (1, 1))

    def test_custom_form_is_not_seen_by_the_middleware_predicate(self):
        self.custom_form()
        request = RequestFactory().post("/admin/login/", {"username": "probe_staff", "pw": "x"})
        self.assertIsNone(protection.attempted_username(request))

    def test_custom_form_reaches_the_backend_reservation(self):
        self.custom_form()
        with mock.patch.object(protection, "reserve", wraps=protection.reserve) as spy:
            r = self.custom_attempt()
        self.assertEqual(r.status_code, 200)
        self.assertEqual(spy.call_count, 1)
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff"), (1, 1))

    def test_custom_form_sequential_guesses_cannot_exceed_the_username_limit(self):
        self.custom_form()
        with VerificationSpy() as verified:
            codes = [self.custom_attempt(username="probe_staff").status_code for _ in range(USER_LIMIT + 8)]
        self.assertEqual(set(codes), {200})  # the form re-renders; nothing is verified past the limit
        self.assertEqual(verified.calls, USER_LIMIT)
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff"), (USER_LIMIT, USER_LIMIT))

    def test_custom_form_sequential_guesses_cannot_exceed_the_ip_limit(self):
        self.custom_form()
        with VerificationSpy() as verified:
            for i in range(IP_LIMIT + 8):
                self.custom_attempt(username=f"guess_{i}")
        self.assertEqual(verified.calls, IP_LIMIT)
        self.assertEqual(protection.current_counts("10.0.0.1", "")[0], IP_LIMIT)

    def test_blocked_reservation_never_verifies_a_password_even_the_right_one(self):
        self.fail(IP_LIMIT)  # through the stock form, before the custom one is installed
        self.custom_form()  # exhaust the IP budget through the stock form
        with VerificationSpy() as verified:
            r = self.custom_attempt(username="probe_staff", secret=self.password)
        self.assertEqual(verified.calls, 0)
        self.assertEqual(r.status_code, 200)
        self.assertNotIn("sessionid", r.cookies)
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff")[0], IP_LIMIT)  # refund of its own increments

    def test_blocked_attempt_is_not_counted_again_by_the_failure_signal(self):
        self.fail(IP_LIMIT)  # through the stock form, before the custom one is installed
        self.custom_form()
        before = protection.current_counts("10.0.0.1", "someone")
        self.custom_attempt(username="someone")
        self.assertEqual(protection.current_counts("10.0.0.1", "someone"), before)

    def test_cache_failure_denies_authentication(self):
        self.custom_form()
        with VerificationSpy() as verified, mock.patch.object(protection, "cache", FlakyCache(cache, fail_all_add=True)):
            with self.assertLogs(LOGGER, level="ERROR"):
                r = self.custom_attempt(username="probe_staff", secret=self.password)
        self.assertEqual(verified.calls, 0)
        self.assertNotIn("sessionid", r.cookies)  # even the right password does not log in

    def test_unsupported_cache_backend_denies_authentication(self):
        self.custom_form()
        with VerificationSpy() as verified, mock.patch.object(protection, "cache_backend_supported", return_value=False):
            with self.assertLogs(LOGGER, level="ERROR"):
                r = self.custom_attempt(username="probe_staff", secret=self.password)
        self.assertEqual(verified.calls, 0)
        self.assertNotIn("sessionid", r.cookies)

    def test_correct_staff_login_refunds_its_reservation(self):
        self.custom_form()
        r = self.custom_attempt(username="probe_staff", secret=self.password)
        self.assertEqual(r.status_code, 302)
        self.assertIn("sessionid", r.cookies)
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff"), (0, 0))

    def test_correct_non_staff_login_stays_counted_and_is_refused(self):
        self.custom_form()
        r = self.custom_attempt(username="plain_user", secret=self.plain_password)
        self.assertEqual(r.status_code, 200)
        self.assertNotIn("sessionid", r.cookies)
        self.assertEqual(protection.current_counts("10.0.0.1", "plain_user"), (1, 1))

    def test_csrf_rejected_custom_form_post_reserves_nothing(self):
        self.custom_form()
        r = self.custom_attempt(enforce_csrf_checks=True)
        self.assertEqual(r.status_code, 403)
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff"), (0, 0))

    def test_password_is_never_modified_by_the_backend(self):
        self.custom_form()
        seen = []
        original = ModelBackend.authenticate

        def capture(backend, request, username=None, password=None, **kw):
            seen.append(password)
            return original(backend, request, username=username, password=password, **kw)

        spacey = " " + self.password + " "
        with mock.patch.object(ModelBackend, "authenticate", capture):
            self.custom_attempt(username="probe_staff", secret=spacey)
        self.assertEqual(seen, [spacey])


class BackendDoubleCountTests(CustomFormMixin, AdminLoginBase):
    FORM = DoubleAuthForm

    def test_a_form_authenticating_twice_reserves_once(self):
        self.custom_form()
        with mock.patch.object(protection, "reserve", wraps=protection.reserve) as spy, VerificationSpy() as verified:
            self.custom_attempt()
        self.assertEqual(spy.call_count, 1)
        self.assertEqual(verified.calls, 2)  # both checks ran, on one reservation
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff"), (1, 1))

    def test_a_refused_request_stays_refused_for_a_second_authenticate_call(self):
        self.fail(IP_LIMIT)  # through the stock form, before the custom one is installed
        self.custom_form()
        with VerificationSpy() as verified:
            self.custom_attempt(username="probe_staff", secret=self.password)
        self.assertEqual(verified.calls, 0)

    def test_stock_form_plus_double_authenticate_is_counted_once(self):
        # the middleware reserved; the backend must add nothing for either call
        request = RequestFactory().post("/admin/login/", {"username": "u", "password": "p"}, REMOTE_ADDR="10.9.0.1")
        reservation, _ = protection.reserve("10.9.0.1", "u")
        setattr(request, protection.RESERVATION_ATTR, reservation)
        backend = protection.AdminLoginReservationBackend()
        for _ in range(3):
            self.assertIsNone(backend.authenticate(request, username="u", password="p"))
        self.assertEqual(protection.current_counts("10.9.0.1", "u"), (1, 1))


class BackendScopeTests(AdminLoginBase):
    """The backend must leave everything that is not an admin login POST alone."""

    def test_request_none_non_post_and_other_paths_are_untouched(self):
        backend = protection.AdminLoginReservationBackend()
        rf = RequestFactory()
        for request in (None, rf.get("/admin/login/"), rf.post("/api/auth/login/"), rf.post("/admin/login/extra/"),
                        rf.post("/api/teachers/login/")):
            with self.subTest(request=getattr(request, "path", None)):
                self.assertIsNone(backend.authenticate(request, username="probe_staff", password="x"))
                self.assertFalse(hasattr(request, protection.RESERVATION_ATTR) if request is not None else False)
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff"), (0, 0))

    def test_unrelated_authenticate_calls_still_work(self):
        self.assertEqual(authenticate(username="probe_staff", password=self.password), self.staff)  # no request
        request = RequestFactory().post("/api/auth/login/", REMOTE_ADDR="10.9.0.2")
        self.assertEqual(authenticate(request, username="probe_staff", password=self.password), self.staff)
        self.assertIsNone(authenticate(request, username="probe_staff", password="wrong"))
        self.assertEqual(protection.current_counts("10.9.0.2", "probe_staff"), (0, 0))

    def test_force_login_and_session_reload_still_work(self):
        client = Client(REMOTE_ADDR="10.0.0.1")
        client.force_login(self.staff)  # uses the first backend; it must be able to reload the user
        self.assertEqual(client.get("/admin/").status_code, 200)

    def test_jwt_and_teacher_logins_never_touch_admin_counters(self):
        APIClient(REMOTE_ADDR="10.0.0.1").post("/api/auth/login/", {"username": "probe_staff", "password": "x"}, format="json")
        APIClient(REMOTE_ADDR="10.0.0.1").post("/api/teachers/login/", {"user_id": "NOSUCH", "password": "x"}, format="json")
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff"), (0, 0))
        self.assertEqual(protection.current_counts("10.0.0.1", "")[0], 0)

    def test_jwt_login_with_valid_credentials_still_works(self):
        r = APIClient(REMOTE_ADDR="10.0.0.1").post(
            "/api/auth/login/", {"username": "probe_staff", "password": self.password}, format="json")
        self.assertNotEqual(r.status_code, 401)

    def test_failure_signal_only_logs(self):
        request = RequestFactory().post("/admin/login/", {"username": "someone"}, REMOTE_ADDR="10.40.0.1")
        with self.assertLogs(LOGGER, level="WARNING") as cm:
            for _ in range(3):
                protection.record_failed_admin_login(None, {"username": "someone"}, request=request)
        self.assertTrue(any("Failed login" in line for line in cm.output))
        self.assertEqual(protection.current_counts("10.40.0.1", "someone"), (0, 0))  # no fallback counting any more
        protection.record_failed_admin_login(None, {"username": "someone"}, request=None)  # must not raise


class BackendDisabledNegativeControlTests(CustomFormMixin, AdminLoginBase):
    """Proof the tests above bite: with the backend's protection removed, a
    custom-form brute force is verified every single time."""

    def test_without_backend_protection_every_guess_is_verified(self):
        self.custom_form()
        with mock.patch.object(protection.AdminLoginReservationBackend, "authenticate", lambda *a, **k: None):
            with VerificationSpy() as verified:
                for _ in range(USER_LIMIT + 8):
                    self.custom_attempt(username="probe_staff")
        self.assertEqual(verified.calls, USER_LIMIT + 8)
        self.assertEqual(protection.current_counts("10.0.0.1", "probe_staff"), (0, 0))  # nothing was reserved


@FAST_HASHER
class BackendConcurrencyTests(CustomFormMixin, FrozenClockMixin, TransactionTestCase):
    N = 40

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.freeze_clock()
        self.password = secrets.token_urlsafe(18)
        User.objects.create_superuser("probe_staff", "staff@example.invalid", self.password)
        self.custom_form()

    def burst(self, usernames):
        results, barrier = [], threading.Barrier(len(usernames))

        def worker(name):
            try:
                client = Client(REMOTE_ADDR="10.7.0.1")
                barrier.wait()
                results.append(client.post(LOGIN, {"username": name, "pw": "wrong-" + name, "next": "/admin/"}).status_code)
            except Exception as exc:
                results.append(f"ERROR {type(exc).__name__}: {exc}")
            finally:
                connections.close_all()

        with VerificationSpy() as verified:
            threads = [threading.Thread(target=worker, args=(n,)) for n in usernames]
            for th in threads:
                th.start()
            for th in threads:
                th.join()
        return results, verified.calls

    def test_simultaneous_custom_form_guesses_for_one_username_cannot_exceed_the_limit(self):
        results, verified = self.burst(["probe_staff"] * self.N)
        self.assertEqual(set(results), {200}, results)
        self.assertEqual(verified, USER_LIMIT)
        self.assertEqual(protection.current_counts("10.7.0.1", "probe_staff"), (USER_LIMIT, USER_LIMIT))

    def test_simultaneous_custom_form_guesses_from_one_ip_cannot_exceed_the_limit(self):
        results, verified = self.burst([f"guess_{i}" for i in range(self.N)])
        self.assertEqual(set(results), {200}, results)
        self.assertEqual(verified, IP_LIMIT)
        self.assertEqual(protection.current_counts("10.7.0.1", "")[0], IP_LIMIT)


class AuthenticationBackendValidationTests(SimpleTestCase):
    """M2: the reservation backend must be present once and first (checked at startup)."""

    OURS = protection.BACKEND_PATH
    MODEL = "django.contrib.auth.backends.ModelBackend"

    def assert_rejected(self, backends, *fragments):
        with override_settings(AUTHENTICATION_BACKENDS=backends):
            with self.assertRaises(ImproperlyConfigured) as cm:
                protection.validate_authentication_backends()
        for fragment in fragments:
            self.assertIn(fragment, str(cm.exception))

    def test_committed_settings_are_valid(self):
        protection.validate_authentication_backends()

    def test_correct_order_passes(self):
        with override_settings(AUTHENTICATION_BACKENDS=[self.OURS, self.MODEL, "x.Other"]):
            protection.validate_authentication_backends()

    def test_missing_backend_is_rejected(self):
        self.assert_rejected([self.MODEL], "missing")

    def test_default_django_setting_is_rejected(self):
        self.assert_rejected(["django.contrib.auth.backends.ModelBackend"], "AUTHENTICATION_BACKENDS")

    def test_duplicate_backend_is_rejected(self):
        self.assert_rejected([self.OURS, self.OURS, self.MODEL], "2 times")

    def test_backend_after_model_backend_is_rejected(self):
        self.assert_rejected([self.MODEL, self.OURS], "first entry")

    def test_backend_after_any_other_backend_is_rejected(self):
        self.assert_rejected(["x.Other", self.OURS, self.MODEL], "first entry")

    def test_error_does_not_leak_settings_values(self):
        with override_settings(AUTHENTICATION_BACKENDS=[self.MODEL]):
            with self.assertRaises(ImproperlyConfigured) as cm:
                protection.validate_authentication_backends()
        self.assertNotIn(settings.SECRET_KEY, str(cm.exception))

    def test_list_is_rejected_not_corrected(self):
        with override_settings(AUTHENTICATION_BACKENDS=[self.MODEL, self.OURS]):
            with self.assertRaises(ImproperlyConfigured):
                protection.validate_authentication_backends()
            self.assertEqual(list(settings.AUTHENTICATION_BACKENDS), [self.MODEL, self.OURS])

    def test_ready_runs_the_check(self):
        from django.apps import apps
        config = apps.get_app_config("accounts")
        with override_settings(AUTHENTICATION_BACKENDS=[self.MODEL]):
            with self.assertRaises(ImproperlyConfigured):
                config.ready()
        config.ready()


class AuthenticationBackendStartupTests(StartupValidationTests):
    """Real django.setup() in a subprocess with a bad AUTHENTICATION_BACKENDS."""

    OURS = protection.BACKEND_PATH
    MODEL = "django.contrib.auth.backends.ModelBackend"
    PROBE = (
        "import dotenv; dotenv.load_dotenv = lambda *a, **k: False\n"
        "from django.conf import settings\n"
        "ours, model, variant = %r, %r, %r\n"
        "settings.AUTHENTICATION_BACKENDS = {\n"
        "  'valid': [ours, model], 'missing': [model], 'dup': [ours, ours, model],\n"
        "  'after': [model, ours], 'default': [model],\n"
        "}[variant]\n"
        "import django; django.setup()\n"
        "print('STARTED')\n"
    )

    def run_variant(self, variant):
        return self.run_with_backend((self.OURS, self.MODEL, variant))

    def test_valid_configuration_starts(self):
        p = self.run_variant("valid")
        self.assertEqual(p.returncode, 0, p.stderr[-500:])
        self.assertIn("STARTED", p.stdout)

    def test_invalid_configurations_refuse_to_start(self):
        for variant in ("missing", "dup", "after"):
            with self.subTest(variant=variant):
                p = self.run_variant(variant)
                self.assertNotEqual(p.returncode, 0)
                self.assertIn("ImproperlyConfigured", p.stderr)
                self.assertIn("AUTHENTICATION_BACKENDS", p.stderr)
                self.assertNotIn("STARTED", p.stdout)

    test_startup_refused_for_dummy_and_non_atomic_caches = None
    test_startup_succeeds_for_locmem = None
    test_startup_with_opt_in_warns_on_stderr_and_still_starts = None


class AsyncVerificationSpy:
    """Counts real asynchronous password verifications (ModelBackend.aauthenticate)."""

    def __init__(self):
        self.calls = 0

    def __enter__(self):
        original, spy = ModelBackend.aauthenticate, self

        async def counting(backend, request, username=None, password=None, **kwargs):
            spy.calls += 1
            return await original(backend, request, username=username, password=password, **kwargs)

        self._patch = mock.patch.object(ModelBackend, "aauthenticate", counting)
        self._patch.start()
        return self

    def __exit__(self, *exc):
        self._patch.stop()


def admin_post(remote="10.8.0.1", path="/admin/login/"):
    return RequestFactory().post(path, {"username": "x", "password": "y"}, REMOTE_ADDR=remote)


@FAST_HASHER
class AsyncReservationTests(FrozenClockMixin, TransactionTestCase):
    """F1: ModelBackend's inherited aauthenticate() must not skip the reservation."""

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.freeze_clock()
        self.password = secrets.token_urlsafe(18)
        self.staff = User.objects.create_superuser("probe_staff", "staff@example.invalid", self.password)

    def run_auth(self, request, username="probe_staff", password=None):
        return asyncio.run(aauthenticate(request, username=username, password=password or "wrong-" + secrets.token_hex(4)))

    def test_async_admin_login_reserves_before_verifying(self):
        order = []
        original = protection.reserve

        def reserve_spy(*a, **k):
            order.append("reserve")
            return original(*a, **k)

        with mock.patch.object(protection, "reserve", reserve_spy), AsyncVerificationSpy() as verified:
            real = ModelBackend.aauthenticate

            async def record(backend, request, username=None, password=None, **kw):
                order.append("verify")
                return await real(backend, request, username=username, password=password, **kw)

            with mock.patch.object(ModelBackend, "aauthenticate", record):
                user = self.run_auth(admin_post(), password=self.password)
        self.assertEqual(order, ["reserve", "verify"])
        self.assertEqual(user, self.staff)
        self.assertEqual(user.backend, "django.contrib.auth.backends.ModelBackend")  # not our backend
        self.assertEqual(protection.current_counts("10.8.0.1", "probe_staff"), (1, 1))

    def test_exhausted_username_limit_prevents_async_verification(self):
        for _ in range(USER_LIMIT):
            protection.reserve("10.8.0.2", "probe_staff")
        with AsyncVerificationSpy() as verified:
            user = self.run_auth(admin_post("10.8.0.2"), password=self.password)  # the CORRECT password
        self.assertIsNone(user)
        self.assertEqual(verified.calls, 0)
        self.assertEqual(protection.current_counts("10.8.0.2", "probe_staff"), (USER_LIMIT, USER_LIMIT))

    def test_exhausted_ip_limit_prevents_async_verification(self):
        for i in range(IP_LIMIT):
            protection.reserve("10.8.0.3", f"other_{i}")
        with AsyncVerificationSpy() as verified:
            user = self.run_auth(admin_post("10.8.0.3"), password=self.password)
        self.assertIsNone(user)
        self.assertEqual(verified.calls, 0)
        self.assertEqual(protection.current_counts("10.8.0.3", "")[0], IP_LIMIT)

    def test_blocked_request_stays_blocked_for_repeated_async_calls(self):
        for _ in range(USER_LIMIT):
            protection.reserve("10.8.0.4", "probe_staff")
        request = admin_post("10.8.0.4")
        with AsyncVerificationSpy() as verified:
            for _ in range(3):
                self.assertIsNone(self.run_auth(request, password=self.password))
        self.assertEqual(verified.calls, 0)

    def test_existing_middleware_reservation_is_not_duplicated(self):
        request = admin_post("10.8.0.5")
        reservation, _ = protection.reserve("10.8.0.5", "probe_staff")
        setattr(request, protection.RESERVATION_ATTR, reservation)
        with mock.patch.object(protection, "reserve", wraps=protection.reserve) as spy:
            self.assertEqual(self.run_auth(request, password=self.password), self.staff)
        self.assertEqual(spy.call_count, 0)
        self.assertEqual(protection.current_counts("10.8.0.5", "probe_staff"), (1, 1))

    def test_repeated_async_authentication_in_one_request_reserves_once(self):
        request = admin_post("10.8.0.6")

        async def three_calls():
            return [await aauthenticate(request, username="probe_staff", password="wrong") for _ in range(3)]

        with mock.patch.object(protection, "reserve", wraps=protection.reserve) as spy:
            self.assertEqual(asyncio.run(three_calls()), [None, None, None])
        self.assertEqual(spy.call_count, 1)
        self.assertEqual(protection.current_counts("10.8.0.6", "probe_staff"), (1, 1))

    def test_cache_failure_denies_async_authentication(self):
        with AsyncVerificationSpy() as verified, mock.patch.object(protection, "cache", FlakyCache(cache, fail_all_add=True)):
            with self.assertLogs(LOGGER, level="ERROR"):
                user = self.run_auth(admin_post("10.8.0.7"), password=self.password)
        self.assertIsNone(user)
        self.assertEqual(verified.calls, 0)

    def test_unsupported_cache_denies_async_authentication(self):
        with AsyncVerificationSpy() as verified, mock.patch.object(protection, "cache_backend_supported", return_value=False):
            with self.assertLogs(LOGGER, level="ERROR"):
                self.assertIsNone(self.run_auth(admin_post("10.8.0.8"), password=self.password))
        self.assertEqual(verified.calls, 0)

    def test_successful_async_staff_login_keeps_the_refund(self):
        request = admin_post("10.8.0.9")
        user = self.run_auth(request, password=self.password)
        self.assertEqual(user, self.staff)
        self.assertEqual(protection.current_counts("10.8.0.9", "probe_staff"), (1, 1))
        protection.release_on_successful_admin_login(None, request=request, user=user)  # what user_logged_in triggers
        self.assertEqual(protection.current_counts("10.8.0.9", "probe_staff"), (0, 0))

    def test_failed_async_attempt_keeps_its_slot_and_signal_does_not_recount(self):
        self.assertIsNone(self.run_auth(admin_post("10.8.0.10")))
        self.assertEqual(protection.current_counts("10.8.0.10", "probe_staff"), (1, 1))

    def test_non_admin_async_authentication_is_unaffected(self):
        for request in (RequestFactory().post("/api/auth/login/", REMOTE_ADDR="10.8.1.1"),
                        RequestFactory().get("/admin/login/", REMOTE_ADDR="10.8.1.1"),
                        RequestFactory().post("/api/teachers/login/", REMOTE_ADDR="10.8.1.1")):
            with self.subTest(path=request.path, method=request.method):
                self.assertEqual(self.run_auth(request, password=self.password), self.staff)
                self.assertIsNone(self.run_auth(request, password="wrong"))
        self.assertEqual(protection.current_counts("10.8.1.1", "probe_staff"), (0, 0))

    def test_request_none_is_unaffected(self):
        self.assertEqual(self.run_auth(None, password=self.password), self.staff)
        self.assertIsNone(self.run_auth(None, password="wrong"))

    def test_the_async_backend_never_authenticates_a_user_itself(self):
        backend = protection.AdminLoginReservationBackend()
        for request in (admin_post("10.8.2.1"), None, RequestFactory().post("/api/auth/login/"),
                        RequestFactory().get("/admin/login/")):
            with self.subTest(request=getattr(request, "path", None)):
                result = asyncio.run(backend.aauthenticate(request, username="probe_staff", password=self.password))
                self.assertIsNone(result)  # right password, still no user from this backend
        # alone in the list, the full flow authenticates nobody either
        with override_settings(AUTHENTICATION_BACKENDS=[protection.BACKEND_PATH]):
            self.assertIsNone(self.run_auth(admin_post("10.8.2.2"), password=self.password))
            self.assertIsNone(self.run_auth(None, password=self.password))

    def test_sync_and_async_agree_for_the_same_blocked_state(self):
        for _ in range(USER_LIMIT):
            protection.reserve("10.8.3.1", "probe_staff")
        self.assertIsNone(authenticate(admin_post("10.8.3.1"), username="probe_staff", password=self.password))
        self.assertIsNone(self.run_auth(admin_post("10.8.3.1"), password=self.password))

    def test_async_reservation_does_not_run_on_the_event_loop_thread(self):
        seen = []
        original = protection.reserve

        def reserve_thread(*a, **k):
            seen.append(threading.current_thread())
            return original(*a, **k)

        async def go():
            loop_thread = threading.current_thread()
            with mock.patch.object(protection, "reserve", reserve_thread):
                await aauthenticate(admin_post("10.8.4.1"), username="probe_staff", password="wrong")
            return loop_thread

        loop_thread = asyncio.run(go())
        self.assertEqual(len(seen), 1)
        self.assertIsNot(seen[0], loop_thread)

    def test_concurrent_async_attempts_respect_the_username_limit(self):
        async def burst():
            return await asyncio.gather(*[
                aauthenticate(admin_post("10.8.5.1"), username="probe_staff", password=self.password) for _ in range(40)
            ])

        with AsyncVerificationSpy() as verified:
            results = asyncio.run(burst())
        self.assertEqual(sum(r is not None for r in results), USER_LIMIT)
        self.assertEqual(verified.calls, USER_LIMIT)
        self.assertEqual(protection.current_counts("10.8.5.1", "probe_staff")[1], USER_LIMIT)

    def test_concurrent_async_attempts_respect_the_ip_limit(self):
        async def burst():
            return await asyncio.gather(*[
                aauthenticate(admin_post("10.8.5.2"), username=f"nobody_{i}", password="wrong") for i in range(40)
            ])

        with AsyncVerificationSpy() as verified:
            asyncio.run(burst())
        self.assertEqual(verified.calls, IP_LIMIT)
        self.assertEqual(protection.current_counts("10.8.5.2", "")[0], IP_LIMIT)

    def test_threaded_event_loops_respect_both_limits(self):
        """Several event loops at once (one per thread), as under an ASGI server."""
        results, barrier = [], threading.Barrier(24)

        def worker(i):
            try:
                barrier.wait()
                results.append(asyncio.run(aauthenticate(admin_post("10.8.6.1"), username="probe_staff", password=self.password)))
            except Exception as exc:
                results.append(exc)
            finally:
                connections.close_all()

        with AsyncVerificationSpy() as verified:
            threads = [threading.Thread(target=worker, args=(i,)) for i in range(24)]
            for th in threads:
                th.start()
            for th in threads:
                th.join()
        self.assertFalse([r for r in results if isinstance(r, Exception)], results)
        self.assertEqual(verified.calls, USER_LIMIT)
        self.assertEqual(protection.current_counts("10.8.6.1", "probe_staff")[1], USER_LIMIT)


@FAST_HASHER
class AsyncDisabledNegativeControlTests(FrozenClockMixin, TransactionTestCase):
    """Proof the tests above bite: with the pre-fix inherited aauthenticate, the limit is skipped."""

    def test_inherited_async_authentication_ignores_the_limits(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.freeze_clock()
        password = secrets.token_urlsafe(18)
        staff = User.objects.create_superuser("probe_staff", "staff@example.invalid", password)
        for _ in range(USER_LIMIT):
            protection.reserve("10.8.7.1", "probe_staff")
        with AsyncVerificationSpy() as verified:
            # restore the pre-fix behaviour: the inherited (counting) ModelBackend.aauthenticate
            with mock.patch.object(protection.AdminLoginReservationBackend, "aauthenticate", ModelBackend.aauthenticate):
                user = asyncio.run(aauthenticate(admin_post("10.8.7.1"), username="probe_staff", password=password))
        self.assertEqual(user, staff)          # authenticated although the username limit is used up
        self.assertEqual(verified.calls, 1)
