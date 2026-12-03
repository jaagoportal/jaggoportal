"""Stage 3 independent verification against the LOCAL isolated audit server only.

Server: audit-backend (127.0.0.1:8010, audit/audit_db.sqlite3, locmem email, DEBUG off).
Data: synthetic accounts from audit/tests/e2e/seed_audit_db.py.
Writes a JSON result list to audit/stage3/verify_live.json. Bounded request counts only.
"""
import io
import json
import sys
from pathlib import Path

import requests
from openpyxl import load_workbook

BASE = "http://127.0.0.1:8010"
API = BASE + "/api"
PW = "Synthetic-Pass-123"
assert BASE.startswith("http://127.0.0.1:"), "local only"
results = []


def record(check, expected, observed, ok, note=""):
    results.append({"check": check, "expected": expected, "observed": observed, "pass": bool(ok), "note": note})
    print(("PASS " if ok else "FAIL ") + check + f" | expected {expected} | observed {observed}" + (f" | {note}" if note else ""))


def post(path, body=None, token=None, headers=None, **kw):
    h = dict(headers or {})
    if token:
        h["Authorization"] = "Bearer " + token
    return requests.post(API + path, json=body, headers=h, timeout=20, **kw)


def get(path, token=None, headers=None):
    h = dict(headers or {})
    if token:
        h["Authorization"] = "Bearer " + token
    return requests.get(API + path, headers=h, timeout=20)


# ---------- sign in (few requests, before throttle probes) ----------
a1 = post("/auth/login/", {"username": "t_admin1", "password": PW}).json()["tokens"]["access"]
a2 = post("/auth/login/", {"username": "t_admin2", "password": PW}).json()["tokens"]["access"]
va = post("/teachers/login/", {"user_id": "AUDA001", "password": PW}).json()["access"]
vb = post("/teachers/login/", {"user_id": "AUDB001", "password": PW}).json()["access"]

students = {s["roll_no"]: s for s in get("/admin2/students/total/", a2).json().get("students", [])} or None
if not students:
    data = get("/admin2/students/total/", a2).json()
    items = data if isinstance(data, list) else next(v for v in data.values() if isinstance(v, list))
    students = {s["roll_no"]: s for s in items}
sid = {roll: (s.get("id") or s.get("student_id")) for roll, s in students.items()}
class1, class4 = sid["T0001"], sid["T0003"]

# ---------- JAAGO-001 student records ----------
r = get(f"/students/{class4}/14-day-history/", va)
record("JAAGO-001 volunteer(Class 1) -> Class 4 student history", 403, r.status_code, r.status_code == 403)
r = get(f"/students/{class4}/xp/", va)
record("JAAGO-001 volunteer(Class 1) -> Class 4 student XP", 403, r.status_code, r.status_code == 403)
r = get(f"/students/{class1}/14-day-history/", va)
record("JAAGO-001 volunteer(Class 1) -> own-class student history", 200, r.status_code, r.status_code == 200)
r = get("/students/xp/leaderboard/", va)
record("JAAGO-001 volunteer -> leaderboard", 403, r.status_code, r.status_code == 403)
r = get(f"/students/{class4}/14-day-history/", a1)
record("JAAGO-001 Admin 1 -> student history", 403, r.status_code, r.status_code == 403)
r = get("/students/xp/leaderboard/", a2)
record("JAAGO-001 Admin 2 -> leaderboard", 200, r.status_code, r.status_code == 200)
r1, r2 = get("/students/999999/14-day-history/", va), get(f"/students/{class4}/14-day-history/", va)
record("S3 volunteer: unknown vs forbidden student id", "same status", f"{r1.status_code} vs {r2.status_code}",
       r1.status_code == r2.status_code, "differs = student-id existence oracle")
r = get("/students/999999/xp/", a2)
record("JAAGO-015 unknown student XP", 404, r.status_code, r.status_code == 404)

# ---------- JAAGO-002 student registration ----------
r = post("/students/register/", {"name": "Live Anon", "student_class": "3", "school_name": "Test School"})
record("JAAGO-002 anonymous student registration", 401, r.status_code, r.status_code == 401)
r = post("/students/register/", {"name": "Live By Volunteer", "student_class": "3", "school_name": "Test School"}, va)
record("JAAGO-002 volunteer student registration", 201, r.status_code, r.status_code == 201)

