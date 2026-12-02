"""T-AUTH-02/03/04/07: token handling, removed volunteers, refresh flow."""
import base64
import json
from datetime import timedelta

from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

from .fixtures import PW, JaagoFixture, bearer

PROTECTED = [
    ("get", "/api/auth/me/"),
    ("get", "/api/attendance/summary/"),
    ("get", "/api/admin2/dashboard/"),
    ("get", "/api/teachers/dashboard/"),
    ("get", "/api/students/xp/leaderboard/"),
]


def b64(obj):
    return base64.urlsafe_b64encode(json.dumps(obj).encode()).rstrip(b"=").decode()


class TokenValidationTests(JaagoFixture):
    def assert_all_401(self, header):
        client = APIClient()
        if header:
            client.credentials(HTTP_AUTHORIZATION=header)
        for method, path in PROTECTED:
            with self.subTest(path=path, header=(header or "")[:16]):
                self.assertEqual(getattr(client, method)(path).status_code, 401)

    def test_no_token(self):
        self.assert_all_401(None)

    def test_garbage_token(self):
        self.assert_all_401("Bearer not.a.jwt")

    def test_wrong_scheme(self):
        token = str(AccessToken.for_user(self.admin2))
        self.assert_all_401(f"Token {token}")

    def test_tampered_signature(self):
        token = str(AccessToken.for_user(self.admin2))
        head, body, sig = token.split(".")
        flipped = sig[:-2] + ("AA" if sig[-2:] != "AA" else "BB")
        self.assert_all_401(f"Bearer {head}.{body}.{flipped}")

    def test_tampered_payload_user_id(self):
        token = str(AccessToken.for_user(self.vol_a.auth_user))
        head, body, sig = token.split(".")
        payload = json.loads(base64.urlsafe_b64decode(body + "=="))
        payload["user_id"] = str(self.admin2.id)
        self.assert_all_401(f"Bearer {head}.{b64(payload)}.{sig}")

    def test_alg_none(self):
        token = AccessToken.for_user(self.admin2)
        payload = dict(token.payload)
        self.assert_all_401(f"Bearer {b64({'alg': 'none', 'typ': 'JWT'})}.{b64(payload)}.")

    def test_expired_token(self):
        token = AccessToken.for_user(self.admin2)
        token.set_exp(lifetime=-timedelta(minutes=1))
        self.assert_all_401(f"Bearer {token}")

    def test_refresh_token_cannot_be_used_as_access(self):
        self.assert_all_401(f"Bearer {RefreshToken.for_user(self.admin2)}")


class RemovedVolunteerTests(JaagoFixture):
    def test_token_issued_before_removal_is_rejected(self):
        client = self.as_user(self.vol_a.auth_user)
        self.assertEqual(client.get("/api/teachers/dashboard/").status_code, 200)
        removed = self.as_user(self.admin2).post(
            f"/api/admin2/volunteers/{self.vol_a.id}/remove/", {"reason": "audit"}, format="json")
        self.assertEqual(removed.status_code, 200, removed.content)
        self.assertEqual(client.get("/api/teachers/dashboard/").status_code, 401)

    def test_removed_volunteer_cannot_login_with_volunteer_id(self):
        r = APIClient().post("/api/teachers/login/", {"user_id": "AUDC001", "password": PW}, format="json")
        self.assertEqual(r.status_code, 403)
        self.assertNotIn("access", r.json())

    def test_removed_volunteer_cannot_login_with_common_login(self):
        r = APIClient().post("/api/auth/login/",
                             {"username": "audc001@example.test", "password": PW}, format="json")
        self.assertIn(r.status_code, (401, 403))
        self.assertNotIn("tokens", r.json())


class RefreshFlowTests(JaagoFixture):
    def test_no_refresh_endpoint_is_routed(self):
        for path in ("/api/auth/token/refresh/", "/api/token/refresh/", "/api/auth/refresh/"):
            with self.subTest(path=path):
                self.assertEqual(APIClient().post(path, {}).status_code, 404)

    def test_volunteer_wrong_password_is_generic(self):
        bad_pw = APIClient().post("/api/teachers/login/", {"user_id": "AUDA001", "password": "wrong-pass-1"}, format="json")
        bad_id = APIClient().post("/api/teachers/login/", {"user_id": "NOPE999", "password": "wrong-pass-1"}, format="json")
        self.assertEqual(bad_pw.status_code, bad_id.status_code)
        self.assertEqual(bad_pw.json(), bad_id.json())

    def test_removed_status_revealed_without_password(self):
        """Removed-status check runs before the password check (information leak)."""
        r = APIClient().post("/api/teachers/login/", {"user_id": "AUDC001", "password": "wrong-pass-1"}, format="json")
        self.assertEqual(r.status_code, 401, "removed status should not be revealed for a wrong password")
