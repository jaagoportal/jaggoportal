"""
Regression tests for JAAGO-013: an unexpected server error (HTTP 500) must be
logged, with a traceback, even when DEBUG is off, and without leaking request
secrets (passwords, tokens, cookies, bodies, query strings).
"""
import io
import logging

from django.conf import settings
from django.core import mail
from django.http import HttpResponse
from django.test import Client, SimpleTestCase, override_settings
from django.urls import path
from rest_framework.views import APIView

SECRET_PASSWORD = "pw-should-never-be-logged-9f3a"
SECRET_TOKEN = "tok-should-never-be-logged-71bd"
SECRET_COOKIE = "cookie-should-never-be-logged-c04e"
SECRET_EMAIL = "private.person@example.invalid"


def boom(request):
    raise RuntimeError("deliberate test failure")


class BoomApiView(APIView):
    authentication_classes = []
    permission_classes = []

    def post(self, request):
        raise ValueError("deliberate api test failure")


def fine(request):
    return HttpResponse("ok")


urlpatterns = [
    path("boom/", boom),
    path("api-boom/", BoomApiView.as_view()),
    path("fine/", fine),
]


class CapturedErrors:
    """Redirect the *configured* django.request handler into a buffer."""

    def __enter__(self):
        handlers = [h for h in logging.getLogger("django.request").handlers if h.get_name() == "jaago_errors"]
        assert len(handlers) == 1, "the jaago_errors handler is not attached to django.request"
        self.handler, self.buffer = handlers[0], io.StringIO()
        self.original = self.handler.stream
        self.handler.stream = self.buffer
        return self

    def __exit__(self, *exc):
        self.handler.stream = self.original

    @property
    def text(self):
        return self.buffer.getvalue()


@override_settings(ROOT_URLCONF="config.tests_logging", DEBUG=False)
class ServerErrorLoggingTests(SimpleTestCase):
    def make_client(self):
        return Client(raise_request_exception=False)

    def test_logging_configuration_is_present_and_not_debug_gated(self):
        cfg = settings.LOGGING
        handler = cfg["handlers"]["jaago_errors"]
        self.assertNotIn("filters", handler)  # not tied to DEBUG
        self.assertEqual(handler["level"], "ERROR")
        self.assertIn("jaago_errors", cfg["loggers"]["django.request"]["handlers"])
        self.assertFalse(cfg["disable_existing_loggers"])

    def test_unexpected_exception_returns_generic_500_and_is_logged_with_traceback(self):
        with CapturedErrors() as logged:
            r = self.make_client().get("/boom/")
        self.assertEqual(r.status_code, 500)
        self.assertNotIn(b"deliberate test failure", r.content)  # DEBUG off: no details to the client
        self.assertIn("ERROR", logged.text)
        self.assertIn("django.request", logged.text)
        self.assertIn("Internal Server Error: /boom/", logged.text)
        self.assertIn("Traceback (most recent call last)", logged.text)
        self.assertIn("RuntimeError: deliberate test failure", logged.text)

    def test_unhandled_exception_in_a_drf_view_is_logged(self):
        with CapturedErrors() as logged:
            r = self.make_client().post("/api-boom/", {"x": "1"})
        self.assertEqual(r.status_code, 500)
        self.assertIn("ValueError: deliberate api test failure", logged.text)
        self.assertIn("Internal Server Error: /api-boom/", logged.text)

    def test_request_secrets_are_not_written_to_the_log(self):
        client = self.make_client()
        client.cookies["sessionid"] = SECRET_COOKIE
        with CapturedErrors() as logged:
            r = client.post(
                f"/api-boom/?token={SECRET_TOKEN}&email={SECRET_EMAIL}",
                {"password": SECRET_PASSWORD, "email": SECRET_EMAIL},
                HTTP_AUTHORIZATION=f"Bearer {SECRET_TOKEN}",
            )
        self.assertEqual(r.status_code, 500)
        self.assertIn("Internal Server Error: /api-boom/", logged.text)  # it WAS logged...
        for secret in (SECRET_PASSWORD, SECRET_TOKEN, SECRET_COOKIE, SECRET_EMAIL):
            self.assertNotIn(secret, logged.text)  # ...but without any of the secrets
        self.assertNotIn("?token", logged.text)  # no query string
        self.assertNotIn(settings.SECRET_KEY, logged.text)

    def test_successful_and_client_error_requests_are_not_logged_as_errors(self):
        with CapturedErrors() as logged:
            self.assertEqual(self.make_client().get("/fine/").status_code, 200)
            self.assertEqual(self.make_client().get("/does-not-exist/").status_code, 404)
        self.assertEqual(logged.text, "")

    def test_error_logging_does_not_send_email_without_admins(self):
        with override_settings(ADMINS=[]), CapturedErrors():
            self.make_client().get("/boom/")
        self.assertEqual(mail.outbox, [])

    def test_django_default_mail_admins_behaviour_is_preserved(self):
        handlers = {h.get_name(): h for h in logging.getLogger("django.request").handlers}
        self.assertIn("mail_admins", handlers)
        self.assertEqual(handlers["mail_admins"].level, logging.ERROR)
        self.assertTrue(any(f.__class__.__name__ == "RequireDebugFalse" for f in handlers["mail_admins"].filters))

    def test_existing_loggers_are_not_disabled(self):
        for name in ("jaago.security.admin_login", "django.security", "django.server", "accounts.views"):
            with self.subTest(logger=name):
                self.assertFalse(logging.getLogger(name).disabled)
        with self.assertLogs("jaago.security.admin_login", level="WARNING") as cm:
            logging.getLogger("jaago.security.admin_login").warning("still works")
        self.assertEqual(len(cm.output), 1)

    @override_settings(DEBUG=True)
    def test_errors_are_also_logged_when_debug_is_on(self):
        with CapturedErrors() as logged:
            self.make_client().get("/boom/")
        self.assertIn("RuntimeError: deliberate test failure", logged.text)
