"""
JAAGO-020: PostgreSQL concurrency regression tests.

These tests send two real requests at the same time, each in its own thread
with its own APIClient and its own database connection, and check both the
HTTP answers and the final database rows.

* They run only on PostgreSQL. On SQLite parallel connections would only
  show file-lock errors, which says nothing about the application.
* They use TransactionTestCase (data is really committed, so the other
  thread can see it) and flush the tables afterwards.
* To make a race deterministic and not a matter of luck, a two-party
  ``threading.Barrier`` is placed at the point where the application has
  finished its "check" and is about to "insert". Both requests therefore
  pass the check before either one inserts. Every barrier has a timeout, so
  a test can fail but never hang.
* The tests encode the INTENDED behaviour. A request that loses a race must
  get a controlled 4xx answer, never a 500, and no duplicate row may exist.
  They do not change any application rule.
"""

import os
import shutil
import tempfile
import threading
import unittest
from datetime import timedelta
from unittest import mock

from django.contrib.auth.models import User
from django.core.cache import cache
from django.db import connection, connections
from django.test import TransactionTestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import UserProfile
from admin2.models import DailySchoolStatus, VolunteerAssignment
from attendance.models import (
    AttendanceSession,
    StudentAttendance,
    VolunteerAttendance,
)
from courses.models import Course, Subject
from students.models import Student
from teachers.models import RegistrationSequence, SpecialAddedWorkAccess, Teacher
from teachers.serializers import TeacherRegistrationSerializer

BARRIER_TIMEOUT = 15  # seconds a racing request waits for the other one
THREAD_TIMEOUT = 60   # seconds before a thread is reported as hung

ALL_FREE_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]


# ----------------------------------------------------------------------
# Thread helpers
# ----------------------------------------------------------------------

class Outcome:
    """What one thread produced: a response or the exception it raised."""

    def __init__(self):
        self.response = None
        self.error = None

    @property
    def status(self):
        return None if self.response is None else self.response.status_code

    def body(self):
        try:
            return self.response.json()
        except Exception:  # pragma: no cover - only for the failure message
            return getattr(self.response, "content", b"")[:200]


def run_concurrently(jobs):
    """
    Run each callable in its own thread and return a list of Outcome objects.

    Each thread closes its own database connections in a ``finally`` block,
    also when it raised. An exception inside a thread is captured and kept in
    the Outcome, so the test can report it. A thread that does not finish in
    THREAD_TIMEOUT seconds is reported as an error instead of hanging.
    """
    outcomes = [Outcome() for _ in jobs]

    def runner(job, outcome):
        try:
            outcome.response = job()
        except BaseException as exc:  # noqa: BLE001 - reported, not hidden
            outcome.error = exc
        finally:
            connections.close_all()

    threads = [
        threading.Thread(target=runner, args=(job, outcome), daemon=True)
        for job, outcome in zip(jobs, outcomes)
    ]
    for thread in threads:
        thread.start()
    for thread, outcome in zip(threads, outcomes):
        thread.join(THREAD_TIMEOUT)
        if thread.is_alive() and outcome.error is None:
            outcome.error = TimeoutError(
                f"thread did not finish within {THREAD_TIMEOUT} seconds"
            )
    return outcomes


def new_barrier():
    return threading.Barrier(2, timeout=BARRIER_TIMEOUT)


def wait_at(barrier):
    """Wait for the other racing request; a timeout raises BrokenBarrierError."""
    barrier.wait()


def api_client(user):
    """A separate client per thread. 500s are returned, not raised."""
    client = APIClient(raise_request_exception=False)
    client.force_authenticate(user=user)
    return client