# ---------- Attendance integrity (Admin 1) ----------
r = post("/attendance/session/start/", {}, a2)
record("ATT Admin 2 start attendance session", 403, r.status_code, r.status_code == 403)
r = post("/attendance/session/start/", {}, va)
record("ATT volunteer start attendance session", 403, r.status_code, r.status_code == 403)
r = post("/attendance/session/start/", {}, a1)
record("ATT Admin 1 start attendance session", "200/201", r.status_code, r.status_code in (200, 201))
r = post("/attendance/students/save/", {"student": class1, "status": "PRESENT"}, va)
record("ATT volunteer marks attendance", 403, r.status_code, r.status_code == 403)
codes = [post("/attendance/students/save/", {"student": class1, "status": s}, a1).status_code for s in ("PRESENT", "PRESENT", "ABSENT")]
record("ATT Admin 1 repeated saves (upsert)", "200/201 each", codes, all(c in (200, 201) for c in codes))
r = post("/attendance/students/save/", {"student": class1, "status": "LATE"}, a1)
record("ATT invalid status", 400, r.status_code, r.status_code == 400)
post("/attendance/session/end/", {}, a1)
r = post("/attendance/students/save/", {"student": class1, "status": "PRESENT"}, a1)
record("ATT save after session ended", 400, r.status_code, r.status_code == 400)

# ---------- Volunteer isolation ----------
post("/teachers/session/start/", {}, va)
r = post("/teachers/progress/", {"student": class4, "performance": "GOOD", "feedback": "x", "homework_given": False}, va)
record("VOL volunteer A writes progress for Class 4 student", "400/403/404", r.status_code, r.status_code in (400, 403, 404))
r = get("/admin2/dashboard/", va)
record("VOL volunteer -> Admin 2 dashboard", 403, r.status_code, r.status_code == 403)
r = get("/attendance/history/", va)
record("VOL volunteer -> Admin 1 history", 403, r.status_code, r.status_code == 403)
r = get("/admin2/dashboard/", a1)
record("A1 Admin 1 -> Admin 2 dashboard", 403, r.status_code, r.status_code == 403)
r = post("/admin2/xp/adjust/", {"volunteer": 1, "points": 5, "reason": "x"}, a1)
record("A1 Admin 1 -> XP adjust", 403, r.status_code, r.status_code == 403)

# ---------- JAAGO-008 + access-request lifecycle ----------
r = post("/admin2/volunteer/request-access/", {"user_id": "AUDC001", "message": "please"})
body = r.text
record("JAAGO-008 request access (removed volunteer) response", "201, no email/name", f"{r.status_code} keys={sorted(r.json())}",
       r.status_code == 201 and "@" not in body and "Charlie" not in body)
r = post("/admin2/volunteer/request-access/", {"user_id": "AUDC001"})
record("JAAGO-008 repeat request response", "400, no email/name", f"{r.status_code} keys={sorted(r.json())}",
       r.status_code == 400 and "@" not in r.text and "Charlie" not in r.text)
r = post("/teachers/login/", {"user_id": "AUDC001", "password": PW})
record("ACC removed volunteer login before approval", 403, r.status_code, r.status_code == 403)
req_id = get("/admin2/access-requests/", a2).json()
req_list = req_id if isinstance(req_id, list) else next(v for v in req_id.values() if isinstance(v, list))
rid = [x for x in req_list if x.get("volunteer_user_id") == "AUDC001" and x.get("status") == "PENDING"][0]["id"]
r = post(f"/admin2/access-requests/{rid}/decide/", {"decision": "APPROVED"}, a1)
record("ACC Admin 1 approves access request", 403, r.status_code, r.status_code == 403)
r = post(f"/admin2/access-requests/{rid}/decide/", {"decision": "APPROVED"}, va)
record("ACC volunteer approves access request", 403, r.status_code, r.status_code == 403)
r = post(f"/admin2/access-requests/{rid}/decide/", {"decision": "APPROVED"}, a2)
record("ACC Admin 2 approves", 200, r.status_code, r.status_code == 200)
r = post(f"/admin2/access-requests/{rid}/decide/", {"decision": "REJECTED"}, a2)
record("ACC second decision on same request", 400, r.status_code, r.status_code == 400)
r = post("/teachers/login/", {"user_id": "AUDC001", "password": PW})
record("ACC volunteer login after approval", 200, r.status_code, r.status_code == 200)

# ---------- JWT lifecycle on removal / re-approval ----------
vb_id = [v for v in (lambda d: d if isinstance(d, list) else next(x for x in d.values() if isinstance(x, list)))(
    get("/admin2/volunteers/", a2).json()) if v.get("user_id") == "AUDB001"][0]["id"]
