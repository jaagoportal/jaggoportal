"""T-CON-01: response shapes that frontend/src/services/api.js and pages rely on.

Fields checked come from loginVolunteer/loginWithUsername/loginDemo in api.js
and the Admin 2 / Admin 1 pages exercised in the local crawl.
"""
from django.test import override_settings
from rest_framework.test import APIClient

from .fixtures import PW, JaagoFixture


class LoginContractTests(JaagoFixture):
    def test_common_login_shape(self):
        r = APIClient().post("/api/auth/login/", {"username": "t_admin2", "password": PW}, format="json")
        self.assertEqual(r.status_code, 200)
        body = r.json()
        self.assertIn("access", body["tokens"])
        self.assertNotIn("refresh", body["tokens"])  # JAAGO-018: access token only
        self.assertEqual(body["profile"]["role"], "ADMIN2")
        self.assertIn("username", body["user"])

    def test_volunteer_login_shape(self):
        r = APIClient().post("/api/teachers/login/", {"user_id": "AUDA001", "password": PW}, format="json")
        self.assertEqual(r.status_code, 200)
        body = r.json()
        for key in ("access", "role", "user_id", "name"):
            self.assertIn(key, body)
        self.assertNotIn("refresh", body)  # JAAGO-018: access token only
        self.assertEqual(body["role"], "TEACHER_VOLUNTEER")

    @override_settings(DEMO_MODE=True)
    def test_demo_login_shapes(self):
        admin = APIClient().post("/api/auth/demo-login/", {"role": "ADMIN1"}, format="json").json()
        self.assertTrue(admin.get("tokens", {}).get("access") or admin.get("access"))
        vol = APIClient().post("/api/auth/demo-login/", {"role": "VOLUNTEER"}, format="json").json()
        self.assertTrue(vol.get("access") or vol.get("tokens", {}).get("access"))

    def test_error_format_is_json(self):
        r = APIClient().post("/api/auth/login/", {"username": "t_admin2", "password": "wrong-pass-1"}, format="json")
        self.assertEqual(r.status_code, 401)
        self.assertIn("detail", r.json())


class AdminPageContractTests(JaagoFixture):
    def test_admin2_lists_are_arrays_or_objects(self):
        client = self.as_user(self.admin2)
        for path in ("/api/admin2/dashboard/", "/api/admin2/students/total/", "/api/admin2/volunteers/",
                     "/api/admin2/cautions/", "/api/admin2/access-requests/", "/api/admin2/assignments/history/"):
            with self.subTest(path=path):
                r = client.get(path)
                self.assertEqual(r.status_code, 200)
                self.assertIsInstance(r.json(), (list, dict))

    def test_admin1_lists(self):
        client = self.as_user(self.admin1)
        for path in ("/api/attendance/session/current/", "/api/attendance/students/",
                     "/api/attendance/summary/", "/api/attendance/history/"):
            with self.subTest(path=path):
                self.assertEqual(client.get(path).status_code, 200)
