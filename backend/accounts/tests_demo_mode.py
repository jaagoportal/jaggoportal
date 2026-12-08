"""
Regression tests for JAAGO-007: DEMO_MODE (passwordless Admin 2 login) must not
start on a non-DEBUG deployment unless ALLOW_DEMO_IN_PRODUCTION=true is also set.

Startup behaviour is checked in a subprocess that imports config.settings with
a controlled environment (dotenv disabled so a local .env cannot interfere).
"""
import os
import subprocess
import sys
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.test import SimpleTestCase, override_settings
from rest_framework.test import APITestCase

from config.settings import _check_demo_mode

BACKEND_DIR = Path(__file__).resolve().parent.parent

PROBE = (
    "import dotenv; dotenv.load_dotenv = lambda *a, **k: False\n"
    "import config.settings as s\n"
    "print('RESULT', s.DEBUG, s.DEMO_MODE, s.ALLOW_DEMO_IN_PRODUCTION)\n"
)


def start_settings(**env):
    """Import config.settings in a clean subprocess; return the CompletedProcess."""
    clean = {
        k: v for k, v in os.environ.items()
        if k not in ("DEBUG", "DEMO_MODE", "ALLOW_DEMO_IN_PRODUCTION", "DRF_NUM_PROXIES")
    }
    clean["SECRET_KEY"] = "unit-test-key-not-a-real-secret"
    clean.update({k: v for k, v in env.items() if v is not None})
    return subprocess.run(
        [sys.executable, "-c", PROBE], cwd=BACKEND_DIR, env=clean,
        capture_output=True, text=True, timeout=60,
    )


class DemoModeStartupMatrixTests(SimpleTestCase):
    """Every row of the JAAGO-007 behaviour table, through real settings import."""

    def assertStarts(self, proc):
        self.assertEqual(proc.returncode, 0, proc.stderr[-600:])
        self.assertIn("RESULT", proc.stdout)

    def assertRefused(self, proc):
        self.assertNotEqual(proc.returncode, 0)
        self.assertIn("ImproperlyConfigured", proc.stderr)
        self.assertIn("ALLOW_DEMO_IN_PRODUCTION", proc.stderr)
        self.assertNotIn("RESULT", proc.stdout)

    def test_debug_true_demo_true_override_false_starts(self):
        p = start_settings(DEBUG="true", DEMO_MODE="true", ALLOW_DEMO_IN_PRODUCTION="false")
        self.assertStarts(p)
        self.assertNotIn("SECURITY WARNING", p.stderr)

    def test_debug_true_demo_false_starts(self):
        self.assertStarts(start_settings(DEBUG="true", DEMO_MODE="false", ALLOW_DEMO_IN_PRODUCTION="false"))

    def test_debug_false_demo_false_starts(self):
        p = start_settings(DEBUG="false", DEMO_MODE="false", ALLOW_DEMO_IN_PRODUCTION="false")
        self.assertStarts(p)
        self.assertIn("RESULT False False False", p.stdout)

    def test_debug_false_demo_true_override_false_refused(self):
        self.assertRefused(start_settings(DEBUG="false", DEMO_MODE="true", ALLOW_DEMO_IN_PRODUCTION="false"))

    def test_debug_false_demo_true_override_true_starts_with_warning(self):
        p = start_settings(DEBUG="false", DEMO_MODE="true", ALLOW_DEMO_IN_PRODUCTION="true")
        self.assertStarts(p)
        self.assertIn("RESULT False True True", p.stdout)
        self.assertIn("SECURITY WARNING", p.stderr)

    def test_defaults_when_all_unset_start_with_demo_off(self):
        p = start_settings()
        self.assertStarts(p)
        self.assertIn("RESULT False False False", p.stdout)

    def test_debug_unset_defaults_to_production_so_demo_is_refused(self):
        self.assertRefused(start_settings(DEMO_MODE="true"))

    def test_override_missing_or_blank_defaults_false(self):
        self.assertRefused(start_settings(DEBUG="false", DEMO_MODE="true"))
        self.assertRefused(start_settings(DEBUG="false", DEMO_MODE="true", ALLOW_DEMO_IN_PRODUCTION=""))

    def test_only_true_enables_override(self):
        for bad in ("1", "yes", "on", "tru", "false", "0", "True1", " true", "enabled"):
            with self.subTest(value=bad):
                self.assertRefused(
                    start_settings(DEBUG="false", DEMO_MODE="true", ALLOW_DEMO_IN_PRODUCTION=bad)
                )

    def test_true_is_case_insensitive_like_other_flags(self):
        self.assertStarts(start_settings(DEBUG="false", DEMO_MODE="true", ALLOW_DEMO_IN_PRODUCTION="TRUE"))

    def test_invalid_debug_value_fails_safe_to_production(self):
        # An unrecognised DEBUG value is treated as False, so demo mode is refused.
        self.assertRefused(start_settings(DEBUG="yes", DEMO_MODE="true", ALLOW_DEMO_IN_PRODUCTION="false"))

    def test_invalid_demo_value_fails_safe_to_off(self):
        p = start_settings(DEBUG="false", DEMO_MODE="yes")
        self.assertStarts(p)
        self.assertIn("RESULT False False False", p.stdout)

    def test_override_alone_does_not_enable_demo_mode(self):
        p = start_settings(DEBUG="false", ALLOW_DEMO_IN_PRODUCTION="true")
        self.assertStarts(p)
        self.assertIn("RESULT False False True", p.stdout)
        self.assertNotIn("SECURITY WARNING", p.stderr)


class CheckDemoModeUnitTests(SimpleTestCase):
    def test_matrix(self):
        cases = [
            # debug, demo, allow, raises, warns
            (True, True, False, False, False),
            (True, False, False, False, False),
            (False, False, False, False, False),
            (False, True, False, True, False),
            (False, True, True, False, True),
            (True, True, True, False, False),
            (False, False, True, False, False),
        ]
        for debug, demo, allow, raises, warns in cases:
            with self.subTest(debug=debug, demo=demo, allow=allow):
                if raises:
                    with self.assertRaises(ImproperlyConfigured):
                        _check_demo_mode(debug, demo, allow)
                elif warns:
                    with self.assertLogs("jaago.security", level="WARNING") as cm:
                        _check_demo_mode(debug, demo, allow)
                    self.assertIn("SECURITY WARNING", cm.output[0])
                else:
                    with self.assertNoLogs("jaago.security", level="WARNING"):
                        _check_demo_mode(debug, demo, allow)

    def test_test_environment_loaded_settings_are_consistent(self):
        # Guard: the settings the test process itself started with obey the rule.
        if settings.DEMO_MODE and not settings.DEBUG:
            self.assertTrue(settings.ALLOW_DEMO_IN_PRODUCTION)


class DemoLoginEndpointTests(APITestCase):
    URL = "/api/auth/demo-login/"

    @override_settings(DEMO_MODE=False)
    def test_unavailable_when_demo_mode_disabled(self):
        for role in ("ADMIN1", "ADMIN2", "VOLUNTEER"):
            r = self.client.post(self.URL, {"role": role}, format="json")
            self.assertEqual(r.status_code, 404, role)
            self.assertNotIn("tokens", r.json())

    @override_settings(DEMO_MODE=True)
    def test_still_works_when_deliberately_enabled(self):
        r = self.client.post(self.URL, {"role": "ADMIN2"}, format="json")
        self.assertEqual(r.status_code, 200)
        body = r.json()
        self.assertEqual(body["message"], "Demo login successful.")
        self.assertEqual(body["profile"]["role"], "ADMIN2")
        self.assertEqual(set(body["tokens"]), {"access"})
