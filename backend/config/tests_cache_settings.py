"""
Regression tests for JAAGO-032 (part A): rate-limit counters must live in the
default cache, and that cache can be switched to a store shared by all workers.

Nothing here connects to a Redis server or proves a real deployment is
configured; it proves what the settings select and that every limiter really
uses the configured default cache.
"""
import json
import os
import subprocess
import sys
import textwrap
from pathlib import Path

from django.core.cache import caches
from django.core.cache.backends.locmem import LocMemCache
from django.test import Client, SimpleTestCase, TestCase, override_settings

from accounts import admin_login_protection as protection

BACKEND_DIR = Path(__file__).resolve().parents[1]
REDIS_BACKEND = "django.core.cache.backends.redis.RedisCache"
LOCMEM_BACKEND = "django.core.cache.backends.locmem.LocMemCache"

READ_CACHES = textwrap.dedent("""
    import json
    from config import settings as s
    print(json.dumps(s.CACHES))
""")

READ_CACHES_WITHOUT_REDIS_PACKAGE = textwrap.dedent("""
    import sys
    sys.modules["redis"] = None  # makes "import redis" raise ImportError
    from config import settings as s
""")

SECRET_URL = "redis://:s3cr3t-pass@cache.internal:6379/2"


def run(code, **env):
    full = dict(os.environ)
    full.update({"SECRET_KEY": "cache-settings-test-key", "USE_SQLITE": "true", "DEBUG": "false",
                 "ALLOWED_HOSTS": "testserver", "DEMO_MODE": "false", "PYTHONDONTWRITEBYTECODE": "1",
                 "CACHE_REDIS_URL": ""})  # hermetic: ignore any .env value
    full.update(env)
    full.pop("DJANGO_SETTINGS_MODULE", None)
    return subprocess.run([sys.executable, "-c", code], cwd=BACKEND_DIR, env=full,
                          capture_output=True, text=True, timeout=120)


def caches_for(**env):
    result = run(READ_CACHES, **env)
    assert result.returncode == 0, result.stderr[-600:]
    return json.loads(result.stdout.strip().splitlines()[-1])


class CacheSettingsTests(SimpleTestCase):

    def test_default_is_the_local_in_memory_cache(self):
        self.assertEqual(caches_for(), {"default": {"BACKEND": LOCMEM_BACKEND}})

    def test_blank_url_keeps_the_local_cache(self):
        self.assertEqual(caches_for(CACHE_REDIS_URL="   ")["default"]["BACKEND"], LOCMEM_BACKEND)

    def test_redis_url_selects_the_shared_redis_cache(self):
        default = caches_for(CACHE_REDIS_URL="redis://localhost:6379/1")["default"]
        self.assertEqual(default["BACKEND"], REDIS_BACKEND)
        self.assertEqual(default["LOCATION"], "redis://localhost:6379/1")
        self.assertEqual(default["KEY_PREFIX"], "jaago")

    def test_tls_and_unix_urls_are_accepted(self):
        for url in ("rediss://cache.internal:6380/0", "unix:///var/run/redis.sock"):
            with self.subTest(url=url):
                self.assertEqual(caches_for(CACHE_REDIS_URL=url)["default"]["LOCATION"], url)

    def test_other_schemes_are_refused_without_echoing_the_value(self):
        result = run("from config import settings", CACHE_REDIS_URL="http://:s3cr3t-pass@host:6379/0")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("ImproperlyConfigured", result.stderr)
        self.assertIn("CACHE_REDIS_URL must start with", result.stderr)
        self.assertNotIn("s3cr3t-pass", result.stderr)

    def test_missing_redis_package_fails_clearly_and_never_prints_the_url(self):
        result = run(READ_CACHES_WITHOUT_REDIS_PACKAGE, CACHE_REDIS_URL=SECRET_URL)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("ImproperlyConfigured", result.stderr)
        self.assertIn("'redis' Python package is not installed", result.stderr)
        self.assertNotIn("s3cr3t-pass", result.stderr)

    def test_missing_redis_package_is_fine_when_the_url_is_unset(self):
        result = run(READ_CACHES_WITHOUT_REDIS_PACKAGE)
        self.assertEqual(result.returncode, 0, result.stderr[-400:])

    def test_the_admin_login_limiter_accepts_the_redis_backend(self):
        with override_settings(CACHES={"default": {"BACKEND": REDIS_BACKEND, "LOCATION": "redis://localhost:6379/1"}}):
            protection.validate_cache_backend()  # does not raise, does not connect


