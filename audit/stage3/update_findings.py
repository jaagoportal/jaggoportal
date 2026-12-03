"""Stage 3: add verification fields to audit/findings.json and append new findings."""
import json
from collections import Counter
from pathlib import Path

p = Path(__file__).resolve().parents[1] / "findings.json"
f = json.loads(p.read_text(encoding="utf-8"))
by = {x["id"]: x for x in f}

V = {
    "JAAGO-001": ("fc981fa", "verify_live.py JAAGO-001 checks (6) + audit test_authz_matrix",
                  "Live: volunteer -> other-class student 403, own class 200, Admin 1 403, leaderboard volunteer 403 / Admin 2 200.",
                  "Verified-Fixed", "Volunteer access depends on today's assignment only; 404 vs 403 leaks student-id existence (JAAGO-026)."),
    "JAAGO-002": ("4f3638f", "verify_live.py JAAGO-002 + students.tests anonymous-rejection test",
                  "Live: anonymous 401, volunteer 201.", "Verified-Fixed",
                  "Landing page still sends anonymous visitors to the sign-up form (JAAGO-029)."),
    "JAAGO-003": ("b5f9169", "verify_live.py JAAGO-003 + S3 probes; in-process /admin/ probe",
                  "Same IP: 429 once the budget is used. Rotating X-Forwarded-For: 12 x 401, no 429. Django /admin/login/: 15 wrong passwords, all 200, no lockout.",
                  "Partially-Fixed",
                  "Header-spoofing bypass while DRF_NUM_PROXIES is unset (JAAGO-024); /admin/ login unthrottled (JAAGO-025); per-process counters (JAAGO-032)."),
    "JAAGO-004": ("9ac0707", "npm ls, npm audit, tsc, vite build, local page load",
                  "start-server-core 1.169.45 (fixed in >=1.169.39), seroval 1.8.4; npm audit lists no @tanstack package; tsc and build pass; pages render locally.",
                  "Verified-Fixed", "Verified by version/advisory data, not exploit replay. bun.lock not regenerated (JAAGO-032)."),
    "JAAGO-005": ("b2db029", "pip-audit, backend suite",
                  "pip-audit lists no djangorestframework advisory; 160/160 backend tests pass under audit and project settings.",
                  "Verified-Fixed", "No DoS replay performed."),
    "JAAGO-006": ("none", "git show 2de13a9 and 670f037 (masked output)",
                  "Values still in Git history (CHA****, MIS****, djan****). Rotation status unknown.",
                  "Not-Fixed", "Owner must rotate; history cleanup is a separate owner action."),
    "JAAGO-007": ("none", "verify_live.py demo-login check",
                  "DEMO_MODE=false -> 404 (verified live). DEMO_MODE=true still issues admin tokens (Stage 2 test). Production value unknown; local .env has it enabled.",
                  "Not-Fixed", "Anyone gets Admin 2 access if DEMO_MODE is on where real data lives."),
    "JAAGO-008": ("3490c79", "verify_live.py JAAGO-008 checks",
                  "Live: 201 with keys [message, request_id]; repeat 400 with [detail]; no name or email.",
                  "Verified-Fixed", "ID enumeration by status code remains (JAAGO-023)."),
    "JAAGO-009": ("edb29a6", "verify_live.py JAAGO-009 (public registration -> assignment -> export)",
                  "Live export: 0 formula cells; values stored as '=HYPERLINK... and '-negative start.",
                  "Verified-Fixed", "Apostrophe is stored as visible text (JAAGO-027)."),
    "JAAGO-010": ("87929ca", "verify_live.py JAAGO-010 + test_http_config SMTP-failure test",
                  "Live: known and unknown email both 200 with identical body; mocked SMTP failure gives the same response.",
                  "Verified-Fixed", "Reset tokens stay valid 3 days (JAAGO-030)."),
    "JAAGO-011": ("5cea08a", "Independent call_command with DEBUG=false and empty ADMIN passwords on a copy of the audit DB",
                  "CommandError raised before admin accounts were changed.", "Verified-Fixed",
                  "Courses/subjects are seeded before the guard (harmless). README/SETUP_GUIDE still show the local default password."),
    "JAAGO-012": ("none", "manage.py check --deploy; frontend build _headers",
                  "W004/W008 still reported; build _headers sets only cache-control.", "Unverified", "Depends on hosting platform."),
    "JAAGO-013": ("none", "code review", "No LOGGING setting on the fix branch.", "Not-Fixed", "Server errors invisible in production logs."),
    "JAAGO-014": ("none", "test_content_must_match_extension", "Still fails: HTML content named .pdf accepted.", "Not-Fixed", "Admin 2 only."),
    "JAAGO-015": ("fc981fa", "verify_live.py JAAGO-015", "Live: 404 for an unknown id.", "Verified-Fixed", "None."),
    "JAAGO-016": ("none", "test_removed_status_revealed_without_password", "Still fails: 403 for a wrong password.", "Not-Fixed", "Minor disclosure."),
    "JAAGO-017": ("none", "test_manual_xp_has_upper_bound", "Still fails: 10^12 accepted.", "Not-Fixed", "Admin 2 only."),
    "JAAGO-018": ("none", "test_authn refresh tests; live JWT checks",
                  "No refresh endpoint; removal invalidates existing tokens (live 401).", "Not-Fixed", "See also JAAGO-028."),
    "JAAGO-019": ("9ac0707 (seroval only)", "npm audit, npm ls, pip-audit",
                  "npm: 2 critical / 7 high / 7 moderate, traced to eslint (cross-spawn), TanStack devtools plugin (launch-editor, shell-quote, ws), axios Node-only redirect code, build-time zod, unused xlsx; none found in the server bundle. pip: Pillow 42, PyJWT 2.",
                  "Accepted-Risk", "Low reachability; upgrade in routine maintenance."),
    "JAAGO-020": ("none", "concurrency_probe.py (Stage 2)", "Observed on SQLite only.", "Unverified", "Re-test on PostgreSQL."),
    "JAAGO-021": ("none", "code review", "Legacy pages unchanged.", "Not-Fixed", "Low."),
    "JAAGO-022": ("none", "Stage 2 console capture", "Code unchanged on the fix branch; not re-run.", "Not-Fixed", "Low."),
    "JAAGO-023": ("none", "test_responses_do_not_reveal_whether_volunteer_exists",
                  "Still fails (404 vs 400); endpoint now throttled.", "Not-Fixed", "Low."),
}
for key, (commit, test, result, final, remaining) in V.items():
    x = by[key]
    x.setdefault("original_severity", x["severity"])
    x.setdefault("original_evidence", x["evidence"])
    x.update({"fix_commit": commit, "verification_test": test, "verification_result": result,
              "final_status": final, "remaining_risk": remaining, "status": final})

