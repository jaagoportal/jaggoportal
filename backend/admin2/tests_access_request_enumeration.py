"""
Regression tests for JAAGO-023: the public request-access endpoint must answer
every well-formed request identically, so an anonymous caller cannot tell which
volunteer IDs exist, which accounts are removed, or whether a request is
already pending. The request is still recorded for removed volunteers.
"""
import secrets

from django.contrib.auth.models import User
from django.core.cache import cache
from rest_framework.test import APIClient, APITestCase

from accounts.models import UserProfile
from courses.models import Course, Subject
from teachers.models import Teacher

from .models import VolunteerAccessRequest, VolunteerAccountStatus

URL = "/api/admin2/volunteer/request-access/"
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


class AccessRequestEnumerationTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        course = Course.objects.create(name="AR Course")
        subject = Subject.objects.create(name="AR Subject")
        self.volunteers = {}
        for code, account_status in (("ARA001", "ACTIVE"), ("ARC001", "CAUTION"), ("ARR001", "REMOVED"),
                                     ("ARR002", "REMOVED"), ("ARN001", None)):
            email = f"{code.lower()}@example.invalid"
            user = User.objects.create_user(username=email, email=email, password=secrets.token_urlsafe(12), first_name=code)
            UserProfile.objects.create(user=user, role="TEACHER_VOLUNTEER", is_active=True)
            teacher = Teacher.objects.create(
                auth_user=user, user_id=code, name=f"Name of {code}", course=course, joining_year=2026,
                subject=subject, email=email, whatsapp_number="0000000000", free_days=DAYS, password="",
            )
            if account_status:
                VolunteerAccountStatus.objects.update_or_create(volunteer=teacher, defaults={"status": account_status})
            self.volunteers[code] = teacher
        # ARR002 already has a pending request
        VolunteerAccessRequest.objects.create(volunteer=self.volunteers["ARR002"], message="first")

    def post(self, user_id, message="please restore", **kw):
        cache.clear()  # the 5/minute throttle is not what is under test here
        return APIClient(**kw).post(URL, {"user_id": user_id, "message": message}, format="json")

    def pending(self, code):
        return VolunteerAccessRequest.objects.filter(volunteer=self.volunteers[code], status="PENDING").count()

    # ---- the disclosure itself
    def test_every_kind_of_id_gets_an_identical_response(self):
        ids = ("ARA001", "ARC001", "ARR001", "ARR002", "ARN001", "NOSUCH99", "  ARA001  ")
        answers = {i: self.post(i) for i in ids}
        shapes = {(r.status_code, repr(r.json()), r.get("Content-Type")) for r in answers.values()}
        self.assertEqual(len(shapes), 1, {i: (r.status_code, r.json()) for i, r in answers.items()})
        any_response = next(iter(answers.values()))
        self.assertEqual(any_response.status_code, 202)

    def test_unknown_and_active_ids_are_indistinguishable(self):
        unknown, active = self.post("ZZZZ999"), self.post("ARA001")
        self.assertEqual((unknown.status_code, unknown.json()), (active.status_code, active.json()))

    def test_response_never_confirms_existence_removal_or_pending_state(self):
        for code in ("ARA001", "ARR001", "ARR002", "NOSUCH99"):
            with self.subTest(id=code):
                r = self.post(code)
                body = r.content.decode().lower()
                for word in ("not found", "does not require", "already pending", "not configured", "request_id",
                             "@example", "name of"):
                    self.assertNotIn(word, body)

    def test_response_headers_are_identical(self):
        keep = lambda r: {k: v for k, v in r.items() if k.lower() not in ("date", "content-length")}
        self.assertEqual(keep(self.post("NOSUCH99")), keep(self.post("ARR001")))
        self.assertEqual(self.post("NOSUCH99").get("Content-Length"), self.post("ARA001").get("Content-Length"))

    # ---- legitimate behaviour is preserved
    def test_removed_volunteer_request_is_still_recorded(self):
        before = VolunteerAccessRequest.objects.count()
        r = self.post("ARR001", message="Please restore my access.")
        self.assertEqual(r.status_code, 202)
        self.assertEqual(VolunteerAccessRequest.objects.count(), before + 1)
        req = VolunteerAccessRequest.objects.get(volunteer=self.volunteers["ARR001"])
        self.assertEqual((req.status, req.message), ("PENDING", "Please restore my access."))

    def test_duplicate_pending_request_is_not_duplicated(self):
        self.post("ARR002")
        self.post("ARR002")
        self.assertEqual(self.pending("ARR002"), 1)
        self.post("ARR001")
        self.post("ARR001")
        self.assertEqual(self.pending("ARR001"), 1)

    def test_non_removed_and_unknown_ids_create_no_request(self):
        before = VolunteerAccessRequest.objects.count()
        for code in ("ARA001", "ARC001", "ARN001", "NOSUCH99"):
            self.post(code)
        self.assertEqual(VolunteerAccessRequest.objects.count(), before)

    def test_message_is_the_one_the_frontend_displays_and_is_generic(self):
        body = self.post("ARR001").json()
        self.assertEqual(list(body), ["message"])  # the page shows response.data.message
        self.assertIn("removed", body["message"].lower())  # wording for the real volunteer, said conditionally
        self.assertIn("if", body["message"].lower())

    def test_missing_id_is_still_a_validation_error(self):
        for payload in ({}, {"user_id": ""}, {"user_id": "   "}):
            cache.clear()
            r = APIClient().post(URL, payload, format="json")
            self.assertEqual(r.status_code, 400)
            self.assertEqual(r.json(), {"detail": "Volunteer ID is required."})

    def test_endpoint_is_still_rate_limited_and_anonymous(self):
        cache.clear()
        codes = [APIClient().post(URL, {"user_id": f"X{i}"}, format="json").status_code for i in range(8)]
        self.assertEqual(codes[:5], [202] * 5)
        self.assertIn(429, codes[5:])

    # ---- authorized flow (Admin 2 decisions) is untouched
    def test_authenticated_callers_get_the_same_answer_as_anonymous(self):
        client = APIClient()
        client.force_authenticate(self.volunteers["ARA001"].auth_user)
        cache.clear()
        r = client.post(URL, {"user_id": "NOSUCH99"}, format="json")
        anon = self.post("NOSUCH99")
        self.assertEqual((r.status_code, r.json()), (anon.status_code, anon.json()))
