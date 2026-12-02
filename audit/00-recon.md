# JAAGO Teaching Portal — Stage 1: Reconnaissance and Security Audit Plan

| Item | Value |
|---|---|
| Stage | 1 of 3 — reconnaissance and planning (read-only) |
| Date | 2026-12-03 |
| Branch audited | `new_main` at `79e28eb` (tracks `origin/new_main`) |
| Working tree | clean except untracked `.claude/` (local preview config) |
| Other branches | `main` at `9b32307` (README only beyond base), `demo2` local `0eea7c9` / `origin/demo2` `11c5c89` (separate redesign line, not audited in depth) |
| Changes made in this stage | Only this file (`audit/00-recon.md`). No code, config, dependency, database or Git history changes. |

Status labels used throughout: **Confirmed** (verified in code or by a read-only command), **Potential** (code suggests a weakness; needs a dynamic test in Stage 2), **Unverified** (cannot be checked from the repository), **Accepted risk**, **Not applicable**.

---

## 1. Executive system overview

The JAAGO Teaching Portal is a two-tier web application:

- **Frontend:** a TanStack Start (React 19, server-side rendered) app in `frontend/`. Built with Vite and Nitro; the default build target is Cloudflare Workers (`frontend/.output/server/wrangler.json` exists as a build artefact). It talks to the backend only through Axios (`frontend/src/services/api.js`) using a Bearer JWT kept in `localStorage`.
- **Backend:** a Django 6.1.1 + Django REST Framework API in `backend/`, authenticated with SimpleJWT. PostgreSQL by default; SQLite when `USE_SQLITE=true` (the local `.env` uses SQLite).

Users (verified against code):

| Actor | How they authenticate | Backend role check |
|---|---|---|
| Public visitor | none | `AllowAny` endpoints only |
| Admin 1 | `POST /api/auth/login/` (Django username/password) | `IsAdmin1` (`UserProfile.role == "ADMIN1"` or superuser) |
| Admin 2 | `POST /api/auth/login/` | `IsAdmin2` (`role == "ADMIN2"` or superuser) |
| Volunteer | `POST /api/teachers/login/` (volunteer user ID + password); the Django user's username is the volunteer's email | `IsTeacherVolunteer` (`role == "TEACHER_VOLUNTEER"`) |
| Demo users | `POST /api/auth/demo-login/` when `DEMO_MODE=true` | Real ADMIN1 / ADMIN2 / volunteer roles |
| Students | **No sign-in pathway is used by the app.** A `STUDENT` role and `IsStudent` permission exist in `accounts/permissions.py` but no view uses them. | n/a |

Top preliminary risks (all **Potential** until Stage 2 proves them, except where marked):

1. **Student registration is public** (`POST /api/students/register/`, `AllowAny`) although the business rule says students are registered by volunteers or admins.
2. **Student data readable by any signed-in user** — `/api/students/<id>/xp/`, `/api/students/<id>/14-day-history/`, `/api/students/xp/leaderboard/` use only `IsAuthenticated`, so any volunteer (or Admin 1) can read every student's record.
3. **No rate limiting anywhere** (Confirmed: zero throttle settings) — login, password reset, registration and access-request endpoints accept unlimited attempts.
4. **Demo login grants real admin roles** when `DEMO_MODE=true` (true in the local `.env`). Production value is Unverified.
5. **Secrets in Git history** (Confirmed, masked): hardcoded Admin 1/Admin 2 fallback passwords before commit `2de13a9`, and a `django-insecure-…` `SECRET_KEY` in the first commit `670f037`. Default seed credentials `admin1`/`admin2` with password `admin***` remain in `seed_demo_data.py`.
6. **Excel export formula injection** — user-controlled text (public volunteer names, instructions) is written with `openpyxl`, which treats strings starting with `=` as formulas.
7. **Frontend dependency advisories** (Confirmed by `npm audit`): 7 critical, 8 high, 7 moderate, including a reflected XSS advisory in `@tanstack/start-server-core` used by the SSR server, and an unfixed `xlsx` (SheetJS) advisory for a dependency that is never imported.

---

## 2. Actual technology stack

| Layer | Component | Version (source) |
|---|---|---|
| Frontend runtime | Node.js | v24.20.0 installed locally (README asks for 18+) |
| Frontend | React / React DOM | ^19.2.0 (`package.json`) |
| Frontend | TanStack Start / Router / Router plugin | 1.168.32 / 1.170.18 / 1.168.23 |
| Frontend | TanStack React Query | ^5.101.1 (installed at root, most pages use `useState`/`useEffect`) |
| Frontend | Axios | ^1.20.0 |
| Frontend | Vite | 8.1.5 via `@lovable.dev/vite-tanstack-config` (adds Nitro, Tailwind, devtools) |
| Frontend | TypeScript | ^5.8.3 (mixed `.tsx` and `.jsx`; ESLint config ignores `.jsx`) |
| Frontend | Other notable deps | zod ^3.25.76, react-hook-form, Radix UI, lucide-react, xlsx ^0.18.5 (unused) |
| Package manager | npm (`package-lock.json`) and bun (`bun.lock`, `bunfig.toml`) — two lockfiles | — |
| Backend runtime | Python | 3.12.10 in `backend/venv` |
| Backend | Django | 6.1.1 |
| Backend | Django REST Framework | 3.18.1 |
| Backend | djangorestframework-simplejwt / PyJWT | 5.5.1 / 2.14.0 |
| Backend | django-cors-headers | 4.9.0 |
| Backend | Pillow (PNG report), openpyxl (Excel export) | 12.3.0 / 3.1.5 |
| Backend | psycopg2-binary, gunicorn, python-dotenv | 2.9.13 / 26.2.0 / 1.2.3 |
| Backend | resend (assignment email) | **unpinned** in `requirements.txt` (2.55.0 installed) |
| Email | Gmail SMTP (password reset, cautions) and Resend API (assignment emails) | `settings.py`, `admin2/views.py` |
| Database | PostgreSQL (default) / SQLite (`USE_SQLITE=true`) | `settings.py` |

Not present in the repository (Confirmed by search): Dockerfile, docker-compose, `.github/workflows` or any CI config, `pyproject.toml`, Procfile, Vercel/Netlify/Render config, API documentation (Swagger/OpenAPI), GraphQL, Django `LOGGING` configuration, a committed `.env.example`.

---

## 3. Repository structure

```text
jaggoportal/
├── README.md, SETUP_GUIDE.md, ARCHITECTURE.md, CHANGES.md
├── .gitignore                 # ignores .env, .env.*, *.sqlite3, media/, venv/, node_modules/
├── backend/
│   ├── config/                # settings.py, urls.py, wsgi.py, asgi.py
│   ├── accounts/              # UserProfile, login, demo login, password reset, permissions, seed/bootstrap commands
│   ├── teachers/              # Teacher model, volunteer registration/login, dashboard, work sessions, progress, checking, special-added
│   ├── students/              # Student, StudentHomework, StudentXPTransaction, registration, XP, 14-day history, classes.py
│   ├── attendance/            # Holiday, AttendanceSession, StudentAttendance, VolunteerAttendance
│   ├── admin2/                # DailySchoolStatus, VolunteerAssignment, XP, cautions, account status, access requests, reports
│   ├── courses/               # Course, Subject (public lists)
│   ├── timetable/             # installed app with no models/urls
│   ├── .env (ignored)         # local config; .env.example also exists locally but is git-ignored by `.env.*`
│   └── db.sqlite3 (ignored)   # local development database
└── frontend/
    ├── src/routes/            # file-based routes (38 files)
    ├── src/landing/, auth/, signup/, admin1/, admin2/, volunteer/, components/, lib/, services/api.js
    ├── src/server.ts          # SSR entry wrapper (error page)
    ├── public/toolkit/, public/zippreview/   # legacy static HTML apps with a mock backend; served publicly
    ├── scripts/gen_schoolboy.py
    └── .output/ (ignored)     # local Nitro build output (Cloudflare target)
```

