"""
Regression tests for the student-id oracle on the volunteer progress save
endpoint (related to JAAGO-026):

    POST /api/teachers/progress/        (alias: /api/teachers/progress/save/)

A volunteer working a Teaching session could tell an unknown student id (404)
from a real student of ANOTHER class (403 STUDENT_CLASS_MISMATCH). Students
outside the volunteer's working class must now look exactly like unknown ids.
A student of the volunteer's own class who is simply not marked present keeps
its specific message: the volunteer may already read that class's students.

All data is synthetic and created in the test database.
"""
import secrets
from datetime import timedelta

from django.contrib.auth.models import User
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from accounts.models import UserProfile
from admin2.models import VolunteerAssignment
from attendance.models import AttendanceSession, StudentAttendance
from courses.models import Course, Subject
from students.models import Student, StudentHomework

from .models import StudentProgress, Teacher, VolunteerWorkSession

ROUTES = ("/api/teachers/progress/", "/api/teachers/progress/save/")
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
NOT_FOUND = {"error": "Student not found."}


class ProgressStudentEnumerationTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        course, subject = Course.objects.create(name="PE Course"), Subject.objects.create(name="PE Subject")
        pw = secrets.token_urlsafe(12)
        self.user = User.objects.create_user("pe_vol@example.invalid", "pe_vol@example.invalid", pw)
        UserProfile.objects.create(user=self.user, role="TEACHER_VOLUNTEER", is_active=True)
        self.volunteer = Teacher.objects.create(
            auth_user=self.user, user_id="PEV001", name="PE Vol", course=course, joining_year=2026,
            subject=subject, email=self.user.email, whatsapp_number="0000000000", free_days=DAYS, password="")
        self.admin1 = User.objects.create_user("pe_admin1", "pe_admin1@example.invalid", pw)
        UserProfile.objects.create(user=self.admin1, role="ADMIN1", is_active=True)

        mk = lambda roll, cls: Student.objects.create(roll_no=roll, name=f"Synthetic {roll}", student_class=cls, school_name="S")
        self.eligible = mk("PE1001", "1")             # own class, present
        self.own_absent = mk("PE1002", "1")           # own class, not marked present
        self.other_present = mk("PE4001", "4")        # other class, present today
        self.other_absent = mk("PE4002", "4")         # other class, no attendance today
        self.missing_id = Student.objects.order_by("-id").first().id + 1000

        assignment = VolunteerAssignment.objects.create(
            volunteer=self.volunteer, assignment_date=timezone.localdate(), assigned_class="1", task="TEACHING",
            instruction="synthetic", email_status="SENT", created_by=self.user)
        self.assignment = assignment
        VolunteerWorkSession.objects.create(
            assignment=assignment, volunteer=self.volunteer, status="IN_PROGRESS",
            started_at=timezone.now() - timedelta(minutes=30), total_seconds=0)
        session = AttendanceSession.objects.create(
            admin=self.admin1, expires_at=timezone.now() + timedelta(minutes=30), is_active=True)
        for s in (self.eligible, self.other_present):
            StudentAttendance.objects.create(session=session, student=s, status="PRESENT")
        StudentAttendance.objects.create(session=session, student=self.own_absent, status="ABSENT")

    def client_for(self, user):
        client = APIClient(raise_request_exception=False)
        if user is not None:
            client.credentials(HTTP_AUTHORIZATION=f"Bearer {RefreshToken.for_user(user).access_token}")
        return client

    def save(self, student_id, route=ROUTES[0], user=None, **payload):
        body = {"student": student_id, "performance": "GOOD", "feedback": "ok", "homework_given": True}
        body.update(payload)
        return self.client_for(user or self.user).post(route, body, format="json")

    @staticmethod
    def observable(r):
        headers = tuple(sorted((k, v) for k, v in r.items() if k.lower() != "date"))
        return (r.status_code, r.content, headers)

    # ---- the oracle
    def test_unknown_id_and_other_class_students_are_indistinguishable(self):
        for route in ROUTES:
            with self.subTest(route=route):
                unknown = self.save(self.missing_id, route)
                self.assertEqual((unknown.status_code, unknown.json()), (404, NOT_FOUND))
                for label, student in (("other class, present", self.other_present), ("other class, absent", self.other_absent)):
                    with self.subTest(student=label):
                        self.assertEqual(self.observable(self.save(student.id, route)), self.observable(unknown))

    def test_scanning_ids_outside_the_working_class_reveals_nothing(self):
        ids = [self.missing_id, self.missing_id + 1, self.other_present.id, self.other_absent.id]
        self.assertEqual(len({self.observable(self.save(i)) for i in ids}), 1)

    def test_answer_does_not_depend_on_the_rest_of_the_request(self):
        # no oracle through validation order: bad input still gets the same 404
        for bad in ({"performance": "NOPE"}, {"performance": None}, {"homework_given": "maybe"}):
            with self.subTest(bad=bad):
                a, b = self.save(self.missing_id, **bad), self.save(self.other_present.id, **bad)
                self.assertEqual(self.observable(a), self.observable(b))

    def test_refused_requests_save_nothing_and_leak_nothing(self):
        for sid in (self.other_present.id, self.other_absent.id, self.missing_id):
            r = self.save(sid)
            for leaked in (b"PE4001", b"Synthetic", b"CLASS_MISMATCH", b"does not belong", b"assigned class"):
                self.assertNotIn(leaked, r.content)
        self.assertFalse(StudentProgress.objects.exists())
        self.assertFalse(StudentHomework.objects.exists())

    # ---- legitimate behaviour is preserved
    def test_eligible_student_progress_is_saved_and_updated(self):
        for route in ROUTES:
            with self.subTest(route=route):
                StudentProgress.objects.all().delete()
                StudentHomework.objects.all().delete()
                created = self.save(self.eligible.id, route)
                self.assertEqual(created.status_code, 201)
                self.assertEqual(created.json()["progress"]["performance"], "GOOD")
                updated = self.save(self.eligible.id, route, performance="POOR")
                self.assertEqual(updated.status_code, 200)
                self.assertEqual(StudentProgress.objects.get(student=self.eligible).performance, "POOR")

    def test_own_class_student_who_is_not_present_keeps_the_specific_message(self):
        r = self.save(self.own_absent.id)
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.json()["code"], "STUDENT_NOT_PRESENT")
        self.assertFalse(StudentProgress.objects.exists())

    def test_validation_for_eligible_students_is_unchanged(self):
        self.assertEqual(self.save(self.eligible.id, performance="NOPE").status_code, 400)
        self.assertEqual(self.save(self.eligible.id, homework_given=None).status_code, 400)
        self.assertEqual(self.save(self.eligible.id, homework_given="yes").status_code, 400)
        r = self.client_for(self.user).post(ROUTES[0], {"performance": "GOOD", "homework_given": True}, format="json")
        self.assertEqual((r.status_code, r.json()), (400, {"error": "student is required."}))

    def test_progress_students_list_still_shows_only_present_students_of_the_class(self):
        r = self.client_for(self.user).get("/api/teachers/students/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual([s["student_id"] for s in r.json()["students"]], [self.eligible.id])

    # ---- callers that never depended on the id
    def test_admin_and_anonymous_get_one_answer_for_any_id(self):
        for user, expected in ((self.admin1, 403), (None, 401)):
            with self.subTest(user=getattr(user, "username", "anonymous")):
                results = {self.observable(self.save(i, user=user) if user else self.client_for(None).post(
                    ROUTES[0], {"student": i, "performance": "GOOD", "homework_given": True}, format="json"))
                    for i in (self.eligible.id, self.other_present.id, self.missing_id)}
                self.assertEqual(len(results), 1)
                self.assertEqual(next(iter(results))[0], expected)