class RecordingCache(LocMemCache):
    """A stand-in for the shared store: remembers every key it was asked to touch."""

    touched = []

    def _note(self, key):
        RecordingCache.touched.append(key)

    def add(self, key, *args, **kwargs):
        self._note(key)
        return super().add(key, *args, **kwargs)

    def get(self, key, *args, **kwargs):
        self._note(key)
        return super().get(key, *args, **kwargs)

    def set(self, key, *args, **kwargs):
        self._note(key)
        return super().set(key, *args, **kwargs)

    def incr(self, key, *args, **kwargs):
        self._note(key)
        return super().incr(key, *args, **kwargs)


SHARED = {"default": {"BACKEND": "config.tests_cache_settings.RecordingCache", "LOCATION": "jaago032-shared"}}


@override_settings(
    CACHES=SHARED,
    ADMIN_LOGIN_EXTRA_ATOMIC_CACHE_BACKENDS=("config.tests_cache_settings.RecordingCache",),
)
class RateLimitersUseTheConfiguredCacheTests(TestCase):
    """Both limiters read and write the default cache, whatever it is configured to be."""

    def setUp(self):
        RecordingCache.touched = []
        caches["default"].clear()
        self.addCleanup(RecordingCache.touched.clear)

    def test_the_default_cache_is_the_configured_shared_backend(self):
        self.assertIsInstance(caches["default"], RecordingCache)

    def test_drf_throttles_count_in_the_configured_cache(self):
        # registration is throttled (scope "registration") before validation
        Client().post("/api/teachers/register/", {}, content_type="application/json")
        keys = [k for k in RecordingCache.touched if "throttle_registration" in k]
        self.assertTrue(keys, f"no DRF throttle key reached the configured cache: {RecordingCache.touched}")

    def test_admin_login_limiter_counts_in_the_configured_cache(self):
        Client().post("/admin/login/?next=/admin/", {"username": "someone", "password": "wrong-pass"})
        keys = [k for k in RecordingCache.touched if "admin-login:" in k]
        self.assertTrue(keys, f"no admin-login key reached the configured cache: {RecordingCache.touched}")

    def test_counters_written_by_one_handle_are_seen_by_another(self):
        # Two cache clients on the same location behave like two workers on one store.
        worker_a = RecordingCache("jaago032-shared", {})
        worker_b = RecordingCache("jaago032-shared", {})
        worker_a.add("throttle_probe", 1, timeout=60)
        self.assertEqual(worker_b.incr("throttle_probe"), 2)
        self.assertEqual(worker_a.get("throttle_probe"), 2)

    def test_separate_local_caches_do_not_share_counters(self):
        # The default (unconfigured) situation this finding is about.
        worker_a = LocMemCache("jaago032-worker-a", {})
        worker_b = LocMemCache("jaago032-worker-b", {})
        worker_a.add("throttle_probe", 1, timeout=60)
        self.assertIsNone(worker_b.get("throttle_probe"))


class UnconfiguredCacheStillWorksTests(TestCase):
    """Local development fallback: the real default cache limits without any env setting."""

    def test_default_test_settings_use_a_supported_local_cache(self):
        self.assertEqual(caches["default"].__class__.__name__, "LocMemCache")
        protection.validate_cache_backend()

    def test_local_cache_counts_attempts(self):
        caches["default"].clear()
        for _ in range(3):
            Client().post("/api/teachers/register/", {}, content_type="application/json")
        keys = [k for k in caches["default"]._cache if "throttle_registration" in k]
        self.assertEqual(len(keys), 1)
