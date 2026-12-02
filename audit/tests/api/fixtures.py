"""Synthetic fixtures for the JAAGO security audit tests.

All names, emails and phone numbers are fake. Nothing here is real user data.
"""
from datetime import timedelta

from django.contrib.auth.models import User
from django.core.cache import cache
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from accounts.models import UserProfile
from admin2.models import VolunteerAccountStatus, VolunteerAssignment
from attendance.models import AttendanceSession, StudentAttendance, VolunteerAttendance
from courses.models import Course, Subject
from students.models import Student
from teachers.models import Teacher

ALL_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
PW = "Synthetic-Pass-123"  # synthetic test password, local only


def make_admin(username, role, superuser=False):
    user = User.objects.create_user(
        username=username, email=f"{username}@example.test", password=PW,
        is_superuser=superuser, is_staff=superuser,
    )
    UserProfile.objects.create(user=user, role=role, is_active=True)
    return user


def make_volunteer(code, name, course, subject, status="ACTIVE"):
    email = f"{code.lower()}@example.test"
    user = User.objects.create_user(username=email, email=email, password=PW, first_name=name)
    UserProfile.objects.create(user=user, role="TEACHER_VOLUNTEER", is_active=True)
    teacher = Teacher.objects.create(
        auth_user=user, user_id=code, name=name, course=course, joining_year=2026,
        subject=subject, email=email, whatsapp_number="0000000000",
        free_days=ALL_DAYS, password="",
    )
    VolunteerAccountStatus.objects.update_or_create(volunteer=teacher, defaults={"status": status})
    if status == "REMOVED":
        user.is_active = False
        user.save(update_fields=["is_active"])
    return teacher


def bearer(user):
    return f"Bearer {RefreshToken.for_user(user).access_token}"


class JaagoFixture(TestCase):
    """Two admins, volunteers A (Class 1 teaching) and B (Class 4 checking),
    a removed volunteer C, students in Class 1 and Class 4, today's session."""

    @classmethod
    def setUpTestData(cls):
        cls.today = timezone.localdate()
        cls.course = Course.objects.create(name="Audit Course")
        cls.subject = Subject.objects.create(name="Audit Maths")

        cls.admin1 = make_admin("t_admin1", "ADMIN1")
        cls.admin2 = make_admin("t_admin2", "ADMIN2")

        cls.vol_a = make_volunteer("AUDA001", "Volunteer Alpha", cls.course, cls.subject)
        cls.vol_b = make_volunteer("AUDB001", "Volunteer Bravo", cls.course, cls.subject)
        cls.vol_c = make_volunteer("AUDC001", "Volunteer Charlie", cls.course, cls.subject, status="REMOVED")

        cls.student_1 = Student.objects.create(roll_no="T1001", name="Test Student One",
                                               student_class="1", school_name="Test School")
        cls.student_4 = Student.objects.create(roll_no="T4001", name="Test Student Four",
                                               student_class="4", school_name="Test School")

        cls.assign_a = VolunteerAssignment.objects.create(
            volunteer=cls.vol_a, assignment_date=cls.today, assigned_class="1",
            task="TEACHING", instruction="Synthetic teaching task", email_status="SENT",
            created_by=cls.admin2,
        )
        cls.assign_b = VolunteerAssignment.objects.create(
            volunteer=cls.vol_b, assignment_date=cls.today, assigned_class="4",
            task="CHECKING", instruction="Synthetic checking task", email_status="SENT",
            created_by=cls.admin2,
        )
        cls.session = AttendanceSession.objects.create(
            admin=cls.admin1, session_date=cls.today,
            expires_at=timezone.now() + timedelta(minutes=30), is_active=True,
        )
        for vol, task in ((cls.vol_a, "TEACHING"), (cls.vol_b, "CHECKING")):
            VolunteerAttendance.objects.create(session=cls.session, volunteer=vol, task=task,
                                               status="PRESENT", attendance_source="ASSIGNED")
        for st in (cls.student_1, cls.student_4):
            StudentAttendance.objects.create(session=cls.session, student=st, status="PRESENT")

    def setUp(self):
        cache.clear()  # throttle counters must not leak between tests
        self.client = APIClient(raise_request_exception=False)

    def as_user(self, user):
        client = APIClient(raise_request_exception=False)
        if user is not None:
            client.credentials(HTTP_AUTHORIZATION=bearer(user))
        return client
