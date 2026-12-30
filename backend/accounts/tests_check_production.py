"""Tests for `manage.py check_production` (deployment self-check)."""

import io
import os
from unittest import mock

from django.contrib.auth.models import User
from django.core.cache import cache
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase, override_settings

from accounts.models import UserProfile

STRONG_KEY = "k" * 20 + "Q7!x" * 10 + "z" * 10  # 70 chars, not insecure

PRODUCTION = dict(
    DEBUG=False,
    DEMO_MODE=False,
    SECRET_KEY=STRONG_KEY,
    SECURE_HSTS_SECONDS=31536000,
    SECURE_SSL_REDIRECT=True,
    SECURE_PROXY_SSL_HEADER=("HTTP_X_FORWARDED_PROTO", "https"),
    SESSION_COOKIE_SECURE=True,
    CSRF_COOKIE_SECURE=True,
    ALLOWED_HOSTS=["api.example.test"],
    CORS_ALLOWED_ORIGINS=["https://app.example.test"],
    PASSWORD_RESET_TIMEOUT=3600,
    JAAGO_FRONTEND_RESET_URL="https://app.example.test/reset-password",
)
ENV = {"DRF_NUM_PROXIES": "1", "ADMIN1_PASSWORD": "a-new-strong-pass-1", "ADMIN2_PASSWORD": "a-new-strong-pass-2"}


def run(*args, env=None):
    out = io.StringIO()
    with mock.patch.dict(os.environ, env if env is not None else ENV):
        try:
            call_command("check_production", *args, stdout=out)
            failed = False
        except CommandError:
            failed = True
    return failed, out.getvalue()


@override_settings(**PRODUCTION)
class CheckProductionTests(TestCase):
    def setUp(self):
        cache.clear()
        admin = User.objects.create_user(username="adm2", password="Strong-Pass-For-Test-1")
        UserProfile.objects.update_or_create(user=admin, defaults={"role": "ADMIN2"})

    def test_good_configuration_passes(self):
        failed, out = run()
        self.assertFalse(failed, out)
        self.assertIn("0 FAIL", out)

    def test_debug_on_fails(self):
        with override_settings(DEBUG=True):
            failed, out = run()
        self.assertTrue(failed)
        self.assertIn("DEBUG is on", out)

    def test_demo_mode_fails_unless_demo_deployment(self):
        with override_settings(DEMO_MODE=True):
            self.assertTrue(run()[0])
            failed, out = run("--demo-deployment")
        self.assertFalse(failed, out)
        self.assertIn("Demo login is ON", out)

    def test_leaked_secret_key_fails_without_printing_it(self):
        weak = "django-insecure-" + "x" * 40
        with override_settings(SECRET_KEY=weak):
            failed, out = run()
        self.assertTrue(failed)
        self.assertNotIn(weak, out)

    def test_seed_default_admin_password_fails(self):
        admin = User.objects.create_user(username="adm1", password="admin123")
        UserProfile.objects.update_or_create(user=admin, defaults={"role": "ADMIN1"})
        failed, out = run()
        self.assertTrue(failed)
        self.assertIn("seed default", out)
        self.assertNotIn("admin123", out)

    def test_default_password_in_env_fails(self):
        failed, out = run(env={**ENV, "ADMIN1_PASSWORD": "admin123"})
        self.assertTrue(failed)
        self.assertIn("ADMIN1_PASSWORD", out)

    def test_local_cache_with_several_workers_fails(self):
        failed, out = run("--workers", "4")
        self.assertTrue(failed)
        self.assertIn("each worker counts", out)

    def test_unreachable_cache_fails(self):
        with mock.patch.object(cache, "set", side_effect=ConnectionError("down")):
            failed, out = run()
        self.assertTrue(failed)
        self.assertIn("answer 503", out)

    def test_hsts_off_fails(self):
        with override_settings(SECURE_HSTS_SECONDS=0):
            self.assertTrue(run()[0])

    def test_wildcard_hosts_fail(self):
        with override_settings(ALLOWED_HOSTS=["*"]):
            self.assertTrue(run()[0])

    def test_unset_proxy_count_is_a_warning(self):
        env = {k: v for k, v in ENV.items() if k != "DRF_NUM_PROXIES"}
        failed, out = run(env=env)
        self.assertFalse(failed, out)
        self.assertIn("DRF_NUM_PROXIES not set", out)

    def test_emit_test_log_writes_marker(self):
        with self.assertLogs("django.request", level="ERROR") as logs:
            failed, out = run("--emit-test-log")
        self.assertFalse(failed, out)
        self.assertIn("check_production test log line", logs.output[0])
