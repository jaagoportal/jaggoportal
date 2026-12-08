# JAAGO Teaching Portal — Stage 2: Security Testing, QA and Remediation

| Item | Value |
|---|---|
| Date | 2026-12-03 |
| Base branch | `new_main` at `79e28eb` (unchanged) |
| Fix branch | `security-audit-fixes` (new, local, not pushed) |
| Environment | Isolated: in-memory/`audit/audit_db.sqlite3` SQLite, locmem email, no Resend key, synthetic data, local servers on 8010/8090 |
| Findings | 23 at Stage 2; 32 now (9 added in Stage 3) — `audit/findings.json` |
| Stage 4 update | 2026-12-07: statuses below re-checked against the working tree of `new_main` (uncommitted); local verification only — see `audit/FINAL-REPORT.md` |

> **Status update, 2026-12-07 (Stage 4).** This file is the Stage 2 record; the status columns below were updated to the current working tree, and findings 024–032 (found in Stage 3) were added. **Verified-Fixed / Fixed means verified by local automated tests (and, where noted, a local browser or server check), not on a production deployment.** "Fixed in code, pending deployment" means the owner must set or confirm production configuration. Fixes made after Stage 2 are **uncommitted** in the working tree of `new_main`.

No production system, shared database, real email, real credential or real person's data was used. `test_real_email` was never run. The developer database `backend/db.sqlite3` and the servers on 8000/8080 were not touched.

## 1. Findings by severity

| Severity | Total | Fixed (verified locally) | Still open |
|---|---|---|---|
| Critical | 1 | 1 | 0 |
| High | 7 | 3 | 4 (JAAGO-006 owner must rotate credentials; JAAGO-003, 007 and 024 are fixed in code but pending deployment configuration) |
| Medium | 7 | 4 | 3 (JAAGO-012 partially fixed, hosting unknown; JAAGO-013 and 025 fixed in code, pending deployment) |
| Low | 13 | 11 | 2 (JAAGO-019 and 028, accepted risks) |
| Info | 4 | 2 | 2 (JAAGO-018 team-approved accepted risk; JAAGO-032 partially fixed, awaiting Redis verification) |

Counts are for all 32 findings as of 2026-12-07 (the Stage 2 table showed 23 findings: 1 / 6 / 6 / 8 / 2).

## 2. Confirmed vulnerabilities and status

