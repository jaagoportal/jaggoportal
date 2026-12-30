"""
Production self-check for the remaining audit findings that depend on how the
server is deployed (see DEPLOYMENT_SECURITY.md).

Run it ON the production server, with the production environment loaded:

    python manage.py check_production
    python manage.py check_production --workers 4 --emit-test-log

It only reads settings, talks to the configured cache with one throw-away key,
and (unless --skip-db) reads the admin accounts. It never prints a secret: the
SECRET_KEY and admin passwords are compared by SHA-256 fingerprint against the
values that leaked through Git history (JAAGO-006).

Exit code 0 when nothing FAILs, 1 otherwise, so it can gate a deploy.

Findings covered: JAAGO-003, -006, -007, -012 (API side), -013, -024, -025,
-030, -032.
"""

import hashlib
import logging
import os
import uuid

from django.conf import settings
from django.core.cache import cache
from django.core.management.base import BaseCommand, CommandError

# SHA-256 of values that are public in this repository's Git history and must
# never be used again (JAAGO-006). Only fingerprints are stored here.
LEAKED_SECRET_KEY_SHA256 = {
    "9fa7495baf96e6f424947180cf1dd878cd381b50f531ee354adc895872d06f74",
}
LEAKED_ADMIN_PASSWORD_SHA256 = {
    "dada89900ec1a2f2189b5a89c152a0b601b76dc62db80c12000332c8a53d6a70",
    "3fa04652c67677ae68898d0c7b03b69b4b3e2c7ac6f2777367c8603bbf180d63",
}
# Documented default of seed_demo_data (README) - public, so checked in plain text.
SEED_DEFAULT_PASSWORD = "admin123"

ONE_YEAR = 31536000
ADMIN_LOGIN_MIDDLEWARE = "accounts.admin_login_protection.AdminLoginThrottleMiddleware"
ADMIN_LOGIN_BACKEND = "accounts.admin_login_protection.AdminLoginReservationBackend"
SHARED_CACHE_BACKENDS = (
    "django.core.cache.backends.redis.RedisCache",
    "django.core.cache.backends.memcached.PyMemcacheCache",
    "django.core.cache.backends.memcached.PyLibMCCache",
)

PASS, WARN, FAIL = "PASS", "WARN", "FAIL"


def _sha256(value):
    return hashlib.sha256(value.encode()).hexdigest()


