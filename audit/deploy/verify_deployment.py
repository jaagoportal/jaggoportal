"""
Outside-in check of a deployed Jaago Portal (frontend + API).

Run it from your own machine against YOUR deployment only:

    python audit/deploy/verify_deployment.py --api https://api.example.org --frontend https://app.example.org

Standard library only. By default it sends a handful of read-only requests and
one POST to the demo-login endpoint (which must answer 404). Nothing else is
changed on the server.

--throttle-probe additionally sends up to 12 login attempts for a random,
non-existent username, each with a different X-Forwarded-For header, and
expects HTTP 429 (JAAGO-024). Use it once, on your own server, and expect that
your own IP is rate limited for about a minute afterwards.

Findings covered: JAAGO-003/024 (throttle probe), -007, -012, -025 (reachability).
Exit code 1 if any check FAILs.
"""

import argparse
import json
import secrets
import ssl
import sys
import urllib.error
import urllib.request
from urllib.parse import urlsplit, urlunsplit

PASS, WARN, FAIL = "PASS", "WARN", "FAIL"
TIMEOUT = 15
ONE_YEAR = 31536000


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


_OPENER = urllib.request.build_opener(_NoRedirect)


def request(url, method="GET", body=None, headers=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("User-Agent", "jaago-verify-deployment/1.0")
    if data is not None:
        req.add_header("Content-Type", "application/json")
    for name, value in (headers or {}).items():
        req.add_header(name, value)
    try:
        with _OPENER.open(req, timeout=TIMEOUT) as resp:
            return resp.status, {k.lower(): v for k, v in resp.headers.items()}, resp.read(65536)
    except urllib.error.HTTPError as err:
        return err.code, {k.lower(): v for k, v in err.headers.items()}, err.read(65536)


def hsts_max_age(value):
    for part in (value or "").split(";"):
        name, _, number = part.strip().partition("=")
        if name.lower() == "max-age" and number.strip().isdigit():
            return int(number)
    return 0


class Report:
    def __init__(self):
        self.rows = []

    def add(self, status, name, detail):
        self.rows.append((status, name, detail))

    def print(self):
        width = max(len(name) for _, name, _ in self.rows)
        for status, name, detail in self.rows:
            print(f"{status}  {name.ljust(width)}  {detail}")
        fails = sum(1 for row in self.rows if row[0] == FAIL)
        warns = sum(1 for row in self.rows if row[0] == WARN)
        print(f"\n{len(self.rows)} checks: {fails} FAIL, {warns} WARN")
        return fails


def check_https(report, label, base):
    parts = urlsplit(base)
    if parts.scheme != "https":
        report.add(WARN, f"{label} HTTPS", "Base URL is not https:// - TLS checks skipped.")
        return
    try:
        status, headers, _ = request(base + "/")
    except (ssl.SSLError, urllib.error.URLError) as exc:
        report.add(FAIL, f"{label} TLS", f"HTTPS request failed: {exc}")
        return
    report.add(PASS, f"{label} TLS", f"Valid certificate (HTTP {status}).")

    age = hsts_max_age(headers.get("strict-transport-security"))
    if age >= ONE_YEAR:
        report.add(PASS, f"{label} HSTS", f"max-age={age}.")
    elif age > 0:
        report.add(WARN, f"{label} HSTS", f"max-age={age}; raise to 31536000 once HTTPS is stable.")
    else:
        report.add(FAIL, f"{label} HSTS", "No Strict-Transport-Security header.")

    plain = urlunsplit(("http", parts.netloc, "/", "", ""))
    try:
        status, headers, _ = request(plain)
    except (urllib.error.URLError, OSError) as exc:
        report.add(PASS, f"{label} HTTP->HTTPS", f"Plain HTTP not served ({type(exc).__name__}).")
        return
    location = headers.get("location", "")
    if status in (301, 302, 307, 308) and location.startswith("https://"):
        report.add(PASS, f"{label} HTTP->HTTPS", f"{status} redirect to HTTPS.")
    else:
        report.add(FAIL, f"{label} HTTP->HTTPS", f"Plain HTTP answered {status} without an HTTPS redirect.")


def check_api(report, api):
    status, _, body = request(api + "/api/__jaago-verify-404__/")
    text = body.decode("utf-8", "replace")
    if "DEBUG = True" in text or "Using the URLconf defined in" in text:
        report.add(FAIL, "JAAGO-007 DEBUG", "API shows Django's debug 404 page: DEBUG is on.")
    else:
        report.add(PASS, "JAAGO-007 DEBUG", f"Unknown path answered {status} without the debug page.")

    status, _, body = request(api + "/api/auth/demo-login/", "POST", {"role": "ADMIN2"})
    if status == 404:
        report.add(PASS, "JAAGO-007 demo login", "Disabled (404).")
    elif status == 200 and b"access" in body:
        report.add(FAIL, "JAAGO-007 demo login", "Issues Admin 2 tokens without a password. Set DEMO_MODE=false.")
    else:
        report.add(WARN, "JAAGO-007 demo login", f"Answered {status}; expected 404.")

    status, headers, _ = request(api + "/api/auth/me/")
    for name, expected in (("x-content-type-options", "nosniff"), ("x-frame-options", "DENY")):
        value = headers.get(name, "")
        report.add(PASS if value.lower() == expected.lower() else FAIL,
                   f"API {name}", value or "missing")

    status, _, _ = request(api + "/admin/login/")
    report.add(WARN if status == 200 else PASS, "JAAGO-025 /admin/ exposure",
               "Django admin login is public (rate limited). Consider an IP allow-list."
               if status == 200 else f"/admin/login/ answered {status}.")


def check_frontend(report, frontend):
    status, headers, _ = request(frontend + "/")
    if status != 200:
        report.add(FAIL, "Frontend reachable", f"/ answered {status}.")
        return
    csp = headers.get("content-security-policy", "")
    report.add(PASS if "frame-ancestors" in csp else FAIL, "Frontend CSP frame-ancestors",
               csp or "missing")
    report.add(WARN if "script-src" not in csp else PASS, "Frontend CSP script-src",
               "Not set (known gap, JAAGO-012): needs per-request nonces." if "script-src" not in csp
               else "Set.")
    for name in ("x-content-type-options", "referrer-policy"):
        report.add(PASS if headers.get(name) else FAIL, f"Frontend {name}", headers.get(name, "missing"))


def throttle_probe(report, api):
    username = "jaago-verify-" + secrets.token_hex(6)
    for attempt in range(1, 13):
        forwarded = f"203.0.113.{attempt}"  # TEST-NET-3 documentation range
        status, _, _ = request(api + "/api/auth/login/", "POST",
                               {"username": username, "password": "not-a-real-password"},
                               {"X-Forwarded-For": forwarded})
        if status == 429:
            report.add(PASS, "JAAGO-024 XFF rotation", f"Blocked with 429 on attempt {attempt}.")
            return
        if status == 503:
            report.add(FAIL, "JAAGO-032 throttle cache", "Login answered 503: the rate-limit cache is down.")
            return
    report.add(FAIL, "JAAGO-024 XFF rotation",
               "12 attempts with rotating X-Forwarded-For were never blocked: check DRF_NUM_PROXIES.")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--api", required=True, help="API base URL, e.g. https://api.example.org")
    parser.add_argument("--frontend", help="Frontend base URL, e.g. https://app.example.org")
    parser.add_argument("--throttle-probe", action="store_true",
                        help="Send up to 12 failed logins to confirm rate limiting (JAAGO-024).")
    args = parser.parse_args()

    api = args.api.rstrip("/")
    report = Report()
    check_https(report, "API", api)
    check_api(report, api)
    if args.frontend:
        frontend = args.frontend.rstrip("/")
        check_https(report, "Frontend", frontend)
        check_frontend(report, frontend)
    if args.throttle_probe:
        throttle_probe(report, api)
    return 1 if report.print() else 0


if __name__ == "__main__":
    sys.exit(main())
