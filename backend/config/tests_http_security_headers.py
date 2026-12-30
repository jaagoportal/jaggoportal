"""
JAAGO-012 (local test hardening): HTTPS and security-header behaviour.

Two layers, neither of which depends on a real deployment or on the
developer's own environment:

* ``MiddlewareBehaviourTests`` use ``override_settings`` and a fresh test
  ``Client`` per test to prove what Django's middleware does for the HSTS,
  redirect, proxy-header and header settings.
* ``ProductionSettingsBlockTests`` import ``config.settings`` in a fresh
  interpreter with ``DEBUG=false`` and a controlled environment, then send real
  requests, to prove the production settings block actually yields those
  headers and secure cookies.

Nothing here shows a hosting platform terminates TLS, sets the proxy header or
adds CSP / frame-ancestors headers to the frontend. Only a deployed HTTPS
environment can show that.
"""
import json
import textwrap

from django.test import Client, SimpleTestCase, override_settings

from .tests_https_settings import run

URL = "/api/does-not-exist/"  # a 404 still passes through every middleware
PROXY_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

# What a normal HTTPS deployment is expected to send.
HEADER_SETTINGS = dict(
    X_FRAME_OPTIONS="DENY",
    SECURE_CONTENT_TYPE_NOSNIFF=True,
    SECURE_REFERRER_POLICY="same-origin",
)


def fresh_client():
    # The middleware chain reads most settings when it is built, so each test
    # gets its own client (and therefore its own chain) after the override.
    return Client()