@unittest.skipUnless(
    connection.vendor == "postgresql",
    "JAAGO-020 concurrency tests need PostgreSQL (database vendor is "
    f"{connection.vendor!r}).",
)
class ConcurrencyTestBase(TransactionTestCase):
    """Common helpers: temporary media storage, clean cache, assertions."""

    def setUp(self):
        super().setUp()
        cache.clear()  # the registration throttle uses the cache
        self._media = tempfile.mkdtemp(prefix="jaago020_media_")
        override = override_settings(MEDIA_ROOT=self._media)
        override.enable()
        self.addCleanup(override.disable)
        self.addCleanup(shutil.rmtree, self._media, ignore_errors=True)

    # -- fixtures ------------------------------------------------------

    def make_admin(self, role, name):
        user = User.objects.create_user(
            username=name, email=f"{name}@example.com", password="Passw0rd-Long-1"
        )
        UserProfile.objects.create(user=user, role=role, is_active=True)
        return user

    def make_course_subject(self):
        self.course = Course.objects.create(name="Science")
        self.subject = Subject.objects.create(name="Mathematics")

    def make_volunteer(self, code, free_days=None):
        email = f"{code.lower()}@example.com"
        user = User.objects.create_user(
            username=email, email=email, password="Passw0rd-Long-1"
        )
        UserProfile.objects.create(user=user, role="TEACHER_VOLUNTEER", is_active=True)
        teacher = Teacher.objects.create(
            auth_user=user,
            user_id=code,
            name=f"Volunteer {code}",
            email=email,
            course=self.course,
            subject=self.subject,
            joining_year=2026,
            whatsapp_number="9876543210",
            free_days=free_days or ALL_FREE_DAYS,
            password="",
        )
        return user, teacher

    def make_session(self, admin_user):
        return AttendanceSession.objects.create(
            admin=admin_user,
            session_date=timezone.localdate(),
            expires_at=timezone.now() + timedelta(minutes=30),
            is_active=True,
        )

    # -- assertions ------------------------------------------------------

    def assert_no_thread_errors(self, outcomes):
        errors = [f"thread {i}: {o.error!r}" for i, o in enumerate(outcomes) if o.error]
        self.assertEqual(errors, [], "thread exceptions: " + "; ".join(errors))

    def note(self, label, outcomes, **counts):
        """Print observed statuses and row counts (visible with -v 2)."""
        statuses = sorted(o.status if o.status is not None else -1 for o in outcomes)
        print(f"[conc-state] {label}: statuses={statuses} rows={counts}")

    def assert_statuses(self, outcomes, expected):
        """Statuses must be exactly ``expected`` (order-independent)."""
        self.assert_no_thread_errors(outcomes)
        observed = sorted(o.status for o in outcomes)
        detail = [(o.status, o.body()) for o in outcomes]
        self.assertNotIn(500, observed, f"unexpected 500 response(s): {detail}")
        self.assertEqual(observed, sorted(expected), f"responses: {detail}")


# ----------------------------------------------------------------------
# 1. Student attendance saves
# ----------------------------------------------------------------------

class StudentAttendanceSaveRaceTests(ConcurrencyTestBase):

    def setUp(self):
        super().setUp()
        self.admin1 = self.make_admin("ADMIN1", "conc_admin1")
        self.session = self.make_session(self.admin1)

    def _save(self, student_id, status_value):
        return api_client(self.admin1).post(
            "/api/attendance/students/save/",
            {"student": student_id, "status": status_value},
            format="json",
        )

    def test_concurrent_saves_for_the_same_student_create_one_record(self):
        rounds = 5
        for number in range(rounds):
            student = Student.objects.create(
                roll_no=f"CONC{number:03d}",
                name=f"Race Student {number}",
                student_class="9",
                school_name="Jaago School",
            )
            barrier = new_barrier()
            original = StudentAttendance.objects.update_or_create

            def racing_update_or_create(*args, _orig=original, _barrier=barrier, **kwargs):
                wait_at(_barrier)  # both requests are about to save the same row
                return _orig(*args, **kwargs)

            with mock.patch.object(
                StudentAttendance.objects, "update_or_create", racing_update_or_create
            ):
                outcomes = run_concurrently([
                    lambda sid=student.id: self._save(sid, "PRESENT"),
                    lambda sid=student.id: self._save(sid, "ABSENT"),
                ])

            with self.subTest(round=number):
                # one request creates the row (201), the other updates it (200)
                self.assert_statuses(outcomes, [201, 200])
                rows = StudentAttendance.objects.filter(session=self.session, student=student)
                self.assertEqual(rows.count(), 1)
                self.assertIn(rows.get().status, ("PRESENT", "ABSENT"))


