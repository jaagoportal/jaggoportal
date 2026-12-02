# JAAGO Teaching Portal — Stage 2: Security Testing, QA and Remediation

| Item | Value |
|---|---|
| Date | 2026-12-03 |
| Base branch | `new_main` at `79e28eb` (unchanged) |
| Fix branch | `security-audit-fixes` (new, local, not pushed) |
| Environment | Isolated: in-memory/`audit/audit_db.sqlite3` SQLite, locmem email, no Resend key, synthetic data, local servers on 8010/8090 |
| Findings | 23 (`audit/findings.json`) |

No production system, shared database, real email, real credential or real person's data was used. `test_real_email` was never run. The developer database `backend/db.sqlite3` and the servers on 8000/8080 were not touched.

## 1. Findings by severity

| Severity | Total | Fixed | Still open |
|---|---|---|---|
| Critical | 1 | 1 | 0 |
| High | 6 | 4 | 2 (JAAGO-006 owner must rotate credentials, JAAGO-007 demo-mode decision) |
| Medium | 6 | 4 | 2 (JAAGO-012 unverified hosting headers, JAAGO-013 logging) |
| Low | 8 | 1 | 7 |
| Info | 2 | 0 | 2 |

## 2. Confirmed vulnerabilities and status

| ID | Sev. | Title | Status |
|---|---|---|---|
| JAAGO-004 | Critical | TanStack Start SSR reflected-XSS advisory (start-server-core 1.169.17) | **Fixed** `9ac0707` |
| JAAGO-001 | High | Student XP / 14-day history / leaderboard open to every signed-in role | **Fixed** `fc981fa` |
| JAAGO-002 | High | Anonymous student registration | **Fixed** `4f3638f` |
| JAAGO-003 | High | No rate limiting on login, reset, registration, access request | **Fixed** `b5f9169` |
| JAAGO-005 | High | DRF 3.18.1 unauthenticated DoS advisories | **Fixed** `b2db029` |
| JAAGO-006 | High | Admin credentials and SECRET_KEY in Git history | Pending — **MUST ROTATE** |
| JAAGO-007 | High | Demo login gives admin tokens when `DEMO_MODE` is on | Pending — owner decision |
| JAAGO-008 | Medium | Public request-access echoes volunteer name/email | **Fixed** `3490c79` |
| JAAGO-009 | Medium | Excel export formula injection | **Fixed** `edb29a6` |
| JAAGO-010 | Medium | Reset: 500 only for real accounts on mail failure; reset URL setting ignored | **Fixed** `87929ca` |
| JAAGO-011 | Medium | Seed command default admin password | **Fixed** `5cea08a` |
| JAAGO-012 | Medium | No HSTS/SSL redirect; no CSP/frame headers in frontend build | Unverified (hosting) |
| JAAGO-013 | Medium | 500 errors are not logged with DEBUG off | Open |
| JAAGO-014 | Low | Uploads checked by extension only (Admin 2 only) | Open |
| JAAGO-015 | Low | Unknown student id → 500 on XP endpoint | **Fixed** with JAAGO-001 |
| JAAGO-016 | Low | Volunteer login reveals "removed" before checking password | Open |
| JAAGO-017 | Low | Manual XP has no upper bound | Open |
| JAAGO-019 | Low | Other dependency advisories (mostly unreachable / dev-only) | Open |
| JAAGO-021 | Low | Legacy public `/toolkit` and `/zippreview` pages | Open |
| JAAGO-022 | Low | Volunteer dashboard SSR crash (`localStorage` on server) | Open |
| JAAGO-023 | Low | Request-access status codes still reveal valid IDs (now rate limited) | Open |
| JAAGO-018 | Info | Refresh token unusable; tokens in localStorage | Open |
| JAAGO-020 | Info | Concurrent writes → 500 on SQLite ("database is locked") | Unverified on PostgreSQL |

