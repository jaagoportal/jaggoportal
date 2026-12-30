from pathlib import Path
from getpass import getpass
from dotenv import set_key
from django.core.validators import validate_email
from django.core.exceptions import ValidationError
import os
import sys
import subprocess

env = Path(__file__).with_name(".env")
if not env.exists():
    sys.exit("Run Start.cmd first.")
sender = input("Verified Brevo sender email > ").strip()
try:
    validate_email(sender)
except ValidationError:
    sys.exit("Invalid sender address.")
key = getpass("Brevo API key (hidden) > ").strip()
if not key or not key.isascii() or not key.isprintable() or " " in key:
    sys.exit("Invalid key format.")
values = dict(BREVO_API_KEY=key, BREVO_SENDER_EMAIL=sender)
for name, value in values.items():
    set_key(str(env), name, value)
print("Saved locally. Restart the backend to apply changes.")
if input("Send one test email to this sender address? [y/N] ").lower() == "y":
    sys.exit(subprocess.call([sys.executable, "manage.py", "test_real_email", sender],
        cwd=env.parent, env=dict(os.environ, DEBUG="true", USE_SQLITE="true",
        ALLOWED_HOSTS="localhost,127.0.0.1", CACHE_REDIS_URL="", DEMO_MODE="false", **values)))
