"""
Regression tests for JAAGO-012: HSTS / SSL redirect / proxy-header settings.

Settings are evaluated at import time, so each case imports ``config.settings``
in a fresh interpreter with a controlled environment. Nothing here proves a
real deployment is configured correctly; it only proves what the settings do.
"""
import json
import os
import subprocess
import sys
import textwrap
from pathlib import Path

from django.test import SimpleTestCase

BACKEND = Path(__file__).resolve().parents[1]
NAMES = ("SECURE_HSTS_SECONDS", "SECURE_HSTS_INCLUDE_SUBDOMAINS", "SECURE_HSTS_PRELOAD",
         "SECURE_SSL_REDIRECT", "SECURE_PROXY_SSL_HEADER_NAME")

READ_SETTINGS = textwrap.dedent("""
    import json
    from config import settings as s
    print(json.dumps({n: (list(v) if isinstance(v := getattr(s, n, "<unset>"), tuple) else v) for n in (
        "SECURE_HSTS_SECONDS", "SECURE_HSTS_INCLUDE_SUBDOMAINS", "SECURE_HSTS_PRELOAD",
        "SECURE_SSL_REDIRECT", "SECURE_PROXY_SSL_HEADER")}))
""")

# Drive real requests through SecurityMiddleware with the evaluated settings.
REQUESTS = textwrap.dedent("""
    import json, os
    os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings"
    import django
    django.setup()
    from django.test import Client
    c = Client()
    out = {}
    plain = c.get("/api/does-not-exist/")
    out["plain"] = [plain.status_code, plain.headers.get("Location", ""), "Strict-Transport-Security" in plain.headers]
    https = c.get("/api/does-not-exist/", secure=True)
    out["https"] = [https.status_code, https.headers.get("Strict-Transport-Security", "")]
    hdr = c.get("/api/does-not-exist/", HTTP_X_FORWARDED_PROTO="https")
    out["forwarded"] = [hdr.status_code, hdr.headers.get("Strict-Transport-Security", "")]
    spoof = c.get("/api/does-not-exist/", HTTP_X_FORWARDED_PROTO="http")
    out["forwarded_http"] = [spoof.status_code]
    print(json.dumps(out))
""")


def run(code, **env):
    full = dict(os.environ)
    full.update({name: "" for name in NAMES})  # hermetic: ignore any .env value
    full.update({"SECRET_KEY": "https-settings-test-key", "USE_SQLITE": "true", "DEBUG": "false",
                 "ALLOWED_HOSTS": "testserver", "DEMO_MODE": "false", "PYTHONDONTWRITEBYTECODE": "1"})
    full.update(env)
    full.pop("DJANGO_SETTINGS_MODULE", None) if "config.settings" not in code else None
    return subprocess.run([sys.executable, "-c", code], cwd=BACKEND, env=full,
                          capture_output=True, text=True, timeout=120)


def settings_for(**env):
    result = run(READ_SETTINGS, **env)
    assert result.returncode == 0, result.stderr[-600:]
    return json.loads(result.stdout.strip().splitlines()[-1])


def requests_for(**env):
    result = run(REQUESTS, **env)
    assert result.returncode == 0, result.stderr[-600:]
    return json.loads(result.stdout.strip().splitlines()[-1])


