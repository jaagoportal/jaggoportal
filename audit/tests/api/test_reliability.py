"""T-REL-02/03/04: duplicate submissions, mocked email failure, query counts."""
from datetime import timedelta
from unittest import mock

from django.db import connection
from django.test.utils import CaptureQueriesContext

from admin2.models import DailySchoolStatus, VolunteerAssignment
from attendance.models import StudentAttendance
from students.models import Student

from .fixtures import JaagoFixture


class ReliabilityTests(JaagoFixture):
    def test_duplicate_attendance_save_is_idempotent(self):
        client = self.as_user(self.admin1)
        for _ in range(5):
            client.post("/api/attendance/students/save/",
                        {"student": self.student_1.id, "status": "PRESENT"}, format="json")
        self.assertEqual(StudentAttendance.objects.filter(session=self.session, student=self.student_1).count(), 1)

    def test_duplicate_assignment_rejected(self):
        tomorrow = self.today + timedelta(days=1)
        DailySchoolStatus.objects.update_or_create(date=tomorrow, defaults={"status": "REGULAR_CLASS", "created_by": self.admin2})
        body = {"volunteer": self.vol_b.id, "assigned_class": "5", "task": "TEACHING", "instruction": "dup"}
        with mock.patch("admin2.views.resend.Emails.send", return_value={"id": "mock"}):
            codes = [self.as_user(self.admin2).post("/api/admin2/assignments/send/", body, format="json").status_code
                     for _ in range(3)]
        self.assertEqual(VolunteerAssignment.objects.filter(volunteer=self.vol_b, assignment_date=tomorrow).count(), 1,
                         codes)

    def test_email_provider_failure_is_graceful(self):
        tomorrow = self.today + timedelta(days=1)
        DailySchoolStatus.objects.update_or_create(date=tomorrow, defaults={"status": "REGULAR_CLASS", "created_by": self.admin2})
        with mock.patch("admin2.views.os.getenv",
                        side_effect=lambda k, d=None: "re_mock_key" if k == "RESEND_API_KEY" else d), \
             mock.patch("admin2.views.resend.Emails.send", side_effect=RuntimeError("provider down")):
            r = self.as_user(self.admin2).post("/api/admin2/assignments/send/", {
                "volunteer": self.vol_b.id, "assigned_class": "5", "task": "TEACHING", "instruction": "x"},
                format="json")
        self.assertLess(r.status_code, 500, r.content[:300])
        a = VolunteerAssignment.objects.get(volunteer=self.vol_b, assignment_date=tomorrow)
        self.assertEqual(a.email_status, "FAILED")

    def test_student_list_query_count_is_bounded(self):
        Student.objects.bulk_create([Student(roll_no=f"B{i:04d}", name=f"Bulk {i}", student_class="2",
                                             group="2", school_name="Test School") for i in range(200)])
        client = self.as_user(self.admin2)
        with CaptureQueriesContext(connection) as ctx:
            r = client.get("/api/admin2/students/total/")
        self.assertEqual(r.status_code, 200)
        self.assertLess(len(ctx.captured_queries), 20, f"{len(ctx.captured_queries)} queries for 200 students")

    def test_attendance_list_query_count_is_bounded(self):
        Student.objects.bulk_create([Student(roll_no=f"C{i:04d}", name=f"Bulk {i}", student_class="2",
                                             group="2", school_name="Test School") for i in range(200)])
        with CaptureQueriesContext(connection) as ctx:
            r = self.as_user(self.admin1).get("/api/attendance/students/")
        self.assertEqual(r.status_code, 200)
        self.assertLess(len(ctx.captured_queries), 20, f"{len(ctx.captured_queries)} queries for 200 students")
