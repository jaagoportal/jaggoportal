# Jaago Portal — Setup & Run Guide

Follow these steps to run both the Frontend and Backend on your local machine using VS Code.

---

## Prerequisites
Make sure you have installed:
1. **Node.js** (v22.12 or higher; `@tanstack/react-start` requires it, see `frontend/package-lock.json`) — [Download](https://nodejs.org/)
2. **Python 3.12 or newer** (required by Django 6.1.1; see the [Django 6.1 release notes](https://docs.djangoproject.com/en/6.1/releases/6.1/)) — [Download](https://www.python.org/)

---

## Step 1: Open Project in VS Code
1. Extract the zip file to your preferred folder.
2. Open VS Code, go to **File -> Open Folder...**, and select the extracted folder (`jaggoportal`).

---

## Step 2: Open Split Terminals in VS Code
1. Open the terminal panel by pressing ``Ctrl + ` `` (or **Terminal -> New Terminal**).
2. Click the **Split Terminal** icon (or press `Ctrl + Shift + 5`) so you have 2 terminals side by side:
   - In **Terminal 1** (Left): Navigate to frontend
     ```powershell
     cd frontend
     ```
   - In **Terminal 2** (Right): Navigate to backend
     ```powershell
     cd backend
     ```

---

## Step 3: Terminal 1 — Frontend Setup
In the **frontend** terminal, run:

```powershell
# 1. Install frontend packages exactly as package-lock.json lists them
npm ci

# 2. Start the Vite dev server
npm run dev
```

The frontend will start at **`http://localhost:8080`**.

> **Package manager:** npm is the official package manager for the frontend. Install from the committed `package-lock.json` (`npm ci` for a clean, reproducible install; `npm install` only when you intend to change dependencies, and then commit the updated `package-lock.json`). Do not use bun, yarn or pnpm. `frontend/bun.lock` and `frontend/bunfig.toml` are leftovers from the Lovable project template; they are not maintained, `bun.lock` is out of date relative to `package.json`, and neither is used by the documented build.

---

## Step 4: Terminal 2 — Backend Setup
In the **backend** terminal, run:

### Windows (PowerShell):
```powershell
# 1. Create a virtual environment
python -m venv venv

# 2. Activate the virtual environment
# (If you get a script execution policy error, first run: Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass)
.\venv\Scripts\activate

# 3. Install backend dependencies
pip install -r requirements.txt

# 4. If .env does not exist, copy the template (backend/example.env),
#    then edit .env as described in "Local .env values" below BEFORE continuing.
Copy-Item example.env .env

# 5. Apply database migrations
python manage.py migrate

# 6. Seed demo data (courses, subjects, admins, demo volunteer)
python manage.py seed_demo_data

# 7. Start the Django backend server
python manage.py runserver
```

### Mac / Linux:
```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp example.env .env   # then edit .env as described in "Local .env values" below
python manage.py migrate
python manage.py seed_demo_data
python manage.py runserver
```

### Local .env values

`example.env` is written for production (`DEBUG=False`, PostgreSQL). For local development, open
`backend/.env` and change these lines before running `migrate`:

```
SECRET_KEY=<any long random text>
DEBUG=True
USE_SQLITE=True
ADMIN1_PASSWORD=<a password you choose>
ADMIN2_PASSWORD=<a different password>
```

- `DEBUG=True` is required: `seed_demo_data` refuses to run when `DEBUG` is false.
- `USE_SQLITE=True` stores data in `backend/db.sqlite3`, so no PostgreSQL server is needed.
  To use PostgreSQL instead, keep `USE_SQLITE=False` and fill in the `DB_*` variables.
- Generate a `SECRET_KEY` with:
  `python -c "from django.core.management.utils import get_random_secret_key as k; print(k())"`
- Choose your own admin passwords. Never reuse old passwords from Git history or `admin123`.
- The email keys (`JAAGO_EMAIL_*`, `RESEND_*`) can stay empty; only password-reset and
  assignment emails will not be sent.
- `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS` and `JAAGO_FRONTEND_RESET_URL` already point at
  `localhost`, so leave them as they are.

The backend server will start at **`http://127.0.0.1:8000/`**.

---

## Step 5: Open Browser & Test Login
Open **`http://localhost:8080`** in your browser. Both servers must remain running.

### Local demo logins (local-demo-only)

These accounts are created by `python manage.py seed_demo_data` for **local development only**. They use the `ADMIN1_USERNAME`/`ADMIN1_PASSWORD` and `ADMIN2_USERNAME`/`ADMIN2_PASSWORD` values from your `.env` (usernames `admin1` and `admin2` in the template). Only if those variables are removed does the seed command fall back to `admin123`. Never use them on a deployment with real data; create real administrators with `python manage.py bootstrap_admins` and strong passwords from environment variables.

| Role | Sign-in URL | Credentials | One-click demo |
| :--- | :--- | :--- | :--- |
| **Admin 1** | `http://localhost:8080/admin1/signin` | **Username:** `admin1`<br>**Password:** your `ADMIN1_PASSWORD` | **Try demo mode** (needs `DEMO_MODE=true`) |
| **Admin 2** | `http://localhost:8080/admin2/signin` | **Username:** `admin2`<br>**Password:** your `ADMIN2_PASSWORD` | **Try demo mode** (needs `DEMO_MODE=true`) |
| **Volunteer** | `http://localhost:8080/teacher/signin` | **User ID:** the ID the seed command prints (`Ensured Demo Volunteer: <id>`, for example `VOLD001`)<br>*(or register a new one)* | **Try demo mode** (needs `DEMO_MODE=true`) |

### Registration pages

| Page | URL | Who can use it |
| :--- | :--- | :--- |
| **Volunteer Signup** | `http://localhost:8080/teacher/signup` | Public: volunteers register themselves (rate limited). |
| **Student Signup** | `http://localhost:8080/student/signup` | Only a signed-in volunteer, Admin 1 or Admin 2 can register a student. Students do not sign in themselves; signed-out visitors are sent to sign in first. |

Sign-in uses a 30-minute access token. There is no refresh token, so you sign in again once it expires.

> **Security warning:** One-click demo sign-in requires `DEMO_MODE=true`, which gives anyone passwordless Admin 2 access. Never enable it on a deployment containing real data. With `DEBUG=false` the server refuses to start with `DEMO_MODE=true` unless `ALLOW_DEMO_IN_PRODUCTION=true` is also set. That override is only for the separate, isolated public demo deployment.

> **HTTPS settings (production, `DEBUG=false` only):** HSTS is sent on HTTPS responses with a default max-age of 3600 seconds (`SECURE_HSTS_SECONDS`). `SECURE_HSTS_INCLUDE_SUBDOMAINS`, `SECURE_HSTS_PRELOAD` and `SECURE_SSL_REDIRECT` default to `false`; enable them in `backend/.env` only once HTTPS is confirmed working (and every subdomain for the first two). If a reverse proxy you control terminates TLS, also set `SECURE_PROXY_SSL_HEADER_NAME` to the header it sets (for example `X-Forwarded-Proto`) so Django knows the request was HTTPS; never set it unless that proxy overwrites the header on every request. Invalid values stop startup with a clear error. Local development with `DEBUG=True` is unaffected.

> **Django admin login limit:** `/admin/login/` allows 10 attempts per minute per IP and 5 per 15 minutes per username (HTTP 429 after that). Local development works with Django's default in-memory cache. The in-memory cache is per process and its bounded size can evict counters under cache pressure, so use it for local or single-process development only. Production with several workers needs a shared atomic cache such as Redis or Memcached (for Redis, set `CACHE_REDIS_URL` in `backend/.env`; this needs the `redis` Python client, which is pinned in `requirements.txt`, and a Redis server, which this project does not provide; with the variable empty no Redis is needed, and this repository does not record whether the real deployment has Redis); `DummyCache`, database and file caches are refused at startup. `settings.py` also lists `AdminLoginReservationBackend` first in `AUTHENTICATION_BACKENDS` (and the throttle middleware after CSRF); keep both, because startup refuses a missing or misordered entry. Advanced: `ADMIN_LOGIN_EXTRA_ATOMIC_CACHE_BACKENDS` (a Django setting) can allow another backend, but it skips the safety allowlist, logs a startup `SECURITY WARNING`, and you must verify atomic `add`/`incr`/`decr`, expiry preservation and concurrency behaviour yourself.