class HttpsSettingsTests(SimpleTestCase):
    # ---- defaults (production)
    def test_production_defaults(self):
        s = settings_for()
        self.assertEqual(s["SECURE_HSTS_SECONDS"], 3600)
        self.assertIs(s["SECURE_HSTS_INCLUDE_SUBDOMAINS"], False)
        self.assertIs(s["SECURE_HSTS_PRELOAD"], False)
        self.assertIs(s["SECURE_SSL_REDIRECT"], False)
        self.assertIsNone(s["SECURE_PROXY_SSL_HEADER"])

    def test_blank_values_use_the_defaults(self):
        s = settings_for(SECURE_HSTS_SECONDS="  ", SECURE_SSL_REDIRECT="", SECURE_HSTS_PRELOAD=" ")
        self.assertEqual((s["SECURE_HSTS_SECONDS"], s["SECURE_SSL_REDIRECT"], s["SECURE_HSTS_PRELOAD"]),
                         (3600, False, False))

    # ---- values from the environment
    def test_hsts_values_from_the_environment(self):
        s = settings_for(SECURE_HSTS_SECONDS="31536000", SECURE_HSTS_INCLUDE_SUBDOMAINS="true",
                         SECURE_HSTS_PRELOAD="True")
        self.assertEqual(s["SECURE_HSTS_SECONDS"], 31536000)
        self.assertIs(s["SECURE_HSTS_INCLUDE_SUBDOMAINS"], True)
        self.assertIs(s["SECURE_HSTS_PRELOAD"], True)

    def test_hsts_can_be_disabled_with_zero(self):
        self.assertEqual(settings_for(SECURE_HSTS_SECONDS="0")["SECURE_HSTS_SECONDS"], 0)

    def test_ssl_redirect_enabled_from_the_environment(self):
        for value in ("true", "TRUE", "1", "yes", "on"):
            with self.subTest(value=value):
                self.assertIs(settings_for(SECURE_SSL_REDIRECT=value)["SECURE_SSL_REDIRECT"], True)
        for value in ("false", "0", "no", "off"):
            with self.subTest(value=value):
                self.assertIs(settings_for(SECURE_SSL_REDIRECT=value)["SECURE_SSL_REDIRECT"], False)

    # ---- invalid values fail loudly
    def test_invalid_integers_are_rejected(self):
        for value in ("abc", "1.5", "-1", "3600s", "1e3"):
            with self.subTest(value=value):
                r = run(READ_SETTINGS, SECURE_HSTS_SECONDS=value)
                self.assertNotEqual(r.returncode, 0)
                self.assertIn("SECURE_HSTS_SECONDS", r.stderr)
                self.assertIn("ImproperlyConfigured", r.stderr)

    def test_invalid_booleans_are_rejected(self):
        for name in ("SECURE_SSL_REDIRECT", "SECURE_HSTS_INCLUDE_SUBDOMAINS", "SECURE_HSTS_PRELOAD"):
            for value in ("maybe", "2", "ture", "enabled"):
                with self.subTest(name=name, value=value):
                    r = run(READ_SETTINGS, **{name: value})
                    self.assertNotEqual(r.returncode, 0)
                    self.assertIn(name, r.stderr)
                    self.assertIn("ImproperlyConfigured", r.stderr)

    # ---- proxy header: never guessed
    def test_proxy_header_unset_unless_explicitly_configured(self):
        self.assertIsNone(settings_for()["SECURE_PROXY_SSL_HEADER"])
        self.assertIsNone(settings_for(SECURE_SSL_REDIRECT="true")["SECURE_PROXY_SSL_HEADER"])
        self.assertIsNone(settings_for(SECURE_PROXY_SSL_HEADER_NAME="  ")["SECURE_PROXY_SSL_HEADER"])

    def test_proxy_header_from_an_explicit_header_name(self):
        s = settings_for(SECURE_PROXY_SSL_HEADER_NAME="X-Forwarded-Proto")
        self.assertEqual(s["SECURE_PROXY_SSL_HEADER"], ["HTTP_X_FORWARDED_PROTO", "https"])
        s = settings_for(SECURE_PROXY_SSL_HEADER_NAME="x-custom-scheme")
        self.assertEqual(s["SECURE_PROXY_SSL_HEADER"], ["HTTP_X_CUSTOM_SCHEME", "https"])

    def test_invalid_proxy_header_names_are_rejected(self):
        for value in ("X Forwarded", "X-Forwarded-Proto: https", "1bad", "bad_name!", "a/b"):
            with self.subTest(value=value):
                r = run(READ_SETTINGS, SECURE_PROXY_SSL_HEADER_NAME=value)
                self.assertNotEqual(r.returncode, 0)
                self.assertIn("SECURE_PROXY_SSL_HEADER_NAME", r.stderr)

    # ---- DEBUG=True is unaffected
    def test_debug_true_ignores_all_https_settings(self):
        # With DEBUG=True this module does not define them at all, so Django's
        # own defaults apply (HSTS 0, no redirect, no proxy header).
        s = settings_for(DEBUG="true")
        for name in ("SECURE_HSTS_SECONDS", "SECURE_SSL_REDIRECT", "SECURE_PROXY_SSL_HEADER"):
            self.assertEqual(s[name], "<unset>", name)

    def test_debug_true_does_not_apply_or_validate_the_https_variables(self):
        s = settings_for(DEBUG="true", SECURE_HSTS_SECONDS="not-a-number", SECURE_SSL_REDIRECT="maybe",
                         SECURE_PROXY_SSL_HEADER_NAME="bad name")
        for name in ("SECURE_HSTS_SECONDS", "SECURE_SSL_REDIRECT", "SECURE_PROXY_SSL_HEADER"):
            self.assertEqual(s[name], "<unset>", name)

    # ---- behaviour through the real middleware
    def test_debug_true_sends_no_hsts_and_never_redirects(self):
        r = requests_for(DEBUG="true", SECURE_SSL_REDIRECT="true")
        self.assertEqual(r["plain"], [404, "", False])
        self.assertEqual(r["https"], [404, ""])

    def test_default_production_sends_hsts_on_https_and_does_not_redirect(self):
        r = requests_for()
        self.assertEqual(r["plain"], [404, "", False])
        self.assertEqual(r["https"], [404, "max-age=3600"])

    def test_include_subdomains_and_preload_appear_only_when_enabled(self):
        r = requests_for(SECURE_HSTS_SECONDS="86400", SECURE_HSTS_INCLUDE_SUBDOMAINS="true", SECURE_HSTS_PRELOAD="true")
        self.assertEqual(r["https"][1], "max-age=86400; includeSubDomains; preload")

    def test_ssl_redirect_redirects_plain_http_to_https(self):
        r = requests_for(SECURE_SSL_REDIRECT="true")
        self.assertEqual(r["plain"][0], 301)
        self.assertTrue(r["plain"][1].startswith("https://"))
        self.assertEqual(r["https"][0], 404)

    def test_forwarded_header_is_ignored_without_explicit_proxy_config(self):
        r = requests_for(SECURE_SSL_REDIRECT="true")
        self.assertEqual(r["forwarded"][0], 301)  # header not trusted -> still redirected

    def test_trusted_proxy_header_avoids_a_redirect_loop(self):
        r = requests_for(SECURE_SSL_REDIRECT="true", SECURE_PROXY_SSL_HEADER_NAME="X-Forwarded-Proto")
        self.assertEqual(r["forwarded"], [404, "max-age=3600"])  # treated as HTTPS
        self.assertEqual(r["forwarded_http"][0], 301)  # a non-https value is not trusted
        self.assertEqual(r["plain"][0], 301)  # no header at all -> redirected
