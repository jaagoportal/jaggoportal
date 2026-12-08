"""
JAAGO-020: the duplicate-assignment check inside ``full_clean()``.

If the other request has already committed by the time this request reaches
``full_clean()``, the model's own unique check raises a Django
ValidationError. That one specific error must give the same 400 as the
serializer's check, and every other validation error must stay unhandled.

The serializer's check is replaced by a pass-through to reproduce the timing
in which it ran before the other request committed. Runs on any database; the
real two-thread version is in ``tests_concurrency_postgres.py``.
"""

import os
from datetime import timedelta
from unittest import mock

from django.contrib.auth.models import User
from django.core.exceptions import NON_FIELD_ERRORS, ValidationError as DjangoValidationError
from django.test import SimpleTestCase, TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import UserProfile
from courses.models import Course, Subject
from teachers.models import Teacher

from .models import VolunteerAssignment
from .serializers import SendAssignmentSerializer
from .views import is_duplicate_assignment_error

URL = "/api/admin2/assignments/send/"
MESSAGE = {"volunteer": ["This volunteer already has an assignment for tomorrow."]}


def unique_error(unique_check=("volunteer", "assignment_date"), code="unique_together"):
    error = DjangoValidationError(
        "Volunteer assignment with this Volunteer and Assignment date already exists.",
        code=code,
        params={"unique_check": unique_check},
    )
    return DjangoValidationError({NON_FIELD_ERRORS: [error]})


class DuplicateAssignmentErrorDetectionTests(SimpleTestCase):

    def test_the_real_unique_error_is_recognised(self):
        self.assertTrue(is_duplicate_assignment_error(unique_error()))

    def test_other_validation_errors_are_not(self):
        for error in (
            DjangoValidationError({"task": ["bad task"]}),
            DjangoValidationError("plain message"),
            unique_error(unique_check=("volunteer",)),
            unique_error(unique_check=("other", "assignment_date")),
            unique_error(code="unique"),
            DjangoValidationError({NON_FIELD_ERRORS: ["no code or params"]}),
            DjangoValidationError({NON_FIELD_ERRORS: [], "task": ["x"]}),
        ):
            with self.subTest(error=repr(error)):
                self.assertFalse(is_duplicate_assignment_error(error))


class FullCleanDuplicateTests(TestCase):

    def setUp(self):
        self.tomorrow = timezone.localdate() + timedelta(days=1)
        self.course = Course.objects.create(name="Science")
        self.subject = Subject.objects.create(name="Mathematics")
        self.admin2 = User.objects.create_user(username="adm2", password="Passw0rd-Long-1")
        UserProfile.objects.create(user=self.admin2, role="ADMIN2", is_active=True)
        user = User.objects.create_user(
            username="vol@example.com", email="vol@example.com", password="Passw0rd-Long-1"
        )
        self.volunteer = Teacher.objects.create(
            auth_user=user, user_id="VOL001", name="Vol", email="vol@example.com",
            course=self.course, subject=self.subject, joining_year=2026,
            whatsapp_number="9876543210", free_days=["Monday"], password="",
        )
        self.client = APIClient(raise_request_exception=False)
        self.client.force_authenticate(user=self.admin2)

        self.resend = mock.MagicMock()
        self.resend.Emails.send.return_value = {"id": "test-email-id"}
        for patcher in (
            mock.patch("admin2.views.resend", self.resend),
            mock.patch.dict(os.environ, {"RESEND_API_KEY": "test-key-not-real"}),
            # The serializer's own check ran before the other request
            # committed, so it let this request through.
            mock.patch.object(
                SendAssignmentSerializer, "validate_volunteer", lambda serializer, value: value
            ),
        ):
            patcher.start()
            self.addCleanup(patcher.stop)

    def send(self):
        return self.client.post(
            URL,
            {"volunteer": self.volunteer.id, "assigned_class": "4", "task": "CHECKING"},
            format="json",
        )

    def make_existing_assignment(self):
        return VolunteerAssignment.objects.create(
            volunteer=self.volunteer, assignment_date=self.tomorrow, assigned_class="1",
            task="TEACHING", email_status="SENT", created_by=self.admin2,
        )

    def test_duplicate_found_by_full_clean_is_a_400_with_no_email(self):
        existing = self.make_existing_assignment()

        response = self.send()

        self.assertEqual(response.status_code, 400, response.content[:200])
        self.assertEqual(response.json(), MESSAGE)
        rows = VolunteerAssignment.objects.filter(
            volunteer=self.volunteer, assignment_date=self.tomorrow
        )
        self.assertEqual(rows.count(), 1)
        self.assertEqual(rows.get().id, existing.id)
        self.assertEqual(self.resend.Emails.send.call_count, 0)

    def test_without_a_duplicate_the_assignment_is_still_sent_once(self):
        response = self.send()

        self.assertEqual(response.status_code, 201, response.content[:200])
        self.assertEqual(VolunteerAssignment.objects.filter(volunteer=self.volunteer).count(), 1)
        self.assertEqual(self.resend.Emails.send.call_count, 1)

    def test_other_validation_errors_from_full_clean_are_not_hidden(self):
        for error in (
            DjangoValidationError({"task": ["Some other problem."]}),
            unique_error(unique_check=("other", "assignment_date")),
        ):
            with self.subTest(error=repr(error)):
                with mock.patch.object(VolunteerAssignment, "full_clean", side_effect=error):
                    response = self.send()
                self.assertEqual(response.status_code, 500)
                self.assertEqual(VolunteerAssignment.objects.count(), 0)
                self.assertEqual(self.resend.Emails.send.call_count, 0)
