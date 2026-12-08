"""
Regression tests for JAAGO-014: assignment attachments must have content that
matches their extension. These cover format checks only, not malware scanning.
"""
import io
import os
import secrets
import shutil
import tempfile
import zipfile
from datetime import date
from unittest.mock import patch

from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework.test import APIClient, APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from accounts.models import UserProfile
from courses.models import Course, Subject
from teachers.models import Teacher

from .models import DailySchoolStatus, VolunteerAssignment
from .upload_validation import content_matches_extension

URL = "/api/admin2/assignments/send/"
TODAY = date(2026, 12, 7)  # Monday, so "tomorrow" is a valid Tuesday
MB = 1024 * 1024


def image_bytes(fmt):
    buf = io.BytesIO()
    Image.new("RGB", (4, 4), (10, 20, 30)).save(buf, format=fmt)
    return buf.getvalue()


def zip_bytes(*names):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        for name in names:
            z.writestr(name, "x")
    return buf.getvalue()


PNG = image_bytes("PNG")
JPEG = image_bytes("JPEG")
PDF = b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"
OLE = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1" + b"\x00" * 64
DOCX = zip_bytes("[Content_Types].xml", "word/document.xml")
XLSX = zip_bytes("[Content_Types].xml", "xl/workbook.xml")
TXT = b"plain synthetic notes\n"
HTML = b"<html><script>alert(1)</script></html>"

VALID = {
    "a.pdf": PDF, "a.png": PNG, "a.jpg": JPEG, "a.jpeg": JPEG, "a.doc": OLE,
    "a.docx": DOCX, "a.txt": TXT, "a.xls": OLE, "a.xlsx": XLSX,
    "upper.PDF": PDF, "utf16.txt": b"\xff\xfe" + "hi".encode("utf-16-le"),
}
MISMATCHED = {
    "html.pdf": HTML, "html.png": HTML, "html.jpg": HTML, "html.jpeg": HTML,
    "html.doc": HTML, "html.docx": HTML, "html.xls": HTML, "html.xlsx": HTML,
    "png_as.jpg": PNG, "png_as.jpeg": PNG, "jpeg_as.png": JPEG,
    "pdf_as.png": PDF, "png_as.pdf": PNG, "zip_as.docx": zip_bytes("a.txt"),
    "docx_as.xlsx": DOCX, "xlsx_as.docx": XLSX, "docx_as.doc": DOCX,
    "ole_as.docx": OLE, "bin_as.txt": b"abc\x00def", "exe_as.pdf": b"MZ\x90\x00" + b"\x00" * 20,
    "truncated.png": PNG[:20], "truncated.jpg": JPEG[:12], "garbage.png": PNG[:8] + b"junk",
    "badzip.docx": b"PK\x03\x04not really a zip",
}


