"""
Regression tests for JAAGO-018: the API has no refresh endpoint, so no login
flow may issue a refresh token. Access tokens, their 30-minute lifetime,
permissions and inactive-user handling are unchanged.

No token values are printed or asserted on literally.
"""
import secrets

import jwt
from django.conf import settings
from django.contrib.auth.models import User
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APIClient, APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from accounts.models import UserProfile
from courses.models import Course, Subject
from teachers.models import Teacher


def payload(token):
    # Signature already proven by the API call; only the claims are read here.
    return jwt.decode(token, options={"verify_signature": False})


class NoRefreshTokenTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.password = secrets.token_urlsafe(14)
        self.admin = User.objects.create_user("nr_admin", "nr_admin@example.invalid", self.password)
        UserProfile.objects.create(user=self.admin, role="ADMIN1", is_active=True)
        vol = User.objects.create_user("nr_vol@example.invalid", "nr_vol@example.invalid", self.password)
        UserProfile.objects.create(user=vol, role="TEACHER_VOLUNTEER", is_active=True)
        self.volunteer = Teacher.objects.create(
            auth_user=vol, user_id="NRV001", name="NR Vol", course=Course.objects.create(name="C"),
            joining_year=2026, subject=Subject.objects.create(name="S"), email=vol.email,
            whatsapp_number="0", free_days=["Monday"], password="")

    def login_admin(self):
        cache.clear()
        return APIClient().post("/api/auth/login/", {"username": "nr_admin", "password": self.password}, format="json")

    def login_volunteer(self):
        cache.clear()
        return APIClient().post("/api/teachers/login/", {"user_id": "NRV001", "password": self.password}, format="json")

    # ---- the three token-issuing flows
    def test_normal_login_returns_access_but_no_refresh(self):
        r = self.login_admin()
        self.assertEqual(r.status_code, 200, r.content[:200])
        tokens = r.json()["tokens"]
        self.assertEqual(set(tokens), {"access"})
        self.assertTrue(tokens["access"])

    def test_volunteer_login_returns_access_but_no_refresh(self):
        r = self.login_volunteer()
        self.assertEqual(r.status_code, 200, r.content[:200])
        body = r.json()
        self.assertTrue(body["access"])
        self.assertNotIn("refresh", body)
        self.assertNotIn("tokens", body)

    @override_settings(DEMO_MODE=True)
    def test_demo_login_returns_access_but_no_refresh_for_every_role(self):
        for role in ("ADMIN1", "ADMIN2", "VOLUNTEER"):
            with self.subTest(role=role):
                cache.clear()
                r = APIClient().post("/api/auth/demo-login/", {"role": role}, format="json")
                self.assertEqual(r.status_code, 200, r.content[:200])
                body = r.json()
                if role == "VOLUNTEER":
                    self.assertTrue(body["access"])
                    self.assertNotIn("refresh", body)
                else:
                    self.assertEqual(set(body["tokens"]), {"access"})

    def test_no_refresh_token_text_anywhere_in_login_responses(self):
        for response in (self.login_admin(), self.login_volunteer()):
            self.assertNotIn(b"refresh", response.content.lower())

    # ---- access tokens still work, unchanged
    def test_issued_access_tokens_authenticate_requests(self):
        for response, token in ((self.login_admin(), None), (self.login_volunteer(), None)):
            body = response.json()
            access = body["tokens"]["access"] if "tokens" in body else body["access"]
            client = APIClient()
            client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
            self.assertEqual(client.get("/api/auth/me/").status_code, 200)

    def test_access_token_claims_and_lifetime_are_unchanged(self):
        access = self.login_admin().json()["tokens"]["access"]
        claims = payload(access)
        self.assertEqual(claims["token_type"], "access")
        self.assertEqual(claims["exp"] - claims["iat"], 30 * 60)
        self.assertEqual(claims["user_id"], str(self.admin.pk))
        self.assertEqual(settings.SIMPLE_JWT["ACCESS_TOKEN_LIFETIME"].total_seconds(), 30 * 60)

    def test_a_refresh_token_still_cannot_be_used_as_access(self):
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {RefreshToken.for_user(self.admin)}")
        self.assertEqual(client.get("/api/auth/me/").status_code, 401)

    # ---- authorization and inactive-user checks still work
    def test_inactive_users_get_no_tokens_and_old_tokens_stop_working(self):
        access = self.login_admin().json()["tokens"]["access"]
        self.admin.is_active = False
        self.admin.save(update_fields=["is_active"])
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        self.assertEqual(client.get("/api/auth/me/").status_code, 401)
        r = self.login_admin()
        self.assertIn(r.status_code, (401, 403))
        self.assertNotIn(b"tokens", r.content)

    def test_wrong_password_and_missing_token_are_still_rejected(self):
        cache.clear()
        bad = APIClient().post("/api/auth/login/", {"username": "nr_admin", "password": "wrong-password-1"}, format="json")
        self.assertEqual(bad.status_code, 401)
        self.assertNotIn(b"tokens", bad.content)
        self.assertEqual(APIClient().get("/api/auth/me/").status_code, 401)

    def test_roles_still_limit_access(self):
        access = self.login_volunteer().json()["access"]
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        self.assertEqual(client.get("/api/admin2/dashboard/").status_code, 403)

    # ---- configuration matches the design
    def test_no_refresh_endpoint_and_no_blacklist_app(self):
        for path in ("/api/auth/token/refresh/", "/api/token/refresh/", "/api/auth/refresh/"):
            self.assertEqual(APIClient().post(path, {}).status_code, 404)
        self.assertNotIn("rest_framework_simplejwt.token_blacklist", settings.INSTALLED_APPS)

    def test_inert_refresh_settings_were_removed(self):
        for key in ("ROTATE_REFRESH_TOKENS", "BLACKLIST_AFTER_ROTATION", "REFRESH_TOKEN_LIFETIME"):
            self.assertNotIn(key, settings.SIMPLE_JWT, key)
