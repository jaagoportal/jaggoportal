"""T-AUTHZ-01..05: role matrix across every endpoint group.

Each request is sent with an EMPTY body: the goal is to prove the permission
layer rejects the caller before any business logic runs (401/403).
"""
from .fixtures import JaagoFixture

ADMIN1_ONLY = [
    ("post", "/api/attendance/session/start/"), ("get", "/api/attendance/session/current/"),
    ("post", "/api/attendance/session/end/"), ("get", "/api/attendance/students/"),
    ("post", "/api/attendance/students/save/"), ("get", "/api/attendance/volunteers/"),
    ("get", "/api/attendance/volunteers/current/"), ("post", "/api/attendance/volunteers/add/"),
    ("post", "/api/attendance/volunteers/add-playing-day/"), ("post", "/api/attendance/volunteers/save/"),
    ("get", "/api/attendance/summary/"), ("get", "/api/attendance/history/"),
]

ADMIN2_ONLY = [
    ("get", "/api/admin2/daily-status/"), ("post", "/api/admin2/daily-status/"),
    ("get", "/api/admin2/holidays/"), ("post", "/api/admin2/holidays/"),
    ("patch", "/api/admin2/holidays/1/"), ("get", "/api/admin2/dashboard/"),
    ("get", "/api/admin2/students/total/"), ("get", "/api/admin2/students/present-today/"),
    ("get", "/api/admin2/volunteers/"), ("get", "/api/admin2/volunteers/present-today/"),
    ("get", "/api/admin2/assignments/today/"), ("get", "/api/admin2/assignments/history/"),
    ("post", "/api/admin2/assignments/send/"), ("get", "/api/admin2/assignments/export-png/"),
    ("get", "/api/admin2/assignments/export-excel/"), ("post", "/api/admin2/assignments/1/retry-email/"),
    ("get", "/api/admin2/xp/1/"), ("post", "/api/admin2/xp/adjust/"),
    ("get", "/api/admin2/cautions/"), ("get", "/api/admin2/volunteers/1/status/"),
    ("post", "/api/admin2/volunteers/1/remove/"), ("get", "/api/admin2/access-requests/"),
    ("post", "/api/admin2/access-requests/1/decide/"),
]

VOLUNTEER_ONLY = [
    ("get", "/api/teachers/dashboard/"), ("get", "/api/teachers/today-assignment/"),
    ("get", "/api/teachers/work-mode/"), ("post", "/api/teachers/session/start/"),
    ("post", "/api/teachers/session/end/"), ("get", "/api/teachers/students/"),
    ("post", "/api/teachers/progress/"), ("get", "/api/teachers/progress/students/"),
    ("post", "/api/teachers/progress/save/"), ("get", "/api/teachers/special-added/available-work/"),
    ("post", "/api/teachers/special-added/select-work/"), ("get", "/api/teachers/special-added/current-work/"),
    ("get", "/api/teachers/checking/"), ("get", "/api/teachers/checking/students/1/"),
    ("post", "/api/teachers/checking/students/1/save/"), ("post", "/api/students/homework/1/complete/"),
]

# Student records: expected to be Admin 2 only (admin dashboard is the only caller).
STUDENT_RECORDS = [
    ("get", "/api/students/{sid}/xp/"),
    ("get", "/api/students/xp/leaderboard/"),
    ("get", "/api/students/{sid}/14-day-history/"),
]


class RoleMatrixTests(JaagoFixture):
    def check_denied(self, routes, users):
        for user in users:
            client = self.as_user(user)
            for method, path in routes:
                path = path.format(sid=self.student_4.id)
                with self.subTest(user=getattr(user, "username", "anonymous"), path=path, method=method):
                    status = getattr(client, method)(path, {}, format="json").status_code
                    expected = (401,) if user is None else (401, 403)
                    self.assertIn(status, expected)

    def test_admin1_routes_deny_others(self):
        self.check_denied(ADMIN1_ONLY, [None, self.admin2, self.vol_a.auth_user])

    def test_admin2_routes_deny_others(self):
        self.check_denied(ADMIN2_ONLY, [None, self.admin1, self.vol_a.auth_user])

    def test_volunteer_routes_deny_others(self):
        self.check_denied(VOLUNTEER_ONLY, [None, self.admin1, self.admin2])

    def test_student_records_denied_to_anonymous(self):
        self.check_denied(STUDENT_RECORDS, [None])

    def test_student_records_denied_to_volunteer(self):
        """A volunteer assigned to Class 1 must not read a Class 4 student's record."""
        # JAAGO-026: another class's student is answered with 404, identical
        # to an unknown student id, so ids cannot be enumerated. The
        # class-independent leaderboard route keeps its 401/403 denial.
        per_student = [r for r in STUDENT_RECORDS if "{sid}" in r[1]]
        other = [r for r in STUDENT_RECORDS if "{sid}" not in r[1]]
        client = self.as_user(self.vol_a.auth_user)
        for method, path in per_student:
            path = path.format(sid=self.student_4.id)
            with self.subTest(user=self.vol_a.auth_user.username, path=path, method=method):
                self.assertEqual(getattr(client, method)(path, {}, format="json").status_code, 404)
        self.check_denied(other, [self.vol_a.auth_user])

    def test_student_records_denied_to_admin1(self):
        self.check_denied(STUDENT_RECORDS, [self.admin1])

    def test_student_records_allowed_to_admin2(self):
        client = self.as_user(self.admin2)
        r = client.get(f"/api/students/{self.student_4.id}/14-day-history/")
        self.assertEqual(r.status_code, 200)

    def test_volunteer_can_read_student_of_assigned_class(self):
        client = self.as_user(self.vol_a.auth_user)
        self.assertEqual(client.get(f"/api/students/{self.student_1.id}/14-day-history/").status_code, 200)
        self.assertEqual(client.get(f"/api/students/{self.student_1.id}/xp/").status_code, 200)

    def test_student_registration_requires_login(self):
        r = self.client.post("/api/students/register/",
                             {"name": "Anon Created", "student_class": "3", "school_name": "Test School"},
                             format="json")
        self.assertIn(r.status_code, (401, 403), "anonymous users can create student records")

    def test_student_registration_allowed_for_volunteer_and_admins(self):
        for user in (self.vol_a.auth_user, self.admin1, self.admin2):
            with self.subTest(user=user.username):
                r = self.as_user(user).post(
                    "/api/students/register/",
                    {"name": f"By {user.username}", "student_class": "3", "school_name": "Test School"},
                    format="json")
                self.assertEqual(r.status_code, 201, r.content)