@override_settings(
    SECURE_SSL_REDIRECT=False,
    SECURE_HSTS_SECONDS=0,
    SECURE_HSTS_INCLUDE_SUBDOMAINS=False,
    SECURE_HSTS_PRELOAD=False,
    SECURE_PROXY_SSL_HEADER=None,
    **HEADER_SETTINGS,
)
class MiddlewareBehaviourTests(SimpleTestCase):

    # ---- HSTS
    def test_hsts_is_sent_on_https_requests(self):
        with override_settings(SECURE_HSTS_SECONDS=3600):
            response = fresh_client().get(URL, secure=True)
        self.assertEqual(response.headers["Strict-Transport-Security"], "max-age=3600")

    def test_hsts_directives_appear_only_when_enabled(self):
        with override_settings(SECURE_HSTS_SECONDS=86400):
            plain = fresh_client().get(URL, secure=True).headers["Strict-Transport-Security"]
        with override_settings(SECURE_HSTS_SECONDS=86400, SECURE_HSTS_INCLUDE_SUBDOMAINS=True,
                               SECURE_HSTS_PRELOAD=True):
            full = fresh_client().get(URL, secure=True).headers["Strict-Transport-Security"]
        self.assertEqual(plain, "max-age=86400")
        self.assertEqual(full, "max-age=86400; includeSubDomains; preload")

    def test_hsts_is_never_sent_over_plain_http(self):
        with override_settings(SECURE_HSTS_SECONDS=3600):
            response = fresh_client().get(URL)
        self.assertNotIn("Strict-Transport-Security", response.headers)

    def test_hsts_is_not_sent_when_set_to_zero(self):
        response = fresh_client().get(URL, secure=True)
        self.assertNotIn("Strict-Transport-Security", response.headers)

    # ---- HTTP to HTTPS redirect
    @override_settings(SECURE_SSL_REDIRECT=True)
    def test_plain_http_is_redirected_to_https_keeping_path_and_query(self):
        response = fresh_client().get("/api/does-not-exist/?page=2&q=a%20b")
        self.assertEqual(response.status_code, 301)
        self.assertEqual(response.headers["Location"], "https://testserver/api/does-not-exist/?page=2&q=a%20b")

    @override_settings(SECURE_SSL_REDIRECT=True)
    def test_every_http_method_is_redirected_without_reaching_the_view(self):
        client = fresh_client()
        for method in ("post", "put", "patch", "delete", "options"):
            with self.subTest(method=method):
                response = getattr(client, method)("/api/auth/login/")
                self.assertEqual(response.status_code, 301)
                self.assertTrue(response.headers["Location"].startswith("https://"))

    @override_settings(SECURE_SSL_REDIRECT=True)
    def test_https_requests_are_not_redirected(self):
        response = fresh_client().get(URL, secure=True)
        self.assertEqual(response.status_code, 404)
        self.assertNotIn("Location", response.headers)

    def test_nothing_is_redirected_when_the_setting_is_off(self):
        response = fresh_client().get(URL)
        self.assertEqual(response.status_code, 404)
        self.assertNotIn("Location", response.headers)

    # ---- SECURE_PROXY_SSL_HEADER
    @override_settings(SECURE_SSL_REDIRECT=True, SECURE_HSTS_SECONDS=3600, SECURE_PROXY_SSL_HEADER=PROXY_HEADER)
    def test_a_trusted_proxy_header_marks_the_request_as_https(self):
        response = fresh_client().get(URL, HTTP_X_FORWARDED_PROTO="https")
        self.assertEqual(response.status_code, 404)  # no redirect loop
        self.assertEqual(response.headers["Strict-Transport-Security"], "max-age=3600")

    @override_settings(SECURE_SSL_REDIRECT=True, SECURE_PROXY_SSL_HEADER=PROXY_HEADER)
    def test_the_trusted_header_must_equal_https_exactly(self):
        for value in ("http", "HTTPS", "http, https", "", "on", "1"):
            with self.subTest(value=value):
                response = fresh_client().get(URL, HTTP_X_FORWARDED_PROTO=value)
                self.assertEqual(response.status_code, 301)

    @override_settings(SECURE_SSL_REDIRECT=True, SECURE_PROXY_SSL_HEADER=PROXY_HEADER)
    def test_only_the_first_value_of_the_proxy_header_is_used(self):
        # Django reads the first comma-separated value. A client can therefore
        # put "https" first if the proxy appends to the header instead of
        # replacing it, which is why the setting is only for a proxy that
        # overwrites the header on every request.
        self.assertEqual(fresh_client().get(URL, HTTP_X_FORWARDED_PROTO="https, http").status_code, 404)
        self.assertEqual(fresh_client().get(URL, HTTP_X_FORWARDED_PROTO=" https").status_code, 404)

    @override_settings(SECURE_SSL_REDIRECT=True, SECURE_PROXY_SSL_HEADER=PROXY_HEADER)
    def test_a_missing_proxy_header_means_plain_http(self):
        self.assertEqual(fresh_client().get(URL).status_code, 301)

    @override_settings(SECURE_SSL_REDIRECT=True, SECURE_PROXY_SSL_HEADER=PROXY_HEADER)
    def test_other_forwarding_headers_are_not_trusted(self):
        for extra in ({"HTTP_X_FORWARDED_SSL": "on"}, {"HTTP_FORWARDED": "proto=https"},
                      {"HTTP_X_FORWARDED_PROTOCOL": "https"}, {"HTTP_X_URL_SCHEME": "https"}):
            with self.subTest(header=list(extra)):
                self.assertEqual(fresh_client().get(URL, **extra).status_code, 301)

    @override_settings(SECURE_SSL_REDIRECT=True, SECURE_HSTS_SECONDS=3600)
    def test_forwarded_proto_is_ignored_when_no_proxy_header_is_configured(self):
        response = fresh_client().get(URL, HTTP_X_FORWARDED_PROTO="https")
        self.assertEqual(response.status_code, 301)
        self.assertNotIn("Strict-Transport-Security", response.headers)

    @override_settings(SECURE_HSTS_SECONDS=3600)
    def test_a_spoofed_proxy_header_cannot_add_hsts_without_configuration(self):
        response = fresh_client().get(URL, HTTP_X_FORWARDED_PROTO="https")
        self.assertNotIn("Strict-Transport-Security", response.headers)

    # ---- X-Frame-Options, nosniff, Referrer-Policy
    def assert_security_headers(self, response):
        self.assertEqual(response.headers.get("X-Frame-Options"), "DENY")
        self.assertEqual(response.headers.get("X-Content-Type-Options"), "nosniff")
        self.assertEqual(response.headers.get("Referrer-Policy"), "same-origin")

    def test_headers_on_plain_http_responses(self):
        self.assert_security_headers(fresh_client().get(URL))

    def test_headers_on_https_responses(self):
        self.assert_security_headers(fresh_client().get(URL, secure=True))

    @override_settings(SECURE_SSL_REDIRECT=True)
    def test_headers_are_also_on_redirect_responses(self):
        response = fresh_client().get(URL)
        self.assertEqual(response.status_code, 301)
        self.assertEqual(response.headers.get("X-Content-Type-Options"), "nosniff")
        self.assertEqual(response.headers.get("Referrer-Policy"), "same-origin")

    def test_the_admin_site_cannot_be_framed(self):
        response = fresh_client().get("/admin/login/", secure=True)
        self.assertEqual(response.headers.get("X-Frame-Options"), "DENY")


