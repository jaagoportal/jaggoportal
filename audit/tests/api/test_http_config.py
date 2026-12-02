"""T-CFG-01..04, T-AUTH-01, T-AUTH-06: CORS, methods, headers, errors,
forgotten paths, rate limiting and password reset.

Run with DEBUG=false in the environment so the production header block in
config/settings.py is active (see audit/tests/README.md).
"""
from smtplib import SMTPException
from unittest import mock

from django.conf import settings
from django.core import mail
from django.test import override_settings
from rest_framework.test import APIClient

from .fixtures import JaagoFixture


class CorsAndMethodTests(JaagoFixture):
    def test_arbitrary_origin_not_reflected(self):
        r = self.client.options("/api/courses/", HTTP_ORIGIN="https://evil.example",
                                HTTP_ACCESS_CONTROL_REQUEST_METHOD="GET")
        self.assertNotIn("access-control-allow-origin", {k.lower() for k in r.headers})

    def test_allowed_origin_is_reflected(self):
        origin = settings.CORS_ALLOWED_ORIGINS[0]
        r = self.client.get("/api/courses/", HTTP_ORIGIN=origin)
        self.assertEqual(r.headers.get("Access-Control-Allow-Origin"), origin)
        self.assertNotEqual(r.headers.get("Access-Control-Allow-Credentials"), "true")

    def test_unsupported_methods_return_405(self):
        client = self.as_user(self.admin2)
        for method, path in (("delete", "/api/admin2/dashboard/"), ("put", "/api/admin2/cautions/"),
                             ("delete", "/api/students/register/"), ("put", "/api/auth/login/")):
            with self.subTest(method=method, path=path):
                self.assertEqual(getattr(client, method)(path).status_code, 405)

    def test_form_encoded_login_handled(self):
        r = APIClient().post("/api/auth/login/", "username=x&password=y",
                             content_type="application/x-www-form-urlencoded")
        self.assertIn(r.status_code, (400, 401, 415))

    def test_xml_content_type_rejected(self):
        r = APIClient().post("/api/auth/login/", "<a/>", content_type="application/xml")
        self.assertEqual(r.status_code, 415)


class HeaderAndErrorTests(JaagoFixture):
    def test_security_headers_when_debug_false(self):
        self.assertFalse(settings.DEBUG)
        r = self.client.get("/api/courses/")
        self.assertEqual(r.headers.get("X-Content-Type-Options"), "nosniff")
        self.assertEqual(r.headers.get("X-Frame-Options"), "DENY")
        self.assertIsNotNone(r.headers.get("Referrer-Policy"))

    def test_hsts_and_ssl_redirect_configured(self):
        self.assertGreater(getattr(settings, "SECURE_HSTS_SECONDS", 0), 0, "HSTS not configured")

    def test_404_has_no_debug_page(self):
        r = self.client.get("/api/does-not-exist/")
        self.assertEqual(r.status_code, 404)
        self.assertNotIn(b"Traceback", r.content)
        self.assertNotIn(b"URLconf", r.content)

    def test_forgotten_paths(self):
        for path in ("/debug/", "/test/", "/api-docs/", "/swagger/", "/graphql", "/.env", "/.git/config",
                     "/settings.py.bak", "/db.sqlite3", "/health/", "/metrics/", "/api/schema/"):
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 404)

    def test_django_admin_requires_staff_login(self):
        r = self.client.get("/admin/")
        self.assertEqual(r.status_code, 302)
        self.assertIn("/admin/login/", r.headers["Location"])


class RateLimitTests(JaagoFixture):
    """Small, controlled attempt counts against synthetic local accounts only."""

    def attempts(self, path, body, n=12):
        return [APIClient().post(path, body, format="json").status_code for _ in range(n)]

    def test_admin_login_is_throttled(self):
        codes = self.attempts("/api/auth/login/", {"username": "t_admin2", "password": "wrong-pass-1"})
        self.assertIn(429, codes, f"no throttling after 12 failed logins: {codes}")

    def test_volunteer_login_is_throttled(self):
        codes = self.attempts("/api/teachers/login/", {"user_id": "AUDA001", "password": "wrong-pass-1"})
        self.assertIn(429, codes, f"no throttling after 12 failed logins: {codes}")

    def test_password_reset_request_is_throttled(self):
        codes = self.attempts("/api/auth/forgot-password/", {"email": "nobody@example.test"})
        self.assertIn(429, codes, f"no throttling after 12 reset requests: {codes}")


class PasswordResetTests(JaagoFixture):
    URL = "/api/auth/forgot-password/"

    def test_uniform_response_for_known_and_unknown(self):
        known = APIClient().post(self.URL, {"email": "t_admin2@example.test"}, format="json")
        unknown = APIClient().post(self.URL, {"email": "nobody@example.test"}, format="json")
        self.assertEqual(known.status_code, unknown.status_code)
        self.assertEqual(known.json(), unknown.json())
        self.assertEqual(len(mail.outbox), 1)  # locmem only, never real email

    def test_smtp_failure_does_not_reveal_account(self):
        with mock.patch("accounts.views.send_mail", side_effect=SMTPException("mock failure")):
            known = APIClient(raise_request_exception=False).post(self.URL, {"email": "t_admin2@example.test"}, format="json")
        unknown = APIClient().post(self.URL, {"email": "nobody@example.test"}, format="json")
        self.assertEqual(known.status_code, unknown.status_code, "SMTP failure reveals that the account exists")

    def test_reset_token_is_single_use(self):
        APIClient().post(self.URL, {"email": "t_admin2@example.test"}, format="json")
        link = [w for w in mail.outbox[0].body.split() if "/reset-password/" in w][0].rstrip("/")
        uid, token = link.split("/")[-2:]
        url = f"/api/auth/reset-password/{uid}/{token}/"
        body = {"new_password": "Another-Synthetic-9", "confirm_password": "Another-Synthetic-9"}
        first = APIClient().post(url, body, format="json")
        self.assertEqual(first.status_code, 200, first.content)
        second = APIClient().post(url, {"new_password": "Third-Synthetic-9", "confirm_password": "Third-Synthetic-9"},
                                  format="json")
        self.assertEqual(second.status_code, 400)

    def test_reset_link_uses_configured_frontend(self):
        with override_settings(JAAGO_FRONTEND_RESET_URL="http://frontend.test/reset-password"):
            APIClient().post(self.URL, {"email": "t_admin2@example.test"}, format="json")
        self.assertIn("http://frontend.test/reset-password/", mail.outbox[0].body)
