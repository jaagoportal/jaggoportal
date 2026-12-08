"""Regression tests for fixes that are not covered by the other audit modules."""
import os
from unittest import mock

from django.core.management import CommandError, call_command
from django.test import TestCase, override_settings

from admin2.views import excel_safe


class SeedDefaultPasswordTests(TestCase):
    """JAAGO-011: no default admin passwords outside local DEBUG runs."""

    def env_without_admin_passwords(self):
        env = {k: v for k, v in os.environ.items() if k not in ("ADMIN1_PASSWORD", "ADMIN2_PASSWORD")}
        return mock.patch.dict(os.environ, env, clear=True)

    @override_settings(DEBUG=False)
    def test_refuses_default_passwords_when_debug_off(self):
        with self.env_without_admin_passwords(), self.assertRaises(CommandError):
            call_command("seed_demo_data", verbosity=0)

    @override_settings(DEBUG=True)
    def test_allows_defaults_for_local_debug(self):
        with self.env_without_admin_passwords(), mock.patch("accounts.management.commands.seed_demo_data._demo_volunteer",
                                                            side_effect=RuntimeError("skip")):
            call_command("seed_demo_data", verbosity=0)


class ExcelSafeTests(TestCase):
    """JAAGO-009/027: excel_safe no longer rewrites text.

    Formula protection is done by storing exported strings as text cells
    (admin2.views.append_text_row), so the helper is a pass-through kept for
    import compatibility and must not add a visible apostrophe.
    """

    def test_prefixes(self):
        for value in ("=1+1", "+1", "-1", "@SUM(A1)", "\tx", "\rx"):
            self.assertEqual(excel_safe(value), value)

    def test_plain_values_unchanged(self):
        for value in ("Volunteer Alpha", "2026-12-03", 5, None, ""):
            self.assertEqual(excel_safe(value), value)