---

## 4. Frontend route inventory

Route guards: there are **no TanStack route-level guards** (`beforeLoad`) for role pages; protection relies entirely on backend permission checks (Confirmed by inspection; also recorded in ARCHITECTURE.md). This is acceptable only if every backend endpoint enforces role checks.

| Path | File | Audience | Backend endpoints called |
|---|---|---|---|
| `/` | `routes/index.tsx` | public | none (static content); one `dangerouslySetInnerHTML` used only for a static `<noscript>` style |
| `/toolkit` | `routes/toolkit.tsx` → iframe `/toolkit/index.html` | public | legacy static app; its `script.js` calls `http://127.0.0.1:8000/api` directly (hardcoded) |
| `/student/signup` | `signup/StudentSignup.jsx` | public (intended: volunteers/admins) | `POST /students/register/` |
| `/teacher/signup` | `signup/TeacherSignup.jsx` | public | `GET /courses/`, `GET /subjects/`, `POST /teachers/register/` |
| `/teacher/signin` | `auth/AuthPage.jsx` | public | `POST /teachers/login/`, `POST /auth/demo-login/` |
| `/teacher/forgot-password`, `/admin1/forgot-password`, `/admin2/forgot-password` | `AuthPage` | public | `POST /auth/forgot-password/` |
| `/teacher/reset-password`, `/admin1/reset-password`, `/admin2/reset-password`, `/reset-password/$uid/$token` | `ResetPasswordPage.jsx` | public | `POST /auth/reset-password/<uid>/<token>/` |
| `/volunteer/request-access` | `auth/VolunteerRequestAccess.jsx` | public (removed volunteers) | `POST /admin2/volunteer/request-access/` |
| `/volunteer/dashboard` | `routes/volunteer.dashboard.jsx` | volunteer | `GET /teachers/dashboard/`, `POST /teachers/session/start/`, `POST /teachers/session/end/` |
| `/volunteer/teaching` | `volunteer/VolunteerTeaching.jsx` | volunteer | `GET /teachers/students/`, `POST /teachers/progress/` |
| `/volunteer/checking` | `volunteer/VolunteerChecking.jsx` | volunteer | `GET /teachers/checking/`, `POST /teachers/checking/students/<id>/save/` |
| `/volunteer/special-added` | `volunteer/VolunteerSpecialAdded.jsx` | volunteer | `GET /teachers/special-added/available-work/`, `POST /teachers/special-added/select-work/` |
| `/admin1/signin` | `AuthPage` | public | `POST /auth/login/`, `POST /auth/demo-login/` |
| `/admin1/attendance-dashboard` | `admin1/Admin1Attendance.jsx` | Admin 1 | `GET /attendance/session/current/`, `POST /attendance/session/start/`, `POST /attendance/session/end/`, `GET /attendance/students/`, `POST /attendance/students/save/`, `GET /attendance/volunteers/current/`, `POST /attendance/volunteers/save/`, `GET /attendance/volunteers/`, `POST /attendance/volunteers/add/` |
| `/admin1/history` | `admin1/Admin1History.jsx` | Admin 1 | `GET /attendance/summary/`, `GET /attendance/history/` |
| `/admin2/signin` | `AuthPage` | public | `POST /auth/login/`, `POST /auth/demo-login/` |
| `/admin2`, `/admin2/` | `admin2/Admin2Layout.jsx` (shell), redirect to dashboard | Admin 2 | `GET /admin2/cautions/`, `GET /admin2/access-requests/` (badge counts) |
| `/admin2/dashboard` | `Admin2Dashboard.jsx` | Admin 2 | `GET /admin2/dashboard/`, `GET /admin2/daily-status/`, `GET /admin2/students/total/`, `GET /admin2/students/present-today/`, `GET /admin2/cautions/`, `GET /admin2/access-requests/` |
| `/admin2/overview` | `Admin2Overview.jsx` | Admin 2 | `GET /admin2/dashboard/` |
| `/admin2/school-day-status` | `Admin2SchoolDayStatus.jsx` | Admin 2 | `GET /admin2/daily-status/` (+`?scope=tomorrow`), `POST /admin2/daily-status/` |
| `/admin2/holidays` | `Admin2Holidays.jsx` | Admin 2 | `GET/POST /admin2/holidays/`, `PATCH /admin2/holidays/<id>/`, `GET /admin2/daily-status/` |
| `/admin2/students/` | `Admin2Students.jsx` | Admin 2 | `GET /admin2/students/total/`, `GET /admin2/students/present-today/` |
| `/admin2/students/$rollNo` | `Admin2StudentDetail.jsx` (param is the student **id**, despite the name) | Admin 2 | `GET /students/<id>/14-day-history/` |
| `/admin2/volunteers/` | `Admin2Volunteers.jsx` | Admin 2 | `GET /admin2/volunteers/`, `GET /admin2/volunteers/present-today/` |
| `/admin2/volunteers/$id` | `Admin2VolunteerDetail.jsx` | Admin 2 | `GET /admin2/volunteers/`, `GET /admin2/volunteers/<id>/status/`, `GET /admin2/xp/<id>/`, `GET /admin2/assignments/history/`, `GET /admin2/cautions/`, `POST /admin2/xp/adjust/`, `POST /admin2/volunteers/<id>/remove/` |
| `/admin2/roster` | `Admin2Roster.jsx` | Admin 2 | `GET /admin2/volunteers/`, `GET /admin2/assignments/today/?scope=tomorrow`, `POST /admin2/assignments/send/` (multipart) |
| `/admin2/assignments` | `Admin2Operations.jsx` | Admin 2 | `GET /admin2/assignments/history/`, `POST /admin2/assignments/<id>/retry-email/` |
| `/admin2/daily-png` | `Admin2Operations.jsx` | Admin 2 | `GET /admin2/assignments/today/`, `GET /admin2/assignments/export-png/`, `GET /admin2/assignments/export-excel/?all=true` |
| `/admin2/caution` | `Admin2Operations.jsx` | Admin 2 | `GET /admin2/cautions/` |
| `/admin2/access-requests` | `Admin2Operations.jsx` | Admin 2 | `GET /admin2/access-requests/`, `POST /admin2/access-requests/<id>/decide/` |

---

## 5. Complete API endpoint table

Base prefix `/api/` unless noted. "Global default" = `REST_FRAMEWORK.DEFAULT_PERMISSION_CLASSES = IsAuthenticated`, `DEFAULT_AUTHENTICATION_CLASSES = JWTAuthentication`. No endpoint sets throttling. "Used" = a frontend caller exists in `frontend/src`.

### 5.1 Accounts (`backend/accounts/`)

