"""
Regression tests for JAAGO-030: password-reset links are valid for one hour
(PASSWORD_RESET_TIMEOUT = 3600), enforced server-side by the confirm endpoint.
The clock is controlled by patching the token generator's ``_now``; nothing
waits in real time.
"""
from datetime import datetime, timedelta
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth.models import User
from django.contrib.auth.tokens import PasswordResetTokenGenerator, default_token_generator
from django.core.cache import cache
from django.utils.encoding import force_bytes
from django.utils.http import int_to_base36, urlsafe_base64_encode
from rest_framework.test import APITestCase

from .models import UserProfile

START = datetime(2026, 12, 7, 12, 0, 0)
OLD_PASSWORD = "OldPassword123!"
NEW_PASSWORD = "BrandNewPassw0rd!x"


class PasswordResetExpiryTests(APITestCase):
    def setUp(self):
        cache.clear()  # reset endpoints are rate limited
        self.user = self.make_user("reset_user")
        self.other = self.make_user("other_user")
        self.now = START
        patcher = patch.object(PasswordResetTokenGenerator, "_now", lambda gen: self.now)
        patcher.start()
        self.addCleanup(patcher.stop)

    @staticmethod
    def make_user(name):
        user = User.objects.create_user(name, f"{name}@example.invalid", OLD_PASSWORD)
        UserProfile.objects.create(user=user, role="ADMIN1", is_active=True)
        return user

    def uid(self, user=None):
        return urlsafe_base64_encode(force_bytes((user or self.user).pk))

    def issue(self, user=None):
        return default_token_generator.make_token(user or self.user)

    def confirm(self, token, uid=None, password=NEW_PASSWORD):
        cache.clear()
        return self.client.post(
            f"/api/auth/reset-password/{uid or self.uid()}/{token}/",
            {"new_password": password, "confirm_password": password},
            format="json",
        )

    def age(self, **delta):
        self.now = START + timedelta(**delta)

    def assert_rejected(self, response, user=None):
        self.assertEqual(response.status_code, 400, response.content)
        self.assertEqual(response.json(), {"detail": "Invalid or expired password reset link."})
        self.assertTrue((user or self.user).__class__.objects.get(pk=(user or self.user).pk)
                        .check_password(OLD_PASSWORD))

    # ---- configuration
    def test_timeout_is_one_hour(self):
        self.assertEqual(settings.PASSWORD_RESET_TIMEOUT, 3600)

    # ---- expiry boundaries through the endpoint
    def test_fresh_token_resets_the_password(self):
        token = self.issue()
        r = self.confirm(token)
        self.assertEqual(r.status_code, 200, r.content)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(NEW_PASSWORD))

    def test_token_aged_59_minutes_is_accepted(self):
        token = self.issue()
        self.age(minutes=59)
        self.assertEqual(self.confirm(token).status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(NEW_PASSWORD))

    def test_token_at_exactly_one_hour_is_still_accepted(self):
        token = self.issue()
        self.age(hours=1)
        self.assertEqual(self.confirm(token, password=NEW_PASSWORD).status_code, 200)

    def test_token_aged_one_hour_and_one_second_is_rejected(self):
        token = self.issue()
        self.age(hours=1, seconds=1)
        self.assert_rejected(self.confirm(token))

    def test_token_aged_two_days_is_rejected(self):
        token = self.issue()
        self.age(days=2)
        self.assert_rejected(self.confirm(token))

    def test_token_aged_three_days_and_one_second_is_rejected(self):
        token = self.issue()
        self.age(days=3, seconds=1)
        self.assert_rejected(self.confirm(token))

    def test_previously_issued_three_day_style_link_older_than_an_hour_is_rejected(self):
        # A link issued under the old three-day rule, now 30 hours old: it was
        # valid then, but the limit is checked when the link is used.
        token = self.issue()
        self.age(hours=30)
        self.assert_rejected(self.confirm(token))

    # ---- invalid tokens and uids
    def test_malformed_tokens_are_rejected(self):
        for token in ("garbage", "no-dash-here-x", "abc-", "-abc", "zzzz-zzzz", "a" * 200, "1-2-3"):
            with self.subTest(token=token):
                self.assert_rejected(self.confirm(token))

    def test_invalid_uid_is_rejected(self):
        token = self.issue()
        for uid in ("!!!", "", "AAAA", urlsafe_base64_encode(b"999999"), urlsafe_base64_encode(b"abc")):
            if not uid:
                continue
            with self.subTest(uid=uid):
                self.assert_rejected(self.confirm(token, uid=uid))

    def test_tampered_signature_is_rejected(self):
        token = self.issue()
        stamp, signature = token.split("-")
        flipped = ("0" if signature[0] != "0" else "1") + signature[1:]
        self.assert_rejected(self.confirm(f"{stamp}-{flipped}"))

    def test_tampered_timestamp_cannot_extend_an_expired_token(self):
        token = self.issue()
        self.age(days=2)
        _, signature = token.split("-")
        fresh_stamp = int_to_base36(default_token_generator._num_seconds(self.now))
        self.assert_rejected(self.confirm(f"{fresh_stamp}-{signature}"))

    def test_token_for_a_different_user_is_rejected(self):
        token = self.issue(self.other)
        self.assert_rejected(self.confirm(token, uid=self.uid(self.user)))
        self.other.refresh_from_db()
        self.assertTrue(self.other.check_password(OLD_PASSWORD))

    # ---- single use
    def test_token_cannot_be_reused_after_a_successful_reset(self):
        token = self.issue()
        self.assertEqual(self.confirm(token).status_code, 200)
        self.age(minutes=1)
        second = self.confirm(token, password="AnotherNewPassw0rd!y")
        self.assertEqual(second.status_code, 400)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(NEW_PASSWORD))

    # ---- full flow still works end to end
    def test_link_from_the_forgot_password_email_expires_after_an_hour(self):
        from django.core import mail
        cache.clear()
        self.client.post("/api/auth/forgot-password/", {"email": self.user.email}, format="json")
        self.assertEqual(len(mail.outbox), 1)
        parts = [l for l in mail.outbox[0].body.splitlines() if "/reset-password/" in l][0].rstrip("/").split("/")
        uid, token = parts[-2], parts[-1]
        self.age(hours=1, seconds=1)
        self.assert_rejected(self.confirm(token, uid=uid))
