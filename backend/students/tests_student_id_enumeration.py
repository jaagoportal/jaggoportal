"""
Regression tests for JAAGO-026: the student record endpoints

    GET /api/students/<id>/14-day-history/
    GET /api/students/<id>/xp/

must not let a caller who is not allowed to read a student tell the difference
between "this student id does not exist" and "it exists but is not yours"
(previously 404 vs 403). All data is synthetic and created in the test database.
"""
import secrets
from datetime import timedelta

from django.contrib.auth.models import User
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from accounts.models import UserProfile
from admin2.models import VolunteerAccountStatus, VolunteerAssignment
from courses.models import Course, Subject
from teachers.models import Teacher

from .models import Student

DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
ENDPOINTS = ("/api/students/{id}/14-day-history/", "/api/students/{id}/xp/")


class StudentIdEnumerationTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        today = timezone.localdate()
        course, subject = Course.objects.create(name="SE Course"), Subject.objects.create(name="SE Subject")
        pw = secrets.token_urlsafe(12)

        def user(name, role, active=True):
            u = User.objects.create_user(username=name, email=f"{name}@example.invalid", password=pw)
            UserProfile.objects.create(user=u, role=role, is_active=True)
            if not active:
                u.is_active = False
                u.save(update_fields=["is_active"])
            return u

        def volunteer(code, assigned_class=None, active=True):
            u = user(code.lower(), "TEACHER_VOLUNTEER", active)
            teacher = Teacher.objects.create(
                auth_user=u, user_id=code, name=code, course=course, joining_year=2026, subject=subject,
                email=u.email, whatsapp_number="0000000000", free_days=DAYS, password="",
            )
            VolunteerAccountStatus.objects.update_or_create(
                volunteer=teacher, defaults={"status": "ACTIVE" if active else "REMOVED"})
            if assigned_class:
                VolunteerAssignment.objects.create(
                    volunteer=teacher, assignment_date=today, assigned_class=assigned_class, task="TEACHING",
                    instruction="synthetic", email_status="SENT", created_by=cls.admin2)
            return u

        cls.admin1 = user("se_admin1", "ADMIN1")
        cls.admin2 = user("se_admin2", "ADMIN2")
        cls.vol_same_class = volunteer("SEV001", assigned_class="1")      # may read class-1 students
        cls.vol_other_class = volunteer("SEV002", assigned_class="4")     # assigned, but another class
        cls.vol_no_assignment = volunteer("SEV003")                       # nothing assigned today
        cls.vol_removed = volunteer("SEV004", assigned_class="1", active=False)

        cls.student_1 = Student.objects.create(roll_no="SE1001", name="Synthetic One", student_class="1", school_name="S")
        cls.student_4 = Student.objects.create(roll_no="SE4001", name="Synthetic Four", student_class="4", school_name="S")
        cls.missing_id = max(cls.student_1.id, cls.student_4.id) + 1000

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)

    def get(self, user, template, student_id):
        client = APIClient(raise_request_exception=False)
        if user is not None:
            client.credentials(HTTP_AUTHORIZATION=f"Bearer {RefreshToken.for_user(user).access_token}")
        return client.get(template.format(id=student_id))

    @staticmethod
    def observable(r):
        """Everything an outside caller can see, minus values that vary per request."""
        headers = tuple(sorted((k, v) for k, v in r.items() if k.lower() != "date"))
        return (r.status_code, r.content, headers)

    # ---- the leak: unauthorized callers cannot tell "missing" from "not yours"
    def test_volunteer_for_another_class_sees_the_same_thing_for_missing_and_existing_ids(self):
        for template in ENDPOINTS:
            with self.subTest(endpoint=template):
                existing_other_class = self.get(self.vol_other_class, template, self.student_1.id)
                missing = self.get(self.vol_other_class, template, self.missing_id)
                self.assertEqual(missing.status_code, 404)
                self.assertEqual(self.observable(existing_other_class), self.observable(missing))

    def test_volunteer_without_an_assignment_today_sees_the_same_thing(self):
        for template in ENDPOINTS:
            with self.subTest(endpoint=template):
                for sid in (self.student_1.id, self.student_4.id):
                    self.assertEqual(
                        self.observable(self.get(self.vol_no_assignment, template, sid)),
                        self.observable(self.get(self.vol_no_assignment, template, self.missing_id)),
                    )

    def test_denied_response_contains_no_student_data(self):
        for template in ENDPOINTS:
            r = self.get(self.vol_other_class, template, self.student_1.id)
            for leaked in (b"Synthetic One", b"SE1001", b"permission", b"total_xp"):
                self.assertNotIn(leaked, r.content)

    def test_enumeration_by_scanning_ids_reveals_nothing(self):
        ids = [self.student_1.id, self.student_4.id, self.missing_id, self.missing_id + 1]
        for template in ENDPOINTS:
            with self.subTest(endpoint=template):
                seen = {self.observable(self.get(self.vol_no_assignment, template, i)) for i in ids}
                self.assertEqual(len(seen), 1)

    # ---- callers whose answer never depended on the id keep it
    def test_admin1_gets_the_same_refusal_for_any_id(self):
        for template in ENDPOINTS:
            with self.subTest(endpoint=template):
                results = {self.observable(self.get(self.admin1, template, i))
                           for i in (self.student_1.id, self.missing_id)}
                self.assertEqual(len(results), 1)
                self.assertEqual(next(iter(results))[0], 403)

    def test_unauthenticated_gets_401_for_any_id(self):
        for template in ENDPOINTS:
            with self.subTest(endpoint=template):
                results = {self.observable(self.get(None, template, i)) for i in (self.student_1.id, self.missing_id)}
                self.assertEqual(len(results), 1)
                self.assertEqual(next(iter(results))[0], 401)

    def test_removed_volunteer_token_gets_the_same_answer_for_any_id(self):
        for template in ENDPOINTS:
            with self.subTest(endpoint=template):
                results = {self.observable(self.get(self.vol_removed, template, i))
                           for i in (self.student_1.id, self.missing_id)}
                self.assertEqual(len(results), 1)

    # ---- authorized access is unchanged
    def test_volunteer_assigned_to_the_students_class_can_read_it(self):
        history = self.get(self.vol_same_class, ENDPOINTS[0], self.student_1.id)
        xp = self.get(self.vol_same_class, ENDPOINTS[1], self.student_1.id)
        self.assertEqual((history.status_code, xp.status_code), (200, 200))
        self.assertEqual(history.json()["student"]["id"], self.student_1.id)
        self.assertEqual(xp.json()["student"]["id"], self.student_1.id)
        self.assertIn("total_xp", xp.json())

    def test_admin2_can_read_every_student(self):
        for template in ENDPOINTS:
            for sid in (self.student_1.id, self.student_4.id):
                with self.subTest(endpoint=template, student=sid):
                    self.assertEqual(self.get(self.admin2, template, sid).status_code, 200)

    def test_admin2_still_gets_404_for_a_missing_id(self):
        # Admin 2 may read every student, so learning that an id is unused leaks nothing.
        for template in ENDPOINTS:
            with self.subTest(endpoint=template):
                self.assertEqual(self.get(self.admin2, template, self.missing_id).status_code, 404)

    def test_volunteer_still_cannot_read_a_student_of_another_class(self):
        for template in ENDPOINTS:
            with self.subTest(endpoint=template):
                r = self.get(self.vol_same_class, template, self.student_4.id)
                self.assertIn(r.status_code, (403, 404))
                self.assertNotIn(b"Synthetic Four", r.content)