# ----------------------------------------------------------------------
# 2. Volunteer-list GET that creates attendance rows
# ----------------------------------------------------------------------

class VolunteerListGetRaceTests(ConcurrencyTestBase):

    def setUp(self):
        super().setUp()
        self.make_course_subject()
        self.admin1 = self.make_admin("ADMIN1", "conc_admin1")
        self.admin2 = self.make_admin("ADMIN2", "conc_admin2")
        self.session = self.make_session(self.admin1)
        self.volunteer_user, self.volunteer = self.make_volunteer("RACE001")
        VolunteerAssignment.objects.create(
            volunteer=self.volunteer,
            assignment_date=timezone.localdate(),
            assigned_class="1",
            task="TEACHING",
            email_status="SENT",
            created_by=self.admin2,
        )

    def test_concurrent_gets_create_each_attendance_row_once(self):
        barrier = new_barrier()
        original = VolunteerAttendance.objects.get_or_create

        def racing_get_or_create(*args, **kwargs):
            wait_at(barrier)  # both requests are about to create the same row
            return original(*args, **kwargs)

        def get():
            return api_client(self.admin1).get("/api/attendance/volunteers/current/")

        with mock.patch.object(VolunteerAttendance.objects, "get_or_create", racing_get_or_create):
            outcomes = run_concurrently([get, get])

        self.assert_statuses(outcomes, [200, 200])
        rows = VolunteerAttendance.objects.filter(session=self.session, volunteer=self.volunteer)
        self.assertEqual(rows.count(), 1)
        self.assertEqual(rows.get().attendance_source, "ASSIGNED")
        for outcome in outcomes:
            self.assertEqual(len(outcome.body()["volunteers"]), 1)


# ----------------------------------------------------------------------
# 3. Volunteer registration
# ----------------------------------------------------------------------

class RegistrationRaceTests(ConcurrencyTestBase):

    def setUp(self):
        super().setUp()
        self.make_course_subject()

    def _register(self, email, name="Dibyaranjan Sahu"):
        return APIClient(raise_request_exception=False).post(
            "/api/teachers/register/",
            {
                "name": name,
                "course": self.course.id,
                "joining_year": 2026,
                "subject": self.subject.id,
                "email": email,
                "whatsapp_number": "9876543210",
                "free_days": ["Monday", "Wednesday"],
                "password": "TestPassword123",
                "confirm_password": "TestPassword123",
            },
            format="json",
        )

    def _race_registrations(self, emails):
        barrier = new_barrier()
        original = TeacherRegistrationSerializer.validate_email

        def racing_validate_email(serializer, value):
            result = original(serializer, value)
            # Both requests have passed the "email is free" check. The wait
            # is before the user-ID sequence lock is taken, so it cannot
            # deadlock against that lock.
            wait_at(barrier)
            return result

        with mock.patch.object(
            TeacherRegistrationSerializer, "validate_email", racing_validate_email
        ):
            return run_concurrently([lambda e=e: self._register(e) for e in emails])

    def test_same_email_registered_twice_creates_one_account(self):
        outcomes = self._race_registrations(["same@example.com", "same@example.com"])

        teachers = Teacher.objects.filter(email="same@example.com").count()
        users = User.objects.filter(username="same@example.com").count()
        total_teachers = Teacher.objects.count()
        self.note("same-email registration", outcomes, teachers=teachers, users=users)

        # Database state first, so it is checked even when a status is wrong.
        with self.subTest("database state"):
            self.assertEqual(teachers, 1)
            self.assertEqual(users, 1)
            self.assertEqual(total_teachers, 1)
        # one registration succeeds, the other is a controlled 400
        with self.subTest("responses"):
            self.assert_statuses(outcomes, [201, 400])

    def test_different_emails_get_distinct_ids(self):
        outcomes = self._race_registrations(["one@example.com", "two@example.com"])

        self.assert_statuses(outcomes, [201, 201])
        ids = list(Teacher.objects.values_list("user_id", flat=True))
        self.assertEqual(len(ids), 2)
        self.assertEqual(len(set(ids)), 2, f"duplicate user IDs: {ids}")
        self.assertEqual(User.objects.filter(username__in=["one@example.com", "two@example.com"]).count(), 2)
        self.assertEqual(RegistrationSequence.objects.get(pk=1).value, 2)