Verified secure (tests passed, no finding): token tampering, `alg=none`, expired and refresh-as-access tokens are rejected (401); a removed volunteer's existing token stops working; Admin 1 / Admin 2 / volunteer endpoint separation holds for every route; volunteers cannot write progress or checking for students outside their class or complete another volunteer's homework; mass-assignment fields are ignored; bad types return 400; SQL/XSS strings are stored as plain text; arbitrary CORS origins are not reflected; DEBUG-off headers (nosniff, `X-Frame-Options: DENY`, Referrer-Policy) are present; forgotten paths (`/debug/`, `/.env`, `/.git/config`, `/swagger/`, `/graphql` …) return 404; reset tokens are single-use; duplicate attendance/assignment submissions do not create duplicates; email-provider failure is handled; list endpoints use a bounded number of queries; the production bundle has no source maps or credentials.

## 3. What the fixes change (behaviour)

- **Student records (JAAGO-001):** Admin 2 sees all students. A volunteer sees only students in the class group of their assignment **today**. Admin 1 is denied. The leaderboard is Admin 2 only. Unknown ids return 404.
- **Student registration (JAAGO-002):** requires a signed-in volunteer, Admin 1 or Admin 2. The public `/student/signup` page now shows "Please sign in as a volunteer or admin first…" on 401/403. *Contract change.*
- **Rate limits (JAAGO-003):** per IP — login 10/min, password reset 5/min, volunteer registration 20/hour, request access 5/min (env-tunable). Uses Django's default local-memory cache, so each server process counts separately; use a shared cache (e.g. Redis) when running several workers. Set `DRF_NUM_PROXIES` to the number of trusted proxies in production, otherwise `X-Forwarded-For` can be spoofed to dodge limits.
- **Request access (JAAGO-008):** anonymous responses carry only `message`/`detail` (+ `request_id` on success). *Contract change; the frontend only reads message/detail.*
- **Password reset (JAAGO-010):** link uses `JAAGO_FRONTEND_RESET_URL` (default now `http://localhost:8080/reset-password`, previously a separate `localhost:5173` fallback).
- **Seed (JAAGO-011):** with `DEBUG=False`, `seed_demo_data` requires `ADMIN1_PASSWORD` and `ADMIN2_PASSWORD`.
- **Frontend packages (JAAGO-004):** `@tanstack/react-start` 1.170.0, `@tanstack/react-router` 1.170.46, `@tanstack/router-plugin` 1.170.0, `seroval` 1.8.4. `package-lock.json` updated; **`bun.lock` was not regenerated** — run `bun install` if Lovable builds with bun.
- **Backend packages (JAAGO-005):** `djangorestframework==3.18.2` (also installed into `backend/venv`).

Existing tests adjusted: `students/tests_14day_records.py` now signs in as Admin 2; `students/tests.py` registration tests sign in as Admin 2 (+ a new anonymous-rejection test); `accounts/tests.py` PasswordResetTests clears the throttle cache in `setUp`.

## 4. Test results (actually run)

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
| pip-audit | before: DRF 3, Pillow 42, PyJWT 2 → after: Pillow 42, PyJWT 2 | `audit/static/pip-audit*.json` |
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

Plus a final commit with this summary, the test README and the updated findings. Nothing was pushed; `new_main`, `main` and `demo2` are unchanged.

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
- Tests ran on **SQLite**, not PostgreSQL; concurrency and integer-overflow behaviour on PostgreSQL is unverified.
- **Production configuration** (DEBUG, DEMO_MODE, HTTPS/HSTS, platform headers, media serving, cache backend, proxy count) could not be inspected.
- The DRF and TanStack advisories were fixed by upgrade; no exploit payloads were sent (no DoS testing).
- `demo2` was not audited, as instructed (new_main only).
- Remaining Medium/Low items were left unfixed where the change would alter intended behaviour or needs a product decision (XP bounds, request-access wording, upload content checks, logging destination, hosting headers).
