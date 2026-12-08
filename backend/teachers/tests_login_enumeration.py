"""
Regression tests for JAAGO-016: POST /api/teachers/login/ must not reveal,
before the password is checked, whether a volunteer ID exists or has been
removed. A wrong password gets one generic 401 for every kind of account; the
"removed" answer (which drives the Request Access flow) is only given to someone
who proved they know the password.

Every account is created in the test database with a random password.
"""
import secrets
from unittest import mock

from django.contrib.auth.hashers import make_password
from django.contrib.auth.models import User
from django.core.cache import cache
from rest_framework.test import APIClient, APITestCase

from accounts.models import UserProfile
from admin2.models import VolunteerAccountStatus
from courses.models import Course, Subject

from .models import Teacher

URL = "/api/teachers/login/"
GENERIC = {"error": "Invalid Teacher User ID or password."}
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


class VolunteerLoginEnumerationTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.password = secrets.token_urlsafe(14)
        self.course = Course.objects.create(name="Enum Course")
        self.subject = Subject.objects.create(name="Enum Subject")
        self.active = self.make("ENA001", "ACTIVE")
        self.removed = self.make("ENR001", "REMOVED", user_active=False)
        self.removed_but_active_user = self.make("ENR002", "REMOVED", user_active=True)
        self.inactive = self.make("ENI001", "ACTIVE", user_active=False)
        self.removed_legacy = self.make("ENL001", "REMOVED", legacy=True)

    def make(self, code, account_status, user_active=True, legacy=False):
        email = f"{code.lower()}@example.invalid"
        user = None
        if not legacy:
            user = User.objects.create_user(username=email, email=email, password=self.password, first_name=code)
            UserProfile.objects.create(user=user, role="TEACHER_VOLUNTEER", is_active=True)
            if not user_active:
                user.is_active = False
                user.save(update_fields=["is_active"])
        teacher = Teacher.objects.create(
            auth_user=user, user_id=code, name=code, course=self.course, joining_year=2026,
            subject=self.subject, email=email, whatsapp_number="0000000000", free_days=DAYS,
            password=make_password(self.password) if legacy else "",
        )
        VolunteerAccountStatus.objects.update_or_create(volunteer=teacher, defaults={"status": account_status})
        return teacher

    def login(self, user_id, password=None):
        cache.clear()  # the login throttle is not what is under test here
        return APIClient().post(URL, {"user_id": user_id, "password": password or "wrong-" + secrets.token_hex(4)}, format="json")

    # ---- wrong password: one identical answer for every kind of account
    def test_wrong_password_answers_are_identical_for_every_account_kind(self):
        answers = {
            code: self.login(code) for code in
            ("ENA001", "ENR001", "ENR002", "ENI001", "ENL001", "NOSUCH99")
        }
        for code, r in answers.items():
            with self.subTest(account=code):
                self.assertEqual(r.status_code, 401)
                self.assertEqual(r.json(), GENERIC)
        self.assertEqual(len({(r.status_code, repr(r.json())) for r in answers.values()}), 1)

    def test_removed_volunteer_wrong_password_does_not_mention_removal(self):
        r = self.login("ENR001")
        self.assertEqual(r.status_code, 401)
        self.assertNotIn(b"removed", r.content.lower())
        self.assertNotIn(b"VOLUNTEER_REMOVED", r.content)
        self.assertNotIn(b"access_request_allowed", r.content)

    def test_removed_and_nonexistent_are_indistinguishable_without_the_password(self):
        removed, missing = self.login("ENR001"), self.login("NOSUCH99")
        self.assertEqual((removed.status_code, removed.json()), (missing.status_code, missing.json()))

    def test_inactive_but_not_removed_account_is_not_revealed_by_a_wrong_password(self):
        r = self.login("ENI001")
        self.assertEqual((r.status_code, r.json()), (401, GENERIC))

    def test_nonexistent_id_runs_a_dummy_password_hash(self):
        # same work as an existing account, so response time does not give existence away
        with mock.patch.object(User, "set_password") as dummy:
            self.assertEqual(self.login("NOSUCH99").status_code, 401)
        dummy.assert_called_once()
        with mock.patch.object(User, "set_password") as dummy:
            self.login("ENA001")
        dummy.assert_not_called()

    # ---- correct password: existing behaviour is preserved
    def test_removed_volunteer_with_correct_password_still_gets_the_removed_response(self):
        r = self.login("ENR001", self.password)
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.json()["code"], "VOLUNTEER_REMOVED")
        self.assertIs(r.json()["access_request_allowed"], True)  # the frontend's Request Access flow
        self.assertNotIn("access", r.json())
        self.assertNotIn("refresh", r.json())

    def test_removed_volunteer_with_active_login_user_is_still_blocked(self):
        self.assertEqual(self.login("ENR002").status_code, 401)
        r = self.login("ENR002", self.password)
        self.assertEqual((r.status_code, r.json()["code"]), (403, "VOLUNTEER_REMOVED"))
        self.assertNotIn("access", r.json())

    def test_removed_legacy_volunteer_is_blocked_and_no_login_user_is_created(self):
        self.assertEqual(self.login("ENL001").status_code, 401)
        r = self.login("ENL001", self.password)
        self.assertEqual((r.status_code, r.json()["code"]), (403, "VOLUNTEER_REMOVED"))
        self.removed_legacy.refresh_from_db()
        self.assertIsNone(self.removed_legacy.auth_user)
        self.assertFalse(User.objects.filter(email=self.removed_legacy.email).exists())

    def test_inactive_account_with_correct_password_still_gets_the_inactive_response(self):
        r = self.login("ENI001", self.password)
        self.assertEqual(r.status_code, 403)
        self.assertIn("inactive", r.json()["error"].lower())
        self.assertNotIn("access", r.json())

    def test_active_volunteer_still_logs_in(self):
        r = self.login("ENA001", self.password)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["user_id"], "ENA001")
        self.assertTrue(r.json()["access"])
        self.assertNotIn("refresh", r.json())  # JAAGO-018

    def test_active_volunteer_wrong_password_is_rejected(self):
        self.assertEqual(self.login("ENA001").status_code, 401)

    def test_legacy_active_volunteer_still_logs_in_and_gets_a_login_user(self):
        legacy = self.make("ENL002", "ACTIVE", legacy=True)
        self.assertEqual(self.login("ENL002").status_code, 401)
        r = self.login("ENL002", self.password)
        self.assertEqual(r.status_code, 200)
        legacy.refresh_from_db()
        self.assertIsNotNone(legacy.auth_user)

    def test_input_validation_responses_are_unchanged(self):
        self.assertEqual(APIClient().post(URL, {"user_id": "", "password": "x"}, format="json").status_code, 400)
        self.assertEqual(APIClient().post(URL, {"user_id": "ENA001", "password": ""}, format="json").status_code, 400)