| ID | Sev. | Title | Status |
|---|---|---|---|
| JAAGO-004 | Critical | TanStack Start SSR reflected-XSS advisory (start-server-core 1.169.17) | **Fixed** `9ac0707` — verified locally |
| JAAGO-001 | High | Student XP / 14-day history / leaderboard open to every signed-in role | **Fixed** `fc981fa` — verified locally; unknown and not-permitted ids now both 404 (JAAGO-026) |
| JAAGO-002 | High | Anonymous student registration | **Fixed** `4f3638f` — verified locally |
| JAAGO-003 | High | No rate limiting on login, reset, registration, access request | **Fixed in code** `b5f9169` + later uncommitted work — pending deployment (real proxy count, shared cache) |
| JAAGO-005 | High | DRF 3.18.1 unauthenticated DoS advisories | **Fixed** `b2db029` — verified locally |
| JAAGO-006 | High | Admin credentials and SECRET_KEY in Git history | Pending — **MUST ROTATE** (owner action; unchanged) |
| JAAGO-007 | High | Demo login gives admin tokens when `DEMO_MODE` is on | **Fixed in code** (uncommitted) — pending deployment: confirm `DEMO_MODE=false` |
| JAAGO-008 | Medium | Public request-access echoes volunteer name/email | **Fixed** `3490c79` — verified locally |
| JAAGO-009 | Medium | Excel export formula injection | **Fixed** `edb29a6` — verified locally |
| JAAGO-010 | Medium | Reset: 500 only for real accounts on mail failure; reset URL setting ignored | **Fixed** `87929ca` — verified locally |
| JAAGO-011 | Medium | Seed command default admin password | **Fixed** `5cea08a` — verified locally; seed command is now `DEBUG=true` only (uncommitted) |
| JAAGO-012 | Medium | No HSTS/SSL redirect; no CSP/frame headers in frontend build | Partially fixed (uncommitted): backend HTTPS settings configurable and tested; frontend SSR server sends frame-ancestors, nosniff and referrer headers (local tests only); no script CSP/HSTS, hosting and static assets unverified |
| JAAGO-013 | Medium | 500 errors are not logged with DEBUG off | **Fixed in code** (uncommitted) — pending deployment: confirm production log capture |
| JAAGO-014 | Low | Uploads checked by extension only (Admin 2 only) | **Fixed** (uncommitted) — verified locally |
| JAAGO-015 | Low | Unknown student id → 500 on XP endpoint | **Fixed** with JAAGO-001 — verified locally |
| JAAGO-016 | Low | Volunteer login reveals "removed" before checking password | **Fixed** (uncommitted) — verified locally |
| JAAGO-017 | Low | Manual XP has no upper bound | **Fixed** (uncommitted) — verified locally |
| JAAGO-019 | Low | Other dependency advisories (mostly unreachable / dev-only) | Accepted risk (2026-12-08: npm audit 0, Pillow 13.0.0 and PyJWT 2.15.1 pinned, pip-audit clean; `resend` left unpinned, so not marked fixed) |
| JAAGO-021 | Low | Legacy public `/toolkit` and `/zippreview` pages | **Fixed** (uncommitted; files removed from the working tree) — verified locally |
| JAAGO-022 | Low | Volunteer dashboard SSR crash (`localStorage` on server) | **Fixed** (uncommitted) — verified locally, including a real SSR and browser check (dev server only) |
| JAAGO-023 | Low | Request-access status codes still reveal valid IDs (now rate limited) | **Fixed** (uncommitted) — verified locally |
| JAAGO-018 | Info | Refresh token unusable; tokens in localStorage | Accepted-Risk (team-approved 2026-12-08, not a security fix): no refresh tokens (fixed, uncommitted); access token stays in localStorage |
| JAAGO-020 | Info | Concurrent writes → 500 on SQLite ("database is locked") | **Fixed** (uncommitted) — verified on a local PostgreSQL 17.11 only |
| JAAGO-024 | High | Rate limit bypass via `X-Forwarded-For` (found in Stage 3) | **Fixed in code** (uncommitted): `DRF_NUM_PROXIES` defaults to 0 and client `X-Forwarded-For` is ignored — pending deployment: set the real proxy count |
| JAAGO-025 | Medium | `/admin/login/` has no rate limit (found in Stage 3) | **Fixed in code** (uncommitted) — pending deployment: shared cache |
| JAAGO-026 | Low | Student id existence oracle, 404 vs 403 (found in Stage 3) | **Fixed** (uncommitted) — verified locally |
| JAAGO-027 | Low | Excel export shows a leading apostrophe (found in Stage 3) | **Fixed** (uncommitted) — verified locally |
| JAAGO-028 | Low | Token issued before removal works again after re-approval (found in Stage 3) | Accepted risk (unchanged; team-accepted, 30-minute maximum kept) |
| JAAGO-029 | Low | Anonymous visitors still sent to student sign-up (found in Stage 3) | **Fixed** (uncommitted) — verified locally, including a real Chrome check (dev server only) |
| JAAGO-030 | Low | Password reset links valid 3 days (found in Stage 3) | **Fixed** (uncommitted): 1 hour — verified locally |
| JAAGO-031 | Info | Documentation does not match the fix branch (found in Stage 3) | **Fixed** (uncommitted) — README, SETUP_GUIDE and ARCHITECTURE updated |
| JAAGO-032 | Info | Throttle counters per process; `bun.lock` stale (found in Stage 3) | Partially fixed (uncommitted): `CACHE_REDIS_URL` option added with short Redis timeouts; all 7 throttled views return a generic 503 when the cache fails (local tests: 179 pass, Redis not contacted); real Redis verification, Redis service and `bun.lock` decision pending |

Verified secure (tests passed, no finding): token tampering, `alg=none`, expired and refresh-as-access tokens are rejected (401); a removed volunteer's existing token stops working; Admin 1 / Admin 2 / volunteer endpoint separation holds for every route; volunteers cannot write progress or checking for students outside their class or complete another volunteer's homework; mass-assignment fields are ignored; bad types return 400; SQL/XSS strings are stored as plain text; arbitrary CORS origins are not reflected; DEBUG-off headers (nosniff, `X-Frame-Options: DENY`, Referrer-Policy) are present; forgotten paths (`/debug/`, `/.env`, `/.git/config`, `/swagger/`, `/graphql` …) return 404; reset tokens are single-use; duplicate attendance/assignment submissions do not create duplicates; email-provider failure is handled; list endpoints use a bounded number of queries; the production bundle has no source maps or credentials.

## 3. What the fixes change (behaviour)