class Command(BaseCommand):
    help = "Check that production settings close the deployment-dependent audit findings."

    def add_arguments(self, parser):
        parser.add_argument(
            "--workers",
            type=int,
            default=None,
            help="Number of app worker processes (default: $WEB_CONCURRENCY, else 1).",
        )
        parser.add_argument(
            "--demo-deployment",
            action="store_true",
            help="This is the isolated public demo server (no real data): DEMO_MODE is allowed.",
        )
        parser.add_argument(
            "--skip-db",
            action="store_true",
            help="Do not read admin accounts from the database.",
        )
        parser.add_argument(
            "--emit-test-log",
            action="store_true",
            help="Write one ERROR line to the django.request logger so you can confirm "
            "your platform captures server errors (JAAGO-013).",
        )

    # ------------------------------------------------------------------
    def handle(self, *args, **options):
        self.results = []
        workers = options["workers"]
        if workers is None:
            try:
                workers = int(os.getenv("WEB_CONCURRENCY", "1") or 1)
            except ValueError:
                workers = 1

        self._debug_and_demo(options["demo_deployment"])
        self._secret_key()
        self._admin_passwords(options["skip_db"])
        self._proxies()
        self._cache(workers)
        self._admin_login_throttle()
        self._https()
        self._hosts_and_origins()
        self._logging(options["emit_test_log"])
        self._password_reset()

        width = max(len(name) for _, name, _ in self.results)
        for status, name, detail in self.results:
            style = {
                PASS: self.style.SUCCESS,
                WARN: self.style.WARNING,
                FAIL: self.style.ERROR,
            }[status]
            self.stdout.write(f"{style(status)}  {name.ljust(width)}  {detail}")

        fails = sum(1 for status, _, _ in self.results if status == FAIL)
        warns = sum(1 for status, _, _ in self.results if status == WARN)
        self.stdout.write("")
        self.stdout.write(f"{len(self.results)} checks: {fails} FAIL, {warns} WARN")
        if fails:
            raise CommandError(f"{fails} production check(s) failed.")

    def add(self, status, name, detail):
        self.results.append((status, name, detail))

    # ------------------------------------------------------------------
    def _debug_and_demo(self, demo_deployment):
        if settings.DEBUG:
            self.add(FAIL, "JAAGO-007 DEBUG", "DEBUG is on. Set DEBUG=false.")
        else:
            self.add(PASS, "JAAGO-007 DEBUG", "DEBUG is off.")

        if not getattr(settings, "DEMO_MODE", False):
            self.add(PASS, "JAAGO-007 DEMO_MODE", "Demo login is disabled.")
        elif demo_deployment:
            self.add(WARN, "JAAGO-007 DEMO_MODE",
                     "Demo login is ON (allowed: --demo-deployment). This server must hold no real data.")
        else:
            self.add(FAIL, "JAAGO-007 DEMO_MODE",
                     "Demo login is ON: anyone gets Admin 2 without a password. Set DEMO_MODE=false.")

    def _secret_key(self):
        key = settings.SECRET_KEY or ""
        if _sha256(key) in LEAKED_SECRET_KEY_SHA256:
            self.add(FAIL, "JAAGO-006 SECRET_KEY", "Uses the SECRET_KEY leaked in Git history. Rotate it.")
        elif key.startswith("django-insecure") or len(key) < 50 or len(set(key)) < 5:
            self.add(FAIL, "JAAGO-006 SECRET_KEY",
                     "Weak SECRET_KEY (under 50 characters or django-insecure). Generate a new one.")
        else:
            self.add(PASS, "JAAGO-006 SECRET_KEY", f"Not a leaked value; {len(key)} characters.")

    def _admin_passwords(self, skip_db):
        leaked_env = [
            name for name in ("ADMIN1_PASSWORD", "ADMIN2_PASSWORD")
            if (value := os.getenv(name)) and (
                _sha256(value) in LEAKED_ADMIN_PASSWORD_SHA256 or value == SEED_DEFAULT_PASSWORD
            )
        ]
        if leaked_env:
            self.add(FAIL, "JAAGO-006 admin env",
                     f"{', '.join(leaked_env)} is a leaked or default password. Change it.")
        else:
            self.add(PASS, "JAAGO-006 admin env", "ADMIN1/ADMIN2_PASSWORD are not leaked or default values.")

        if skip_db:
            self.add(WARN, "JAAGO-006 admin accounts", "Skipped (--skip-db).")
            return

        from django.contrib.auth.models import User

        admins = User.objects.filter(is_active=True).filter(
            profile__role__in=("ADMIN1", "ADMIN2")
        ) | User.objects.filter(is_active=True, is_superuser=True)
        weak = sorted(
            {user.username for user in admins.distinct() if user.check_password(SEED_DEFAULT_PASSWORD)}
        )
        if weak:
            self.add(FAIL, "JAAGO-006 admin accounts",
                     f"{len(weak)} admin account(s) still accept the seed default password.")
        else:
            self.add(PASS, "JAAGO-006 admin accounts",
                     f"{admins.distinct().count()} active admin account(s); none use the seed default.")

    def _proxies(self):
        raw = os.getenv("DRF_NUM_PROXIES")
        value = settings.REST_FRAMEWORK.get("NUM_PROXIES")
        if raw is None or not raw.strip():
            self.add(WARN, "JAAGO-003/024 proxies",
                     "DRF_NUM_PROXIES not set (0). Correct only if clients connect to Django directly; "
                     "behind a proxy every client shares one rate-limit bucket. Set it to the real proxy count.")
        else:
            self.add(PASS, "JAAGO-003/024 proxies",
                     f"DRF_NUM_PROXIES={value}. Confirm it equals the number of proxies you control.")

    def _cache(self, workers):
        backend = settings.CACHES["default"]["BACKEND"]
        shared = backend in SHARED_CACHE_BACKENDS
        if not shared and workers > 1:
            self.add(FAIL, "JAAGO-032 cache",
                     f"{workers} workers but cache is {backend.rsplit('.', 1)[-1]}: each worker counts "
                     "rate limits separately. Set CACHE_REDIS_URL.")
        elif not shared:
            self.add(WARN, "JAAGO-032 cache",
                     "Local in-memory cache: fine for ONE worker only. Use CACHE_REDIS_URL with more.")
        else:
            self.add(PASS, "JAAGO-032 cache", f"Shared cache: {backend.rsplit('.', 1)[-1]}.")

        key = f"jaago-check-production-{uuid.uuid4().hex}"
        try:
            cache.set(key, 1, 30)
            cache.incr(key)
            ok = cache.get(key) == 2
            cache.delete(key)
        except Exception as exc:  # noqa: BLE001 - report any backend error
            self.add(FAIL, "JAAGO-032 cache reachable",
                     f"Cache error ({type(exc).__name__}): rate-limited endpoints will answer 503.")
            return
        if ok:
            self.add(PASS, "JAAGO-032 cache reachable", "set/incr/get/delete work.")
        else:
            self.add(FAIL, "JAAGO-032 cache reachable", "Counter did not increment: rate limits are unreliable.")

    def _admin_login_throttle(self):
        middleware_ok = ADMIN_LOGIN_MIDDLEWARE in settings.MIDDLEWARE
        backends = list(getattr(settings, "AUTHENTICATION_BACKENDS", []))
        backend_ok = bool(backends) and backends[0] == ADMIN_LOGIN_BACKEND
        if middleware_ok and backend_ok:
            self.add(PASS, "JAAGO-025 admin login limit", "Throttle middleware and reservation backend active.")
        else:
            self.add(FAIL, "JAAGO-025 admin login limit",
                     "Admin login throttle is not fully configured (middleware or backend order).")

    def _https(self):
        seconds = getattr(settings, "SECURE_HSTS_SECONDS", 0) or 0
        if seconds >= ONE_YEAR:
            self.add(PASS, "JAAGO-012 HSTS", f"max-age={seconds}.")
        elif seconds > 0:
            self.add(WARN, "JAAGO-012 HSTS",
                     f"max-age={seconds}. Raise SECURE_HSTS_SECONDS to 31536000 once HTTPS is confirmed.")
        else:
            self.add(FAIL, "JAAGO-012 HSTS", "HSTS is off. Set SECURE_HSTS_SECONDS.")

        if getattr(settings, "SECURE_SSL_REDIRECT", False):
            if getattr(settings, "SECURE_PROXY_SSL_HEADER", None) is None:
                self.add(WARN, "JAAGO-012 SSL redirect",
                         "On, but SECURE_PROXY_SSL_HEADER_NAME is unset: behind a TLS proxy this loops.")
            else:
                self.add(PASS, "JAAGO-012 SSL redirect", "On, with a trusted proxy header.")
        else:
            self.add(WARN, "JAAGO-012 SSL redirect",
                     "Off in Django. OK only if the proxy/platform redirects HTTP to HTTPS (verify_deployment.py checks).")

        cookies = all(
            getattr(settings, name, False)
            for name in ("SESSION_COOKIE_SECURE", "CSRF_COOKIE_SECURE")
        )
        self.add(PASS if cookies else FAIL, "JAAGO-012 secure cookies",
                 "Session and CSRF cookies are HTTPS-only." if cookies
                 else "SESSION_COOKIE_SECURE / CSRF_COOKIE_SECURE are off.")

    def _hosts_and_origins(self):
        hosts = list(settings.ALLOWED_HOSTS)
        if not hosts or "*" in hosts:
            self.add(FAIL, "ALLOWED_HOSTS", "Empty or '*'. List the real API host names.")
        else:
            self.add(PASS, "ALLOWED_HOSTS", f"{len(hosts)} host name(s).")

        origins = list(getattr(settings, "CORS_ALLOWED_ORIGINS", []))
        insecure = [o for o in origins if not o.startswith("https://")]
        if getattr(settings, "CORS_ALLOW_ALL_ORIGINS", False):
            self.add(FAIL, "CORS origins", "CORS_ALLOW_ALL_ORIGINS is on.")
        elif insecure:
            self.add(WARN, "CORS origins", f"{len(insecure)} non-HTTPS origin(s), e.g. localhost. Remove in production.")
        else:
            self.add(PASS, "CORS origins", f"{len(origins)} HTTPS origin(s).")

    def _logging(self, emit):
        logger = logging.getLogger("django.request")
        config = getattr(settings, "LOGGING", {}) or {}
        handler_defs = config.get("handlers", {})
        names = config.get("loggers", {}).get("django.request", {}).get("handlers", [])
        stream = [
            name for name in names
            if handler_defs.get(name, {}).get("class") == "logging.StreamHandler"
        ]
        if stream and logger.isEnabledFor(logging.ERROR):
            self.add(PASS, "JAAGO-013 error logging", "django.request ERRORs go to stderr.")
        else:
            self.add(FAIL, "JAAGO-013 error logging", "No stream handler for django.request errors.")
        if emit:
            marker = uuid.uuid4().hex[:12]
            logger.error("JAAGO-013 check_production test log line %s (not a real error)", marker)
            self.add(WARN, "JAAGO-013 log capture",
                     f"Test line written with marker {marker}: find it in your platform's logs.")

    def _password_reset(self):
        timeout = getattr(settings, "PASSWORD_RESET_TIMEOUT", 259200)
        url = getattr(settings, "JAAGO_FRONTEND_RESET_URL", "")
        self.add(PASS if timeout <= 3600 else FAIL, "JAAGO-030 reset link lifetime", f"{timeout} s.")
        self.add(PASS if url.startswith("https://") else WARN, "Reset link URL",
                 "HTTPS." if url.startswith("https://") else "Not HTTPS: set JAAGO_FRONTEND_RESET_URL.")