class UploadContentTests(APITestCase):
    def setUp(self):
        self.media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.media, True)
        settings_override = override_settings(MEDIA_ROOT=self.media)
        settings_override.enable()
        self.addCleanup(settings_override.disable)
        for patcher in (
            patch("django.utils.timezone.localdate", return_value=TODAY),
            patch.dict(os.environ, {"RESEND_API_KEY": "test-not-real"}),
        ):
            patcher.start()
            self.addCleanup(patcher.stop)
        pw = secrets.token_urlsafe(12)
        admin = User.objects.create_user("up_admin2", "up_admin2@example.invalid", pw)
        UserProfile.objects.create(user=admin, role="ADMIN2", is_active=True)
        self.token = str(RefreshToken.for_user(admin).access_token)
        vu = User.objects.create_user("up_vol@example.invalid", "up_vol@example.invalid", pw)
        UserProfile.objects.create(user=vu, role="TEACHER_VOLUNTEER", is_active=True)
        self.volunteer = Teacher.objects.create(
            auth_user=vu, user_id="UPV001", name="Up Vol", course=Course.objects.create(name="C"),
            joining_year=2026, subject=Subject.objects.create(name="S"), email=vu.email,
            whatsapp_number="0", free_days=["Monday", "Tuesday", "Wednesday"], password="")
        DailySchoolStatus.objects.create(date=date(2026, 12, 8), status="REGULAR_CLASS", created_by=admin)

    def post(self, **files):
        client = APIClient(raise_request_exception=False)
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.token}")
        data = {"volunteer": self.volunteer.id, "assigned_class": "5", "task": "TEACHING",
                "instruction": "upload probe"}
        for key, (name, content) in files.items():
            data[key] = SimpleUploadedFile(name, content)
        with patch("admin2.views.resend") as resend_mock:
            resend_mock.Emails.send.return_value = {"id": "x"}
            response = client.post(URL, data, format="multipart")
        self.sent = resend_mock.Emails.send
        return response

    def stored_files(self):
        return [f for _, _, names in os.walk(self.media) for f in names]

    def assert_no_side_effects(self):
        self.assertEqual(VolunteerAssignment.objects.count(), 0)
        self.assertEqual(self.stored_files(), [])
        self.sent.assert_not_called()

    # ---- both validators, every format
    def test_valid_files_are_accepted_by_both_fields(self):
        for field in ("attachment", "homework_attachment"):
            for name, content in VALID.items():
                with self.subTest(field=field, name=name):
                    VolunteerAssignment.objects.all().delete()
                    r = self.post(**{field: (name, content)})
                    self.assertEqual(r.status_code, 201, r.content[:300])
                    self.sent.assert_called_once()

    def test_mismatched_content_is_rejected_by_both_fields(self):
        for field in ("attachment", "homework_attachment"):
            for name, content in MISMATCHED.items():
                with self.subTest(field=field, name=name):
                    r = self.post(**{field: (name, content)})
                    self.assertEqual(r.status_code, 400, r.content[:300])
                    self.assertIn(field, r.json())
                    self.assert_no_side_effects()

    def test_strict_image_matching(self):
        self.assertEqual(self.post(attachment=("p.png", PNG)).status_code, 201)
        VolunteerAssignment.objects.all().delete()
        for name in ("j.jpg", "j.jpeg"):
            VolunteerAssignment.objects.all().delete()
            self.assertEqual(self.post(attachment=(name, JPEG)).status_code, 201)
        for name, content in (("p.jpg", PNG), ("p.jpeg", PNG), ("j.png", JPEG)):
            with self.subTest(name=name):
                VolunteerAssignment.objects.all().delete()
                r = self.post(attachment=(name, content))
                self.assertEqual(r.status_code, 400)
                self.assertIn("attachment", r.json())

    def test_image_with_misleading_or_missing_extension_is_rejected(self):
        for name in ("image.exe", "image.html", "image", "image.png.exe", "image.svg"):
            with self.subTest(name=name):
                self.assertEqual(self.post(attachment=(name, PNG)).status_code, 400)
        self.assert_no_side_effects()

    def test_mixed_valid_and_invalid_fields_store_nothing(self):
        r = self.post(attachment=("ok.pdf", PDF), homework_attachment=("bad.pdf", HTML))
        self.assertEqual(r.status_code, 400)
        self.assert_no_side_effects()

    # ---- empty / oversized / existing rules
    def test_empty_files_are_rejected(self):
        for name in ("e.pdf", "e.png", "e.txt", "e.docx"):
            with self.subTest(name=name):
                self.assertEqual(self.post(attachment=(name, b"")).status_code, 400)
        self.assert_no_side_effects()

    def test_size_limit_is_unchanged(self):
        over = b"%PDF-" + b"0" * (10 * MB)
        self.assertEqual(self.post(attachment=("big.pdf", over)).status_code, 400)
        self.assertEqual(self.post(homework_attachment=("big.pdf", over)).status_code, 400)
        self.assert_no_side_effects()
        exact = b"%PDF-" + b"0" * (10 * MB - 5)
        self.assertEqual(self.post(attachment=("max.pdf", exact)).status_code, 201)

    def test_existing_extension_rules_are_unchanged(self):
        for name in ("evil.exe", "evil.html", "evil.svg", "evil.pdf.exe", "noext"):
            with self.subTest(name=name):
                self.assertEqual(self.post(attachment=(name, TXT)).status_code, 400)
        self.assert_no_side_effects()

    def test_no_attachment_still_works(self):
        self.assertEqual(self.post().status_code, 201)

    # ---- stored/emailed bytes and file pointer
    def test_valid_upload_is_stored_and_emailed_intact(self):
        r = self.post(attachment=("a.png", PNG), homework_attachment=("h.pdf", PDF))
        self.assertEqual(r.status_code, 201)
        assignment = VolunteerAssignment.objects.get()
        for field, expected in ((assignment.attachment, PNG), (assignment.homework_attachment, PDF)):
            with field.open("rb") as f:
                self.assertEqual(f.read(), expected)
        self.assertEqual(len(self.sent.call_args.args[0]["attachments"]), 2)

    def test_validator_resets_the_file_pointer(self):
        cases = {".pdf": PDF, ".png": PNG, ".jpg": JPEG, ".doc": OLE, ".docx": DOCX,
                 ".txt": TXT, ".xlsx": XLSX}
        for ext, content in cases.items():
            for payload in (content, HTML, content[:10]):
                with self.subTest(ext=ext, size=len(payload)):
                    f = io.BytesIO(payload)
                    f.seek(5)
                    content_matches_extension(f, ext)
                    self.assertEqual(f.tell(), 0)