- **Student records (JAAGO-001):** Admin 2 sees all students. A volunteer sees only students in the class group of their assignment **today**. Admin 1 is denied. The leaderboard is Admin 2 only. Unknown ids return 404.
- **Student registration (JAAGO-002):** requires a signed-in volunteer, Admin 1 or Admin 2. The public `/student/signup` page now shows "Please sign in as a volunteer or admin first…" on 401/403. *Contract change.*
- **Rate limits (JAAGO-003):** per IP — login 10/min, password reset 5/min, volunteer registration 20/hour, request access 5/min (env-tunable). Uses Django's default local-memory cache, so each server process counts separately; use a shared cache (`CACHE_REDIS_URL`, Redis) when running several workers. *Updated 2026-12-07:* `DRF_NUM_PROXIES` now defaults to 0, so client-supplied `X-Forwarded-For` is ignored; set it to the number of trusted proxies in production, and note that behind a proxy with the default every user shares the proxy's IP limit.
- **Request access (JAAGO-008):** anonymous responses carry only `message`/`detail` (+ `request_id` on success). *Contract change; the frontend only reads message/detail.*
- **Password reset (JAAGO-010):** link uses `JAAGO_FRONTEND_RESET_URL` (default now `http://localhost:8080/reset-password`, previously a separate `localhost:5173` fallback).
- **Seed (JAAGO-011):** with `DEBUG=False`, `seed_demo_data` required `ADMIN1_PASSWORD` and `ADMIN2_PASSWORD` (Stage 2). *Updated 2026-12-07:* it now refuses to run at all unless `DEBUG=true`; the `admin123` default is local-development-only.
- **Frontend packages (JAAGO-004):** `@tanstack/react-start` 1.170.0, `@tanstack/react-router` 1.170.46, `@tanstack/router-plugin` 1.170.0, `seroval` 1.8.4. `package-lock.json` updated; **`bun.lock` was not regenerated** — run `bun install` if Lovable builds with bun.
- **Backend packages (JAAGO-005):** `djangorestframework==3.18.2` (also installed into `backend/venv`).

**Later changes (Stage 4, uncommitted in the working tree of `new_main`):** student record endpoints return one 404 for unknown and not-permitted ids (JAAGO-026); public request-access answers every request the same way (JAAGO-023); volunteer login no longer reveals removed status before the password check (JAAGO-016); manual XP adjustments are limited to ±1000 (JAAGO-017); uploads are checked for a matching file signature (JAAGO-014); no refresh token is issued and the frontend keeps the access token only (JAAGO-018); `DEMO_MODE` is refused with `DEBUG=false` unless explicitly overridden (JAAGO-007); `/admin/login/` is rate-limited (JAAGO-025); password reset links last 1 hour (JAAGO-030); Excel cells are text cells (JAAGO-027); `django.request` errors are logged (JAAGO-013); HSTS, SSL redirect and proxy-header settings are environment-configurable (JAAGO-012); `CACHE_REDIS_URL` selects a shared cache and throttled views return 503 if the cache fails (JAAGO-032, local tests only; no Redis contacted); legacy public pages were removed (JAAGO-021); the landing student card and volunteer dashboard rendering were fixed (JAAGO-029, JAAGO-022); concurrent duplicate submissions no longer return 500 (JAAGO-020).

Existing tests adjusted: `students/tests_14day_records.py` now signs in as Admin 2; `students/tests.py` registration tests sign in as Admin 2 (+ a new anonymous-rejection test); `accounts/tests.py` PasswordResetTests clears the throttle cache in `setUp`.

## 4. Test results (actually run)

Stage 2 results below are historical. The 2026-12-07 local re-verification (562 backend tests OK with 8 PostgreSQL-only skips on 2026-12-08, 8 / 8 PostgreSQL concurrency tests, 59 audit-module tests, 36 frontend tests, lint, type-check, build, SSR and browser checks) is in `audit/FINAL-REPORT.md`, section 3.

| Run | Result | Evidence |
|---|---|---|
| Baseline backend suite (`new_main`) | 159 tests, OK | console output in this stage |
| Baseline audit API suite | 67 tests, 20 failures (each a finding) | `audit/static/api-tests-baseline.txt` |
| Final backend suite (fix branch) | 160 tests, OK | `audit/static/backend-tests-after.txt` |
| Final audit suite (fix branch) | 78 tests, 5 failures — all open Medium/Low findings (012, 014, 016, 017, 023) | `audit/static/api-tests-after.txt` |
| `manage.py check` | no issues | — |
| `manage.py check --deploy` (DEBUG=false) | W004 (HSTS), W008 (SSL redirect); W009 only because the audit run used a short placeholder key — the real local key is 67 chars and not `django-insecure` | — |
| `makemigrations --check` | No changes | — |
| `tsc --noEmit` | pass (after one type fix) | — |
| `vite build` | pass, 0 source maps | `audit/static/frontend-build-after.txt` |
| ESLint | 13,131 problems, all `prettier/prettier` CRLF formatting + 7 react-refresh warnings; no security rules | `audit/static/eslint.txt` |
| Bandit | 72 Low (B105/B106 hardcoded-password heuristics in tests/serializers) — triaged, no real issue | `audit/static/bandit.json` |
| detect-secrets | 30 "Secret Keyword" hits: synthetic test passwords + documented seed default in README/ARCHITECTURE | `audit/static/detect-secrets.json` |
| pip-audit | before: DRF 3, Pillow 42, PyJWT 2 → Stage 3: Pillow 42, PyJWT 2 → 2026-12-08: none known | `audit/static/pip-audit*.json`, `audit/stage3/pip-audit-2026-12-08.json` |
| npm audit | before: 7 critical / 8 high / 7 moderate → after: 2 critical / 7 high / 7 moderate (dev tooling + unused `xlsx`) | `audit/static/npm-audit*.json` |
| Local browser crawl (audit servers) | every frontend route returned 200 or a redirect; Admin 1 journey (sign in, start session, mark attendance, history), all Admin 2 pages, volunteer sign-in/dashboard: no API 4xx/5xx except expected 400/403; volunteer opening Admin 2 pages → backend 403; no horizontal overflow at 375 px on 6 key pages | backend access log, this report |
| Concurrency probe (10 parallel, local) | SQLite "database is locked" 500s; no duplicate rows | JAAGO-020 |