r = post(f"/admin2/volunteers/{vb_id}/remove/", {"reason": "stage3"}, a2)
record("JWT Admin 2 removes volunteer B", 200, r.status_code, r.status_code == 200)
r = get("/teachers/dashboard/", vb)
record("JWT volunteer B old token after removal", 401, r.status_code, r.status_code == 401)
post("/admin2/volunteer/request-access/", {"user_id": "AUDB001"})
req_list = (lambda d: d if isinstance(d, list) else next(x for x in d.values() if isinstance(x, list)))(get("/admin2/access-requests/", a2).json())
rid_b = [x for x in req_list if x.get("volunteer_user_id") == "AUDB001" and x.get("status") == "PENDING"][0]["id"]
post(f"/admin2/access-requests/{rid_b}/decide/", {"decision": "APPROVED"}, a2)
r = get("/teachers/dashboard/", vb)
record("JWT pre-removal token after re-approval", "observe", r.status_code, True,
       "200 means a token issued before removal works again after approval (no revocation list)")

# ---------- JAAGO-009 Excel ----------
reg = post("/teachers/register/", {
    "name": '=HYPERLINK("http://attacker.invalid/","x")', "course": 1, "joining_year": 2026, "subject": 1,
    "email": "formula.person@example.test", "whatsapp_number": "0000000000", "free_days":
    ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    "password": "Synthetic-Pass-456", "confirm_password": "Synthetic-Pass-456"})
record("JAAGO-009 setup: public registration with formula name", 201, reg.status_code, reg.status_code == 201)
post("/admin2/daily-status/", {"status": "REGULAR_CLASS", "scope": "tomorrow"}, a2)
requests.post(API + "/admin2/daily-status/?scope=tomorrow", json={"status": "REGULAR_CLASS"},
              headers={"Authorization": "Bearer " + a2}, timeout=20)
send = post("/admin2/assignments/send/", {"volunteer": reg.json().get("id"), "assigned_class": "5", "task": "TEACHING",
                                          "instruction": "-negative start"}, a2)
x = requests.get(API + "/admin2/assignments/export-excel/?all=true", headers={"Authorization": "Bearer " + a2}, timeout=30)
formula_cells, shown = [], []
if x.status_code == 200:
    ws = load_workbook(io.BytesIO(x.content)).active
    for row in ws.iter_rows():
        for c in row:
            if c.data_type == "f":
                formula_cells.append(c.coordinate)
            if isinstance(c.value, str) and ("HYPERLINK" in c.value or "negative" in c.value):
                shown.append(c.value[:20])
record("JAAGO-009 export has no formula cells", "[]", formula_cells, x.status_code == 200 and not formula_cells,
       f"assignment send {send.status_code}; stored text {shown}")

# ---------- JAAGO-010 reset uniformity ----------
k = post("/auth/forgot-password/", {"email": "t_admin2@example.test"})
u = post("/auth/forgot-password/", {"email": "nobody@example.test"})
record("JAAGO-010 reset response known vs unknown", "identical", f"{k.status_code}/{u.status_code}",
       k.status_code == u.status_code and k.json() == u.json())

# ---------- other config ----------
r = requests.options(API + "/courses/", headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"}, timeout=10)
record("CFG CORS arbitrary origin", "no ACAO", r.headers.get("access-control-allow-origin"), "access-control-allow-origin" not in {k.lower() for k in r.headers})
r = post("/auth/demo-login/", {"role": "ADMIN2"})
record("JAAGO-007 demo login with DEMO_MODE=false", 404, r.status_code, r.status_code == 404)

# ---------- JAAGO-003 throttling (last: consumes the per-IP budget) ----------
codes = [post("/auth/login/", {"username": "t_admin2", "password": "wrong-pass-1"}).status_code for _ in range(12)]
record("JAAGO-003 12 wrong admin logins, same IP", "429 appears", codes, 429 in codes)
spoof = [post("/auth/login/", {"username": "t_admin2", "password": "wrong-pass-1"},
              headers={"X-Forwarded-For": f"10.9.{i}.{i}"}).status_code for i in range(12)]
record("S3 12 wrong logins with rotating X-Forwarded-For", "429 appears", spoof, 429 in spoof,
       "no 429 = throttle bypass when DRF_NUM_PROXIES is unset")
s = requests.Session()
s.get(BASE + "/admin/login/", timeout=10)
csrf = s.cookies.get("csrftoken")
admin_codes = []
for _ in range(12):
    resp = s.post(BASE + "/admin/login/?next=/admin/", data={"username": "t_admin2", "password": "wrong-pass-1",
                                                             "csrfmiddlewaretoken": csrf},
                  headers={"Referer": BASE + "/admin/login/"}, timeout=10, allow_redirects=False)
    admin_codes.append(resp.status_code)
record("S3 12 wrong Django /admin/ logins", "429 or lockout", admin_codes, 429 in admin_codes,
       "200 each = login form re-rendered, unlimited guesses")

Path(__file__).with_name("verify_live.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
print(f"\n{sum(r['pass'] for r in results)}/{len(results)} checks passed")
sys.exit(0)
