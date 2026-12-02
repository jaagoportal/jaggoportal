"""T-REL-02: bounded concurrency probe against the LOCAL audit backend only (127.0.0.1:8010).

10 parallel identical attendance saves and 10 parallel student registrations.
Usage: backend/venv/Scripts/python.exe audit/tests/e2e/concurrency_probe.py
"""
import concurrent.futures as cf
import sys

import requests

BASE = "http://127.0.0.1:8010/api"
if not BASE.startswith("http://127.0.0.1:"):
    sys.exit("local only")

def login(u):
    r = requests.post(f"{BASE}/auth/login/", json={"username": u, "password": "Synthetic-Pass-123"}, timeout=10)
    return {"Authorization": "Bearer " + r.json()["tokens"]["access"]}

a1, a2 = login("t_admin1"), login("t_admin2")
students = requests.get(f"{BASE}/attendance/students/", headers=a1, timeout=10).json()
sid = students["students"][-1]["student_id"]

with cf.ThreadPoolExecutor(10) as ex:
    codes = list(ex.map(lambda _: requests.post(f"{BASE}/attendance/students/save/", headers=a1,
                                                json={"student": sid, "status": "PRESENT"}, timeout=20).status_code, range(10)))
print("attendance save codes", sorted(codes))

with cf.ThreadPoolExecutor(10) as ex:
    rolls = list(ex.map(lambda i: requests.post(f"{BASE}/students/register/", headers=a2,
                                                json={"name": f"Concurrent {i}", "student_class": "5", "school_name": "Test School"},
                                                timeout=20).json().get("roll_no"), range(10)))
print("roll numbers", sorted(map(str, rolls)), "unique", len(set(rolls)))