class MalformedLoginInputTests(APITestCase):
    """A non-string password must be a clean 400, never a 500, and must not
    depend on whether the user ID exists (so it cannot be used to probe IDs)."""

    # Reuse the account fixtures without re-running the base class's tests.
    setUp = VolunteerLoginEnumerationTests.setUp
    make = VolunteerLoginEnumerationTests.make
    login = VolunteerLoginEnumerationTests.login

    def post_raw(self, body, **kwargs):
        cache.clear()
        client = APIClient(raise_request_exception=False)
        return client.post(URL, body, format="json", **kwargs)

    def test_non_string_passwords_get_400_for_every_kind_of_user_id(self):
        bad = ({"x": 1}, ["a"], ["a", "b"], 12345, 1.5, True, {"$ne": 1}, [{"a": 1}])
        for code in ("ENA001", "ENR001", "ENI001", "ENL001", "NOSUCH99"):
            for password in bad:
                with self.subTest(user=code, password=repr(password)):
                    r = self.post_raw({"user_id": code, "password": password})
                    self.assertEqual(r.status_code, 400, r.content[:200])
                    self.assertEqual(r.json(), {"error": "Password must be text."})

    def test_malformed_password_answer_is_identical_for_known_and_unknown_ids(self):
        answers = {
            code: self.post_raw({"user_id": code, "password": {"x": 1}})
            for code in ("ENA001", "ENR001", "ENL001", "NOSUCH99")
        }
        self.assertEqual(len({(r.status_code, repr(r.json())) for r in answers.values()}), 1)

    def test_null_empty_and_missing_passwords_keep_their_existing_400(self):
        for body in ({"user_id": "ENA001", "password": None}, {"user_id": "ENA001", "password": ""},
                     {"user_id": "ENA001"}, {"user_id": "ENA001", "password": 0},
                     {"user_id": "ENA001", "password": []}, {"user_id": "ENA001", "password": {}}):
            with self.subTest(body=body):
                r = self.post_raw(body)
                self.assertEqual(r.status_code, 400)
                self.assertEqual(r.json(), {"error": "Password is required."})

    def test_malformed_user_id_values_do_not_cause_a_500(self):
        for user_id in ({"a": 1}, ["a"], 123, None, "", "   ", "a\x00b", "x" * 5000, True):
            with self.subTest(user_id=repr(user_id)[:30]):
                r = self.post_raw({"user_id": user_id, "password": "some-password-value"})
                self.assertIn(r.status_code, (400, 401), r.content[:200])

    def test_nul_in_user_id_is_rejected_with_400_before_any_lookup(self):
        for user_id in ("a\x00b", "\x00", "ENA001\x00", "\x00ENA001"):
            with self.subTest(user_id=repr(user_id)):
                with mock.patch.object(Teacher.objects, "select_related") as lookup, \
                        mock.patch.object(User, "set_password", autospec=True) as dummy:
                    r = self.post_raw({"user_id": user_id, "password": "some-password-value"})
                self.assertEqual(r.status_code, 400, r.content[:200])
                self.assertEqual(r.json(), {"error": "Invalid Teacher User ID."})
                lookup.assert_not_called()
                dummy.assert_not_called()

    def test_non_object_bodies_do_not_cause_a_500(self):
        for body in ([], ["a"], "text", 5, None):
            with self.subTest(body=repr(body)):
                r = self.post_raw(body)
                self.assertEqual(r.status_code, 400, r.content[:200])

    def test_malformed_json_does_not_cause_a_500(self):
        cache.clear()
        r = APIClient(raise_request_exception=False).post(URL, data="{bad", content_type="application/json")
        self.assertEqual(r.status_code, 400)

    def test_valid_string_passwords_keep_the_generic_behaviour(self):
        self.assertEqual(self.login("NOSUCH99", "some-wrong-text").json(), GENERIC)
        self.assertEqual(self.login("NOSUCH99", "some-wrong-text").status_code, 401)
        self.assertEqual(self.login("ENA001", "some-wrong-text").status_code, 401)
        self.assertEqual(self.login("ENR001", "some-wrong-text").json(), GENERIC)

    def test_unknown_id_with_a_string_password_still_runs_the_dummy_hash(self):
        with mock.patch.object(User, "set_password", autospec=True) as dummy:
            r = self.login("NOSUCH99", "some-wrong-text")
        self.assertEqual(r.status_code, 401)
        self.assertEqual(dummy.call_count, 1)
        self.assertEqual(dummy.call_args.args[1], "some-wrong-text")

    def test_valid_logins_still_work(self):
        r = self.login("ENA001", self.password)
        self.assertEqual(r.status_code, 200, r.content[:200])
        self.assertEqual(self.login("ENR001", self.password).json().get("code"), "VOLUNTEER_REMOVED")