## 5. Commits created (branch `security-audit-fixes`)

```
ecb2655 audit: add Stage 1 recon, Stage 2 findings and security test suite
fc981fa security(JAAGO-001): restrict student XP, history and leaderboard access
4f3638f security(JAAGO-002): require a volunteer or admin to register students
b5f9169 security(JAAGO-003): rate limit public authentication endpoints
b2db029 security(JAAGO-005): upgrade djangorestframework to 3.18.2
9ac0707 security(JAAGO-004): upgrade TanStack Start past the SSR reflected XSS advisory
3490c79 security(JAAGO-008): stop echoing volunteer details from public request-access
edb29a6 security(JAAGO-009): neutralise spreadsheet formulas in the assignment Excel export
87929ca security(JAAGO-010): make password reset response independent of mail delivery
5cea08a security(JAAGO-011): refuse default seed admin passwords outside local DEBUG
```

Plus a final commit with this summary, the test README and the updated findings. Nothing was pushed; `new_main`, `main` and `demo2` were unchanged at Stage 2. The Stage 4 changes described above are not part of these commits; they are uncommitted in the working tree of `new_main`.

## 6. MUST ROTATE

| Item | Where exposed | Masked |
|---|---|---|
| Admin 1 username/password fallback | Git history, `bootstrap_admins.py` before `2de13a9` | `CHA****` / `cha****` |
| Admin 2 username/password fallback | same | `MIS****` / `mis****` |
| Django `SECRET_KEY` (django-insecure) | Git history, `settings.py` in `670f037` | `djan****` |
| Any deployment still using the seed default admin password | README/ARCHITECTURE document it | `adm****` |

Removing values from current code does not remove them from history. Rotation and any history rewrite must be done by the owner.

Also: the local, git-ignored `backend/.env.example` contains the **same SECRET_KEY and admin passwords as `backend/.env`**. It has never been committed. Keep it ignored (do not add `!.env.example`), and replace its values with placeholders — `backend/example.env` is the committed placeholder template.

## 7. Known limitations

- **Semgrep** could not run on Windows (`semgrep-core` exit code 1). Bandit plus manual review were used instead.
- **Playwright and Lighthouse** were not installed (would download browser binaries). The frontend crawl used the built-in browser against the local audit servers; no Lighthouse scores were produced.
- **k6/autocannon** not installed; reliability used a bounded 10-request Python probe.
- **Gitleaks/TruffleHog** not installed (binary downloads); detect-secrets (pip) plus the Stage 1 masked history scan were used.
- Tests ran on **SQLite**, not PostgreSQL; concurrency and integer-overflow behaviour on PostgreSQL was unverified. *Updated 2026-12-07:* the JAAGO-020 concurrency tests now also pass on a temporary local PostgreSQL 17.11; the deployed database was not tested.
- **Production configuration** (DEBUG, DEMO_MODE, HTTPS/HSTS, platform headers, media serving, cache backend, proxy count) could not be inspected.
- The DRF and TanStack advisories were fixed by upgrade; no exploit payloads were sent (no DoS testing).
- `demo2` was not audited, as instructed (new_main only).
- Remaining Medium/Low items were left unfixed at Stage 2 where the change would alter intended behaviour or needs a product decision (XP bounds, request-access wording, upload content checks, logging destination, hosting headers). *Updated 2026-12-07:* all but the hosting headers (JAAGO-012), the `bun.lock` choice (JAAGO-032) and production configuration have since been fixed (JAAGO-018 token storage stays in localStorage as a team-approved accepted risk) in the working tree.