# ----------------------------------------------------------------------
# 4. Special-added work selection
# ----------------------------------------------------------------------

class SpecialAddedSelectionRaceTests(ConcurrencyTestBase):

    URL = "/api/teachers/special-added/select-work/"

    def setUp(self):
        super().setUp()
        self.make_course_subject()
        self.admin1 = self.make_admin("ADMIN1", "conc_admin1")
        self.admin2 = self.make_admin("ADMIN2", "conc_admin2")
        self.session = self.make_session(self.admin1)
        today = timezone.localdate()

        # Two absent assigned volunteers, each with a SENT assignment today.
        self.assignments = []
        for code, task in (("ABS001", "TEACHING"), ("ABS002", "CHECKING")):
            _, absent = self.make_volunteer(code)
            VolunteerAttendance.objects.create(
                session=self.session, volunteer=absent, task=task,
                status="ABSENT", attendance_source="ASSIGNED",
            )
            self.assignments.append(VolunteerAssignment.objects.create(
                volunteer=absent, assignment_date=today, assigned_class="1",
                task=task, email_status="SENT", created_by=self.admin2,
            ))

        # Two Special Added volunteers, both PRESENT today.
        self.special_users = []
        for code in ("SPC001", "SPC002"):
            user, special = self.make_volunteer(code)
            VolunteerAttendance.objects.create(
                session=self.session, volunteer=special, task="TEACHING",
                status="PRESENT", attendance_source="SPECIAL_ADDED",
            )
            self.special_users.append(user)

    def _select(self, user, assignment):
        return api_client(user).post(self.URL, {"assignment": assignment.id}, format="json")

    def _race(self, jobs):
        barrier = new_barrier()
        original = SpecialAddedWorkAccess.objects.create

        def racing_create(*args, **kwargs):
            wait_at(barrier)  # both requests passed every check, none inserted yet
            return original(*args, **kwargs)

        with mock.patch.object(SpecialAddedWorkAccess.objects, "create", racing_create):
            return run_concurrently(jobs)

    def test_same_volunteer_selecting_twice_gets_one_selection(self):
        user, assignment = self.special_users[0], self.assignments[0]
        outcomes = self._race([
            lambda: self._select(user, assignment),
            lambda: self._select(user, assignment),
        ])

        rows = SpecialAddedWorkAccess.objects.count()
        self.note("same volunteer twice", outcomes, access_rows=rows)

        with self.subTest("database state"):
            self.assertEqual(rows, 1)
            access = SpecialAddedWorkAccess.objects.get()
            self.assertEqual(access.assignment_id, assignment.id)
            self.assertEqual(access.special_volunteer.auth_user_id, user.id)
        # the second request is the "already selected" case: a controlled 400
        with self.subTest("responses"):
            self.assert_statuses(outcomes, [201, 400])

    def test_two_volunteers_selecting_the_same_work_get_one_winner(self):
        assignment = self.assignments[0]
        outcomes = self._race([
            lambda: self._select(self.special_users[0], assignment),
            lambda: self._select(self.special_users[1], assignment),
        ])

        for_assignment = SpecialAddedWorkAccess.objects.filter(assignment=assignment).count()
        total = SpecialAddedWorkAccess.objects.count()
        self.note("two volunteers, same work", outcomes,
                  access_rows_for_assignment=for_assignment, access_rows_total=total)

        with self.subTest("database state"):
            self.assertEqual(for_assignment, 1)
            self.assertEqual(total, 1)
        # the loser is the "work already taken" case: a controlled 409
        with self.subTest("responses"):
            self.assert_statuses(outcomes, [201, 409])


# ----------------------------------------------------------------------
# 5. Assignment sending
# ----------------------------------------------------------------------

