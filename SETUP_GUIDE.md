# Jaago Portal — Setup & Run Guide

Follow these steps to run both the Frontend and Backend on your local machine using VS Code.

---

## Prerequisites
Make sure you have installed:
1. **Node.js** (v22.12 or higher; `@tanstack/react-start` requires it, see `frontend/package-lock.json`) — [Download](https://nodejs.org/)
2. **Python** — a version supported by Django 6.1.1 (see the [Django 6.1 release notes](https://docs.djangoproject.com/en/6.1/releases/6.1/); this guide does not state a minimum) — [Download](https://www.python.org/)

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
# 1. Install frontend packages
npm install

# 2. Start the Vite dev server
npm run dev
```

The frontend will start at **`http://localhost:8080`**.

> **Package manager:** npm is the official package manager for the frontend. Install from the committed `package-lock.json` (`npm ci` for a clean, reproducible install; `npm install` only when you intend to change dependencies, and then commit the updated `package-lock.json`). Do not use bun, yarn or pnpm. `frontend/bun.lock` and `frontend/bunfig.toml` are leftovers from the Lovable project template; they are not maintained, `bun.lock` is out of date relative to `package.json`, and neither is used by the documented build.

---

## Step 4: Terminal 2 — Backend Setup
Before running migrations, follow the PostgreSQL and Brevo setup instructions below to configure `backend/.env` and verify both connections.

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

# 4. If .env does not exist, copy the template (backend/example.env) and edit it.
#    SECRET_KEY is required. Use USE_SQLITE=true for a quick local database,
#    or set the DB_* PostgreSQL variables.
if (!(Test-Path .env)) { Copy-Item example.env .env }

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
[ -f .env ] || cp example.env .env   # then edit .env: SECRET_KEY is required; USE_SQLITE=true or the DB_* variables
python manage.py migrate
python manage.py seed_demo_data
python manage.py runserver
```

The backend server will start at **`http://127.0.0.1:8000/`**.

---

## Step 5: Open Browser & Test Login
Open **`http://localhost:8080`** in your browser. Both servers must remain running.

### Local demo logins (local-demo-only)

These accounts are created by `python manage.py seed_demo_data` for **local development only**. The `admin1` / `admin123` and `admin2` / `admin123` passwords are the seed command's defaults (used when `ADMIN1_USERNAME`/`ADMIN1_PASSWORD` and `ADMIN2_USERNAME`/`ADMIN2_PASSWORD` are not set). Never use them on a deployment with real data; create real administrators with `python manage.py bootstrap_admins` and strong passwords from environment variables.

| Role | Sign-in URL | Credentials | One-click demo |
| :--- | :--- | :--- | :--- |
| **Admin 1** | `http://localhost:8080/admin1/signin` | **Username:** `admin1`<br>**Password:** `admin123` | **Try demo mode** (needs `DEMO_MODE=true`) |
| **Admin 2** | `http://localhost:8080/admin2/signin` | **Username:** `admin2`<br>**Password:** `admin123` | **Try demo mode** (needs `DEMO_MODE=true`) |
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

# Connect the portal to PostgreSQL and Brevo

The frontend calls the Django API. Django reads the database and email credentials from `backend/.env`. Run the PowerShell commands below from the `backend` folder after installing the backend dependencies. If you already have a working `.env`, edit the relevant lines in that file. Keep real passwords out of frontend files and Git.

```powershell
if (!(Test-Path .env)) { Copy-Item example.env .env }
```

## 1. Create the PostgreSQL database in pgAdmin

1. Install PostgreSQL Server and pgAdmin if needed. On Windows, open **Services** and check that the PostgreSQL service is running.
2. Open pgAdmin, expand **Servers**, and connect to your local PostgreSQL server as `postgres` using the password chosen during installation.
3. Right-click **Login/Group Roles → Create → Login/Group Role**. Under **General**, enter `jaago_app`. Under **Definition**, set a unique password. Under **Privileges**, enable **Can login?**, leave the other privileges off, and save.
4. Right-click **Databases → Create → Database**. Enter `jaago_portal`, choose `jaago_app` as **Owner**, and save. If you already have a portal database, use its existing name and authorized login in the next step.

## 2. Connect Django to PostgreSQL

Edit these entries in `backend/.env`. Replace the example password with the password you set for the database login. Use the same port you connected to in pgAdmin.

```dotenv
USE_SQLITE=false
DB_NAME=jaago_portal
DB_USER=jaago_app
DB_PASSWORD='<your-local-database-password>'
DB_HOST=localhost
DB_PORT=5432
```

Keep the project's required `SECRET_KEY` set. Apply the migrations to create the portal tables, then ask PostgreSQL which database and login Django is using.

```powershell
.\venv\Scripts\python.exe manage.py migrate
.\venv\Scripts\python.exe manage.py shell -c "from django.db import connection; c = connection.cursor(); c.execute('SELECT current_database(), current_user'); print(c.fetchone()); c.close()"
```

With the example names, the expected result is `('jaago_portal', 'jaago_app')`. A connection timeout usually means the server is stopped or the host or port differs from pgAdmin. For a password authentication error, check the password for the role named in `DB_USER`.

## 3. Configure Brevo for password resets and assignments

On Windows, run Start.cmd once, then Configure-Brevo.cmd in the project folder. Enter the verified sender address and the API key at the prompts. Choose the optional test to send one email to that address.

For manual setup, set BREVO_SENDER_EMAIL and BREVO_API_KEY in the private backend/.env file. Keep the key out of source control and frontend settings.

## 4. Verify email delivery and restart the backend

For a manual test, run the following from backend with your virtual environment activated. Replace the example recipient with your own address.

```powershell
python manage.py test_real_email you@example.com
```

Brevo acceptance confirms submission. Check your inbox and spam folder to confirm delivery.

Stop any running Django development server with **Ctrl+C** and start it again so the website picks up the saved settings.

```powershell
.\venv\Scripts\python.exe manage.py runserver
```