| Method | Path | View (file:line) | Permission | Input | Models | Used | Notes |
|---|---|---|---|---|---|---|---|
| POST | `/api/auth/login/` | `LoginView` (views.py:34) | AllowAny | `username`, `password` (LoginSerializer) | User, UserProfile | yes | No throttle. Does not check volunteer `VolunteerAccountStatus` (relies on `User.is_active`). Returns user email in response. |
| POST | `/api/auth/demo-login/` | `DemoLoginView` (demo.py:92) | AllowAny, `authentication_classes=[]` | `role` ∈ ADMIN1/ADMIN2/VOLUNTEER | User, UserProfile, Teacher, Course, Subject | yes | 404 unless `DEMO_MODE=true`. Creates/updates demo users and issues real admin JWTs. |
| POST | `/api/auth/forgot-password/` | `PasswordResetRequestView` (views.py:90) | AllowAny | `email` | User | yes | Uniform 200 response, but `send_mail(fail_silently=False)` raises (500) only when the email exists and SMTP fails → potential account-existence oracle. Reset base URL default here is `localhost:5173`, settings default is `localhost:8080` (inconsistent). |
| POST | `/api/auth/reset-password/<uidb64>/<token>/` | `PasswordResetConfirmView` (views.py:156) | AllowAny | `new_password`, confirm | User | yes | Uses Django `default_token_generator` and `validate_password`. Token lifetime = `PASSWORD_RESET_TIMEOUT` default (3 days). |
| GET | `/api/auth/me/` | `CurrentUserView` (views.py:213) | IsAuthenticated | — | User, UserProfile | **no** | Orphan from the frontend's point of view. |

### 5.2 Courses (`backend/courses/`, mounted at `/api/`)

| Method | Path | View | Permission | Used | Notes |
|---|---|---|---|---|---|
| GET | `/api/courses/` | `CourseListView` (views.py:8) | AllowAny | yes | ARCHITECTURE.md lists `/api/courses/courses/`; actual path is `/api/courses/` (doc drift). |
| GET | `/api/subjects/` | `SubjectListView` (views.py:14) | AllowAny | yes | Same doc drift. |

### 5.3 Teachers / volunteers (`backend/teachers/`, `/api/teachers/`)

| Method | Path | View (file:line) | Permission | Removal check | Used | Notes |
|---|---|---|---|---|---|---|
| POST | `register/` | `TeacherRegistrationView` (views.py:22) | AllowAny | n/a | yes | Creates Django User (username = email) + Teacher. No throttle; no CAPTCHA. Name is later written into Excel/PNG exports. |
| POST | `login/` | `TeacherLoginView` (views.py:38) | AllowAny | yes (403 `VOLUNTEER_REMOVED`) | yes | Legacy path creates a Django user for pre-link volunteers. No throttle. |
| GET | `dashboard/` | `VolunteerDashboardView` (volunteer_views.py:264) | IsTeacherVolunteer | yes | yes | |
| GET | `today-assignment/` | `VolunteerTodayAssignmentView` (volunteer_views.py:389) | IsTeacherVolunteer | yes | **no** | Orphan. |
| GET | `work-mode/` | `VolunteerWorkModeView` (work_mode_views.py:74) | IsTeacherVolunteer | yes | **no** | Orphan. |
| POST | `session/start/` | `VolunteerWorkSessionStartView` (volunteer_views.py:496) | IsTeacherVolunteer | yes | yes | |
| POST | `session/end/` | `VolunteerWorkSessionEndView` (volunteer_views.py:786) | IsTeacherVolunteer | yes | yes | |
| GET | `students/` | `VolunteerProgressStudentsView` (volunteer_progress_views.py:214) | IsTeacherVolunteer | yes | yes | Filters students by assignment group. |
| GET | `progress/students/` | same view (alias) | IsTeacherVolunteer | yes | **no** | Duplicate alias. |
| POST | `progress/` | `VolunteerProgressSaveView` (volunteer_progress_views.py:390) | IsTeacherVolunteer | yes | yes | Rejects `student.group != assignment.assigned_class`. |
| POST | `progress/save/` | same view (alias) | IsTeacherVolunteer | yes | **no** | Duplicate alias. |
| GET | `special-added/available-work/` | `SpecialAddedAvailableWorkView` (special_added_views.py:175) | IsAuthenticated + IsTeacherVolunteer | yes | yes | |
| POST | `special-added/select-work/` | `SpecialAddedSelectWorkView` (special_added_views.py:271) | IsAuthenticated + IsTeacherVolunteer | yes | yes | Concurrency (two volunteers selecting the same work) to test. |
| GET | `special-added/current-work/` | `SpecialAddedCurrentWorkView` (special_added_views.py:465) | IsAuthenticated + IsTeacherVolunteer | yes | **no** | Orphan. |
| GET | `checking/` | `VolunteerCheckingDashboardView` (volunteer_checking_views.py:392) | IsTeacherVolunteer | yes | yes | |
| GET | `checking/students/<int:student_id>/` | `VolunteerCheckingStudentDetailView` (…:577) | IsTeacherVolunteer | yes | **no** | Scoped to present students of the volunteer's assigned class (read). |
| POST | `checking/students/<int:student_id>/save/` | `VolunteerCheckingSaveView` (…:705) | IsTeacherVolunteer | yes | yes | Rejects wrong-group students (…:848). |

### 5.4 Students (`backend/students/`, `/api/students/`)

| Method | Path | View (file:line) | Permission | Used | Notes |
|---|---|---|---|---|---|
| POST | `register/` | `StudentRegistrationView` (views.py:29) | **AllowAny** | yes | Business rule says students are registered by volunteers/admins. Anyone can create Student rows and consume the global roll sequence. UKG rejected by serializer. |
| POST | `homework/<int:homework_id>/complete/` | `StudentHomeworkCompleteView` (views.py:35) | IsAuthenticated + IsTeacherVolunteer | **no** | Ownership check: assignment owner, or special-added volunteer who owns the work session. |
| GET | `<int:student_id>/xp/` | `StudentXPView` (views.py:187) | **IsAuthenticated only** | **no** | Any role reads any student's XP and transactions. `Student.objects.get()` raises `DoesNotExist` → likely 500 for unknown ids. |
| GET | `xp/leaderboard/` | `StudentXPLeaderboardView` (views.py:232) | **IsAuthenticated only** | **no** | Returns every student's name, roll number, class, school and XP; unpaginated. |
| GET | `<int:student_id>/14-day-history/` | `Student14DayHistoryView` (student_records_views_14day.py:18) | **IsAuthenticated only** | yes (Admin 2 page) | Any role reads any student's attendance/homework/XP history. |

### 5.5 Attendance (`backend/attendance/`, `/api/attendance/`) — all `IsAuthenticated + IsAdmin1`

| Method | Path | View (views.py line) | Used | Notes |
|---|---|---|---|---|
| POST | `session/start/` | `StartAttendanceSessionView` (164) | yes | Holiday check; session expiry window. |
| GET | `session/current/` | `CurrentAttendanceSessionView` (225) | yes | |
| POST | `session/end/` | `EndAttendanceSessionView` (264) | yes | |
| GET | `students/` | `StudentAttendanceListView` (316) | yes | Returns all students (name, roll, class). |
| POST | `students/save/` | `SaveStudentAttendanceView` (391) | yes | Duplicate/concurrent save behaviour to test. |
| GET | `volunteers/` | `VolunteerListView` (512) | yes | Excludes REMOVED volunteers. |
| GET | `volunteers/current/` | `CurrentVolunteerAttendanceView` (589) | yes | |
| POST | `volunteers/add/` | `AddVolunteerAttendanceView` (747) | yes | Blocks REMOVED volunteers (836). |
| POST | `volunteers/add-playing-day/` | `AddPlayingDayAttendanceView` (925) | **no** | Orphan. |
| POST | `volunteers/save/` | `SaveVolunteerAttendanceView` (1066) | yes | Triggers XP and caution signals. |
| GET | `summary/` | `TodayAttendanceSummaryView` (1218) | yes | |
| GET | `history/` | `AttendanceHistoryView` (1304) | yes | |

