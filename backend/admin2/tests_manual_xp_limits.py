"""
Regression tests for JAAGO-017: POST /api/admin2/xp/adjust/ must bound a single
manual XP adjustment. The project owner chose +/-1000 (the audit's suggested
range) for both directions; zero stays invalid. Anything outside that, and any
non-integer value, must be a clean 400, never a stored row or a 500.
"""
import secrets

from django.contrib.auth.models import User
from rest_framework.test import APIClient, APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from accounts.models import UserProfile
from courses.models import Course, Subject
from teachers.models import Teacher

from .models import VolunteerXPTransaction
from .serializers import MAX_MANUAL_XP_ADJUSTMENT
from .services import get_volunteer_xp

URL = "/api/admin2/xp/adjust/"
LIMIT = 1000


class ManualXPLimitTests(APITestCase):
    def setUp(self):
        pw = secrets.token_urlsafe(12)
        self.admin2 = self.user("xp_admin2", "ADMIN2", pw)
        self.admin1 = self.user("xp_admin1", "ADMIN1", pw)
        course, subject = Course.objects.create(name="XP Course"), Subject.objects.create(name="XP Subject")
        vol_user = self.user("xp_vol@example.invalid", "TEACHER_VOLUNTEER", pw)
        self.volunteer = Teacher.objects.create(
            auth_user=vol_user, user_id="XPV001", name="XP Vol", course=course, joining_year=2026,
            subject=subject, email=vol_user.email, whatsapp_number="0", free_days=["Monday"], password="")

    @staticmethod
    def user(name, role, pw):
        u = User.objects.create_user(name, f"{name}@example.invalid" if "@" not in name else name, pw)
        UserProfile.objects.create(user=u, role=role, is_active=True)
        return u

    def client_for(self, user):
        client = APIClient(raise_request_exception=False)
        if user is not None:
            client.credentials(HTTP_AUTHORIZATION=f"Bearer {RefreshToken.for_user(user).access_token}")
        return client

    def adjust(self, points, user=None, **extra):
        body = {"volunteer": self.volunteer.id, "reason": "unit test"}
        if points is not ...:
            body["points"] = points
        body.update(extra)
        return self.client_for(user or self.admin2).post(URL, body, format="json")

    def stored(self):
        return VolunteerXPTransaction.objects.count()

    # ---- the agreed limit
    def test_the_limit_is_the_agreed_value(self):
        self.assertEqual(MAX_MANUAL_XP_ADJUSTMENT, LIMIT)

    def test_boundary_values_are_accepted(self):
        for points, source in ((LIMIT, "ADMIN_INCREASE"), (-LIMIT, "ADMIN_DECREASE"), (1, "ADMIN_INCREASE"),
                               (-1, "ADMIN_DECREASE"), (LIMIT - 1, "ADMIN_INCREASE"), (-(LIMIT - 1), "ADMIN_DECREASE")):
            with self.subTest(points=points):
                r = self.adjust(points)
                self.assertEqual(r.status_code, 201, r.content)
                self.assertEqual(r.json()["transaction"]["points"], points)
                self.assertEqual(r.json()["transaction"]["source"], source)
                self.assertEqual(r.json()["current_xp"], get_volunteer_xp(self.volunteer))

    def test_values_just_beyond_the_limit_are_rejected_and_not_stored(self):
        for points in (LIMIT + 1, -LIMIT - 1):
            with self.subTest(points=points):
                r = self.adjust(points)
                self.assertEqual(r.status_code, 400)
                self.assertIn("points", r.json())
        self.assertEqual(self.stored(), 0)
        self.assertEqual(get_volunteer_xp(self.volunteer), 0)

    def test_error_message_names_the_limit(self):
        for points in (LIMIT + 1, -LIMIT - 1):
            message = " ".join(self.adjust(points).json()["points"])
            self.assertIn("1000", message)

    def test_huge_values_are_a_clean_400_not_a_stored_row_or_a_500(self):
        for points in (10**6, 2**31 - 1, 2**31, 10**12, -(10**12), 2**63, -(2**63), 10**30, -(10**30), "9" * 40):
            with self.subTest(points=points):
                r = self.adjust(points)
                self.assertEqual(r.status_code, 400, r.content[:200])
                self.assertIn("points", r.json())
        self.assertEqual(self.stored(), 0)

    def test_absurdly_long_numeric_string_is_rejected(self):
        self.assertEqual(self.adjust("9" * 5000).status_code, 400)
        self.assertEqual(self.stored(), 0)

    def test_numeric_strings_follow_the_same_limit(self):
        self.assertEqual(self.adjust("500").status_code, 201)
        self.assertEqual(self.adjust("1001").status_code, 400)
        self.assertEqual(self.adjust("-1001").status_code, 400)

    # ---- invalid values stay invalid
    def test_zero_decimal_and_malformed_values_are_rejected(self):
        for points in (0, 5.5, "5.5", "abc", "", None, True, False, [1], {"a": 1}, "NaN", "Infinity", "1e3", ...):
            with self.subTest(points=repr(points)):
                r = self.adjust(points)
                self.assertEqual(r.status_code, 400, r.content[:200])
                self.assertIn("points", r.json())
        self.assertEqual(self.stored(), 0)

    def test_zero_keeps_its_specific_message(self):
        self.assertEqual(self.adjust(0).json(), {"points": ["XP adjustment cannot be zero."]})

    def test_reason_and_volunteer_are_still_required(self):
        client = self.client_for(self.admin2)
        self.assertEqual(client.post(URL, {"volunteer": self.volunteer.id, "points": 5}, format="json").status_code, 400)
        self.assertEqual(client.post(URL, {"volunteer": self.volunteer.id, "points": 5, "reason": ""}, format="json").status_code, 400)
        self.assertEqual(client.post(URL, {"points": 5, "reason": "x"}, format="json").status_code, 400)
        self.assertEqual(client.post(URL, {"volunteer": 999999, "points": 5, "reason": "x"}, format="json").status_code, 400)
        self.assertEqual(self.stored(), 0)

    def test_malformed_json_body_is_a_400(self):
        r = self.client_for(self.admin2).post(URL, data="{bad json", content_type="application/json")
        self.assertEqual(r.status_code, 400)

    # ---- existing behaviour is preserved
    def test_response_shape_and_totals_are_unchanged(self):
        r = self.adjust(250)
        self.assertEqual(r.status_code, 201)
        body = r.json()
        self.assertEqual(body["message"], "XP updated successfully.")
        self.assertEqual(body["current_xp"], 250)
        self.assertEqual(set(body["transaction"]), {
            "id", "volunteer", "volunteer_name", "volunteer_subject", "points", "source", "reason",
            "attendance", "created_by", "created_at"})
        self.assertEqual(self.adjust(-100).json()["current_xp"], 150)

    def test_the_limit_applies_to_each_adjustment_not_to_the_total(self):
        for _ in range(3):
            self.assertEqual(self.adjust(LIMIT).status_code, 201)
        self.assertEqual(get_volunteer_xp(self.volunteer), 3 * LIMIT)

    def test_only_admin2_may_adjust_xp(self):
        for user, expected in ((self.admin1, 403), (self.volunteer.auth_user, 403), (None, 401)):
            with self.subTest(user=getattr(user, "username", "anonymous")):
                client = self.client_for(user)
                self.assertEqual(client.post(URL, {"volunteer": self.volunteer.id, "points": 5, "reason": "x"},
                                             format="json").status_code, expected)
        self.assertEqual(self.stored(), 0)
