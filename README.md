# Jaago Teaching Portal

The Jaago Teaching Portal runs the day-to-day work of the Jaago teaching programme: registering students and volunteers, taking daily attendance, assigning classes, checking homework, and keeping track of volunteer XP, cautions and access requests.

![Node.js](https://img.shields.io/badge/Node.js-22.12%2B-339933)
![Python](https://img.shields.io/badge/Python-see%20Django%206.1%20docs-3776AB)
![Django](https://img.shields.io/badge/Django-6.1.1-092E20)
![React](https://img.shields.io/badge/React-19.2.0-61DAFB)
![TanStack Start](https://img.shields.io/badge/TanStack%20Start-1.168.32-FF4154)

## Who it is for

The portal is a working tool for the people who run Jaago. Students do not sign in.

| Who | What they use it for |
|---|---|
| **Admin 1** (attendance desk) | Runs the daily attendance session and marks students and volunteers present or absent |
| **Admin 2** (management) | Sets each day's status and holidays, assigns tomorrow's classes, manages students, volunteers, cautions and access requests, and prints the daily duty sheet |
| **Volunteers** (teachers) | Register, see the class they are assigned to, record each student's progress, and check homework |
| **Students** | Are registered by volunteers or admins and get a roll number. Their attendance, homework and XP are recorded for them |
| **Visitors and classrooms** | See the public landing page, which explains Jaago and is designed to be shown to children on a classroom screen |

Jaago teaches **Class A (LKG) and Classes 1 to 10**. Each class is its own group, so a volunteer assigned to Class 4 works only with Class 4 students.

## Features

### Landing page (public)

- Illustrated, gently animated scene: students climbing a staircase of books from Class A to Class 10 towards the Jaago lamp, with a teacher, a volunteer and a school
- A student character who waves, picks up his backpack, greets the teacher with a namaste, walks into school and comes back
- Portal cards for Students, Volunteers, Admin 1 and Admin 2. Each card shows more detail when you hover over it
- **Know us** section with a "learning mind" illustration, a photo slideshow of Jaago moments that changes every 5 seconds, and a summary of what the portal does
- **About us** and **Meet the developers**
- A pause/play button on every page to stop all animation

### Sign-in and registration pages

- One clean card per page on a soft pastel background in each portal's own colour: students sky blue, volunteers peach, Admin 1 mint, Admin 2 sage
- Floating text tags with emojis tinted to the portal colour
- Student registration with Class A (LKG) to Class 10 and an automatic roll number
- Volunteer registration with course, subject, joining year, contact details and free days
- Sign in, forgot password and reset password for volunteers, Admin 1 and Admin 2, plus a demo mode for testing

### Admin 1

- Start and end the timed daily attendance session
- Mark students and volunteers present or absent with a one-tap toggle
- Search students and filter by class; filter volunteers by task
- Segmented progress rings show how many are present
- Add a special-added volunteer for the day
- Attendance history with a month calendar of past sessions

### Admin 2

The navigation has five groups. The pages of the selected group appear as tabs below it.

| Group | Pages |
|---|---|
| Home | Dashboard (today's tiles, students by class chart, attendance ring, items needing attention), Overview |
| Calendar | Day status (regular class, playing day or holiday for tomorrow), Holidays (month calendar plus upcoming and past lists) |
| People | Students (search, class filter), Volunteers (free days, XP, status) |
| Duty | Roster and assign (assign tomorrow's class and email the lesson file), Assignment history, Daily duty sheet (class-by-class sheet to print, download as PNG or export to Excel) |
| Alerts | Cautions (three missed assigned classes in a row), Access requests (approve or deny removed volunteers) |

The Alerts tab shows a count of open items.

### Volunteers

- See today's assignment and start or end a work session
- Teaching team: record each student's performance and homework
- Checking team: mark homework done or not done
- Special-added work when covering for an absent volunteer
- Request access again if removed

## Tech Stack

| Area | Technology | Version |
|---|---|---|
| Frontend | React, TanStack Start, TanStack Router | React `19.2.0`, TanStack Start `1.168.32`, TanStack Router `1.170.18` |
| Frontend tooling | Vite, TypeScript, Tailwind CSS | Vite `8.1.5`, TypeScript `5.8.3`, Tailwind CSS `4.2.1` |
| Frontend state/network | TanStack React Query, Axios | React Query `5.101.1`, Axios `1.20.0` |
| Backend | Django, Django REST Framework | Django `6.1.1`, DRF `3.18.1` |
| Authentication | djangorestframework-simplejwt, PyJWT | SimpleJWT `5.5.1`, PyJWT `2.14.0` |
| Database | PostgreSQL or SQLite | PostgreSQL by default; SQLite via `USE_SQLITE=true` |

## Project Structure

```text
.
├── frontend/                       # TanStack Start React application
│   ├── src/routes/                 # File-based routes (landing, sign-in, Admin 1, Admin 2, volunteer)
│   ├── src/landing/                # Landing page scene, Know us section, animations
│   ├── src/auth/                   # Sign-in shell, themed portal backgrounds, password pages
│   ├── src/signup/                 # Student and volunteer registration
│   ├── src/admin1/                 # Admin 1 attendance and history
│   ├── src/admin2/                 # Admin 2 layout, dashboard, calendar, people, duty and alerts pages
│   ├── src/volunteer/              # Volunteer teaching, checking and special-added work
│   ├── src/components/             # Shared UI, including the motion pause button
│   ├── src/lib/classes.js          # Class A (LKG) and Class 1-10 labels
│   ├── src/services/api.js         # Axios client and JWT session storage
│   ├── public/brand/               # Jaago logo mark and tagline
│   ├── public/know/                # Photos for the Know us slideshow
│   ├── scripts/gen_schoolboy.py    # Generates the landing page student animation timeline
│   └── package.json                # Frontend dependencies and npm scripts
├── backend/                        # Django REST API
│   ├── config/                     # Django settings and root URL configuration
│   ├── accounts/                   # Authentication, profiles, demo login and seed commands
│   ├── teachers/                   # Volunteer registration and work workflows
│   ├── students/                   # Student registration, XP and homework (classes.py = class rules)
│   ├── attendance/                 # Attendance sessions and records
│   ├── admin2/                     # Admin 2 operations and reporting
│   ├── courses/                    # Courses and subjects
│   ├── timetable/                  # Installed Django app placeholder
│   ├── manage.py                   # Django command entry point
│   └── requirements.txt            # Python dependencies
├── SETUP_GUIDE.md                  # Windows and macOS/Linux setup instructions
├── ARCHITECTURE.md                 # Detailed system architecture
└── CHANGES.md                      # Planned and completed changes
```

## Prerequisites

- Node.js **22.12 or higher** (required by `@tanstack/react-start`, see `frontend/package-lock.json`)
- Python: a version supported by Django 6.1.1 (see the [Django 6.1 release notes](https://docs.djangoproject.com/en/6.1/releases/6.1/); this project does not state its own minimum)
- PostgreSQL if `USE_SQLITE=false` or omitted
- npm

## Quick Start

Run from the project root in two Windows PowerShell terminals.

1. Start the frontend:

```powershell
cd frontend
npm install
npm run dev
```

The frontend is available at `http://localhost:8080`.

> **Package manager:** npm is the official package manager for the frontend. Install from the committed `package-lock.json` (`npm ci` for a clean, reproducible install; `npm install` only when you intend to change dependencies, and then commit the updated `package-lock.json`). Do not use bun, yarn or pnpm. `frontend/bun.lock` and `frontend/bunfig.toml` are leftovers from the Lovable project template; they are not maintained, `bun.lock` is out of date relative to `package.json`, and neither is used by the documented build.

2. Start the backend in a second terminal:

```powershell
cd backend
python -m venv venv
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Create backend/.env before starting Django.
# SECRET_KEY and database settings are required as applicable.
python manage.py migrate        # also applies the Class A (LKG) and Class 1-10 migrations
python manage.py seed_demo_data   # local development only: refuses to run unless DEBUG=true
python manage.py runserver
```

The backend is available at `http://127.0.0.1:8000/`.

`Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` is only needed if PowerShell blocks virtual-environment activation.

## Demo Accounts and Sign-in URLs

> **Local development only.** `python manage.py seed_demo_data` runs **only when `DEBUG=true`**. With `DEBUG=false` (staging, production or any deployment with real data) it stops with an error before reading or writing anything, even if `ADMIN1_PASSWORD`/`ADMIN2_PASSWORD` are set. The `admin123` password below is a well-known local-development default: **never use it, or create accounts with it, in staging or production.** Create real administrators with `python manage.py bootstrap_admins` and strong passwords supplied through environment variables.

With `DEBUG=true`, `python manage.py seed_demo_data` creates or updates these accounts:

| Role | Sign-in URL | Credentials |
|---|---|---|
| Admin 1 | `http://localhost:8080/admin1/signin` | Username: `admin1`; Password: `admin123` |
| Admin 2 | `http://localhost:8080/admin2/signin` | Username: `admin2`; Password: `admin123` |
| Volunteer | `http://localhost:8080/teacher/signin` | The seed creates a demo volunteer with a generated `VOLD###`-style user ID and an unusable password; use one-click demo sign-in when `DEMO_MODE=true` |

The seed command creates Admin 1 and Admin 2 accounts using `ADMIN1_USERNAME`/`ADMIN1_PASSWORD` and `ADMIN2_USERNAME`/`ADMIN2_PASSWORD` environment variables, falling back to `admin1`/`admin123` and `admin2`/`admin123` (local development defaults only; the fallback is reachable only because the command itself requires `DEBUG=true`).

Registration pages:

- Volunteer: `http://localhost:8080/teacher/signup` (the landing page's volunteer card opens this first; it links to sign in)
- Student: `http://localhost:8080/student/signup` (used by volunteers or admins to register a student)

## Environment Variables

No `.env.example` file was found in the repository. The following variables are read by code:

| Variable | Purpose | Default |
|---|---|---|
| `SECRET_KEY` | Django signing secret | No default; required |
| `DEBUG` | Enable Django debug behavior | `False` |
| `DEMO_MODE` | Enable one-click demo login. **Gives anyone passwordless Admin 2 access; never enable on a deployment with real data** | `False` |
| `ALLOW_DEMO_IN_PRODUCTION` | Required in addition to `DEMO_MODE=true` when `DEBUG=false`; otherwise startup is refused. Only for the isolated public demo deployment | `False` |
| `ALLOWED_HOSTS` | Comma-separated Django allowed hosts | Empty |
| `SECURE_HSTS_SECONDS` | Strict-Transport-Security max-age in seconds (only when `DEBUG=false`). Raise it only after HTTPS is confirmed; `0` disables it | `3600` |
| `SECURE_HSTS_INCLUDE_SUBDOMAINS` | Add `includeSubDomains` to HSTS. Enable only if every subdomain serves HTTPS | `false` |
| `SECURE_HSTS_PRELOAD` | Add `preload` to HSTS. Hard to undo; enable only when you intend to join browser preload lists | `false` |
| `SECURE_SSL_REDIRECT` | Redirect HTTP to HTTPS (only when `DEBUG=false`). Enable once HTTPS works | `false` |
| `SECURE_PROXY_SSL_HEADER_NAME` | Header (e.g. `X-Forwarded-Proto`) your own trusted TLS-terminating proxy sets and overwrites on every request. Leave unset otherwise; with `SECURE_SSL_REDIRECT=true` behind such a proxy it is required to avoid a redirect loop | unset |
| `USE_SQLITE` | Use SQLite instead of PostgreSQL | `False` |
| `DB_NAME` | PostgreSQL database name | `jaago_portal` |
| `DB_USER` | PostgreSQL username | `postgres` |
| `DB_PASSWORD` | PostgreSQL password | Empty |
| `DB_HOST` | PostgreSQL host | `localhost` |
| `DB_PORT` | PostgreSQL port | `5432` |
| `JAAGO_EMAIL_USER` | Gmail SMTP sender | `abhyudayiter@gmail.com` |
| `JAAGO_EMAIL_PASSWORD` | Gmail SMTP password | Empty |
| `CORS_ALLOWED_ORIGINS` | Comma-separated frontend origins | `http://localhost:8080` |
| `JAAGO_FRONTEND_RESET_URL` | Frontend password-reset base URL | `http://localhost:8080/reset-password` |
| `ADMIN1_USERNAME` | Seed/Bootstrap Admin 1 username | `admin1` in `seed_demo_data` (local `DEBUG=true` only); no default in `bootstrap_admins` |
| `ADMIN1_PASSWORD` | Seed/Bootstrap Admin 1 password | `admin123` in `seed_demo_data` (local `DEBUG=true` only; never use in staging or production); no default in `bootstrap_admins` |
| `ADMIN2_USERNAME` | Seed/Bootstrap Admin 2 username | `admin2` in `seed_demo_data` (local `DEBUG=true` only); no default in `bootstrap_admins` |
| `ADMIN2_PASSWORD` | Seed/Bootstrap Admin 2 password | `admin123` in `seed_demo_data` (local `DEBUG=true` only; never use in staging or production); no default in `bootstrap_admins` |
| `SUPERUSER_USERNAME` | Django superuser username | No default |
| `SUPERUSER_EMAIL` | Django superuser email | Empty |
| `SUPERUSER_PASSWORD` | Django superuser password | No default |
| `RESEND_API_KEY` | Resend email API key | No default found |
| `RESEND_FROM_EMAIL` | Resend sender address | No default found |
| `VITE_BACKEND_URL` | Frontend Django origin | `http://127.0.0.1:8000` |
| `VITE_API_BASE_URL` | Frontend API base URL | `${VITE_BACKEND_URL}/api` |

Create `backend/.env` manually. For the frontend, use an optional `.env` in `frontend/` if overriding the Vite variables.

## Available Scripts and Commands

### Frontend scripts

Run these in `frontend/`:

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run build` | Build the application |
| `npm run build:dev` | Build with development mode |
| `npm run preview` | Preview the built application |
| `npm run lint` | Run ESLint |
| `npm run format` | Format files with Prettier |
| `python scripts/gen_schoolboy.py src/landing/schoolboy.css` | Regenerate the landing page student animation after editing its timeline |

### Django commands

Run these in `backend/`:

| Command | Purpose |
|---|---|
| `python manage.py migrate` | Apply database migrations |
| `python manage.py runserver` | Start the Django development server |
| `python manage.py seed_demo_data` | Seed courses, subjects, Admin 1/2 accounts and a demo volunteer (local development only; refuses to run unless `DEBUG=true`) |
| `python manage.py bootstrap_admins` | Create or update Admin 1 and Admin 2 from environment variables |
| `python manage.py bootstrap_superuser` | Create or update the Django superuser from environment variables |
| `python manage.py test_real_email` | Send a real Gmail SMTP test email |

## API Overview

The REST API is mounted under `/api/`:

- `/api/auth/` — login, demo login, password reset, and current user
- `/api/courses/` — courses and subjects
- `/api/teachers/` — volunteer registration, login, dashboard, work, progress, checking and special-added work
- `/api/students/` — student registration, XP, homework and history
- `/api/attendance/` — attendance sessions, student and volunteer attendance
- `/api/admin2/` — school status, holidays, assignments, reports, XP, cautions and access requests
- `/admin/` — Django administration

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the complete endpoint and route reference.

## Troubleshooting

- **PowerShell blocks virtual-environment activation:** Run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass`, then activate `.\venv\Scripts\Activate.ps1`.
- **`SECRET_KEY is not configured`:** Create `backend/.env` and set `SECRET_KEY` to a local secret value.
- **Port 8080 or 8000 is already in use:** Stop the existing process, then restart `npm run dev` or `python manage.py runserver`.
- **Migration errors:** Run `python manage.py migrate` after installing dependencies and selecting a valid database.
- **PostgreSQL connection failure:** Set `DB_HOST`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD`, or set `USE_SQLITE=true` for local SQLite.
- **CORS or blocked API requests:** Keep the frontend at `http://localhost:8080` or set `CORS_ALLOWED_ORIGINS` to the actual frontend origin.
- **"Network Error" when signing in:** the page's address must be listed in `CORS_ALLOWED_ORIGINS` (for example `http://localhost:8081` if your dev server moved to that port). Restart Django after editing `.env`.
- **Classes look wrong after switching branches:** run `python manage.py migrate` so students use the new Class A (LKG) and Class 1-10 groups. Take a backup of the database first.
- **Animations do not move:** check the pause/play button in the bottom-left corner of the page.
- **Django admin login returns 429 ("Too many failed login attempts") or 503:** `/admin/login/` is rate-limited (JAAGO-025). Each login submission that will really reach the password check (valid CSRF token, non-empty username and password) reserves a slot *before* the password is checked; empty, username-only and CSRF-rejected POSTs use none: at most **10 attempts per minute per client IP** and **5 per 15 minutes per username**. Failed attempts keep their slot, successful logins give it back, and anything over the limit gets HTTP 429 (a custom admin login form is caught by a first-in-line authentication backend instead, which refuses the attempt before any password check and shows the usual generic login error). Keep `AdminLoginReservationBackend` as the first entry of `AUTHENTICATION_BACKENDS`; startup fails otherwise. Wait for the window to pass. Notes: (1) the counters need a cache with atomic operations; the default `LocMemCache` works for local or single-process use only: it is **per process**, and its bounded size (300 entries by default) can **evict rate-limit counters under cache pressure**, so it is not reliable shared enforcement. Multi-worker production deployments need a shared atomic cache such as Redis (`django.core.cache.backends.redis.RedisCache`) or Memcached (`PyMemcacheCache`/`PyLibMCCache`); `DummyCache`, `DatabaseCache` and `FileBasedCache` are rejected at startup, and HTTP 503 means the cache is unavailable or unsupported. Another backend can be allowed explicitly with the Django setting `ADMIN_LOGIN_EXTRA_ATOMIC_CACHE_BACKENDS` (a tuple of dotted class paths). This is a **security-sensitive override** that skips the built-in allowlist: a `SECURITY WARNING` is logged at startup, and **you are responsible for verifying** that the backend has atomic `add`/`incr`/`decr`, preserves counter expiry, and behaves correctly under concurrent requests and across all workers. An unverified backend can silently disable the brute-force protection. (2) The IP is the connecting address (`REMOTE_ADDR`), never `X-Forwarded-For`; behind a reverse proxy every user shares the proxy's IP limit, so configure proxy handling carefully. (3) Anyone who knows a staff username can lock that account out of `/admin/` for up to 15 minutes. Failed logins are logged on the `jaago.security.admin_login` logger (username and IP only, never the password). Proxy and cache setup on real deployments has not been verified.
- **Demo login returns unavailable:** Set `DEMO_MODE=true` in `backend/.env`, restart Django, and run `python manage.py seed_demo_data` (local development only: it refuses to run unless `DEBUG=true`). With `DEBUG=false` Django refuses to start unless `ALLOW_DEMO_IN_PRODUCTION=true` is also set; use that only on the isolated public demo deployment, never on a deployment with real data. `seed_demo_data` cannot be run with `DEBUG=false`, so a deployment with `DEBUG=false` has to be prepared by another route; `DEMO_MODE` does not change this.
- **Email or attachment failures:** Configure `JAAGO_EMAIL_PASSWORD`, `RESEND_API_KEY`, or `RESEND_FROM_EMAIL` where the relevant delivery path requires them.

## Documentation Links

- [SETUP_GUIDE.md](./SETUP_GUIDE.md): step-by-step setup for Windows and macOS/Linux
- [ARCHITECTURE.md](./ARCHITECTURE.md): routes, models, API reference, security and deployment notes
- [CHANGES.md](./CHANGES.md): planned and completed changes, with the change log
- [DEPLOYMENT_SECURITY.md](./DEPLOYMENT_SECURITY.md): production checklist for the remaining audit findings, with `manage.py check_production` and `audit/deploy/verify_deployment.py`

## Future scope

- **Playful by design:** the landing page is meant to be playful, so it is not only used by staff but can also be shown to the children we teach.
- **Classroom mode on a smartboard:** where a smartboard is available, add a classroom mode and build our own **digital Jaago board**.
- **The board itself:** a plain cream board, with the SOA and Jaago logos in the corner.
- **Teacher tools on the board:**
  - activity timers
  - a random name picker to choose students
  - group making
  - games that suit each age group
- **An interactive learning ecosystem** relevant to each class, for example:
  - tracing letters for LKG
  - animal sounds
  - shapes
  - geometry
  - the periodic table
  - the map of India
- **Why visual learning:** showing an idea visually helps children understand it better than teaching it only on a blackboard, and it builds curiosity and imagination.
