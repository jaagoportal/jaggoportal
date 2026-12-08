"""
JAAGO-020: a lost race on a unique constraint becomes a controlled 4xx, and
every other database error is still raised.

These run on any database. The real concurrent races are in
``tests_concurrency_postgres.py`` (PostgreSQL only); here the IntegrityError
is injected, which also lets the "unrelated error is not hidden" cases run.
"""

from datetime import timedelta
from unittest import mock

from django.contrib.auth.models import User
from django.db import IntegrityError
from django.test import SimpleTestCase, TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import UserProfile
from admin2.models import VolunteerAssignment
from attendance.models import AttendanceSession, VolunteerAttendance
from courses.models import Course, Subject
from teachers.models import SpecialAddedWorkAccess, Teacher
from teachers.special_added_views import SpecialAddedSelectWorkView
from admin2.views import SendAssignmentView

from .integrity import is_unique_violation_of, violated_constraint


class _Diag:
    def __init__(self, constraint_name):
        self.constraint_name = constraint_name


class _Cause(Exception):
    def __init__(self, constraint_name):
        super().__init__("db error")
        self.diag = _Diag(constraint_name)


def postgres_style_error(constraint_name):
    error = IntegrityError("duplicate key value violates unique constraint")
    error.__cause__ = _Cause(constraint_name)
    return error


class IntegrityHelperTests(SimpleTestCase):

    def test_postgres_constraint_name_is_read(self):
        self.assertEqual(
            violated_constraint(postgres_style_error("auth_user_username_key")),
            "auth_user_username_key",
        )

    def test_matches_only_the_named_constraint(self):
        error = postgres_style_error("auth_user_username_key")
        self.assertTrue(is_unique_violation_of(error, "auth_user_username"))
        self.assertTrue(is_unique_violation_of(error, "other", "auth_user_username"))
        self.assertFalse(is_unique_violation_of(error, "teachers_teacher_email"))

    def test_hashed_django_constraint_names_match_by_prefix(self):
        error = postgres_style_error("teachers_teacher_email_3f9a1c_uniq")
        self.assertTrue(is_unique_violation_of(error, "teachers_teacher_email"))

    def test_sqlite_message_form(self):
        error = IntegrityError("UNIQUE constraint failed: auth_user.username")
        self.assertTrue(is_unique_violation_of(error, "auth_user_username"))
        self.assertFalse(is_unique_violation_of(error, "teachers_teacher_email"))

    def test_sqlite_composite_message_form(self):
        error = IntegrityError(
            "UNIQUE constraint failed: admin2_volunteerassignment.volunteer_id, "
            "admin2_volunteerassignment.assignment_date"
        )
        self.assertTrue(is_unique_violation_of(error, "admin2_volunteerassignment_volunteer_id"))

    def test_other_integrity_errors_do_not_match(self):
        for error in (
            IntegrityError("NOT NULL constraint failed: teachers_teacher.name"),
            IntegrityError("FOREIGN KEY constraint failed"),
            IntegrityError("something else"),
            postgres_style_error("teachers_teacher_course_id_fk_courses_course_id"),
            postgres_style_error(None),
        ):
            with self.subTest(error=str(error)):
                self.assertFalse(is_unique_violation_of(
                    error, "auth_user_username", "teachers_teacher_email",
                ))


class RegistrationConflictTests(TestCase):

    URL = "/api/teachers/register/"

    def setUp(self):
        self.course = Course.objects.create(name="Science")
        self.subject = Subject.objects.create(name="Mathematics")
        self.payload = {
            "name": "Dibyaranjan Sahu", "course": self.course.id, "joining_year": 2026,
            "subject": self.subject.id, "email": "race@example.com",
            "whatsapp_number": "9876543210", "free_days": ["Monday"],
            "password": "TestPassword123", "confirm_password": "TestPassword123",
        }
        self.client = APIClient(raise_request_exception=False)

    def post(self):
        return self.client.post(self.URL, self.payload, format="json")

    def test_username_conflict_is_a_400(self):
        error = IntegrityError("UNIQUE constraint failed: auth_user.username")
        with mock.patch.object(User.objects, "create_user", side_effect=error):
            response = self.post()
        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            response.json(), {"email": ["An account with this email already exists."]}
        )
        self.assertEqual(Teacher.objects.count(), 0)

    def test_teacher_email_conflict_is_a_400(self):
        error = IntegrityError("UNIQUE constraint failed: teachers_teacher.email")
        with mock.patch.object(Teacher.objects, "create", side_effect=error):
            response = self.post()
        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            response.json(), {"email": ["A teacher with this email already exists."]}
        )
        self.assertEqual(User.objects.filter(username="race@example.com").count(), 0)

    def test_unrelated_integrity_error_is_not_reported_as_a_duplicate(self):
        error = IntegrityError("NOT NULL constraint failed: teachers_teacher.name")
        with mock.patch.object(Teacher.objects, "create", side_effect=error):
            response = self.post()
        self.assertEqual(response.status_code, 500)

    def test_other_unique_constraint_is_not_reported_as_a_duplicate_email(self):
        error = IntegrityError("UNIQUE constraint failed: teachers_teacher.whatsapp_number")
        with mock.patch.object(Teacher.objects, "create", side_effect=error):
            response = self.post()
        self.assertEqual(response.status_code, 500)

    def test_normal_registration_still_works(self):
        response = self.post()
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Teacher.objects.filter(email="race@example.com").count(), 1)