class AssignmentSendRaceTests(ConcurrencyTestBase):

    URL = "/api/admin2/assignments/send/"

    def setUp(self):
        super().setUp()
        self.tomorrow = timezone.localdate() + timedelta(days=1)
        if self.tomorrow.strftime("%A") == "Sunday":
            self.skipTest("assignments cannot be created for a Sunday; run on another day")
        self.make_course_subject()
        self.admin2 = self.make_admin("ADMIN2", "conc_admin2")
        _, self.volunteer = self.make_volunteer("SND001")
        DailySchoolStatus.objects.create(
            date=self.tomorrow, status="REGULAR_CLASS", created_by=self.admin2
        )
        # No real e-mail is sent: resend is replaced for the whole test.
        self.resend = mock.MagicMock()
        self.resend.Emails.send.return_value = {"id": "test-email-id"}
        patchers = [
            mock.patch("admin2.views.resend", self.resend),
            mock.patch.dict(os.environ, {"RESEND_API_KEY": "test-key-not-real"}),
        ]
        for patcher in patchers:
            patcher.start()
            self.addCleanup(patcher.stop)

    def _send(self, assigned_class, task):
        return api_client(self.admin2).post(
            self.URL,
            {
                "volunteer": self.volunteer.id,
                "assigned_class": assigned_class,
                "task": task,
                "instruction": "Race test.",
            },
            format="json",
        )

    def test_concurrent_sends_for_the_same_volunteer_and_day(self):
        barrier = new_barrier()
        original = VolunteerAssignment.full_clean

        def racing_full_clean(assignment, *args, **kwargs):
            result = original(assignment, *args, **kwargs)
            # both requests passed validation; none has saved the row yet
            wait_at(barrier)
            return result

        with mock.patch.object(VolunteerAssignment, "full_clean", racing_full_clean):
            outcomes = run_concurrently([
                lambda: self._send("1", "TEACHING"),
                lambda: self._send("4", "CHECKING"),
            ])

        rows = VolunteerAssignment.objects.filter(
            volunteer=self.volunteer, assignment_date=self.tomorrow
        ).count()
        emails = self.resend.Emails.send.call_count
        self.note("assignment send", outcomes, assignments=rows, emails_sent=emails)

        with self.subTest("database state"):
            self.assertEqual(rows, 1)
            self.assertEqual(emails, 1)
        # one assignment is created, the other is rejected with a 400
        with self.subTest("responses"):
            self.assert_statuses(outcomes, [201, 400])

    def test_request_that_validated_before_the_other_committed_gets_400(self):
        """
        The later timing window: request B passes the serializer's check, then
        request A is sent and committed completely, and only then B reaches
        full_clean() and finds A's row there. B must get the same 400.
        """
        from admin2.serializers import SendAssignmentSerializer

        b_validated = threading.Event()
        a_finished = threading.Event()
        original = SendAssignmentSerializer.validate_volunteer
        second_request = threading.local()

        def validate_then_wait(serializer, volunteer):
            result = original(serializer, volunteer)
            if getattr(second_request, "is_b", False):
                b_validated.set()
                if not a_finished.wait(BARRIER_TIMEOUT):
                    raise TimeoutError("request A did not finish")
            return result

        def request_b():
            second_request.is_b = True
            return self._send("4", "CHECKING")

        def request_a():
            try:
                if not b_validated.wait(BARRIER_TIMEOUT):
                    raise TimeoutError("request B did not reach its check")
                return self._send("1", "TEACHING")
            finally:
                a_finished.set()

        with mock.patch.object(SendAssignmentSerializer, "validate_volunteer", validate_then_wait):
            outcomes = run_concurrently([request_b, request_a])

        rows = VolunteerAssignment.objects.filter(
            volunteer=self.volunteer, assignment_date=self.tomorrow
        ).count()
        emails = self.resend.Emails.send.call_count
        self.note("assignment send, later window", outcomes, assignments=rows, emails_sent=emails)

        with self.subTest("database state"):
            self.assertEqual(rows, 1)
            self.assertEqual(emails, 1)
        with self.subTest("responses"):
            self.assert_statuses(outcomes, [201, 400])
