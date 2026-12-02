"""T-AUTHZ-06/07/09/10 and T-AUTH-05: volunteer resource isolation,
access-request disclosure, demo login."""
from django.test import override_settings
from rest_framework.test import APIClient

from admin2.models import VolunteerAccessRequest
from students.models import StudentHomework
from teachers.models import VolunteerWorkSession

from .fixtures import JaagoFixture


class VolunteerIsolationTests(JaagoFixture):
    def test_progress_for_student_outside_assigned_class_rejected(self):
        client = self.as_user(self.vol_a.auth_user)
        client.post("/api/teachers/session/start/", format="json")
        r = client.post("/api/teachers/progress/", {
            "student": self.student_4.id, "performance": "GOOD",
            "feedback": "cross-class write", "homework_given": False}, format="json")
        self.assertIn(r.status_code, (400, 403, 404))

    def test_checking_save_for_student_outside_class_rejected(self):
        client = self.as_user(self.vol_b.auth_user)
        client.post("/api/teachers/session/start/", format="json")
        r = client.post(f"/api/teachers/checking/students/{self.student_1.id}/save/",
                        {"homework_status": "DONE", "feedback": "x"}, format="json")
        self.assertIn(r.status_code, (400, 403, 404))

    def test_checking_detail_for_student_outside_class_rejected(self):
        client = self.as_user(self.vol_b.auth_user)
        client.post("/api/teachers/session/start/", format="json")
        r = client.get(f"/api/teachers/checking/students/{self.student_1.id}/")
        self.assertIn(r.status_code, (400, 403, 404))

    def test_volunteer_b_cannot_complete_volunteer_a_homework(self):
        session = VolunteerWorkSession.objects.create(
            assignment=self.assign_a, volunteer=self.vol_a, status="IN_PROGRESS")
        hw = StudentHomework.objects.create(student=self.student_1, assignment=self.assign_a,
                                            work_session=session, status="PENDING")
        r = self.as_user(self.vol_b.auth_user).post(f"/api/students/homework/{hw.id}/complete/", format="json")
        self.assertIn(r.status_code, (403, 404))
        hw.refresh_from_db()
        self.assertEqual(hw.status, "PENDING")


class AccessRequestDisclosureTests(JaagoFixture):
    URL = "/api/admin2/volunteer/request-access/"

    def test_responses_do_not_reveal_whether_volunteer_exists(self):
        unknown = APIClient().post(self.URL, {"user_id": "ZZZZ999"}, format="json")
        active = APIClient().post(self.URL, {"user_id": "AUDA001"}, format="json")
        self.assertEqual(unknown.status_code, active.status_code,
                         "different status codes reveal which volunteer IDs exist")

    def test_pending_request_response_has_no_personal_data(self):
        VolunteerAccessRequest.objects.create(volunteer=self.vol_c, message="please")
        r = APIClient().post(self.URL, {"user_id": "AUDC001"}, format="json")
        body = r.content.decode()
        self.assertNotIn("audc001@example.test", body, "volunteer email disclosed to anonymous caller")

    def test_only_admin2_can_decide(self):
        req = VolunteerAccessRequest.objects.create(volunteer=self.vol_c, message="please")
        for user in (self.admin1, self.vol_a.auth_user):
            r = self.as_user(user).post(f"/api/admin2/access-requests/{req.id}/decide/",
                                        {"decision": "APPROVED"}, format="json")
            self.assertIn(r.status_code, (401, 403))


class DemoLoginTests(JaagoFixture):
    URL = "/api/auth/demo-login/"

    @override_settings(DEMO_MODE=False)
    def test_disabled_returns_404(self):
        self.assertEqual(APIClient().post(self.URL, {"role": "ADMIN2"}, format="json").status_code, 404)

    @override_settings(DEMO_MODE=True)
    def test_enabled_issues_admin_token_without_password(self):
        """Documents the behaviour when DEMO_MODE is on: anyone gets an Admin 2 token."""
        r = APIClient().post(self.URL, {"role": "ADMIN2"}, format="json")
        self.assertEqual(r.status_code, 200)
        token = r.json()["tokens"]["access"] if "tokens" in r.json() else r.json().get("access")
        dash = APIClient()
        dash.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        self.assertEqual(dash.get("/api/admin2/dashboard/").status_code, 200)
