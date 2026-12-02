"""Seed the disposable audit database (audit/audit_db.sqlite3) with synthetic data.

Run from backend/:
  PYTHONPATH=.. DJANGO_SETTINGS_MODULE=audit.tests.api.audit_settings venv/Scripts/python.exe ../audit/tests/e2e/seed_audit_db.py
Refuses to run unless the active database is the audit SQLite file.
"""
import os
import sys
from datetime import timedelta
from pathlib import Path

import django

django.setup()

from django.conf import settings  # noqa: E402

db = settings.DATABASES["default"]
if db["ENGINE"] != "django.db.backends.sqlite3" or Path(db["NAME"]).name != "audit_db.sqlite3":
    sys.exit(f"Refusing to seed: active DB is {db['ENGINE']} {db['NAME']}")

from django.core.management import call_command  # noqa: E402
from django.utils import timezone  # noqa: E402

call_command("migrate", verbosity=0)

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "api"))
from admin2.models import DailySchoolStatus, VolunteerAssignment  # noqa: E402
from courses.models import Course, Subject  # noqa: E402
from students.models import Student  # noqa: E402

from audit.tests.api.fixtures import make_admin, make_volunteer  # noqa: E402
from django.contrib.auth.models import User  # noqa: E402

if User.objects.filter(username="t_admin1").exists():
    print("already seeded")
    sys.exit(0)

course = Course.objects.create(name="Audit Course")
subject = Subject.objects.create(name="Audit Maths")
admin1 = make_admin("t_admin1", "ADMIN1")
admin2 = make_admin("t_admin2", "ADMIN2")
vol_a = make_volunteer("AUDA001", "Volunteer Alpha", course, subject)
vol_b = make_volunteer("AUDB001", "Volunteer Bravo", course, subject)
make_volunteer("AUDC001", "Volunteer Charlie", course, subject, status="REMOVED")
for i, cls in enumerate(["LKG", "1", "1", "4", "7", "10"]):
    Student.objects.create(roll_no=f"T{i:04d}", name=f"Test Student {i}", student_class=cls,
                           school_name="Test School")
today = timezone.localdate()
DailySchoolStatus.objects.update_or_create(date=today, defaults={"status": "REGULAR_CLASS", "created_by": admin2})
VolunteerAssignment.objects.create(volunteer=vol_a, assignment_date=today, assigned_class="1",
                                   task="TEACHING", instruction="Synthetic teaching", email_status="SENT",
                                   created_by=admin2)
VolunteerAssignment.objects.create(volunteer=vol_b, assignment_date=today, assigned_class="4",
                                   task="CHECKING", instruction="Synthetic checking", email_status="SENT",
                                   created_by=admin2)
print("seeded", settings.DATABASES["default"]["NAME"], os.getpid())
