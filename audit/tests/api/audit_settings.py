"""Isolated settings for the JAAGO security audit.

Imports the project settings, then forces:
- a disposable SQLite database under audit/ (never db.sqlite3 or PostgreSQL),
- an in-memory email backend (no real email),
- no Resend key,
- a separate media folder,
- DEMO_MODE off unless a test overrides it.
"""
import os
import sys
from pathlib import Path

AUDIT_DIR = Path(__file__).resolve().parents[2]
BACKEND_DIR = AUDIT_DIR.parent / "backend"
sys.path.insert(0, str(BACKEND_DIR))

os.environ["USE_SQLITE"] = "true"
os.environ.setdefault("SECRET_KEY", "audit-local-only-not-a-real-secret")
os.environ.pop("RESEND_API_KEY", None)
os.environ.pop("JAAGO_EMAIL_PASSWORD", None)

from config.settings import *  # noqa: E402,F401,F403

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": AUDIT_DIR / "audit_db.sqlite3",
        "TEST": {"NAME": None},  # in-memory test database
    }
}
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
EMAIL_HOST_PASSWORD = ""
MEDIA_ROOT = AUDIT_DIR / "media-audit"
DEMO_MODE = False
ALLOWED_HOSTS = ["testserver", "localhost", "127.0.0.1"]
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]  # speed only, tests