# Real requests through a settings module evaluated with DEBUG=false.
PRODUCTION_REQUESTS = textwrap.dedent("""
    import json, os
    os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings"
    import django
    django.setup()
    from django.conf import settings
    from django.test import Client
    wanted = ("X-Frame-Options", "X-Content-Type-Options", "Referrer-Policy", "Strict-Transport-Security")
    def pick(r):
        return {"status": r.status_code, **{h: r.headers.get(h) for h in wanted}}
    c = Client()
    print(json.dumps({
        "settings": {n: getattr(settings, n, "<unset>") for n in (
            "X_FRAME_OPTIONS", "SECURE_CONTENT_TYPE_NOSNIFF", "SECURE_REFERRER_POLICY",
            "SESSION_COOKIE_SECURE", "CSRF_COOKIE_SECURE")},
        "plain": pick(c.get("/api/does-not-exist/")),
        "https": pick(c.get("/api/does-not-exist/", secure=True)),
        "proxy": pick(c.get("/api/does-not-exist/", HTTP_X_FORWARDED_PROTO="https")),
    }))
""")


def production_requests(**env):
    result = run(PRODUCTION_REQUESTS, **env)
    assert result.returncode == 0, result.stderr[-600:]
    return json.loads(result.stdout.strip().splitlines()[-1])


class ProductionSettingsBlockTests(SimpleTestCase):
    """The DEBUG=false settings block, evaluated for real in a clean interpreter."""

    EXPECTED = {
        "X-Frame-Options": "DENY",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "same-origin",
    }

    def test_production_settings_values(self):
        s = production_requests()["settings"]
        self.assertEqual(s["X_FRAME_OPTIONS"], "DENY")
        self.assertIs(s["SECURE_CONTENT_TYPE_NOSNIFF"], True)
        self.assertEqual(s["SECURE_REFERRER_POLICY"], "same-origin")
        self.assertIs(s["SESSION_COOKIE_SECURE"], True)
        self.assertIs(s["CSRF_COOKIE_SECURE"], True)

    def test_production_sends_the_headers_on_http_and_https(self):
        result = production_requests()
        for name in ("plain", "https"):
            for header, value in self.EXPECTED.items():
                with self.subTest(request=name, header=header):
                    self.assertEqual(result[name][header], value)

    def test_production_default_hsts_only_on_https(self):
        result = production_requests()
        self.assertEqual(result["https"]["Strict-Transport-Security"], "max-age=3600")
        self.assertIsNone(result["plain"]["Strict-Transport-Security"])

    def test_production_default_does_not_trust_a_forwarded_header(self):
        result = production_requests()
        self.assertEqual(result["proxy"]["status"], 404)
        self.assertIsNone(result["proxy"]["Strict-Transport-Security"])

    def test_production_redirect_and_proxy_header_from_the_environment(self):
        result = production_requests(SECURE_SSL_REDIRECT="true", SECURE_PROXY_SSL_HEADER_NAME="X-Forwarded-Proto")
        self.assertEqual(result["plain"]["status"], 301)
        self.assertEqual(result["https"]["status"], 404)
        self.assertEqual(result["proxy"]["status"], 404)
        self.assertEqual(result["proxy"]["Strict-Transport-Security"], "max-age=3600")
        # SecurityMiddleware answers the redirect before XFrameOptionsMiddleware
        # runs, so the (body-less) redirect has no X-Frame-Options; it does
        # carry the other two.
        self.assertEqual(result["plain"]["X-Content-Type-Options"], "nosniff")
        self.assertEqual(result["plain"]["Referrer-Policy"], "same-origin")
        self.assertIsNone(result["plain"]["X-Frame-Options"])
        for header, value in self.EXPECTED.items():  # the real (non-redirect) responses carry all three
            self.assertEqual(result["proxy"][header], value)

    def test_debug_true_does_not_apply_the_production_hsts(self):
        result = production_requests(DEBUG="true", SECURE_SSL_REDIRECT="true")
        self.assertEqual(result["plain"]["status"], 404)
        self.assertIsNone(result["https"]["Strict-Transport-Security"])