### 5.6 Admin 2 (`backend/admin2/`, `/api/admin2/`) — `Admin2BaseView` = `IsAuthenticated + IsAdmin2` unless noted

| Method | Path | View (file:line) | Used | Notes |
|---|---|---|---|---|
| GET, POST | `daily-status/` (`?scope=today|tomorrow`) | `DailySchoolStatusView` (views.py:70) | yes | POST of PLAYING_DAY sends email to all volunteers. |
| GET, POST | `holidays/` | `HolidayListCreateView` (holiday_views.py:26; base `IsAdmin2`) | yes | |
| PATCH | `holidays/<int:holiday_id>/` | `HolidayDetailView` (holiday_views.py:76) | yes | |
| GET | `dashboard/` | `Admin2DashboardView` (175) | yes | |
| GET | `students/total/` | `TotalStudentsView` (224) | yes | All students, unpaginated. |
| GET | `students/present-today/` | `PresentStudentsTodayView` (243) | yes | |
| GET | `volunteers/` | `RegisteredVolunteersView` (279) | yes | Includes volunteer email (PII) for Admin 2. |
| GET | `volunteers/present-today/` | `PresentVolunteersTodayView` (298) | yes | |
| GET | `assignments/today/` (`?scope=`) | `TodayAssignmentsView` (334) | yes | |
| GET | `assignments/history/` | `AssignmentHistoryView` (368) | yes | |
| POST | `assignments/send/` | `SendAssignmentView` (386; Multipart/Form/JSON parsers) | yes | File upload (extension allow-list + 10 MB, `admin2/serializers.py:309,355`); sends Resend email. No content sniffing; original filename used under `MEDIA_ROOT`. |
| GET | `assignments/export-png/` | `DailyReportPNGView` (902) | yes | Pillow image rendering of names. |
| GET | `assignments/export-excel/` | `AssignmentExcelExportView` (1016) | yes | `worksheet.append([...])` of user text (views.py:1135) → formula-injection candidate. |
| POST | `assignments/<int:assignment_id>/retry-email/` | `RetryAssignmentEmailView` (1201; `IsAdmin2` only) | yes | |
| GET | `xp/<int:volunteer_id>/` | `VolunteerXPView` (605) | yes | |
| POST | `xp/adjust/` | `ManualXPView` (638) | yes | `points` IntegerField + `validate_points` (serializers.py:425-432); bounds to verify. |
| GET | `cautions/` | `CautionListView` (692) | yes | |
| GET | `volunteers/<int:volunteer_id>/status/` | `VolunteerStatusView` (712) | yes | |
| POST | `volunteers/<int:volunteer_id>/remove/` | `RemoveVolunteerView` (738) | yes | Sets status REMOVED and `auth_user.is_active=False`. |
| GET | `access-requests/` | `AccessRequestListView` (787) | yes | |
| POST | `access-requests/<int:request_id>/decide/` | `DecideAccessRequestView` (807) | yes | APPROVED re-activates `auth_user`. |
| POST | `volunteer/request-access/` | `VolunteerRequestAccessView` (volunteer_access_views.py:15) | **AllowAny** | yes | Distinct responses reveal whether a volunteer ID exists (404) and whether it is removed (400) → enumeration; no throttle. |

### 5.7 Non-API routes

| Path | Handler | Notes |
|---|---|---|
| `/admin/` | Django admin site | Exposed on the backend host; protected by Django staff login; no throttle. |
| `/media/<path>` | `static()` helper | **Only when `DEBUG=True`**. Serves uploaded assignment files without authentication. Production file serving is Unverified. |
| `/static/` | — | `STATIC_ROOT` configured; serving in production Unverified. |

Endpoint counts: 59 routes (57 API + `/admin/` + media). Orphans with no frontend caller: `auth/me`, `teachers/today-assignment`, `teachers/work-mode`, `teachers/progress/students` (alias), `teachers/progress/save` (alias), `teachers/special-added/current-work`, `teachers/checking/students/<id>/` (GET), `students/homework/<id>/complete`, `students/<id>/xp`, `students/xp/leaderboard`, `attendance/volunteers/add-playing-day`. Orphans are not necessarily dead (some are used by tests), but each is extra attack surface.

---

## 6. Data-flow architecture

```text
Browser (React page)
  → services/api.js (Axios; adds "Authorization: Bearer <access>" from localStorage, except login URLs)
  → HTTPS? (Unverified) → Django
      CorsMiddleware (allow-list from CORS_ALLOWED_ORIGINS)
      SecurityMiddleware, Session, Common, CsrfView (not relevant to Bearer auth), Auth, XFrameOptions
  → config/urls.py → app urls.py → APIView
      JWTAuthentication (SimpleJWT; rejects inactive users)
      permission_classes (IsAdmin1 / IsAdmin2 / IsTeacherVolunteer / AllowAny / IsAuthenticated)
      view-level checks (assignment ownership, REMOVED status, holiday/day status)
  → Serializer validation
  → Django ORM → PostgreSQL or SQLite
  → side effects: signals (XP, cautions), SMTP (Gmail), Resend API, MEDIA_ROOT files, Pillow PNG, openpyxl XLSX
  → JSON / file response
  → React state (useState) → UI
On 401 (non-login URL): api.js clears localStorage; no refresh call (no refresh endpoint exists).
```

Representative traces:

- **Admin 1 marks attendance:** `Admin1Attendance.jsx` → `POST /attendance/students/save/` → `SaveStudentAttendanceView` (`IsAdmin1`) → `StudentAttendance` upsert per session → response → list re-render.
- **Admin 2 assigns a class:** `Admin2Roster.jsx` (multipart form) → `POST /admin2/assignments/send/` → `SendAssignmentSerializer` (volunteer free-day/duplicate checks, file validation) → `VolunteerAssignment` + files in `MEDIA_ROOT/admin2/...` → Resend email → email status saved.
- **Volunteer records progress:** `VolunteerTeaching.jsx` → `POST /teachers/progress/` → `VolunteerProgressSaveView` (`IsTeacherVolunteer`, removal check, today's assignment, group match) → `StudentProgress`, `StudentHomework`.
- **Removed volunteer:** `RemoveVolunteerView` → `VolunteerAccountStatus=REMOVED`, `User.is_active=False` → existing access tokens should fail at `JWTAuthentication` (SimpleJWT checks `is_active` by default) → `/teachers/login/` returns 403 `VOLUNTEER_REMOVED` → `/admin2/volunteer/request-access/` → Admin 2 decides.

---

## 7. Trust boundaries

| # | Boundary | Crossing | Controls present | Gaps to test |
|---|---|---|---|---|
| T1 | Internet → public endpoints | login, demo-login, forgot/reset password, teacher register, student register, request-access, course/subject lists | serializer validation; uniform reset message | no throttling; public student registration; access-request enumeration |
| T2 | Volunteer JWT → volunteer endpoints | `/api/teachers/*` | `IsTeacherVolunteer`, removal check, assignment/group scoping | cross-volunteer IDOR on work sessions/homework; special-added race |
| T3 | Any authenticated JWT → student read endpoints | `/api/students/<id>/xp|14-day-history`, leaderboard | `IsAuthenticated` only | over-exposure of student data to volunteers/Admin 1 |
| T4 | Admin 1 JWT → attendance | `/api/attendance/*` | `IsAdmin1` | Admin 2/volunteer denial; duplicate/concurrent saves |
| T5 | Admin 2 JWT → management | `/api/admin2/*` | `IsAdmin2` | Admin 1/volunteer denial; upload handling; export injection |
| T6 | Superuser | all role checks | `is_superuser` passes IsAdmin1 and IsAdmin2 | by design; ensure superusers are few |
| T7 | Browser storage | JWT access + refresh in `localStorage` | 30 min access lifetime | XSS would expose tokens; refresh token is issued but unusable (no endpoint) |
| T8 | Password reset tokens | email link → reset confirm | Django token generator | token lifetime (3 days default); reset-request rate limit |
| T9 | Uploaded files | Admin 2 upload → `MEDIA_ROOT` → email attachment / `/media/` | extension + size limits | no content check; unauthenticated `/media/` in DEBUG; production serving Unverified |
| T10 | Email | Gmail SMTP, Resend API | env-provided credentials | never send real email in tests; Resend key presence Unverified |
| T11 | Database | ORM only (no raw SQL found in views) | parameterised ORM | SQLite vs PostgreSQL behaviour differences |
| T12 | Django admin `/admin/` | staff login | Django auth | exposure on public host; default seed credentials |
| T13 | Legacy static apps | `/toolkit/`, `/zippreview/` | none (static) | calls a hardcoded `127.0.0.1:8000` API; mock backend code shipped publicly |

---

## 8. Git redesign / adaptation diff analysis

Commit attribution (Confirmed from `git log`):

| Commit | Date | Author | What it changed | Category |
|---|---|---|---|---|
| `913b867` | 2026-12-01 | aditya-l1 | **Frontend redesign** (landing, themed auth pages, Admin 1/2 UI) **and backend adaptation**: `students/classes.py` (new), `students/models.py`, `students/serializers.py` (UKG rejected), `admin2/models.py` (choices), migrations `students/0011`, `admin2/0006`, docstring in `teachers/volunteer_checking_views.py`, and test updates | A, B, D, E |
| `79e28eb` | 2026-12-02 | aditya-l1 | README only | docs |
| `49918ed` | 2026-11-26 | Srimayee12 | ARCHITECTURE/README/CHANGES | docs |
| `0cb33f7` | 2026-11-24 | aditya-l1 | **Demo login** (`accounts/demo.py`, `accounts/urls.py`), `seed_demo_data`, `settings.py` (`DEMO_MODE`, `USE_SQLITE`) | C, new demo endpoint |
| `9ba2479` | 2026-10-06 | dibyaranjansahu6819-prog | `settings.py`: `EMAIL_TIMEOUT=20` | config |
| `d950142`…`3f34ef8` | 2026-10-06/08 | dibyaranjansahu6819-prog | large rewrites of `admin2/views.py` (≈1,000 lines churn) | B, D |
| `2de13a9` | 2026-09-21 | Coder-mishra001 | removed hardcoded Admin 1/2 fallback credentials from `bootstrap_admins` | secret removal |
| `ad1efb1` | 2026-09-21 | Hitesh Kumar Satpathy | `AllowAny` on course/subject list views | F (relaxed permission, intended) |
| `670f037` | 2026-09-13 | dibyaranjansahu6819-prog | initial commit (contained a `django-insecure-` SECRET_KEY) | secret |

Findings from the diffs:

| Check | Result |
|---|---|
| Removed validation | **None found** in `913b867`. Validation was *added*: `validate_student_class` rejects UKG. |
| Relaxed permissions | `913b867`: none. Historic: `ad1efb1` made course/subject lists public (intended for registration). `0cb33f7` added an `AllowAny` demo-login endpoint guarded by `DEMO_MODE`. |
| Missing auth middleware | None changed. |
| CORS changes | `settings.py` CORS code unchanged by the redesign. Locally, `backend/.env` (not tracked) was extended to allow `localhost:8081`. |
| Response schema changes | `Student.group` values changed from `ClassA…ClassE` to `A`, `1`–`10`; `VolunteerAssignment.assigned_class` choices likewise. Old assignment rows keep legacy values (documented in CHANGES.md). Frontend uses `classLabel()` that tolerates legacy codes. |
| New debug/demo endpoints | `POST /api/auth/demo-login/` (`0cb33f7`). |
| JWT configuration | Unchanged by redesign. `BLACKLIST_AFTER_ROTATION=True` but `rest_framework_simplejwt.token_blacklist` is **not** in `INSTALLED_APPS` and no refresh view is routed (Confirmed) — the setting has no effect. |
| File-upload handling | Unchanged by redesign. |
| Database access logic | Data migration `students/0011` regroups all students (reversible). No raw SQL introduced. |
| Disabled security checks / error handling | None found. |

Frontend/backend contract review (static):

| Item | Status |
|---|---|
| Frontend calling nonexistent routes | None found among `frontend/src` callers. The legacy `public/toolkit/script.js` comments mention `/teachers/password-reset/request/` and `/auth/password-reset/request/`, which do not exist (legacy static app). |
| Backend routes unused by frontend | 11 listed in §5.7. |
| HTTP method mismatches | None found statically. |
| Field/schema drift | Student `group` code change (see above). `Admin2StudentDetail` route param is named `rollNo` but carries the numeric id. |
| Status-code expectations | `api.js` clears the session on any non-login 401; there is no refresh flow. |
| Pagination | No list endpoint paginates (students, volunteers, leaderboard, assignment history). |
| Docs drift | ARCHITECTURE.md lists `/api/courses/courses/`; actual is `/api/courses/`. README says no `.env.example`; one exists locally but is git-ignored by `.env.*`. |

**Branch risk (Confirmed):** `origin/demo2` contains a separate redesign plus backend features (CHG-006 student matching/review, CHG-007 assignment modules) with migrations `students/0011_studentaccountstatus…` and `admin2/0006_assignmentmodule…`. These collide with `new_main`'s `students/0011` and `admin2/0006`. Merging the branches would need a migration merge plan. `demo2` was not audited in depth.

---

## 9. Preliminary secret findings

Method: no Gitleaks/TruffleHog installed (not installed, per the read-only rule). A custom masked pattern scan (`scratchpad/secret_scan.py`) covered all tracked files and every added line in `git log --all -p`, plus `git log --diff-filter=A` for sensitive file types. Values are masked.

| # | Status | Where | Type | Masked value | Notes |
|---|---|---|---|---|---|
| S1 | **Confirmed (history)** | `backend/accounts/management/commands/bootstrap_admins.py` before `2de13a9` | Admin 1 and Admin 2 fallback username/password defaults | `CHA****`/`cha****`, `MIS****`/`mis****` | Commit message says these were "real credentials". **Must rotate** wherever they were used. Still present in Git history and on GitHub. |
| S2 | **Confirmed (history)** | `backend/config/settings.py` in `670f037` | Django `SECRET_KEY` | `djan****` (a `django-insecure-` key) | Not reused by the local `.env` (hash comparison). Production key Unverified; rotate if ever deployed with it. |
| S3 | **Confirmed (current)** | `backend/accounts/management/commands/seed_demo_data.py:28-34` | default admin credentials when env vars are unset | `admin1` / `admin***`, `admin2` / `admin***` | Default credentials; dangerous if `seed_demo_data` is run on a deployed server. |
| S4 | Confirmed (current, low) | `backend/config/settings.py` | default sender email for SMTP | `abhy****@gmail.com` | Not a secret, but a personal address baked into code as a fallback. |
| S5 | Not a secret | `frontend/src/services/api.js`, `VITE_BACKEND_URL`, `VITE_API_BASE_URL` | public configuration | — | Correctly public. |
| S6 | Not a secret | test files (`backend/*/tests*.py`) | synthetic test passwords | `pass****` | Test fixtures only. |
| S7 | False positive | `CHANGES.md`, `frontend/public/toolkit/script.js`, `routeTree.gen.ts` | "4-word" pattern matched normal English text | — | — |
| S8 | Confirmed absent | Git history | `.env`, `*.sqlite3`, `*.pem`, `*.key`, `media/`, logs | — | None ever committed. `.gitignore` covers `.env`, `.env.*`, `*.sqlite3`, `media/`. |
| S9 | Confirmed absent | local build `frontend/.output/` | source maps | — | 0 `.map` files. Bundle contains only the default `127.0.0.1:8000` API URL. |
| S10 | Unverified | `backend/.env` (ignored, not read in full) | runtime secrets (SECRET_KEY, email password, Resend key) | not printed | Local file only; production secret storage Unverified. |

Note: `backend/.env.example` exists locally but is excluded by the `.env.*` ignore rule, so it is not in the repository. Stage 2 should add an allow rule (`!.env.example`) with placeholders.

---

## 10. JAAGO-specific permission matrix

Expected behaviour derived from backend code (✅ allowed, ❌ must be denied, ⚠ allowed today but questionable — to verify).

| Operation (endpoint) | Public | Volunteer | Removed volunteer | Admin 1 | Admin 2 | Superuser |
|---|---|---|---|---|---|---|
| Login (`auth/login`, `teachers/login`) | ✅ | ✅ | ❌ (403 / inactive) | ✅ | ✅ | ✅ |
| Demo login | ✅ only if `DEMO_MODE` | — | — | — | — | — |
| Volunteer registration | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Student registration (`students/register`) | ⚠ allowed (should be ❌) | ✅ | ⚠ | ✅ | ✅ | ✅ |
| Request access again | ✅ (only REMOVED ids succeed) | — | ✅ | — | — | — |
| Attendance session start/end, save students/volunteers | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ |
| Attendance history/summary | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ |
| Admin 2 day status, holidays | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Admin 2 students/volunteers lists | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Assignments send/retry/export | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| XP view/adjust | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Cautions, remove volunteer, access-request decisions | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Volunteer dashboard/session/progress/checking/special-added | ❌ | ✅ own assignment only | ❌ | ❌ | ❌ | ❌ (role check has no superuser bypass) |
| Complete homework (`students/homework/<id>/complete`) | ❌ | ✅ own/authorised assignment | ❌ | ❌ | ❌ | ❌ |
| Student XP / 14-day history / leaderboard | ❌ | ⚠ any student | ❌ (inactive) | ⚠ any student | ✅ | ✅ |
| `auth/me` | ❌ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Django `/admin/` | ❌ | ❌ | ❌ | ❌ unless staff | ❌ unless staff | ✅ |

---

## 11. OWASP Top 10 (2021) / ASVS 4.0 checklist, tailored

| Area | Check | OWASP / ASVS | Current evidence | Status |
|---|---|---|---|---|
| A. Access control | Role checks on every non-public endpoint | A01 / V4.1 | All views set role permissions (§5) | Confirmed in code; dynamic test pending |
| | Student data scoping | A01 / V4.2 | `IsAuthenticated` only on 3 student endpoints | Potential |
| | Volunteer resource isolation (sessions, homework, checking) | A01 / V4.2 | Assignment and group checks in views | Dynamic test pending |
| | Removed volunteer token invalidation | A07 / V3.3 | `is_active=False` on removal; SimpleJWT rejects inactive users | Dynamic test pending |
| | No frontend-only guards relied upon | A01 | No route guards; backend enforces | Confirmed |
| A. Authentication | Brute-force protection / throttling | A07 / V2.2 | No throttle classes | **Confirmed absent** |
| | JWT algorithm, expiry, signature | A02 / V3.5 | HS256 default, 30 min access, 7 day refresh | To verify (tampered/expired/`alg=none` tokens) |
| | Refresh tokens | V3.5 | Issued but no refresh endpoint; blacklist app missing | Confirmed (config inconsistency) |
| | Password reset | A07 / V2.5 | Django token, uniform message, `fail_silently=False` | Potential oracle; reset abuse rate |
| | Password policy | V2.1 | Django validators enabled | Confirmed |
| | Demo login | A05 | Real admin roles when `DEMO_MODE=true` | Production value Unverified |
| | Default credentials | A07 / V2.10 | `seed_demo_data` defaults | Confirmed |
| B. Injection | SQL | A03 / V5.3 | ORM only; no `raw()`/`cursor` found in views | To confirm with Semgrep/Bandit |
| | Formula (spreadsheet) injection | A03 | openpyxl `append()` of user text | Potential |
| | Path traversal in uploads/downloads | A01 / V12.3 | Django `FileField` storage generates safe names | To verify |
| | SSRF | A10 | No URL-fetching parameters found | Not applicable (re-check in Stage 2) |
| | Template injection | A03 | No user-controlled templates found | Not applicable |
| C. Frontend | XSS sinks | A03 / V5.3 | One static `dangerouslySetInnerHTML`; React escaping elsewhere | Low; verify stored-XSS rendering of names |
| | Token storage | V3.2 | `localStorage` (readable by any XSS) | Accepted risk / design concern |
| | CSP, clickjacking | A05 / V14.4 | No CSP; `X_FRAME_OPTIONS=DENY` only when `DEBUG=False` (backend); frontend headers Unverified | Potential |
| | Source maps / bundle secrets | V14.3 | none found | Confirmed clean (local build) |
| | Legacy static apps | A05 | `/toolkit`, `/zippreview` shipped publicly | Potential (attack surface/confusion) |
| D. Configuration | CORS | A05 / V14.5 | env allow-list, no wildcard, no credentials | Confirmed safe in code; test arbitrary Origin |
| | HSTS / SSL redirect / secure cookies | A05 / V9 | No `SECURE_HSTS_SECONDS`, no `SECURE_SSL_REDIRECT`; cookies secure when not DEBUG | Potential (deployment) |
| | DEBUG | A05 | env-driven, default False | Production value Unverified |
| | Logging | A09 / V7 | No `LOGGING` config | Confirmed absent |
| | `/admin/` exposure | A05 | exposed | Potential |
| | API docs / GraphQL | — | none | Not applicable |
| E. Data | Mass assignment | A04 / V5.1 | ModelSerializers with explicit `fields`/`read_only_fields` | To verify per serializer |
| | Over-fetching / PII | A01 / V8.3 | leaderboard and attendance lists return names, schools; login returns email | Potential |
| | Unsafe uploads | A04 / V12.1 | extension allow-list only, 10 MB | Potential |
| | DB constraints | V5 | unique constraints on attendance/homework/assignment | Confirmed (models) |
| F. Dependencies | npm audit | A06 / V14.2 | 7 critical, 8 high, 7 moderate | **Confirmed** |
| | pip-audit | A06 | tool not installed | Stage 2 |
| | Unpinned / unused deps | A06 | `resend` unpinned; `xlsx` unused; two JS lockfiles | Confirmed |
| G. Reliability | Unhandled exceptions | V7.4 | `StudentXPView` `.get()` without 404 handling | Potential |
| | Pagination | — | none on large lists | Confirmed absent |
| | Races | — | attendance saves, special-added selection, roll sequence (`select_for_update`) | To test |
| H. UI / QA | console errors, broken links, responsiveness, a11y | — | prior visual checks only | Stage 2 (Playwright, Lighthouse) |
| I. Infrastructure | Docker, CI scanning, backups | — | none in repo | Not applicable / Unverified |

---

## 12. Prioritised security and QA test plan

Test accounts (synthetic, local DB only): `t_admin1` (ADMIN1), `t_admin2` (ADMIN2), `t_vol_a` and `t_vol_b` (volunteers with different subjects/classes), `t_vol_removed` (REMOVED), `t_super` (superuser, only where needed). Test data: students in Class A, 3 and 7; one attendance session; assignments for A (teaching, Class 3) and B (checking, Class 7); one pending access request; one holiday.

| ID | Category | Target | Objective | Risk | Account | Data | Tool | Secure behaviour expected | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| T-AUTH-01 | AuthN | `POST /api/auth/login/`, `/api/teachers/login/` | ≤10 wrong passwords against a test account | High | none | t_admin1, t_vol_a | pytest/curl | some lockout/throttle (currently none → finding) | response codes per attempt |
| T-AUTH-02 | AuthN | all protected endpoints | no token, malformed, tampered signature, `alg=none`, expired | High | all | — | pytest + PyJWT | 401 for every case | status table |
| T-AUTH-03 | AuthN | volunteer endpoints | removed volunteer reuses an access token issued before removal | High | t_vol_removed | token before removal | pytest | 401/403 | request/response |
| T-AUTH-04 | AuthN | `/api/auth/login/` | removed volunteer logs in with email+password via the common login | High | t_vol_removed | — | pytest | 401/403 | response |
| T-AUTH-05 | AuthN | `/api/auth/demo-login/` | DEMO_MODE false → 404; true → document admin token issuance | Critical (if prod) | none | — | pytest with settings override | 404 in production config | response |
| T-AUTH-06 | AuthN | forgot/reset password | uniform response; SMTP-failure oracle; token reuse; expiry | Medium | none | locmem email backend | pytest | identical responses, single-use tokens | responses, mail outbox |
| T-AUTH-07 | AuthN | refresh flow | confirm no refresh endpoint; blacklist setting inert | Low | any | — | curl | documented behaviour | 404 evidence |
| T-AUTHZ-01 | AuthZ | all `/api/attendance/*` | Admin 2, volunteer, anonymous are denied | High | t_admin2, t_vol_a | session | pytest | 401/403 | matrix |
| T-AUTHZ-02 | AuthZ | all `/api/admin2/*` | Admin 1, volunteer, anonymous are denied | High | t_admin1, t_vol_a | — | pytest | 401/403 | matrix |
| T-AUTHZ-03 | AuthZ | `/api/teachers/*` | admins denied; volunteer A cannot act on B's assignment/session | High | t_vol_a/b, admins | two assignments | pytest | 403/404 | responses |
| T-AUTHZ-04 | AuthZ | `/api/students/<id>/xp`, `14-day-history`, leaderboard | volunteer and Admin 1 can read any student today | High | t_vol_a, t_admin1 | students in other classes | pytest | should be Admin 2 (or scoped) | responses |
| T-AUTHZ-05 | AuthZ | `POST /api/students/register/` | anonymous creation of students | High | none | — | pytest | should require volunteer/admin | 201 evidence |
| T-AUTHZ-06 | AuthZ | progress/checking save | write for a student outside the assigned class or not present | High | t_vol_a | Class 7 student | pytest | 400/403 | responses |
| T-AUTHZ-07 | AuthZ | `students/homework/<id>/complete` | complete another volunteer's homework | High | t_vol_b | A's homework | pytest | 403 | response |
| T-AUTHZ-08 | AuthZ | special-added select | select work not authorised / already taken | Medium | t_vol_b | — | pytest | 400/403 | response |
| T-AUTHZ-09 | AuthZ | access-request decide | volunteer/Admin 1 cannot approve; double decision rejected | High | t_vol_removed, t_admin1 | pending request | pytest | 403 / 400 | response |
| T-AUTHZ-10 | AuthZ | `/api/admin2/volunteer/request-access/` | enumeration of volunteer IDs; spam of pending requests | Medium | none | — | pytest (≤10 calls) | uniform responses, throttle | responses |
| T-VAL-01 | Validation | all POST/PATCH bodies | empty, null, wrong types, long strings (≤10 KB), unicode, negative/boundary numbers, unexpected fields | Medium | role per endpoint | — | pytest parametrised | 400 with field errors, no 500 | responses |
| T-VAL-02 | Mass assignment | registration and update serializers | send `roll_no`, `group`, `is_staff`, `role`, `user_id` | High | none / admins | — | pytest | ignored or rejected | DB state |
| T-VAL-03 | XP | `POST /api/admin2/xp/adjust/` | huge/negative/zero points | Medium | t_admin2 | — | pytest | bounded per `validate_points` | response |
| T-INJ-01 | Injection | Excel export | volunteer name / instruction `=HYPERLINK(...)` | Medium | public + t_admin2 | — | pytest + openpyxl read | text cell (quoted), not formula | cell data_type |
| T-INJ-02 | Injection | all text inputs | SQL payloads (`' OR 1=1--`) | Medium | — | — | pytest, Semgrep | stored as text, no error | responses |
| T-INJ-03 | XSS | names, school, instruction, notes → admin UIs, PNG | `<img src=x onerror=...>` rendered safely | Medium | public + admins | — | Playwright | escaped text | screenshot/DOM |
| T-UP-01 | Upload | `assignments/send/` | wrong extension, double extension, oversize, polyglot, `../` filename, SVG/HTML | High | t_admin2 | small synthetic files | pytest | rejected or stored safely | stored path, response |
| T-UP-02 | Upload | `/media/` | unauthenticated access to uploaded files (DEBUG) | Medium | none | uploaded file | curl | documented; production Unverified | response |
| T-CFG-01 | Config | CORS | arbitrary `Origin` gets no ACAO header | Medium | none | — | curl | not reflected | headers |
| T-CFG-02 | Config | security headers with `DEBUG=False` | HSTS, nosniff, X-Frame-Options, Referrer-Policy | Medium | none | — | curl | present | headers |
| T-CFG-03 | Config | error verbosity with `DEBUG=False` | 404/500 bodies have no stack traces | Medium | none | — | curl | generic | body |
| T-CFG-04 | Config | forgotten paths | `/admin/`, `/debug/`, `/.env`, `/.git/`, `/swagger/`, `/api-docs/`, backup files, `/toolkit/` | Medium | none | — | curl | 404 except intended | status list |
| T-CFG-05 | Config | Django deploy checks | `manage.py check --deploy` with a safe test settings env | Medium | — | — | Django | warnings listed | output |
| T-DEP-01 | Deps | frontend | `npm audit` (done) + reachability of `@tanstack/start-server-core` advisory | High | — | — | npm | patched versions | report |
| T-DEP-02 | Deps | backend | `pip-audit -r requirements.txt` in an isolated venv | High | — | — | pip-audit | no known vulns | report |
| T-SAST-01 | SAST | backend | Bandit, Semgrep (`p/django`, `p/python`, `p/secrets`) | Medium | — | — | Bandit, Semgrep | triaged | reports |
| T-SAST-02 | SAST | frontend | Semgrep (`p/react`, `p/typescript`), `tsc --noEmit`, ESLint | Low | — | — | Semgrep, tsc | triaged | reports |
| T-SEC-01 | Secrets | working tree + history | Gitleaks/TruffleHog (isolated install) to confirm S1–S3 and find more | High | — | — | gitleaks | masked report | report |
| T-REL-01 | Reliability | `StudentXPView` | unknown id → 404 not 500 | Low | t_admin2 | — | pytest | 404 | response |
| T-REL-02 | Reliability | attendance save, special-added select, roll sequence | ≤10 concurrent requests | Medium | admins/volunteers | — | pytest threads | no duplicates | DB counts |
| T-REL-03 | Reliability | email failures | Resend/SMTP mocked to fail | Low | t_admin2 | — | pytest mock | assignment saved, status FAILED, no 500 | response |
| T-REL-04 | Reliability | list endpoints | N+1 queries / response size with 500 synthetic students | Low | admins | bulk data | pytest `assertNumQueries` | bounded queries | query counts |
| T-QA-01 | QA | all frontend routes | Playwright crawl: console errors, failed requests, 4xx/5xx, broken assets | Medium | all roles | seed data | Playwright | none | logs, screenshots |
| T-QA-02 | QA | key journeys (16 listed in Stage 2) | end-to-end flows | Medium | all roles | seed data | Playwright | complete | traces |
| T-QA-03 | QA | responsiveness, a11y, performance | 375/768/1280/1440 widths; Lighthouse | Low | — | — | Playwright, Lighthouse | no overflow, scores recorded | reports |
| T-CON-01 | Contract | every frontend call in §4 | method/path/fields/status match backend | Medium | all roles | seed data | pytest + recorded requests | no drift | diff table |
| T-MIG-01 | Data | migrations | apply `students/0011` forward/backward on synthetic data | Medium | — | old group codes | Django test | reversible | counts |

Priority order for Stage 2: T-AUTHZ-01…05, T-AUTH-02…05, T-UP-01, T-SEC-01, T-DEP-01/02, then validation, injection, configuration, reliability and QA.

---

## 13. Exact commands and tools proposed (Stage 2)

All commands run locally against an isolated database. None send email (`EMAIL_BACKEND` overridden to locmem/console). `test_real_email` must never be run.

```powershell
# 0. Safety: confirm branch and clean tree; never reset/clean
git -C D:\jaggoportal status --short
git -C D:\jaggoportal branch --show-current

# 1. Isolated audit tooling venv (does not touch backend/venv or requirements.txt)
python -m venv D:\jaggoportal\audit\.venv
D:\jaggoportal\audit\.venv\Scripts\python.exe -m pip install bandit semgrep pip-audit

# 2. Isolated test settings: copy-free override through environment only
$env:USE_SQLITE="true"; $env:DEBUG="false"; $env:DEMO_MODE="false"; $env:SECRET_KEY="audit-local-only-not-secret"
# Django's test runner creates its own throwaway test database (test_*), separate from db.sqlite3

# 3. Backend checks and tests
cd D:\jaggoportal\backend
.\venv\Scripts\python.exe manage.py check
.\venv\Scripts\python.exe manage.py check --deploy
.\venv\Scripts\python.exe manage.py makemigrations --check --dry-run
.\venv\Scripts\python.exe manage.py test

# 4. Static analysis
D:\jaggoportal\audit\.venv\Scripts\bandit.exe -r D:\jaggoportal\backend -x D:\jaggoportal\backend\venv -f json -o D:\jaggoportal\audit\bandit.json
D:\jaggoportal\audit\.venv\Scripts\semgrep.exe --config p/django --config p/python --config p/secrets --exclude venv --exclude node_modules --json -o D:\jaggoportal\audit\semgrep.json D:\jaggoportal
D:\jaggoportal\audit\.venv\Scripts\pip-audit.exe -r D:\jaggoportal\backend\requirements.txt -f json -o D:\jaggoportal\audit\pip-audit.json

# 5. Frontend checks
cd D:\jaggoportal\frontend
npm audit --json > D:\jaggoportal\audit\npm-audit.json
npx tsc --noEmit -p .
npm run lint
npm run build

# 6. Secrets (portable binary in audit/tools, not added to the project)
gitleaks detect --source D:\jaggoportal --log-opts="--all" --redact --report-path D:\jaggoportal\audit\gitleaks.json

# 7. Dynamic API tests (written in audit/tests/api/, run with Django's test runner or pytest-django)
.\venv\Scripts\python.exe manage.py test --pattern="audit_*.py"

# 8. Frontend QA (Playwright installed in an isolated folder under audit/)
npx playwright test --config D:\jaggoportal\audit\tests\e2e\playwright.config.ts
```

Docker tools (Trivy, Hadolint) are **not applicable** — no Dockerfiles exist. OWASP ZAP is optional for a passive scan of the local servers only.

---

## 14. Environment and testing prerequisites

1. **Isolated database.** Django's test runner creates a disposable `test_*` database automatically; with `USE_SQLITE=true` this is an in-memory/throwaway SQLite DB, separate from `backend/db.sqlite3`. Dynamic manual tests against a running server should use a copy, e.g. `backend/audit_db.sqlite3`, selected by a temporary settings override — never the developer's `db.sqlite3` or any PostgreSQL host. Verify `DATABASES` before any `migrate`.
2. **Email.** Force `EMAIL_BACKEND=django.core.mail.backends.locmem.EmailBackend` for tests and mock `resend.Emails.send`. Unset `RESEND_API_KEY` and `JAAGO_EMAIL_PASSWORD` in the test process.
3. **Demo mode.** Test both `DEMO_MODE=false` (production-like) and `true` (documented risk) via settings override.
4. **Servers.** The developer's own dev servers run on 8080 (Vite) and 8000 (Django) using the developer database. Stage 2 dynamic tests must start separate servers (e.g. Django on 8010 with the audit DB, Vite on a separate port) or use the test client, so the developer's data is untouched.
5. **Synthetic data only.** Names like "Test Student A1", emails at `example.test`, phone `0000000000`.
6. **Tools.** Bandit, Semgrep, pip-audit, Gitleaks and Playwright are not installed; install them under `audit/` only.
7. **Branch.** Stage 2 fixes go on a new `security-audit-fixes` branch created from `new_main`; check it does not already exist first.

---

## 15. Known limitations and unverified observations

- **Production configuration is unknown**: `DEBUG`, `DEMO_MODE`, `ALLOWED_HOSTS`, `SECRET_KEY`, HTTPS/HSTS, media serving, CORS origins, Cloudflare/Nitro deployment and database host could not be inspected. All are Unverified.
- **No dedicated scanners were run** in this read-only stage (Gitleaks, TruffleHog, Semgrep, Bandit, pip-audit not installed). The secret scan used targeted regexes and may miss formats it does not know.
- **`backend/.env` was not read in full** (only to compare the `SECRET_KEY` by equality); its values were not printed.
- **`origin/demo2`** carries substantial separate backend work (2,600+ lines) and conflicting migration numbers; it is outside this audit's depth.
- **Frontend headers** (CSP, X-Frame-Options, HSTS) depend on the deployment platform and are Unverified.
- **Dynamic behaviour** (token rejection after removal, IDOR responses, throttling, upload handling, export injection) is inferred from code and must be proven in Stage 2 before being reported as Confirmed.
- **`npm audit` reachability** is not yet analysed: most critical/high items are dev-tool dependencies (Vite, ESLint, shell-quote, cross-spawn); the TanStack Start server advisory and `seroval` affect the SSR runtime and need version-specific triage.
- ESLint is configured only for `.ts/.tsx`; `.jsx` files (most Admin/volunteer pages) are not linted.