NEW = [
    ("JAAGO-024", "Rate limiting can be bypassed by rotating X-Forwarded-For (default configuration)", "High", "Authentication",
     "backend/config/settings.py (REST_FRAMEWORK NUM_PROXIES defaults to None)", "POST /api/auth/login/ and every throttled endpoint",
     "audit/stage3/verify_live.json: 12 wrong Admin 2 logins, each with a different X-Forwarded-For, returned [401 x 12] with no 429; without the header the same IP reached 429. DRF trusts the client X-Forwarded-For when NUM_PROXIES is None.",
     "POST /api/auth/login/ with a new X-Forwarded-For value on every attempt.",
     "The JAAGO-003 brute-force protection is ineffective unless DRF_NUM_PROXIES is set correctly in the deployment.",
     "Default NUM_PROXIES to 0 (no proxy) and set DRF_NUM_PROXIES to the real proxy count; use a shared cache for counters.",
     "Not-Fixed", "verify_live.py 'S3 12 wrong logins with rotating X-Forwarded-For'"),
    ("JAAGO-025", "Django admin login (/admin/login/) has no rate limit", "Medium", "Authentication",
     "backend/config/urls.py (admin/)", "POST /admin/login/",
     "In-process probe with DEBUG=false: 15 wrong passwords -> 15 x 200 with the error message, no lockout or 429. The bootstrap_superuser command creates a superuser with full database control.",
     "Repeated POST /admin/login/ with guessed passwords.",
     "Unlimited guessing against staff/superuser accounts wherever /admin/ is reachable.",
     "Restrict /admin/ by network, add login throttling/lockout, or disable it in production.",
     "Not-Fixed", "Stage 3 in-process admin login probe"),
    ("JAAGO-026", "Student record endpoints reveal whether a student id exists (404 vs 403)", "Low", "Authorization",
     "backend/students/student_records_views_14day.py:45; backend/students/views.py:229",
     "GET /api/students/<id>/14-day-history/, GET /api/students/<id>/xp/",
     "verify_live.json: a volunteer gets 404 for an unknown id and 403 for an existing other-class student.",
     "Iterate ids as a volunteer.", "Reveals which internal ids exist; no record data.",
     "Return 404 in both cases for non-Admin-2 callers.", "Not-Fixed",
     "verify_live.py 'S3 volunteer: unknown vs forbidden student id'"),
    ("JAAGO-027", "Excel export shows a leading apostrophe in sanitised cells", "Low", "Reliability",
     "backend/admin2/views.py:1016-1027", "GET /api/admin2/assignments/export-excel/",
     "verify_live.json: exported values \"'=HYPERLINK...\" and \"'-negative start\" keep the apostrophe as text, so Excel displays it.",
     "Export an assignment whose instruction starts with '-'.",
     "Cosmetic regression from JAAGO-009 for legitimate text starting with -, +, @.",
     "Prefix only values starting with '=' (the only ones openpyxl turns into formulas) or use the cell quotePrefix style.",
     "Not-Fixed", "verify_live.py JAAGO-009 check"),
    ("JAAGO-028", "A token issued before removal works again after the volunteer is re-approved", "Low", "Authentication",
     "backend/admin2/views.py:884 (auth_user.is_active set back to True)", "GET /api/teachers/dashboard/",
     "verify_live.json: volunteer B's pre-removal token -> 401 after removal, -> 200 after Admin 2 approved the access request.",
     "Remove, approve, then reuse the old token within its 30-minute lifetime.",
     "Small window that only opens after Admin 2 approval.",
     "Add a per-user token version or a token blacklist.", "Accepted-Risk",
     "verify_live.py 'JWT pre-removal token after re-approval'"),
    ("JAAGO-029", "Anonymous visitors are still sent to the student sign-up form", "Low", "Frontend",
     "frontend/src/routes/index.tsx (landing link to /student/signup); frontend/src/signup/StudentSignup.jsx", "/student/signup",
     "Stage 2 crawl: the landing page links /student/signup for anonymous visitors; after JAAGO-002 the form returns 401 and shows the sign-in hint only after submission.",
     "Open the landing page signed out and use the student card.", "Confusing flow; no security impact.",
     "Show the sign-in requirement before the form or hide the card for anonymous visitors.", "Not-Fixed",
     "Code review + JAAGO-002 live 401"),
    ("JAAGO-030", "Password reset links stay valid for 3 days", "Low", "Authentication",
     "backend/config/settings.py (PASSWORD_RESET_TIMEOUT not set)", "POST /api/auth/reset-password/<uid>/<token>/",
     "settings.PASSWORD_RESET_TIMEOUT = 259200 seconds (Django default). Tokens are single-use (Stage 2 test).",
     "Use a reset email up to 3 days later.", "Longer exposure if a mailbox is compromised.",
     "Set PASSWORD_RESET_TIMEOUT to about 1 hour.", "Not-Fixed", "Stage 3 settings check"),
    ("JAAGO-031", "Documentation does not match the fix branch", "Info", "Configuration",
     "ARCHITECTURE.md:175,233; SETUP_GUIDE.md:64-65; README.md:181", "n/a",
     "ARCHITECTURE.md still says student registration is AllowAny; SETUP_GUIDE.md says to copy .env.example (git-ignored, absent from the repo); README says no .env.example exists and does not mention backend/example.env, the THROTTLE_* variables or DRF_NUM_PROXIES; README has no test commands.",
     "n/a", "Operators may deploy without DRF_NUM_PROXIES or expect public student registration.",
     "Update the docs for JAAGO-001/002/003 and example.env.", "Not-Fixed", "Stage 3 documentation grep"),
    ("JAAGO-032", "Throttle counters are per process; bun.lock not updated", "Info", "Infrastructure",
     "backend/config/settings.py (no CACHES); frontend/bun.lock", "n/a",
     "No CACHES setting, so DRF uses LocMemCache per process; package-lock.json changed in 9ac0707 but bun.lock did not.",
     "n/a", "With several gunicorn workers the effective limit multiplies; a bun-based build may install old TanStack versions.",
     "Configure a shared cache; regenerate bun.lock if bun is used.", "Not-Fixed", "Code review"),
]
existing = {x["id"] for x in f}
for (fid, title, sev, cat, loc, ep, ev, steps, impact, fix, final, test) in NEW:
    if fid in existing:
        continue
    f.append({"id": fid, "title": title, "severity": sev, "category": cat, "file": loc, "endpoint": ep,
              "evidence": ev, "exploit_steps": steps, "impact": impact, "suggested_fix": fix, "status": final,
              "original_severity": sev, "original_evidence": "Found in Stage 3 independent verification.",
              "fix_commit": "none", "verification_test": test, "verification_result": ev,
              "final_status": final, "remaining_risk": impact})

p.write_text(json.dumps(f, indent=2, ensure_ascii=False), encoding="utf-8")
print(len(f), Counter((x["severity"], x["final_status"]) for x in f))
