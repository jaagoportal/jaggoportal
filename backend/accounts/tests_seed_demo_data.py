"""
JAAGO-007: ``seed_demo_data`` is development-only.

It inserts demo courses, subjects, admin accounts and a demo volunteer, so it
must refuse to run at all when DEBUG is off, even if admin passwords are
configured, and it must refuse before touching the database.

Django's test runner forces DEBUG=False, so the "development" cases switch it
on explicitly with override_settings.
"""
import io
from unittest import mock

from django.contrib.auth.models import User
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase, override_settings

from accounts.models import UserProfile
from courses.models import Course, Subject
from teachers.models import Teacher

PASSWORDS = {
    "ADMIN1_USERNAME": "seed-admin-one",
    "ADMIN1_PASSWORD": "Seed-Pass-One-123",
    "ADMIN2_USERNAME": "seed-admin-two",
    "ADMIN2_PASSWORD": "Seed-Pass-Two-456",
}
MODELS = (Course, Subject, User, UserProfile, Teacher)


def counts():
    return {model.__name__: model.objects.count() for model in MODELS}


def seed():
    out = io.StringIO()
    call_command("seed_demo_data", stdout=out)
    return out.getvalue()


@override_settings(DEBUG=True)
class SeedDemoDataInDevelopmentTests(TestCase):

    def test_seeds_the_demo_data_with_the_local_defaults(self):
        with mock.patch.dict("os.environ", {}, clear=False) as env:
            for name in PASSWORDS:
                env.pop(name, None)
            seed()

        # The demo volunteer step also creates its own "Demo Course" / "Demo Subject".
        self.assertTrue({"Primary School", "Middle School", "High School"}
                        <= set(Course.objects.values_list("name", flat=True)))
        self.assertTrue({"Mathematics", "Science", "English", "Social Studies", "Hindi"}
                        <= set(Subject.objects.values_list("name", flat=True)))
        for username, role in (("admin1", "ADMIN1"), ("admin2", "ADMIN2")):
            user = User.objects.get(username=username)
            self.assertTrue(user.is_active)
            self.assertEqual(user.profile.role, role)
            self.assertTrue(user.check_password("admin123"))
        self.assertTrue(Teacher.objects.filter(email="demo.volunteer@example.com").exists())

    def test_is_idempotent(self):
        seed()
        first = counts()
        seed()
        self.assertEqual(counts(), first)

    def test_explicit_passwords_and_usernames_are_still_used(self):
        with mock.patch.dict("os.environ", PASSWORDS):
            seed()

        one = User.objects.get(username=PASSWORDS["ADMIN1_USERNAME"])
        two = User.objects.get(username=PASSWORDS["ADMIN2_USERNAME"])
        self.assertTrue(one.check_password(PASSWORDS["ADMIN1_PASSWORD"]))
        self.assertTrue(two.check_password(PASSWORDS["ADMIN2_PASSWORD"]))
        self.assertFalse(User.objects.filter(username="admin1").exists())


@override_settings(DEBUG=False)
class SeedDemoDataRefusesOutsideDevelopmentTests(TestCase):

    def assert_refused(self):
        before = counts()
        with self.assertNumQueries(0):  # refused before any database read or write
            with self.assertRaises(CommandError) as raised:
                seed()
        message = str(raised.exception)
        self.assertIn("DEBUG=true", message)
        self.assertIn("development-only", message)
        self.assertEqual(counts(), before)
        return message

    def test_refuses_when_passwords_are_configured(self):
        with mock.patch.dict("os.environ", PASSWORDS):
            message = self.assert_refused()
        for value in PASSWORDS.values():  # the error never echoes configuration
            self.assertNotIn(value, message)

    def test_refuses_when_passwords_are_not_configured(self):
        with mock.patch.dict("os.environ", {}, clear=False) as env:
            for name in PASSWORDS:
                env.pop(name, None)
            self.assert_refused()

    def test_creates_nothing_at_all(self):
        with mock.patch.dict("os.environ", PASSWORDS):
            with self.assertRaises(CommandError):
                seed()
        self.assertEqual(counts(), {name: 0 for name in counts()})

    def test_refusal_happens_before_any_model_is_touched(self):
        with mock.patch.dict("os.environ", PASSWORDS), \
                mock.patch.object(Course.objects, "get_or_create") as courses, \
                mock.patch.object(Subject.objects, "get_or_create") as subjects, \
                mock.patch.object(User.objects, "get_or_create") as users, \
                mock.patch("accounts.management.commands.seed_demo_data._demo_volunteer") as volunteer:
            with self.assertRaises(CommandError):
                seed()
        for touched in (courses, subjects, users, volunteer):
            touched.assert_not_called()

    def test_existing_records_are_not_modified(self):
        user = User.objects.create_user(username=PASSWORDS["ADMIN1_USERNAME"], password="Keep-This-One-789")
        before = user.password
        with mock.patch.dict("os.environ", PASSWORDS):
            with self.assertRaises(CommandError):
                seed()
        user.refresh_from_db()
        self.assertEqual(user.password, before)
        self.assertTrue(user.check_password("Keep-This-One-789"))
        self.assertFalse(UserProfile.objects.filter(user=user).exists())
