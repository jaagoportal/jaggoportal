"""Transactional mail for Jaago Portal via Brevo HTTPS."""
import base64
import json
from http.client import HTTPSConnection

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.core.mail.backends.base import BaseEmailBackend


class EmailBackend(BaseEmailBackend):
    def __init__(self, fail_silently=False, **kwargs):
        super().__init__(**kwargs)
        self.fail_silently = fail_silently

    def send_messages(self, email_messages):
        count = 0
        for message in email_messages:
            if not message.recipients():
                continue
            try:
                self._send(message)
            except Exception:
                if not self.fail_silently:
                    raise
            else:
                count += 1
        return count

    def _send(self, message):
        if not settings.BREVO_API_KEY or not settings.DEFAULT_FROM_EMAIL:
            raise ImproperlyConfigured("Set BREVO_API_KEY and BREVO_SENDER_EMAIL.")
        payload = {
            "sender": {"email": settings.DEFAULT_FROM_EMAIL},
            "subject": message.subject,
            "htmlContent" if message.content_subtype == "html" else "textContent": message.body,
        }
        for field in ("to", "cc", "bcc"):
            addresses = getattr(message, field)
            if addresses:
                payload[field] = [{"email": address} for address in addresses]
        for name, data, _ in message.attachments:
            if isinstance(data, str):
                data = data.encode(message.encoding or "utf-8")
            payload.setdefault("attachment", []).append({
                "name": name, "content": base64.b64encode(data).decode("ascii")
            })
        connection = HTTPSConnection("api.brevo.com", timeout=20)
        try:
            connection.request("POST", "/v3/smtp/email", json.dumps(payload), {
                "api-key": settings.BREVO_API_KEY,
                "Content-Type": "application/json",
                "Accept": "application/json",
            })
            response = connection.getresponse()
            response.read()
            if response.status != 201:
                raise RuntimeError(f"Brevo rejected the email (HTTP {response.status}).")
        finally:
            connection.close()