class SpecialAddedConflictTests(TestCase):

    URL = "/api/teachers/special-added/select-work/"
    UNIQUE_ASSIGNMENT = IntegrityError(
        "UNIQUE constraint failed: teachers_specialaddedworkaccess.assignment_id"
    )

    def make_volunteer(self, code):
        email = f"{code.lower()}@example.com"
        user = User.objects.create_user(username=email, email=email, password="Passw0rd-Long-1")
        UserProfile.objects.create(user=user, role="TEACHER_VOLUNTEER", is_active=True)
        teacher = Teacher.objects.create(
            auth_user=user, user_id=code, name=code, email=email, course=self.course,
            subject=self.subject, joining_year=2026, whatsapp_number="9876543210",
            free_days=["Monday"], password="",
        )
        return user, teacher

    def setUp(self):
        self.course = Course.objects.create(name="Science")
        self.subject = Subject.objects.create(name="Mathematics")
        admin = User.objects.create_user(username="adm", password="Passw0rd-Long-1")
        self.today = timezone.localdate()
        session = AttendanceSession.objects.create(
            admin=admin, session_date=self.today,
            expires_at=timezone.now() + timedelta(minutes=30), is_active=True,
        )
        _, absent = self.make_volunteer("ABS001")
        self.assignment = VolunteerAssignment.objects.create(
            volunteer=absent, assignment_date=self.today, assigned_class="1",
            task="TEACHING", email_status="SENT", created_by=admin,
        )
        self.user1, self.special1 = self.make_volunteer("SPC001")
        self.user2, self.special2 = self.make_volunteer("SPC002")
        self.attendance = {}
        for teacher in (self.special1, self.special2):
            self.attendance[teacher.id] = VolunteerAttendance.objects.create(
                session=session, volunteer=teacher, task="TEACHING",
                status="PRESENT", attendance_source="SPECIAL_ADDED",
            )

    def select_as(self, user, error):
        client = APIClient(raise_request_exception=False)
        client.force_authenticate(user=user)
        with mock.patch.object(SpecialAddedSelectWorkView, "_select_work", side_effect=error):
            return client.post(self.URL, {"assignment": self.assignment.id}, format="json")

    def make_access(self, teacher):
        return SpecialAddedWorkAccess.objects.create(
            special_volunteer=teacher, assignment=self.assignment,
            attendance=self.attendance[teacher.id], access_date=self.today, status="ACTIVE",
        )

    def test_volunteer_who_already_selected_gets_400_work_already_selected(self):
        access = self.make_access(self.special1)
        response = self.select_as(self.user1, self.UNIQUE_ASSIGNMENT)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["code"], "WORK_ALREADY_SELECTED")
        self.assertEqual(response.json()["access_id"], access.id)

    def test_work_taken_by_someone_else_gets_409_work_already_taken(self):
        self.make_access(self.special1)
        response = self.select_as(self.user2, self.UNIQUE_ASSIGNMENT)
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.json()["code"], "WORK_ALREADY_TAKEN")

    def test_unique_error_with_no_matching_committed_row_is_not_hidden(self):
        response = self.select_as(self.user1, self.UNIQUE_ASSIGNMENT)
        self.assertEqual(response.status_code, 500)

    def test_unrelated_integrity_error_is_not_reported_as_a_duplicate(self):
        self.make_access(self.special1)
        response = self.select_as(
            self.user2, IntegrityError("NOT NULL constraint failed: teachers_specialaddedworkaccess.status")
        )
        self.assertEqual(response.status_code, 500)

    def test_normal_selection_still_works(self):
        client = APIClient(raise_request_exception=False)
        client.force_authenticate(user=self.user1)
        # the original volunteer must be ABSENT today for the work to be selectable
        VolunteerAttendance.objects.create(
            session=self.attendance[self.special1.id].session,
            volunteer=self.assignment.volunteer, task="TEACHING",
            status="ABSENT", attendance_source="ASSIGNED",
        )
        response = client.post(self.URL, {"assignment": self.assignment.id}, format="json")
        self.assertEqual(response.status_code, 201, response.content[:200])
        self.assertEqual(SpecialAddedWorkAccess.objects.count(), 1)


class AssignmentSendConflictTests(TestCase):

    URL = "/api/admin2/assignments/send/"

    def setUp(self):
        self.admin2 = User.objects.create_user(username="adm2", password="Passw0rd-Long-1")
        UserProfile.objects.create(user=self.admin2, role="ADMIN2", is_active=True)
        self.client = APIClient(raise_request_exception=False)
        self.client.force_authenticate(user=self.admin2)

    def send(self, error):
        with mock.patch.object(SendAssignmentView, "_send_assignment", side_effect=error):
            return self.client.post(self.URL, {"volunteer": 1}, format="json")

    def test_per_day_unique_conflict_is_a_400_in_the_serializer_format(self):
        response = self.send(IntegrityError(
            "UNIQUE constraint failed: admin2_volunteerassignment.volunteer_id, "
            "admin2_volunteerassignment.assignment_date"
        ))
        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            response.json(),
            {"volunteer": ["This volunteer already has an assignment for tomorrow."]},
        )

    def test_postgres_constraint_name_is_recognised(self):
        response = self.send(postgres_style_error("unique_volunteer_assignment_per_day"))
        self.assertEqual(response.status_code, 400)

    def test_unrelated_integrity_error_is_not_reported_as_a_duplicate(self):
        for error in (
            IntegrityError("NOT NULL constraint failed: admin2_volunteerassignment.task"),
            IntegrityError("UNIQUE constraint failed: admin2_volunteerassignment.id"),
            postgres_style_error("admin2_volunteerassignment_pkey"),
        ):
            with self.subTest(error=str(error)):
                self.assertEqual(self.send(error).status_code, 500)
