# Jaago Teaching Portal Architecture

## Table of Contents

- [Project Overview](#project-overview)
- [Tech Stack](#tech-stack)
- [High-Level System Architecture](#high-level-system-architecture)
- [Repository & Folder Structure](#repository--folder-structure)
- [Frontend Architecture](#frontend-architecture)
- [Backend Architecture](#backend-architecture)
- [Database Architecture](#database-architecture)
- [API Reference](#api-reference)
- [Key Data & Control Flows](#key-data--control-flows)
- [Security Architecture](#security-architecture)
- [Configuration & Environment](#configuration--environment)
- [Build/Run/Deployment](#buildrundeployment)
- [Cross-Cutting Concerns](#cross-cutting-concerns)
- [Dependency Map](#dependency-map)
- [Discrepancies & Technical Debt](#discrepancies--technical-debt)
- [Improvement Recommendations](#improvement-recommendations)
- [Glossary](#glossary)

## Project Overview

Jaago Teaching Portal is a full-stack volunteer and student operations system with a TanStack Start/React frontend and a Django REST Framework backend. The implementation supports volunteer self-registration, student registration by signed-in volunteers or admins (students do not sign in themselves), role-based sign-in, Admin 1 attendance, and Admin 2 operational workflows such as daily status, holidays, volunteer assignments, XP, cautions, removal/access requests, and reporting exports.

The frontend is organized as file-based routes under `frontend/src/routes`. The backend exposes JSON REST APIs under `/api/`, plus Django's `/admin/` interface. PostgreSQL is the default production-style database; SQLite can be selected with `USE_SQLITE=true`.

## Tech Stack

### Frontend versions from `frontend/package.json`

| Category | Package / tool | Declared version |
|---|---|---|
| Framework | React | `^19.2.0` |
| Framework DOM | React DOM | `^19.2.0` |
| Routing | TanStack React Router | `1.170.46` |
| Full-stack framework | TanStack React Start | `1.170.0` |
| Server state | TanStack React Query | `^5.101.1` |
| HTTP client | Axios | `^1.20.0` |
| Build tool | Vite | `8.1.5` |
| Styling | Tailwind CSS | `^4.2.1` |
| Styling plugin | `@tailwindcss/vite` | `^4.2.1` |
| Type system | TypeScript | `^5.8.3` |
| Forms | React Hook Form | `^7.71.2` |
| Validation | Zod | `^3.25.76` |
| UI primitives | Radix UI packages | Various `^1.x`/`^2.x` versions |
| Charts | Recharts | `^2.15.4` |
| Icons | Lucide React | `^0.575.0` |

### Backend versions from `backend/requirements.txt`

| Category | Package | Declared version |
|---|---|---|
| Web framework | Django | `6.1.1` |
| REST framework | Django REST Framework | `3.18.2` |
| JWT | djangorestframework-simplejwt | `5.5.1` |
| JWT implementation | PyJWT | `2.14.0` |
| CORS | django-cors-headers | `4.9.0` |
| PostgreSQL driver | psycopg2-binary | `2.9.13` |
| Environment | python-dotenv | `1.2.3` |
| Image/export support | Pillow | `12.3.0` |
| Excel support | openpyxl | `3.1.5` |
| ASGI/WSGI server | gunicorn | `26.2.0` |
| Email provider client | resend | Unpinned |
| SQL parser | sqlparse | `0.6.0` |
| ASGI support | asgiref | `3.12.1` |

## High-Level System Architecture

```mermaid
flowchart LR
    Browser["Browser"]
    subgraph Frontend["frontend/ - TanStack Start + React"]
        Router["File-based Router"]
        Pages["Role pages"]
        AuthClient["Token storage + Axios"]
        Query["React Query"]
    end
    subgraph Backend["backend/ - Django"]
        URLs["URL dispatch"]
        Views["DRF API Views"]
        Services["Admin2 / attendance services"]
        Auth["JWT + Django User / Profile"]
        ORM["Django ORM"]
    end
    DB[("PostgreSQL or SQLite")]
    SMTP["Gmail SMTP"]
    Resend["Resend API"]
    Storage["Media / export files"]

    Browser --> Router
    Router --> Pages
    Pages --> Query
    Pages --> AuthClient
    AuthClient -->|"JSON / Bearer JWT"| URLs
    URLs --> Views
    Views --> Auth
    Views --> Services
    Views --> ORM
    ORM --> DB
    Services --> SMTP
    Services --> Resend
    Views --> Storage
```

## Repository & Folder Structure

```text
jaggoportal/
├── README.md                      # Project overview, prerequisites and quick start
├── SETUP_GUIDE.md                 # Local setup and demo-login instructions
├── ARCHITECTURE.md                # This system architecture document
├── CHANGES.md                     # Planned and completed changes
├── audit/                         # Security audit reports and findings
├── frontend/                      # TanStack Start React application
│   ├── src/routes/                # File-based page routes
│   ├── src/admin1/                # Admin 1 components
│   ├── src/admin2/                # Admin 2 layout and operations components
│   ├── src/auth/                  # Auth and volunteer access components
│   ├── src/landing/               # Landing page scene, doodles and landing.css
│   ├── src/signup/                # Registration components
│   ├── src/volunteer/             # Volunteer page components
│   ├── src/components/            # Shared UI components
│   ├── src/services/api.js        # Axios client, login/demo helpers, 401 handling
│   ├── src/services/tokenStorage.js # Access token, role and user storage in localStorage
│   ├── src/hooks/                 # Shared React hooks
│   ├── src/lib/                   # Shared utilities (classes.js = class labels)
│   ├── public/brand/              # Jaago logo mark used by the landing page
│   ├── src/styles.css             # Tailwind and Jaago design tokens
│   ├── package.json               # Frontend dependencies and scripts
│   └── vite.config.ts             # TanStack/Vite/Nitro configuration
└── backend/
    ├── manage.py                  # Django command entry point
    ├── requirements.txt           # Python dependencies
    ├── example.env                # Environment template (copy to .env)
    ├── config/                    # Settings, root URLConf, WSGI
    ├── accounts/                  # User profile and authentication
    ├── teachers/                  # Volunteer registration and work workflows
    ├── courses/                   # Course and subject catalog
    ├── students/                  # Student registration, XP and homework (classes.py = class rules)
    ├── attendance/                # Admin 1 attendance sessions and records
    ├── admin2/                    # Status, assignments, XP, cautions and access
    └── timetable/                 # Installed placeholder app with no models/routes
```

## Frontend Architecture

### Route inventory

| Path | Component / route file | Intended role | Public or protected |
|---|---|---|---|
| `/` | `routes/index.tsx` | All users | Public |
| `/admin1/attendance-dashboard` | `routes/admin1.attendance-dashboard.tsx` | Admin 1 | Protected; Admin 1 JWT/profile |
| `/admin1/history` | `routes/admin1.history.jsx` | Admin 1 | Protected; Admin 1 JWT/profile |
| `/admin1/signin` | `routes/admin1.signin.jsx` | Admin 1 | Public sign-in |
| `/admin1/forgot-password` | `routes/admin1.forgot-password.jsx` | Admin 1 | Public |
| `/admin1/reset-password` | `routes/admin1.reset-password.jsx` | Admin 1 | Public reset form |
| `/admin2` | `routes/admin2.jsx` | Admin 2 shell | Protected; Admin 2 |
| `/admin2/` | `routes/admin2.index.jsx` | Admin 2 redirect | Redirect to `/admin2/dashboard` |
| `/admin2/dashboard` | `routes/admin2.dashboard.jsx` | Admin 2 | Protected; Admin 2 |
| `/admin2/overview` | `routes/admin2.overview.jsx` | Admin 2 | Protected; Admin 2 |
| `/admin2/access-requests` | `routes/admin2.access-requests.jsx` | Admin 2 | Protected; Admin 2 |
| `/admin2/assignments` | `routes/admin2.assignments.jsx` | Admin 2 | Protected; Admin 2 |
| `/admin2/caution` | `routes/admin2.caution.jsx` | Admin 2 | Protected; Admin 2 |
| `/admin2/daily-png` | `routes/admin2.daily-png.jsx` | Admin 2 | Protected; Admin 2 |
| `/admin2/forgot-password` | `routes/admin2.forgot-password.jsx` | Admin 2 | Public |
| `/admin2/reset-password` | `routes/admin2.reset-password.jsx` | Admin 2 | Public |
| `/admin2/holidays` | `routes/admin2.holidays.jsx` | Admin 2 | Protected; Admin 2 |
| `/admin2/roster` | `routes/admin2.roster.jsx` | Admin 2 | Protected; Admin 2 |
| `/admin2/school-day-status` | `routes/admin2.school-day-status.jsx` | Admin 2 | Protected; Admin 2 |
| `/admin2/signin` | `routes/admin2.signin.jsx` | Admin 2 | Public sign-in |
| `/admin2/students/` | `routes/admin2.students.index.jsx` | Admin 2 | Protected; Admin 2 |
| `/admin2/students/$rollNo` | `routes/admin2.students.$rollNo.jsx` | Admin 2 | Protected; Admin 2 |
| `/admin2/volunteers/` | `routes/admin2.volunteers.index.jsx` | Admin 2 | Protected; Admin 2 |
| `/admin2/volunteers/$id` | `routes/admin2.volunteers.$id.jsx` | Admin 2 | Protected; Admin 2 |
| `/student/signup` | `routes/student.signup.jsx` | Student registration by a signed-in volunteer, Admin 1 or Admin 2 | Page has no route guard; the backend rejects anonymous registration (`CanRegisterStudents`) |
| `/reset-password/$uid/$token` | `routes/reset-password.$uid.$token.jsx` | All password-reset recipients | Public reset confirmation |
| `/teacher/signin` | `routes/teacher.signin.jsx` | Volunteer / teacher | Public sign-in |
| `/teacher/signup` | `routes/teacher.signup.jsx` | Volunteer / teacher | Public registration |
| `/teacher/forgot-password` | `routes/teacher.forgot-password.jsx` | Volunteer / teacher | Public |
| `/teacher/reset-password` | `routes/teacher.reset-password.jsx` | Volunteer / teacher | Public reset form |
| `/volunteer/dashboard` | `routes/volunteer.dashboard.jsx` | Volunteer / teacher | Protected; volunteer JWT/profile |
| `/volunteer/teaching` | `routes/volunteer.teaching.jsx` | Volunteer teaching team | Protected; volunteer JWT/profile |
| `/volunteer/checking` | `routes/volunteer.checking.jsx` | Volunteer checking team | Protected; volunteer JWT/profile |
| `/volunteer/special-added` | `routes/volunteer.special-added.jsx` | Special-added present volunteer | Protected; volunteer JWT/profile |
| `/volunteer/request-access` | `routes/volunteer.request-access.jsx` | Removed volunteer | Public request submission |

### Page-by-page breakdown

- `/` is the landing page. A sticky header carries the Jaago mark, the "Jaago / Teaching Portal" lockup and Home / About us links. The first screen shows the title and tagline over an illustrated scene (students climbing books from Class A to Class 10). The first scroll, tap, key press or focus reveals the four portal cards (student registration, volunteer, Admin 1, Admin 2). The student card leads a signed-in volunteer, Admin 1 or Admin 2 to `/student/signup` and sends a signed-out visitor to sign in first (`landing/studentCardAccess.ts`). About us and Meet the developers follow. Fonts: Fraunces (headings) and Plus Jakarta Sans (body), loaded from Google Fonts by this route only.
- Admin 1 pages cover sign-in, forgot/reset, attendance-session operations, and attendance history.
- Admin 2 shell/layout wraps dashboard, overview, day status, holidays, students, volunteers, cautions, requests, assignments, and daily reports. Its sticky navigation has five groups (Home, Calendar, People, Duty, Alerts); the active group's pages appear as sub-tabs, and Alerts shows the active caution and pending access-request counts. Home and Sign out live in the header.
- Student signup delegates to the student registration component and renders backend-generated roll number results. It only works while signed in as a volunteer, Admin 1 or Admin 2; students themselves have no sign-in.
- Teacher/volunteer signup and sign-in use course/subject and user-ID/password flows.
- Volunteer dashboard shows today's assignment/work status; teaching and checking pages record progress/homework; special-added work selects one authorized absent-assignment replacement.
- Password-reset pages cover role-specific entry and the generic UID/token confirmation link.

### State management

- Server/API state is read and mutated with Axios; `src/services/api.js` owns the shared client and its interceptors, and `src/services/tokenStorage.js` stores the session.
- TanStack React Query is installed at the root `QueryClientProvider`, although many route components currently use component-local `useState`/`useEffect` rather than query hooks.
- Auth state is persisted in `localStorage` keys `jaago_access_token`, `jaago_role`, and `jaago_user`. There is no refresh token; `tokenStorage.clear()` also removes a leftover `jaago_refresh_token` from older sessions.
- Route-local state handles loading, form values, selected students/volunteers, attendance status, and operation results.
- The generated `routeTree.gen.ts` and `router.tsx` provide TanStack route integration.

### Auth flow

- Admin 1/Admin 2 use `POST /api/auth/login/` with username/password and receive the profile role plus a SimpleJWT **access token** (30-minute lifetime). No refresh token is issued.
- Volunteers use `POST /api/teachers/login/` with `user_id/password`.
- Demo sign-in uses `POST /api/auth/demo-login/` for `ADMIN1`, `ADMIN2`, or `VOLUNTEER` when `DEMO_MODE=true`.
- Axios adds `Bearer` access tokens to API requests except login/demo/teacher-login URLs.
- On a non-login 401 (for example after the 30-minute access token expires), the shared interceptor clears local auth state and the user signs in again. There is no refresh endpoint.
- Password reset requests and confirmations use public account endpoints.
- Frontend route guards are sparse: `/admin2/` redirects by route name, while most role protection is effectively backend permission enforcement rather than route-level TanStack guards.

### Styling

- Tailwind CSS 4 is loaded through `styles.css` and Vite.
- `styles.css` defines light/dark OKLCH design tokens and semantic present/absent/special colors.
- Shared components use Radix UI primitives, CVA, and Tailwind utility classes.
- Admin 2 has a dedicated layout/theme and utility styles in `src/admin2/`.
- Jaago-specific pages use `.jaago-page`, fixed ornaments, warm green/violet palettes, and reduced-motion handling.

## Backend Architecture

### Django applications

| App | Models | Serializers | Views | URLs | Permissions |
|---|---|---|---|---|---|
| `accounts` | `UserProfile` plus Django `User` | `UserProfileSerializer`, `AdminAccountCreateSerializer`, login/reset serializers | Login, demo login, password reset request/confirm, current user | `/api/auth/login/`, `/api/auth/demo-login/`, `/api/auth/forgot-password/`, `/api/auth/reset-password/<uid>/<token>/`, `/api/auth/me/` | `AllowAny` for auth/reset/demo; `IsAuthenticated` for `/me/`; role permissions in `permissions.py` |
| `courses` | `Course`, `Subject` | `CourseSerializer`, `SubjectSerializer` | Course/subject list | `/api/courses/`, `/api/subjects/` | `AllowAny` |
| `teachers` | `RegistrationSequence`, `Teacher`, `VolunteerWorkSession`, `StudentProgress`, `SpecialAddedWorkAccess`, `StudentChecking` | Registration, dashboard, progress, checking, and work-session serializers | Registration/login, dashboard, assignment/work sessions, progress, checking, special-added work | `/api/teachers/*` | Mostly `IsTeacherVolunteer`; registration/login public and rate limited; account-status checks are applied in login/work views |
| `students` | `StudentRegistrationSequence`, `Student`, `StudentHomework`, `StudentXPTransaction` | Registration, homework completion, XP and 14-day serializers | Register, complete homework, XP detail/leaderboard, 14-day history | `/api/students/*` | Registration needs a signed-in volunteer, Admin 1 or Admin 2 (`CanRegisterStudents`); homework completion is volunteer-only; XP detail and 14-day history use `CanViewStudentRecords`; the leaderboard is Admin 2 only |
| `attendance` | `Holiday`, `AttendanceSession`, `StudentAttendance`, `VolunteerAttendance` | Session, student attendance, volunteer attendance | Start/current/end session, student/volunteer lists and saves, summary/history | `/api/attendance/*` | Admin 1/superuser permissions, with authenticated lists for relevant workflows |
| `admin2` | `DailySchoolStatus`, `VolunteerAssignment`, `VolunteerXPTransaction`, `VolunteerCaution`, `VolunteerAccountStatus`, `VolunteerAccessRequest`; imports `Holiday` from attendance | Daily status, holidays, volunteer, assignment, XP, caution, account/status and access request serializers | Dashboard/status/holidays, registered/present lists, assignments/export/email, XP, cautions/removal/access requests | `/api/admin2/*` | `IsAdmin2`, with public removed-volunteer access request endpoint |
| `timetable` | None in read models | None | No `urls.py`; app placeholder | None | None |

### Management commands

| Command | App | Purpose |
|---|---|---|
| `python manage.py seed_demo_data` | `accounts` | Seeds courses, subjects, `admin1`/`admin2`, profiles and demo volunteer. Development-only: refuses to run unless `DEBUG=true`. |
| `python manage.py bootstrap_admins` | `accounts` | Idempotently creates/updates Admin 1 and Admin 2 from environment variables. |
| `python manage.py bootstrap_superuser` | `accounts` | Idempotently creates/updates the Django superuser from environment variables. |
| `python manage.py test_real_email` | `admin2` | Sends a hard-coded Gmail SMTP test email. |

### Authentication and role model

Django's built-in `auth.User` is the identity object. `accounts.UserProfile` adds the application role:

- `ADMIN1`
- `ADMIN2`
- `TEACHER_VOLUNTEER`
- `STUDENT`

`Teacher` also links one-to-one to a Django `User` for volunteer authentication and stores a separate hashed password field. Access tokens identify the Django user, and views use `IsAuthenticated` plus the custom profile permissions. The `Student` model has no link to a user account, and no URL signs students in; a `STUDENT` value exists in `UserProfile.role` (`accounts/models.py`) and in `accounts/permissions.py`, but the API has no student login.

## Database Architecture

### Models and relationships

| App / model | Fields | Relationships |
|---|---|---|
| `auth.User` (Django) | username, first_name, last_name, email, password, active/staff/superuser flags | One `UserProfile`; optional one `Teacher`; created-by/actor relations across several models |
| `accounts.UserProfile` | `role`, `is_active`, `created_at`, `updated_at` | One-to-one to `auth.User` |
| `courses.Course` | `name` unique | One-to-many to `Teacher` |
| `courses.Subject` | `name` unique | One-to-many to `Teacher` |
| `teachers.RegistrationSequence` | `value` | Global volunteer-ID sequence counter |
| `teachers.Teacher` | `user_id`, `name`, `joining_year`, `email`, `whatsapp_number`, `free_days`, `password`, `created_at` | Optional one-to-one `auth.User`; course and subject; assignments/work/attendance/status relations |
| `teachers.VolunteerWorkSession` | `started_at`, `ended_at`, `total_seconds`, `status`, timestamps | Assignment to `VolunteerAssignment`; volunteer `Teacher` |
| `teachers.StudentProgress` | `performance`, `feedback`, `homework_given`, timestamps | Assignment, work session, volunteer and student |
| `teachers.SpecialAddedWorkAccess` | `access_date`, `status`, `selected_at`, `completed_at` | One-to-one assignment and volunteer attendance; one special volunteer |
| `teachers.StudentChecking` | `homework_status`, `feedback`, `checked_at`, `created_at` | Assignment, work session, volunteer and student |
| `students.StudentRegistrationSequence` | `value` | Global student roll sequence counter |
| `students.Student` | `roll_no`, `name`, `student_class` (`LKG`, `1`–`10`; legacy `UKG`), `group` (`A` = Class A/LKG, `1`–`10`), `school_name`, `created_at` | Attendance/homework/progress/checking/XP relations |
| `students.StudentHomework` | `status`, `completed_at`, timestamps | Student, assignment and work session; optional XP one-to-one |
| `students.StudentXPTransaction` | `points`, `source`, `reason`, `created_at` | Student, optional homework, optional creator |
| `attendance.Holiday` | `date`, `name`, `is_active`, timestamps | Creator Django `User` |
| `attendance.AttendanceSession` | `session_date`, `started_at`, `ended_at`, `expires_at`, `is_active` | Creator/admin Django `User`; student/volunteer attendance children |
| `attendance.StudentAttendance` | `status`, `marked_at` | Attendance session and student |
| `attendance.VolunteerAttendance` | `task`, `attendance_source`, `status`, `marked_at` | Attendance session and volunteer; optional XP/special-access relations |
| `admin2.DailySchoolStatus` | `date`, `status`, playing-day email status/error/timestamps | Creator Django `User` |
| `admin2.VolunteerAssignment` | `assignment_date`, `assigned_class` (same codes as `Student.group`), `task`, `instruction`, attachment fields, email status/error/timestamps | Volunteer and creator Django `User`; work/homework/checking/progress children |
| `admin2.VolunteerXPTransaction` | `points`, `source`, `reason`, `created_at` | Volunteer, optional attendance, optional creator |
| `admin2.VolunteerCaution` | `status`, `absence_streak`, caution date, email fields, note, resolved fields/timestamps | Volunteer and resolver Django `User` |
| `admin2.VolunteerAccountStatus` | `status`, removal timestamp/reason, `updated_at` | One-to-one volunteer; remover Django `User` |
| `admin2.VolunteerAccessRequest` | `status`, `message`, request/decision timestamps, decision note | Volunteer and deciding Django `User` |

### Entity relationship diagram

```mermaid
erDiagram
    USER ||--o| USER_PROFILE : has
    USER ||--o| TEACHER : links
    COURSE ||--o{ TEACHER : contains
    SUBJECT ||--o{ TEACHER : contains
    TEACHER ||--o{ VOLUNTEER_ASSIGNMENT : receives
    VOLUNTEER_ASSIGNMENT ||--o{ WORK_SESSION : creates
    TEACHER ||--o{ WORK_SESSION : performs
    WORK_SESSION ||--o{ STUDENT_PROGRESS : records
    WORK_SESSION ||--o{ STUDENT_CHECKING : records
    STUDENT ||--o{ STUDENT_PROGRESS : receives
    STUDENT ||--o{ STUDENT_CHECKING : receives
    STUDENT ||--o{ STUDENT_HOMEWORK : receives
    VOLUNTEER_ASSIGNMENT ||--o{ STUDENT_HOMEWORK : defines
    STUDENT_HOMEWORK ||--o| STUDENT_XP : earns
    ATTENDANCE_SESSION ||--o{ STUDENT_ATTENDANCE : contains
    STUDENT ||--o{ STUDENT_ATTENDANCE : has
    ATTENDANCE_SESSION ||--o{ VOLUNTEER_ATTENDANCE : contains
    TEACHER ||--o{ VOLUNTEER_ATTENDANCE : has
    VOLUNTEER_ATTENDANCE ||--o| VOLUNTEER_XP : generates
    TEACHER ||--o{ VOLUNTEER_XP : accumulates
    TEACHER ||--o| ACCOUNT_STATUS : has
    TEACHER ||--o{ CAUTION : receives
    TEACHER ||--o{ ACCESS_REQUEST : submits
    VOLUNTEER_ATTENDANCE ||--o| SPECIAL_ADDED_ACCESS : authorizes
    VOLUNTEER_ASSIGNMENT ||--o| SPECIAL_ADDED_ACCESS : receives
```

## API Reference

Base prefix: `/api/`. The Django `/admin/` route is also present.

| Method | Endpoint | Handler | Permission |
|---|---|---|---|
| POST | `/api/auth/login/` | `accounts.LoginView` | `AllowAny`; rate limited (`login` scope) |
| POST | `/api/auth/demo-login/` | `accounts.DemoLoginView` | `AllowAny`; gated by `DEMO_MODE`; rate limited (`login` scope) |
| POST | `/api/auth/forgot-password/` | `PasswordResetRequestView` | `AllowAny`; rate limited (`password_reset` scope) |
| POST | `/api/auth/reset-password/<uidb64>/<token>/` | `PasswordResetConfirmView` | `AllowAny`; rate limited (`password_reset` scope); links expire after 1 hour |
| GET | `/api/auth/me/` | `CurrentUserView` | `IsAuthenticated` |
| GET | `/api/courses/` | `CourseListView` | `AllowAny` |
| GET | `/api/subjects/` | `SubjectListView` | `AllowAny` |
| POST | `/api/teachers/register/` | `TeacherRegistrationView` | Public registration; rate limited (`registration` scope) |
| POST | `/api/teachers/login/` | `TeacherLoginView` | Public login; rate limited (`login` scope) |
| GET | `/api/teachers/dashboard/` | `VolunteerDashboardView` | `IsTeacherVolunteer` |
| GET | `/api/teachers/today-assignment/` | `VolunteerTodayAssignmentView` | `IsTeacherVolunteer` |
| GET | `/api/teachers/work-mode/` | `VolunteerWorkModeView` | `IsTeacherVolunteer` |
| POST | `/api/teachers/session/start/` | `VolunteerWorkSessionStartView` | `IsTeacherVolunteer` |
| POST | `/api/teachers/session/end/` | `VolunteerWorkSessionEndView` | `IsTeacherVolunteer` |
| GET | `/api/teachers/students/` | `VolunteerProgressStudentsView` | `IsTeacherVolunteer` |
| POST | `/api/teachers/progress/` | `VolunteerProgressSaveView` | `IsTeacherVolunteer` |
| GET | `/api/teachers/progress/students/` | `VolunteerProgressStudentsView` alias | `IsTeacherVolunteer` |
| POST | `/api/teachers/progress/save/` | `VolunteerProgressSaveView` alias | `IsTeacherVolunteer` |
| GET | `/api/teachers/special-added/available-work/` | `SpecialAddedAvailableWorkView` | `IsAuthenticated` + `IsTeacherVolunteer` |
| POST | `/api/teachers/special-added/select-work/` | `SpecialAddedSelectWorkView` | `IsAuthenticated` + `IsTeacherVolunteer` |
| GET | `/api/teachers/special-added/current-work/` | `SpecialAddedCurrentWorkView` | `IsAuthenticated` + `IsTeacherVolunteer` |
| GET | `/api/teachers/checking/` | `VolunteerCheckingDashboardView` | `IsTeacherVolunteer` |
| GET | `/api/teachers/checking/students/<student_id>/` | `VolunteerCheckingStudentDetailView` | `IsTeacherVolunteer` |
| POST | `/api/teachers/checking/students/<student_id>/save/` | `VolunteerCheckingSaveView` | `IsTeacherVolunteer` |
| POST | `/api/students/register/` | `StudentRegistrationView` | `CanRegisterStudents`: signed-in, active volunteer, Admin 1, Admin 2 or superuser |
| POST | `/api/students/homework/<homework_id>/complete/` | `StudentHomeworkCompleteView` | `IsAuthenticated` + `IsTeacherVolunteer` |
| GET | `/api/students/<student_id>/xp/` | `StudentXPView` | `IsAuthenticated` + `CanViewStudentRecords` |
| GET | `/api/students/xp/leaderboard/` | `StudentXPLeaderboardView` | `IsAuthenticated` + `IsAdmin2` |
| GET | `/api/students/<student_id>/14-day-history/` | `Student14DayHistoryView` | `IsAuthenticated` + `CanViewStudentRecords` |
| POST | `/api/attendance/session/start/` | `StartAttendanceSessionView` | Admin 1/superuser |
| GET | `/api/attendance/session/current/` | `CurrentAttendanceSessionView` | Admin 1/superuser |
| POST | `/api/attendance/session/end/` | `EndAttendanceSessionView` | Admin 1/superuser |
| GET | `/api/attendance/students/` | `StudentAttendanceListView` | Admin 1/superuser |
| POST | `/api/attendance/students/save/` | `SaveStudentAttendanceView` | Admin 1/superuser |
| GET | `/api/attendance/volunteers/` | `VolunteerListView` | Admin 1/superuser |
| GET | `/api/attendance/volunteers/current/` | `CurrentVolunteerAttendanceView` | Admin 1/superuser |
| POST | `/api/attendance/volunteers/add/` | `AddVolunteerAttendanceView` | Admin 1/superuser |
| POST | `/api/attendance/volunteers/add-playing-day/` | `AddPlayingDayAttendanceView` | Admin 1/superuser |
| POST | `/api/attendance/volunteers/save/` | `SaveVolunteerAttendanceView` | Admin 1/superuser |
| GET | `/api/attendance/summary/` | `TodayAttendanceSummaryView` | Admin 1/superuser |
| GET | `/api/attendance/history/` | `AttendanceHistoryView` | Admin 1/superuser |
| GET/POST | `/api/admin2/daily-status/` | `DailySchoolStatusView` | `IsAdmin2` |
| GET/POST | `/api/admin2/holidays/` | `HolidayListCreateView` | `IsAdmin2` |
| PATCH | `/api/admin2/holidays/<holiday_id>/` | `HolidayDetailView` | `IsAdmin2` |
| GET | `/api/admin2/dashboard/` | `Admin2DashboardView` | `IsAdmin2` |
| GET | `/api/admin2/students/total/` | `TotalStudentsView` | `IsAdmin2` |
| GET | `/api/admin2/students/present-today/` | `PresentStudentsTodayView` | `IsAdmin2` |
| GET | `/api/admin2/volunteers/` | `RegisteredVolunteersView` | `IsAdmin2` |
| GET | `/api/admin2/volunteers/present-today/` | `PresentVolunteersTodayView` | `IsAdmin2` |
| GET | `/api/admin2/assignments/today/` | `TodayAssignmentsView` | `IsAdmin2` |
| GET | `/api/admin2/assignments/history/` | `AssignmentHistoryView` | `IsAdmin2` |
| POST | `/api/admin2/assignments/send/` | `SendAssignmentView` | `IsAdmin2` |
| GET | `/api/admin2/assignments/export-png/` | `DailyReportPNGView` | `IsAdmin2` |
| GET | `/api/admin2/assignments/export-excel/` | `AssignmentExcelExportView` | `IsAdmin2` |
| POST | `/api/admin2/assignments/<assignment_id>/retry-email/` | `RetryAssignmentEmailView` | `IsAdmin2` |
| GET | `/api/admin2/xp/<volunteer_id>/` | `VolunteerXPView` | `IsAdmin2` |
| POST | `/api/admin2/xp/adjust/` | `ManualXPView` | `IsAdmin2` |
| GET | `/api/admin2/cautions/` | `CautionListView` | `IsAdmin2` |
| GET | `/api/admin2/volunteers/<volunteer_id>/status/` | `VolunteerStatusView` | `IsAdmin2` |
| POST | `/api/admin2/volunteers/<volunteer_id>/remove/` | `RemoveVolunteerView` | `IsAdmin2` |
| GET | `/api/admin2/access-requests/` | `AccessRequestListView` | `IsAdmin2` |
| POST | `/api/admin2/access-requests/<request_id>/decide/` | `DecideAccessRequestView` | `IsAdmin2` |
| POST | `/api/admin2/volunteer/request-access/` | `VolunteerRequestAccessView` | `AllowAny`; rate limited (`access_request` scope) |
| GET/POST | `/admin/` | Django admin site | Django staff authentication |

## Key Data & Control Flows

### Volunteer signup

```mermaid
sequenceDiagram
    participant V as Volunteer
    participant F as Frontend
    participant T as Teachers API
    participant DB as Database
    V->>F: Submit registration form
    F->>F: Validate course, subject, free days, password
    F->>T: POST /api/teachers/register/
    T->>T: Serialize and validate uniqueness
    T->>DB: Create Django User and Teacher
    T->>T: Generate unique volunteer user ID
    T-->>F: Created profile / user ID
    F-->>V: Show account or error
```

### Student registration

```mermaid
sequenceDiagram
    participant W as Volunteer/Admin
    participant F as Frontend
    participant S as Students API
    participant DB as Database
    W->>F: Enter name, school and class (already signed in)
    F->>S: POST /api/students/register/ (Bearer access token)
    S->>S: Allow only an active volunteer, Admin 1 or Admin 2
    S->>S: Map class to group and generate roll
    S->>DB: Create Student
    DB-->>S: Student with roll number
    S-->>F: Registration result
    F-->>W: Display roll number
```

### Admin 1 login

```mermaid
sequenceDiagram
    participant A as Admin 1
    participant F as Frontend
    participant API as Accounts API
    participant DB as Database
    A->>F: Enter username/password
    F->>API: POST /api/auth/login/
    API->>DB: Authenticate Django User
    API->>DB: Read UserProfile.role
    API-->>F: 30-minute access token; profile role
    F->>F: Persist access token and role
    F-->>A: Navigate to attendance dashboard
```

### Admin 2 login

```mermaid
sequenceDiagram
    participant A as Admin 2
    participant F as Frontend
    participant API as Accounts API
    participant DB as Database
    A->>F: Enter username/password
    F->>API: POST /api/auth/login/
    API->>DB: Authenticate and load `ADMIN2` profile
    API-->>F: Access token and profile
    F->>F: Store role/token
    F-->>A: Open Admin 2 dashboard
```

### Volunteer login

```mermaid
sequenceDiagram
    participant V as Volunteer
    participant F as Frontend
    participant T as Teachers API
    participant DB as Database
    V->>F: Enter user ID/password
    F->>T: POST /api/teachers/login/
    T->>DB: Find Teacher, check account status/password
    T-->>F: Access token + teacher profile
    F->>F: Store token, role and user
    F-->>V: Open volunteer dashboard
```

### Demo sign-in

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant A as Demo Login API
    participant DB as Database
    U->>F: Click demo role
    F->>A: POST /api/auth/demo-login/ {role}
    A->>A: Check DEMO_MODE
    A->>DB: Get/create demo User and profile/Teacher
    A-->>F: Role-specific JWT and profile
    F->>F: Store session
    F-->>U: Open matching role page
```

### Attendance session

```mermaid
sequenceDiagram
    participant A as Admin 1
    participant F as Frontend
    participant API as Attendance API
    participant DB as Database
    A->>F: Start today's attendance
    F->>API: POST /api/attendance/session/start/
    API->>DB: Create 10-minute session
    API-->>F: Session data
    A->>F: Mark student/volunteer records
    F->>API: POST save endpoints
    API->>DB: Upsert attendance records
    API-->>F: Saved result
    A->>F: End session
    F->>API: POST /api/attendance/session/end/
```

### Assignment and email flow

```mermaid
sequenceDiagram
    participant A as Admin 2
    participant F as Frontend
    participant API as Admin2 API
    participant DB as Database
    participant Mail as Gmail/Resend
    A->>F: Choose volunteer, class and task; attach files
    F->>API: POST /api/admin2/assignments/send/
    API->>DB: Create VolunteerAssignment
    API->>Mail: Send assignment email
    Mail-->>API: Sent or delivery error
    API->>DB: Update email status
    API-->>F: Assignment result
```

### Homework and XP

```mermaid
sequenceDiagram
    participant C as Checking volunteer
    participant F as Frontend
    participant API as Teachers/Students APIs
    participant DB as Database
    C->>F: Mark homework DONE/NOT_DONE
    F->>API: Checking save and homework completion endpoints
    API->>DB: Update StudentChecking and StudentHomework
    alt Homework completed
        API->>DB: Create +10 StudentXPTransaction
    else Homework not completed
        API->>DB: No XP transaction
    end
```

### Removal and re-access

```mermaid
sequenceDiagram
    participant A as Admin 2
    participant V as Removed volunteer
    participant API as Admin2 API
    participant DB as Database
    A->>API: POST remove volunteer
    API->>DB: Set Removed account status
    V->>API: POST volunteer/request-access/
    API->>DB: Create pending access request
    A->>API: GET/decide access requests
    API->>DB: Approve or deny request
    alt Approved
        V->>V: May proceed through normal login
    else Denied
        V->>V: Remains blocked
    end
```

## Security Architecture

- Django REST Framework uses JWT bearer authentication and `IsAuthenticated` by default.
- SimpleJWT issues **access tokens only**, valid for 30 minutes. No refresh token is issued, refresh/rotation/blacklist are not configured, and there is no refresh endpoint; users sign in again when the token expires (JAAGO-018).
- Custom permissions distinguish superusers, Admin 1, Admin 2, Teacher/Volunteer and Student profiles.
- Public exceptions are explicit: demo login, login, password reset, course/subject lists, volunteer registration and removed-volunteer access request. Student registration is **not** public: it requires a signed-in, active volunteer, Admin 1 or Admin 2 (`CanRegisterStudents`, JAAGO-002).
- Public endpoints are rate limited per client IP with DRF `ScopedRateThrottle`: login and demo login 10/minute, password reset 5/minute, volunteer registration 20/hour, removed-volunteer access request 5/minute. The rates are tunable with `THROTTLE_LOGIN_RATE`, `THROTTLE_PASSWORD_RESET_RATE`, `THROTTLE_REGISTRATION_RATE` and `THROTTLE_ACCESS_REQUEST_RATE`; `DRF_NUM_PROXIES` sets how many trusted proxies are skipped when reading `X-Forwarded-For` (default 0). Counters live in Django's default cache, which is per process unless `CACHE_REDIS_URL` selects Redis (see Configuration).
- Volunteer login answers unknown IDs and wrong passwords with the same generic message and does the same hashing work (JAAGO-016). Student record routes answer "not found" for students the caller may not see, the same as for unknown IDs (JAAGO-026).
- Password-reset links expire after 1 hour (`PASSWORD_RESET_TIMEOUT`, JAAGO-030).
- Assignment and homework attachments are checked by extension **and** by file content signature (`admin2/upload_validation.py`, JAAGO-014). This is a format check, not malware scanning or a guarantee that a file is safe.
- Manual volunteer XP adjustments must be non-zero and between -1000 and 1000 (JAAGO-017). Excel exports write user-supplied text as text cells, so spreadsheet formulas are not evaluated (JAAGO-027).
- Demo accounts receive unusable passwords and demo login is disabled unless `DEMO_MODE=true`.
- Django admin login (`/admin/login/`) is rate-limited by `accounts.admin_login_protection.AdminLoginThrottleMiddleware` (JAAGO-025). The middleware's `process_view` runs after `CsrfViewMiddleware` and atomically reserves an attempt (`cache.add`/`cache.incr`) before authentication, but only for submissions that will really reach `authenticate()`: the login form's own field cleaners (`attempted_username`, password never stripped) decide, so empty, username-only, invalid and CSRF-rejected POSTs use no slot. Reserving first means simultaneous requests cannot all pass on a stale counter: 10 per minute per `REMOTE_ADDR` and 5 per 15 minutes per username, HTTP 429 when exceeded (the request's own increments are given back). A failed login keeps its reservation; a successful login (`user_logged_in`) releases exactly the keys it incremented (keys include a time bucket, so a release can never touch another window or request). `user_login_failed` only logs username and IP (it never counts). As a backstop for custom `admin.site.login_form` classes the middleware's predicate cannot read, `AdminLoginReservationBackend` is the **first** entry in `AUTHENTICATION_BACKENDS`: Django calls it before `ModelBackend` verifies any password, and for a POST to the admin login with no reservation yet it reserves the same way, raising `PermissionDenied` (no password checked, form shows the generic error, no 429 page) when the limit is reached or the cache is down; a request that already holds a reservation is never reserved again. Startup refuses a missing, duplicated or not-first backend. The login URL is recognised with `resolve(request.path_info)`, so it also works when mounted under a `SCRIPT_NAME` prefix. Supported caches are `LocMemCache` (per process, single-process/local only; its bounded size, `MAX_ENTRIES` 300 by default, can evict counters under cache pressure, so it is not reliable shared enforcement), `RedisCache`, `PyMemcacheCache` and `PyLibMCCache`; `DummyCache`, `DatabaseCache`, `FileBasedCache` and unknown backends fail startup with `ImproperlyConfigured` and return 503 at request time. The Django setting `ADMIN_LOGIN_EXTRA_ATOMIC_CACHE_BACKENDS` (tuple of dotted class paths) is an explicit, security-sensitive opt-in that bypasses the allowlist: `validate_cache_backend()` logs a `SECURITY WARNING` (class paths only, never cache `LOCATION`/`OPTIONS`) whenever it is non-empty, and the administrator is responsible for verifying atomic `add`/`incr`/`decr`, expiry preservation and correct behaviour under concurrent requests. Remaining limitations: shared IP behind a reverse proxy (no `X-Forwarded-For`), username lock-out by someone who knows a staff username, fixed time buckets (a burst across a boundary can use up to twice the limit). Production proxy and cache configuration has not been verified.
- `DEMO_MODE=true` issues Admin 2 tokens with no password, so it must never be enabled on a deployment with real data. Settings refuse startup when `DEMO_MODE=true` and `DEBUG=false` unless `ALLOW_DEMO_IN_PRODUCTION=true` is also set; that override (which logs a security warning) is reserved for the isolated public demo deployment (JAAGO-007).
- Password reset uses UID/token confirmation and a configurable frontend reset URL.
- CORS is allowlist-based from `CORS_ALLOWED_ORIGINS`.
- Production settings (`DEBUG=false`) add browser XSS, content-type, frame, referrer and secure cookie protections. On HTTPS responses HSTS is sent with `SECURE_HSTS_SECONDS` (default 3600); `SECURE_HSTS_INCLUDE_SUBDOMAINS`, `SECURE_HSTS_PRELOAD` and `SECURE_SSL_REDIRECT` default to false, and the proxy HTTPS header is trusted only when `SECURE_PROXY_SSL_HEADER_NAME` is set (JAAGO-012).
- Django validates passwords with similarity, minimum length and Django user-attribute validators.
- `SECRET_KEY` is mandatory and startup raises if missing.
- Secrets and credentials should remain in environment variables rather than source.
- Remaining concern: frontend route protection is not consistently enforced (only `/admin2/` redirects); the API enforces permissions. Expired access tokens are handled by clearing the session on a 401.

## Configuration & Environment

Backend settings read:

| Variable | Purpose | Default |
|---|---|---|
| `SECRET_KEY` | Django signing secret | Required; no default |
| `DEBUG` | Debug mode | `False` |
| `DEMO_MODE` | Enable demo login (passwordless Admin 2 access; never on real data) | `False` |
| `ALLOW_DEMO_IN_PRODUCTION` | Explicit override needed for `DEMO_MODE=true` when `DEBUG=false`; isolated public demo deployment only | `False` |
| `ALLOWED_HOSTS` | Django allowed hostnames | Empty list |
| `USE_SQLITE` | Select SQLite instead of PostgreSQL | `False` |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | PostgreSQL connection | `jaago_portal`, `postgres`, empty password, `localhost`, `5432` |
| `JAAGO_EMAIL_USER`, `JAAGO_EMAIL_PASSWORD` | Gmail SMTP credentials | Default sender exists; password empty |
| `CORS_ALLOWED_ORIGINS` | Frontend origins | `http://localhost:8080` |
| `JAAGO_FRONTEND_RESET_URL` | Password reset frontend base | `http://localhost:8080/reset-password` |
| `ADMIN1_USERNAME/PASSWORD`, `ADMIN2_USERNAME/PASSWORD` | Bootstrap/seed administrator accounts | `seed_demo_data` defaults to `admin1/admin123` and `admin2/admin123` (**local-demo-only**, never for real data; the command runs only when `DEBUG=true`); `bootstrap_admins` requires explicit values |
| `SUPERUSER_USERNAME/EMAIL/PASSWORD` | Django superuser bootstrap | Required for bootstrap command |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Resend email delivery | Read in assignment views; no code default for API key |
| `CACHE_REDIS_URL` | Redis URL for the default cache so rate-limit counters are shared by all workers (JAAGO-032). Needs the `redis` Python client (pinned in `requirements.txt`) and a Redis server (not provided by this project); the client is only imported when the variable is set; startup fails clearly if the package is missing or the scheme is not `redis://`, `rediss://` or `unix://` | Empty: local in-memory cache (per process) |
| `THROTTLE_LOGIN_RATE`, `THROTTLE_PASSWORD_RESET_RATE`, `THROTTLE_REGISTRATION_RATE`, `THROTTLE_ACCESS_REQUEST_RATE` | Rate limits for public endpoints | `10/minute`, `5/minute`, `20/hour`, `5/minute` |
| `DRF_NUM_PROXIES` | Number of trusted proxies for client-IP detection | `0` |
| `SECURE_HSTS_SECONDS`, `SECURE_HSTS_INCLUDE_SUBDOMAINS`, `SECURE_HSTS_PRELOAD`, `SECURE_SSL_REDIRECT`, `SECURE_PROXY_SSL_HEADER_NAME` | HTTPS behaviour when `DEBUG=false` (JAAGO-012) | `3600`, `false`, `false`, `false`, unset |

Frontend configuration:

| Variable | Purpose | Default |
|---|---|---|
| `VITE_BACKEND_URL` | Django origin | `http://127.0.0.1:8000` |
| `VITE_API_BASE_URL` | API base | `${VITE_BACKEND_URL}/api` |

The backend environment template is `backend/example.env`; copy it to `backend/.env` and edit it. Do not commit real values. The frontend reads `VITE_*` variables at build time.

## Build/Run/Deployment

### Local frontend

```powershell
cd frontend
npm install
npm run dev
```

npm is the official package manager for the frontend. Install from the committed `package-lock.json` (`npm ci` for a clean, reproducible install; `npm install` only when you intend to change dependencies, and then commit the updated `package-lock.json`). Do not use bun, yarn or pnpm. `frontend/bun.lock` and `frontend/bunfig.toml` are leftovers from the Lovable project template; they are not maintained, `bun.lock` is out of date relative to `package.json`, and neither is used by the documented build.

The setup guide says Vite runs at `http://localhost:8080`. Package scripts also include `npm run build`, `npm run build:dev`, `npm run preview`, `npm run lint`, and `npm run format`.

### Local backend

```powershell
cd backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo_data
python manage.py runserver
```

The setup guide runs the backend at `http://127.0.0.1:8000/`. Gunicorn is installed for WSGI deployment.

### Deployment indicators

- TanStack Start/Nitro configuration indicates a deployable server build (no `.output/` directory is checked in).
- The frontend uses `@lovable.dev/vite-tanstack-config`, whose comment in `vite.config.ts` names Cloudflare as Nitro's default build target. That is the template's default; this repository does not record where the frontend or backend is actually hosted, or whether Redis is available. The team decided that Redis will be used for shared caching and that **npm is the official frontend package manager**: `package-lock.json` is authoritative, and `package.json` declares `"packageManager": "npm@10.9.3"`. `frontend/bun.lock` and `frontend/bunfig.toml` are still committed (they came with the Lovable template; `bun.lock` is out of date relative to `package.json` and is not used by the documented build); they are kept only until it is confirmed that Lovable does not build with them.
- The backend supports PostgreSQL by default and SQLite through environment selection.
- Accounts contains deployment-oriented `bootstrap_admins` and `bootstrap_superuser` commands.
- No checked-in Dockerfile, compose file, or formal deployment manifest was found.

## Cross-Cutting Concerns

- **Timezone:** Django uses `Asia/Kolkata`; session and local dates are based on the backend timezone.
- **Media:** Assignment attachments are uploaded to `backend/media/admin2/...`, with `/media/` served in DEBUG.
- **Email:** Assignment emails are sent through Resend; password reset uses Gmail SMTP.
- **Exports:** Daily reports export as PNG, while assignment lists export Excel.
- **Attendance:** Student and volunteer attendance use unique constraints per session; student/volunteer choices and substitute logic are handled by API views. An attendance session lasts 10 minutes.
- **XP:** Volunteer XP supports attendance, special-added presence and manual adjustment; student XP is tied to completed homework.
- **Caution/removal:** Cautions focus on consecutive assigned absences; removal creates account status and access-request workflows.
- **Error handling:** Axios clears auth state on non-login 401 (including an expired 30-minute access token), while route components generally display response/detail text.
- **Testing:** Django test modules exist in several apps. `npm test` in `frontend/` runs Node's built-in test runner over `src/landing`, `src/services` and `src/routes`. `backend/tests_concurrency_postgres.py` holds concurrency tests that run only on PostgreSQL (JAAGO-020).

## Dependency Map

```mermaid
flowchart TD
    UserProfile --> DjangoUser
    Teacher --> DjangoUser
    Teacher --> Course
    Teacher --> Subject
    AttendanceSession --> DjangoUser
    StudentAttendance --> AttendanceSession
    StudentAttendance --> Student
    VolunteerAttendance --> AttendanceSession
    VolunteerAttendance --> Teacher
    VolunteerAssignment --> Teacher
    VolunteerAssignment --> DjangoUser
    WorkSession --> VolunteerAssignment
    WorkSession --> Teacher
    StudentProgress --> WorkSession
    StudentProgress --> Student
    StudentChecking --> WorkSession
    StudentChecking --> Student
    StudentHomework --> Student
    StudentHomework --> VolunteerAssignment
    StudentHomework --> WorkSession
    StudentXP --> Student
    StudentXP --> StudentHomework
    VolunteerXP --> Teacher
    VolunteerXP --> VolunteerAttendance
    Caution --> Teacher
    AccountStatus --> Teacher
    AccessRequest --> Teacher
    DailyStatus --> DjangoUser
    Holiday --> DjangoUser
```

## Discrepancies & Technical Debt

- `timetable` is installed but has no models, views or URL configuration.
- The environment template is `backend/example.env`; older text referred to a non-existent `.env.example`.
- Authentication is access-token only (30 minutes); refresh tokens were removed (JAAGO-018).
- Many frontend role pages have no TanStack route-level guard; protection depends on JWT API calls.
- Demo login is implemented in the backend, but normal demo/admin seeding credentials and demo-mode credentials differ: seed accounts use `admin1/admin123` and `admin2/admin123` (a local-development-only default: `seed_demo_data` runs only when `DEBUG=true` and refuses to run otherwise, so never use these passwords in staging or production), while demo mode creates unusable-password users named `demo_admin1` and `demo_admin2`.
- Course/subject API URLs are `/api/courses/` and `/api/subjects/` because `config.urls` mounts `courses.urls` at `/api/`.
- Classes were simplified on `new_main`: LKG is Class A and Classes 1–10 are each their own group (`backend/students/classes.py`, mirrored in `frontend/src/lib/classes.js`). This replaces both the old code mapping (LKG/UKG→E, 1–3→A …) and the A–E ordering in the initial requirements PDF. Assignments created before migration `admin2/0006` keep legacy `ClassA`–`ClassE` values.
- `test_real_email.py` contains hard-coded sender/receiver values and is not a configurable test.
- The seed command catches demo-volunteer errors and only emits a warning rather than failing.
- Several route components use direct component-local fetching rather than React Query, so cache/loading behavior is inconsistent.
- `Django 6.1.1` is unusually current for this package set; deployment compatibility may depend on the runtime Python version.
- The source contains backup and models-before-module files in app folders; these are not runtime registrations but may confuse maintenance.
- No formal database migrations inventory or seed migration is described in this document beyond Django migrations folders.

## Improvement Recommendations

1. Add route-level role guards and a centralized unauthorized redirect component.
2. Done (JAAGO-018): refresh-token handling was removed; sign-in is access-token only.
3. Keep `backend/example.env` complete as variables are added.
4. Done on `new_main`: class mapping unified (Class A = LKG, 1–10) with tests for every class.
5. Replace hard-coded real-email test values with environment/configurable test addresses.
6. Confirm the ignore policy for build output (`.output/`, `dist`) and caches.
7. Consolidate generated/backup files and remove dead timetable or backup artifacts.
8. Add frontend route and API integration tests around role login, demo mode and token expiry.
9. Define and test permissions consistently per endpoint rather than relying on view-local logic.
10. Use React Query consistently for server state and shared loading/error handling.
11. Add deployment manifests and documented Gunicorn/PostgreSQL/Nitro/Cloudflare procedures.

## Glossary

- **Admin 1:** Role responsible for daily attendance sessions and student/volunteer attendance records.
- **Admin 2:** Role responsible for school-day status, holidays, assignments, volunteers, cautions, removals and access requests.
- **AttendanceSession:** Timed attendance work session controlled by Admin 1.
- **Caution:** Active warning for a volunteer based on consecutive assigned absences.
- **Checking team:** Volunteers assigned to inspect student homework.
- **Demo mode:** Environment-gated login flow that creates/uses demo users.
- **Holiday:** Active school closure attached to a unique date.
- **Playing day:** School-day status with no ordinary assignments but volunteer attendance.
- **Regular class:** School-day status with teaching/checking assignments.
- **Special Added:** Present volunteer authorized to replace exactly one absent assigned volunteer for a work item.
- **Teaching team:** Volunteers assigned to deliver lessons.
- **Volunteer work session:** Timed work execution associated with a volunteer assignment.
- **XP:** Experience points earned from attendance, homework and special/manual adjustments.
