# JAAGO Teaching Portal — Final Security Audit Report (Stage 3)

| Item | Value |
|---|---|
| Date | 2026-12-03 |
| Reviewed branch | `security-audit-fixes` at `96d14c3` (11 commits on top of `new_main` `79e28eb`) |
| Base branches | `new_main` = `origin/new_main` = `79e28eb`; `main` = `origin/main` = `9b32307` — both unchanged |
| Review type | Independent re-verification. No application code was changed in Stage 3; only files under `audit/` were written. |
| Evidence folder | `audit/stage3/` (test logs, scans, `verify_live.py` + `verify_live.json`) |
| Stage 4 update | 2026-12-07: every finding re-checked against the current working tree of `new_main` (all changes **uncommitted**). Verification is **local only** (SQLite, a temporary local PostgreSQL 17.11, local dev server and headless Chrome); no production or staging system was accessed. Sections 1, 2, 3, 5, 6, 8 and 9 below are updated; the Stage 3 verification highlights and the MUST ROTATE table are unchanged. |

---

## 1. Executive summary

**What was audited.** The `new_main` code line of the JAAGO portal: the Django/DRF backend (`backend/`), the TanStack Start frontend (`frontend/`), their Git history, dependencies and production build output, plus the Stage 2 fix branch. `demo2` was out of scope at the owner's request.

**Actual scope and method.** All dynamic testing ran on an isolated local setup: a disposable SQLite database (`audit/audit_db.sqlite3`, re-created for Stage 3), the in-memory email backend, no Resend key, synthetic accounts (`example.test` emails), and a separate Django server on `127.0.0.1:8010`. No production system, shared data, real email or real person's data was used.

**Overall posture.** Much stronger than the starting point: the Critical frontend advisory and the main access-control gaps (student data, anonymous student creation) are fixed and independently confirmed. Role separation between Admin 1, Admin 2 and volunteers held in every live and automated test. However, the new rate limiting can be bypassed in its default configuration, historical credentials still need rotation, and demo mode remains a configuration-dependent admin backdoor.

| Count (2026-12-07) | Total | Critical | High | Medium | Low | Info |
|---|---|---|---|---|---|---|
| Findings (incl. 9 found in Stage 3) | 32 | 1 | 7 | 7 | 13 | 4 |
| Verified-Fixed (verified locally) | 21 | 1 | 3 | 4 | 11 | 2 |
| Fixed-Pending-Deployment (fixed in code, needs production configuration) | 5 | 0 | 3 | 2 | 0 | 0 |
| Partially-Fixed (partly fixed, awaiting a team/hosting decision) | 2 | 0 | 0 | 1 | 0 | 1 |
| Accepted-Risk | 3 | 0 | 0 | 0 | 2 | 1 |
| Not-Fixed (unresolved, external action required) | 1 | 0 | 1 | 0 | 0 | 0 |
| Unverified | 0 | 0 | 0 | 0 | 0 | 0 |

**Stage 4 status key.** *Verified-Fixed* means fixed in the working tree and verified by automated tests (and, where noted, a local browser or server check). It does **not** mean verified on a production deployment. *Fixed-Pending-Deployment* means the code is fixed and tested, but the finding is only closed once the owner sets or confirms production configuration. *Partially-Fixed* means part of the finding is fixed and the rest needs a team or hosting decision. *Accepted-Risk* is unchanged. *Not-Fixed* means it cannot be closed from the code.

**Stage 4 update (2026-12-07).** Since Stage 3 the remaining code-level findings were fixed in the working tree and tested locally. The Stage 3 summary above ("rate limiting can be bypassed in its default configuration") no longer holds in code: `DRF_NUM_PROXIES` now defaults to 0 and client `X-Forwarded-For` is ignored. Historical credentials still need rotation (JAAGO-006), and demo mode and the real proxy count still need to be confirmed on every deployment. None of these changes is committed.

**Major limitations:** no access to the production deployment (Cloudflare/Nitro frontend host, backend host, DNS, TLS, environment variables); Semgrep failed on Windows; Gitleaks/TruffleHog, Playwright, Lighthouse and k6 were not installed (they need binary downloads); the Stage 3 database tests ran on SQLite, not PostgreSQL (in Stage 4 the JAAGO-020 concurrency tests also passed on a temporary local PostgreSQL 17.11 database, still not the deployed one).

---

## 2. Release verdict

# NO-GO

Updated 2026-12-07. The code-level blockers from Stage 3 are fixed in the working tree, but the release is still blocked by items that need the owner or a real deployment:

1. **JAAGO-006 (High, Confirmed, owner action):** real Admin 1/Admin 2 passwords and a Django `SECRET_KEY` remain in Git history; rotation has not been confirmed. Not fixable from code.
2. **JAAGO-024 (High) — Fixed-Pending-Deployment:** `DRF_NUM_PROXIES` now defaults to 0, so client-supplied `X-Forwarded-For` is ignored (local tests pass). The real trusted-proxy count must still be set, and the rate limiting re-tested, on the deployment. JAAGO-003 and JAAGO-025 are in the same state and also need a shared cache (`CACHE_REDIS_URL`) on multi-worker deployments.
3. **JAAGO-007 (High) — Fixed-Pending-Deployment:** startup refuses `DEMO_MODE=true` with `DEBUG=false` unless `ALLOW_DEMO_IN_PRODUCTION=true`, and `seed_demo_data` now runs only with `DEBUG=true` (local tests pass). `DEMO_MODE=false` and `DEBUG=false` must still be confirmed on every deployment holding real data; production values were not inspected.

The verdict can move to **CONDITIONAL GO** once the owner confirms the rotations in §4, confirms `DEMO_MODE=false`/`DEBUG=false` and the proxy count on every deployment holding real data, and a shared cache is configured. A **GO** additionally needs the deployment checks in §6 (HTTPS/HSTS and frontend security headers, logging, backups) to be verified on the real environment. Nothing in this report has been verified on a production or staging system.

Severity was not lowered to improve the verdict.

---

## 3. Findings table (by severity)

| ID | Title | Sev. | Category | File / endpoint | Final status (2026-12-07) | Fix commit | Verification evidence |
|---|---|---|---|---|---|---|---|
| JAAGO-004 | TanStack Start SSR reflected-XSS advisory | Critical | Frontend | `frontend/package.json` | Verified-Fixed | `9ac0707` | Stage 3: `npm ls` start-server-core 1.169.45, seroval 1.8.4. Stage 4 (local): lockfile pins react-start 1.170.0 / router 1.170.46; `npm ci`, tsc, lint (0 errors), build pass. Version evidence, no exploit replay |
| JAAGO-001 | Student XP/history/leaderboard open to all roles | High | Authorization | `students/views.py`, `student_records_views_14day.py` | Verified-Fixed | `fc981fa` | Stage 3 live: volunteer→other class 403, own class 200; Admin 1 403; leaderboard Admin 2 only. Stage 4: local tests pass; unknown and not-permitted ids both 404 (JAAGO-026) |
| JAAGO-002 | Anonymous student registration | High | Authorization | `POST /api/students/register/` | Verified-Fixed | `4f3638f` | Stage 3 live: anonymous 401, volunteer 201. Stage 4: local tests pass |
| JAAGO-003 | No rate limiting on public auth endpoints | High | Authentication | accounts/teachers/admin2 views | **Fixed-Pending-Deployment** | `b5f9169`; later work uncommitted | Throttles on login/reset/registration/access request, admin-login limiter, client `X-Forwarded-For` ignored by default; local tests pass. Needs real proxy count and shared cache |
| JAAGO-005 | DRF 3.18.1 DoS advisories | High | Infrastructure | `backend/requirements.txt` | Verified-Fixed | `b2db029` | Pin 3.18.2; local suite passes on installed 3.18.3; no DoS replay; pip-audit not re-run |
| JAAGO-006 | Admin credentials + SECRET_KEY in Git history | High | Configuration | commits `2de13a9`^, `670f037` | **Not-Fixed** | — | Values still in Git history (masked check); owner rotation required |
| JAAGO-007 | Demo login issues admin tokens when enabled | High | Authentication | `POST /api/auth/demo-login/` | **Fixed-Pending-Deployment** | uncommitted | Startup guard for `DEMO_MODE` + `seed_demo_data` only with `DEBUG=true`; local tests pass. Confirm `DEMO_MODE=false`/`DEBUG=false` in production |
| JAAGO-024 | Rate limit bypass via X-Forwarded-For | High | Authentication | `settings.py` NUM_PROXIES | **Fixed-Pending-Deployment** | uncommitted | `DRF_NUM_PROXIES` defaults to 0 (REMOTE_ADDR), spoofed `X-Forwarded-For` ignored; local tests pass. Set the real proxy count in production |
| JAAGO-008 | Public request-access echoed name/email | Medium | Data | `admin2/volunteer_access_views.py` | Verified-Fixed | `3490c79` | Stage 3 live: keys `[message, request_id]` / `[detail]`, no PII. Stage 4: local tests pass |
| JAAGO-009 | Excel formula injection | Medium | Injection | `admin2/views.py` export | Verified-Fixed | `edb29a6`; later hardening uncommitted | Stage 3 live export: 0 formula cells. Stage 4: text cells (JAAGO-027), export tests pass |
| JAAGO-010 | Reset oracle on mail failure; reset URL ignored | Medium | Authentication | `accounts/views.py` | Verified-Fixed | `87929ca` | Stage 3 live: identical 200 bodies; mocked SMTP failure same response. Stage 4: local tests pass; real email never exercised |
| JAAGO-011 | Seed default admin password | Medium | Configuration | `seed_demo_data.py` | Verified-Fixed | `5cea08a`; stronger guard uncommitted | `seed_demo_data` now refuses unless `DEBUG=true`, before any database access (8 tests + audit test). Docs label `admin123` local-only; owner to confirm no deployed account uses it |
| JAAGO-012 | No HSTS/SSL redirect; no frontend CSP/frame headers | Medium | Configuration | `settings.py`, build `_headers` | **Partially-Fixed** | uncommitted | Backend HSTS (default 3600 s), SSL redirect and proxy header are env-configurable, 43 local tests pass, `check --deploy` W004 gone, W008 remains while redirect defaults to false. Frontend SSR server now sends CSP `frame-ancestors 'none'`/`base-uri`/`object-src`/`form-action`, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy (6 tests; curl against a local production build); no script-src CSP, no frontend HSTS, static assets and real host not verified; hosting unknown |
| JAAGO-013 | 500 errors not logged | Medium | Reliability | `settings.py` (no LOGGING) | **Fixed-Pending-Deployment** | uncommitted | `LOGGING` for `django.request` errors (stderr + inactive `mail_admins`); local tests pass. Confirm production log capture/alerting |
| JAAGO-025 | `/admin/login/` not rate limited | Medium | Authentication | `POST /admin/login/` | **Fixed-Pending-Deployment** | uncommitted | `/admin/login/` limiter (10/min/IP, 5/15 min/username); local tests pass. Needs shared cache on multi-worker deployments |
| JAAGO-015 | Unknown student id → 500 | Low | Reliability | `GET /api/students/<id>/xp/` | Verified-Fixed | `fc981fa` | Stage 3 live: 404. Stage 4: unknown, 0, negative, huge and non-numeric ids all 404 in a local probe; tests pass |
| JAAGO-014 | Uploads checked by extension only | Low | Data | `admin2/serializers.py` | Verified-Fixed | uncommitted | Content/signature check of uploaded bytes (`upload_validation.py`); tests pass. Format check only, not malware scanning |
| JAAGO-016 | Removed status shown before password check | Low | Authentication | `POST /api/teachers/login/` | Verified-Fixed | uncommitted | Same generic 401 and hashing work for removed and active volunteers; tests pass |
| JAAGO-017 | Manual XP unbounded | Low | Data | `POST /api/admin2/xp/adjust/` | Verified-Fixed | uncommitted | Each manual XP adjustment bounded to ±1000 (owner's chosen value); tests pass |
| JAAGO-019 | Other dependency advisories | Low | Infrastructure | package.json / requirements.txt | Accepted-Risk | `9ac0707` (seroval) | Stage 3: npm 2C/7H/7M all dev/build or unused; Pillow 42, PyJWT 2. Stage 4 (2026-12-08): `xlsx` and `zod` removed, 6 transitive packages, `typescript-eslint` 8.75.0 and `vite` 8.4.2 (rolldown ~1.4.0) updated, `PyJWT` pinned 2.15.1, `Pillow` pinned 13.0.0 (was 12.3.0); live `npm audit` 0 vulnerabilities and `pip-audit` (2026-12-08) no known vulnerabilities. `resend` left unpinned by decision; full suite (562 OK, 8 skipped) also passes on the pinned Django 6.1.1/DRF 3.18.2/Pillow 13.0.0/PyJWT 2.15.1/redis 6.4.0 (Python 3.14.2); real Redis, PostgreSQL on the pinned env, Python 3.12/3.13 and production versions unverified; remains Accepted-Risk, not marked fixed |
| JAAGO-021 | Legacy public toolkit pages | Low | Frontend | `frontend/public/toolkit`, `zippreview` | Verified-Fixed | uncommitted (deletions) | Legacy pages and `/toolkit` route removed from the working tree; 5 tests + build pass. Deletions must be committed and deployed |
| JAAGO-022 | Volunteer dashboard SSR crash | Low | Frontend | `volunteer.dashboard.jsx` | Verified-Fixed | uncommitted | 9 source-level tests; real SSR check: Vite dev (Node, no `localStorage`) returned 200 with rendered heading; headless Chrome hydrated with no console errors. Not the production worker runtime |
| JAAGO-023 | Request-access codes reveal valid IDs | Low | Data | request-access endpoint | Verified-Fixed | uncommitted | Public request-access answers every request the same way; tests pass |
| JAAGO-026 | Student id existence oracle (404 vs 403) | Low | Authorization | student record endpoints | Verified-Fixed | uncommitted | Unknown and not-permitted student ids both 404; tests pass |
| JAAGO-027 | Excel shows leading apostrophe (fix side effect) | Low | Reliability | `admin2/views.py:1016` | Verified-Fixed | uncommitted | Cells written as text; no leading apostrophe; tests pass |
| JAAGO-028 | Pre-removal token valid again after re-approval | Low | Authentication | access-request approve | Accepted-Risk | — | Stage 3 live: 401 after removal, 200 after approval. Unchanged; team-accepted risk (max 30-minute validity kept, recorded 2026-12-08); no code change |
| JAAGO-029 | Anonymous visitors still sent to student sign-up | Low | Frontend | `/student/signup` | Verified-Fixed | uncommitted | 8 source-level tests; real Chrome check: signed-out → `/teacher/signin`, volunteer/Admin 1/Admin 2 → `/student/signup`, token without role → `/teacher/signin`; Chrome only, dev server |
| JAAGO-030 | Reset links valid 3 days | Low | Authentication | `PASSWORD_RESET_TIMEOUT` | Verified-Fixed | uncommitted | `PASSWORD_RESET_TIMEOUT` = 3600 s; tests pass |
| JAAGO-018 | Refresh token unusable; tokens in localStorage | Info | Authentication | `settings.py`, `api.js` | Accepted-Risk | uncommitted | No refresh token issued/stored; frontend keeps the access token only (tests pass). Access token stays in localStorage: team-approved risk (2026-12-08), not a security fix |
| JAAGO-020 | Concurrent writes 500 on SQLite | Info | Reliability | SQLite | Verified-Fixed | uncommitted | 8 concurrency tests pass on a temporary local PostgreSQL 17.11 database (skipped on SQLite); not the deployed database |
| JAAGO-031 | Docs do not match fix branch | Info | Configuration | ARCHITECTURE/SETUP_GUIDE/README | Verified-Fixed | uncommitted | README, SETUP_GUIDE and ARCHITECTURE updated to the current implementation (checked by reading and grep) |
| JAAGO-032 | Per-process throttle cache; bun.lock stale | Info | Infrastructure | `settings.py`, `bun.lock` | **Partially-Fixed** | uncommitted | Part A: `CACHE_REDIS_URL` selects Redis cache with 2 s connect/socket timeouts, limiters use the default cache. All 7 DRF-throttled views use `FailClosedScopedRateThrottle` and return a generic HTTP 503 (view not run, no Redis URL/credentials in responses or logs) on a simulated cache failure; a safeguard test enforces this. Focused tests: 179 pass, 0 fail. Redis was never contacted — real Redis verification pending. Part B: `redis==6.4.0` pinned in `requirements.txt` (not install-verified); npm is the official package manager; `bun.lock` not changed — owner decision |

Full detail per finding (original evidence, verification test and result, remaining risk, and the new `deployment_requirement` and `last_reviewed` fields) is in `audit/findings.json`. "uncommitted" means the change exists only in the working tree of `new_main`. File references in the table are from the original audit and may have moved.

### Independent verification highlights (live, `audit/stage3/verify_live.json`, 41 checks, 38 pass)

- **Admin 1:** attendance start/save denied to Admin 2 and volunteers (403); repeated saves upsert (201, 200, 200); invalid status 400; save after session end 400.
- **Admin 2:** dashboard and XP adjust denied to Admin 1 and volunteers (403).
- **Volunteers:** volunteer A (Class 1) cannot write progress for a Class 4 student (403) or read that student's records (403).
- **Access requests:** a removed volunteer cannot sign in before approval (403); Admin 1 and volunteers cannot decide (403); Admin 2 approval works once; a second decision is rejected (400).
- **JWT:** a removed volunteer's existing token is rejected (401) — independently confirmed; it becomes valid again after re-approval (JAAGO-028).
- **The 3 failing checks** are the new findings JAAGO-024, JAAGO-025 (in-process re-test) and JAAGO-026.

### Independent code review of the fix diff

| Area | Result |
|---|---|
| New vulnerabilities | None found beyond JAAGO-024/026/027 above. |
| Bypassable fixes | JAAGO-003 (header spoofing, `/admin/`). |
| Over-broad permissions | `CanRegisterStudents` allows Admin 1 — consistent with "registered by volunteers or admins". `CanViewStudentRecords` correctly excludes Admin 1. |
| Authorization logic | Volunteer scope = assignment **today** for `student.group`; volunteers with no assignment today see no student records (stricter than before, intended). |
| API contracts | Two documented changes: student registration needs auth; public request-access no longer returns the request object. Frontend reads only `message`/`detail`, and `StudentSignup.jsx` handles 401/403. |
| Exception handling | Reset mail errors caught and logged via `logger.exception` (no PII in the message). |
| Tests | Existing tests adjusted only to sign in with the right role and clear the throttle cache; no assertions weakened. |
| Unrelated changes | None: the 19 non-audit files touched all map to a finding. |

### Test re-runs (Stage 3)

| Run | Result | Evidence |
|---|---|---|
| Backend suite, audit settings | 160 tests OK | `audit/stage3/backend-tests.txt` |
| Backend suite, project settings (in-memory test DB) | 160 tests OK; developer `db.sqlite3` untouched | `audit/stage3/backend-tests-project-settings.txt` |
| Audit API suite | 78 tests, 5 failures = open findings 012, 016, 017, 014, 023 | `audit/stage3/audit-api-tests.txt` |
| `manage.py check` / `makemigrations --check` / `pip check` | no issues / no changes / no broken requirements | console |
| `check --deploy` (DEBUG off) | W004, W008; W009 only from the short audit placeholder key | console |
| `tsc --noEmit` | pass | `audit/stage3/tsc.txt` |
| ESLint | 12,992 problems, all Prettier CRLF formatting + 7 react-refresh warnings | `audit/stage3/eslint.txt` |
| `vite build` | pass, 0 source maps | `audit/stage3/frontend-build.txt` |
| npm audit | Stage 3 (2026-12-05): 2 critical, 7 high, 7 moderate. Stage 4 (live, 2026-12-08, after the dependency updates under JAAGO-019): **0 vulnerabilities** | `audit/stage3/npm-audit.json` (Stage 3); the Stage 4 result was not saved to a file |
| pip-audit | Stage 3 (2026-12-05): Pillow 12.3.0 (42), PyJWT 2.14.0 (2). Stage 4 (2026-12-08, pip-audit 2.10.1 on `backend/requirements.txt`, 22 packages incl. transitive): **no known vulnerabilities** (Pillow 13.0.0, PyJWT 2.15.1) | `audit/stage3/pip-audit.json` (Stage 3); `audit/stage3/pip-audit-2026-12-08.json` (Stage 4) |
| Bandit | 73 Low (B105/B106 heuristics on synthetic test passwords) | `audit/stage3/bandit.json` |
| Secret scans | see §4 | `audit/stage3/secret-scan-masked.txt`, `detect-secrets.json` |
| Playwright E2E | **not run** (tool not installed); Stage 2 used the built-in browser crawl instead | — |

### Stage 4 local re-verification (2026-12-07, working tree of `new_main`, uncommitted)

Environment: local Python 3.14.2, Django 5.2.19, DRF 3.18.3, Pillow 12.1.0 for most Stage 4 runs and 13.0.0 for later runs. On 2026-12-08 the full suite was also run in a separate virtual environment built from the exact pinned `backend/requirements.txt` (Django 6.1.1, DRF 3.18.2, Pillow 13.0.0, PyJWT 2.15.1, redis 6.4.0; `resend` resolved to 2.57.0 but is intentionally unpinned): 562 tests OK, 8 PostgreSQL-only skipped. SQLite for the unit tests, Node 22.19, npm 10.9.3, Chrome headless. Nothing was run against production or staging.

| Run | Result | Notes |
|---|---|---|
| Backend suite, `manage.py test` (project settings, SQLite) | **562 tests, OK, 8 skipped** (882.8 s, 2026-12-08, after the JAAGO-032 throttle and PyJWT changes) | The 8 skips are the PostgreSQL-only concurrency tests |
| JAAGO-020 concurrency tests on PostgreSQL | **8 / 8 OK** (20.8 s) | Temporary local PostgreSQL 17.11 database and role, dropped afterwards; existing databases untouched |
| Audit API modules (`test_authz_matrix`, `test_idor_and_public`, `test_http_config`, `test_regression_fixes`, `test_contract`, `test_validation_injection`) | **59 tests, OK** | Six of the audit suite's modules, run with `DEBUG=false`; the whole audit suite was not re-run |
| Frontend unit tests, `npm test` (Node test runner) | **30 pass, 0 fail** | |
| `npm ci` | succeeded from `package-lock.json` | Re-run 2026-12-08 after the dependency updates (JAAGO-019); `npm audit` reports 0 vulnerabilities |
| `npm run lint` | **0 errors, 7 warnings** | 7 pre-existing `react-refresh` warnings; Prettier `endOfLine` set to `auto` (the working tree is CRLF under `core.autocrlf=true`) and six files formatted |
| `npx tsc --noEmit` | pass | After adding types for `tokenStorage.js` |
| `npm run build` | pass | 3 warnings: two route-file warnings for test files in `src/routes`, one rolldown option notice |
| JAAGO-022 server-side rendering | **pass** | Vite dev server (Node SSR, no `localStorage`): `/volunteer/dashboard` returned HTTP 200 with the rendered page and no server error; headless Chrome hydrated it with a stored user and no console errors. Not the production Cloudflare worker runtime |
| JAAGO-029 browser routing | **pass, 5 / 5 scenarios** | Headless Chrome via the DevTools protocol against the Vite dev server; real mouse clicks; test values in `localStorage`, no real sign-in; Chrome only |
| Not run | — | `verify_live.py`, the full audit suite, Semgrep, deployment checks (they need external services or a deployment) |

---

## 4. MUST ROTATE

| Service | Key type | Where found | Masked value | Rotation required | Rotation status |
|---|---|---|---|---|---|
| JAAGO portal (Django) | Admin 1 username + password fallback | Git history, `backend/accounts/management/commands/bootstrap_admins.py` before `2de13a9` | `CHA****` / `cha****` | Yes, if ever used | **Not confirmed** |
| JAAGO portal (Django) | Admin 2 username + password fallback | same | `MIS****` / `mis****` | Yes, if ever used | **Not confirmed** |
| Django | `SECRET_KEY` (django-insecure) | Git history, `backend/config/settings.py` in `670f037` | `djan****` | Yes, for any deployment that used it | **Not confirmed** (current local key differs) |
| JAAGO portal (Django) | Seed default admin password | README.md:168-172, SETUP_GUIDE.md:98-99, `seed_demo_data.py` (local DEBUG only now) | `adm****` | Yes, on any non-local deployment that was seeded with it | **Not confirmed** |
| Local workstation | `SECRET_KEY` + admin passwords duplicated in git-ignored `backend/.env.example` | local file only, never committed | not printed | Replace with placeholders | Not done (owner file) |

Secret scan results (Stage 3): no secrets in the active tracked source (only placeholders in `backend/example.env` and synthetic test passwords); none in the production build (`frontend/.output`; `re_…` hits are library identifiers); 0 source maps; the frontend reads only `VITE_API_BASE_URL` and `VITE_BACKEND_URL` (public URLs); `.env`, `.env.example`, `*.sqlite3`, `media/`, `.output`, `audit/.tools-venv` are git-ignored; no `.env`, key, PEM or database file was ever committed. No Docker or CI configuration exists to scan.

---

## 5. Remaining risks

### Unresolved, external action required

1. **JAAGO-006 (High)** — leaked admin passwords/SECRET_KEY remain in public history; full admin takeover if still valid. Owner rotation not confirmed.

### Fixed in code, awaiting production configuration (Fixed-Pending-Deployment)

1. **JAAGO-024 / JAAGO-003 (High)** — the real `DRF_NUM_PROXIES` and a shared cache must be set; behind a proxy with the default of 0 all users share the proxy's IP limit.
2. **JAAGO-007 (High)** — demo mode still gives anyone Admin 2 access if `DEMO_MODE=true` is set where real data lives; confirm `DEMO_MODE=false` and `DEBUG=false`.
3. **JAAGO-025 (Medium)** — admin-login limiter needs a shared atomic cache on multi-worker deployments.
4. **JAAGO-013 (Medium)** — confirm production captures and retains error logs and who is alerted.

### Partially fixed, awaiting a team or hosting decision

- **JAAGO-012 (Medium)** — backend HTTPS settings are configurable but off by default; the frontend SSR server sends frame-ancestors/nosniff/referrer headers (local only), but no script CSP or HSTS; the real host (and static assets) must be confirmed and verified.
- **JAAGO-018 (Info)** — team-approved accepted risk: the access token stays in localStorage (no cookie migration, no refresh tokens). Not a security fix; XSS could read the token.
- **JAAGO-032 (Info)** — Redis service and `CACHE_REDIS_URL` secret are needed, then verify with real Redis (shared counters, 503 and recovery during an outage, timeouts); install the pinned `redis` package; `bun.lock` decision pending.

### Accepted risks

- **JAAGO-019** (dependency backlog; advisory data from 2026-12-05) and **JAAGO-028** (token valid again for up to 30 minutes after re-approval).

### Fixed and verified locally (Verified-Fixed)

JAAGO-001, 002, 004, 005, 008, 009, 010, 011, 014, 015, 016, 017, 020, 021, 022, 023, 026, 027, 029, 030, 031. Local verification only; 004 and 005 are by version data, not exploit replay; the changes are uncommitted.

### Unverified

- **JAAGO-012** — real HTTPS/HSTS behaviour and frontend security headers depend on the hosting platform.
- **JAAGO-020** — verified on a local PostgreSQL 17.11 only, not on the deployed database.
- Production values of `DEBUG`, `DEMO_MODE`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `SECRET_KEY`, media serving, cache backend, proxy count and database permissions.

---

## 6. Manual actions for the owner

None of these were done by the audit.

- [ ] Change the Admin 1 and Admin 2 passwords on every deployment; confirm the `CHA****`/`MIS****` and `adm****` values are no longer valid anywhere.
- [ ] Generate a new `SECRET_KEY` for every deployment that ever used the `djan****` key (this invalidates sessions/reset tokens).
- [ ] Rotate the Gmail SMTP app password (`JAAGO_EMAIL_PASSWORD`) and `RESEND_API_KEY` if they were ever shared outside the server's secret store (not found in the repository).
- [ ] Rotate database credentials if `DB_PASSWORD` was ever stored outside the server's secret store (not found in the repository).
- [ ] Replace the real values in the local `backend/.env.example` with placeholders.
- [ ] Decide on Git history cleanup (`git filter-repo` or BFG) for the leaked values; this rewrites published history, which conflicts with the Lovable "no history rewrite" constraint — rotation alone is the safer minimum.
- [ ] Set `DEMO_MODE=false`, `DEBUG=false`, a correct `DRF_NUM_PROXIES`, and a shared cache on production (`CACHE_REDIS_URL`, which also needs the `redis` Python package and a Redis server); then re-run `audit/stage3/verify_live.py`-style checks against a staging copy.
- [ ] Restrict or protect `/admin/` (network allow-list or VPN). Login throttling is now implemented in code (JAAGO-025) but needs the shared cache above.
- [ ] Confirm HTTPS/TLS, then set `SECURE_SSL_REDIRECT=true` (and `SECURE_PROXY_SSL_HEADER_NAME` only if a trusted proxy overwrites that header) and raise `SECURE_HSTS_SECONDS` (HSTS defaults to 3600 s when `DEBUG=false`); add CSP and `frame-ancestors` headers on the frontend host (not implemented).
- [ ] Confirm production captures the error log now configured in code (JAAGO-013; stderr, plus an email handler that is inactive until `ADMINS` is set), and set up monitoring/alerting.
- [ ] Verify PostgreSQL backups and a tested restore procedure.
- [ ] Decide whether to regenerate or remove `frontend/bun.lock` (both it and `package-lock.json` exist; only `package-lock.json` is current).
- [ ] Commit and deploy the working-tree changes (everything in this update is uncommitted), including the removal of the legacy public pages (JAAGO-021).
- [x] Update README/SETUP_GUIDE/ARCHITECTURE (JAAGO-031) — done in the working tree on 2026-12-07 (uncommitted); re-check after future changes.
- [ ] Commission an authorised professional penetration test of the deployed environment.

---

## 7. Hardening checklist (JAAGO-specific)

**Every new or changed endpoint**
- [ ] Sets an explicit permission: `IsAdmin1` (attendance), `IsAdmin2` (day status, holidays, people, assignments, duty sheet, cautions, access requests, XP), `IsTeacherVolunteer` + assignment/class check (volunteer work), `AllowAny` only for sign-in/registration/reset/request-access.
- [ ] Volunteer endpoints check the volunteer's **own** assignment and the student's group, and the REMOVED status.
- [ ] Student data is never exposed to anonymous users; students never get accounts.
- [ ] Public endpoints have a `throttle_scope` and give the same response for "exists" and "does not exist".
- [ ] Add a row to `audit/tests/api/test_authz_matrix.py` for the new route.

**Data and exports**
- [ ] Text written to Excel/PNG/email passes through `excel_safe` (or equivalent).
- [ ] New uploads: allow-list + size limit + content check; never serve user uploads inline.
- [ ] No volunteer email/phone or student data in public responses or logs.

**Configuration**
- [ ] `DEBUG=false`, `DEMO_MODE=false`, strong `SECRET_KEY`, explicit `ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS` (no wildcards), `DRF_NUM_PROXIES` set, shared cache configured.
- [ ] Never put secrets in `VITE_*` variables; the frontend bundle is public.
- [ ] Keep `.env`, `.env.*` ignored; use `backend/example.env` for placeholders.
- [ ] Never run `manage.py test_real_email` outside an intended mail test.

**Accounts and sessions**
- [ ] Removing a volunteer must keep `auth_user.is_active=False`; approval is Admin 2 only.
- [ ] Keep access tokens short-lived (30 min); decide on refresh/blacklist (JAAGO-018/028).
- [ ] Rotate admin passwords when staff change.

**Dependencies**
- [ ] Run npm audit and pip-audit before each release; pin backend packages (pin `resend`).
- [x] Remove unused `xlsx` — done in `package.json` and `package-lock.json` (uncommitted); `bun.lock` still lists it and was deliberately not changed.

---

## 8. Future regression commands

Run from the repository root `D:\jaggoportal` in PowerShell. They only use tools present in this repository or installed under `audit/`.

Frontend:
```powershell
cd D:\jaggoportal\frontend; npm run build
```
```powershell
cd D:\jaggoportal\frontend; npm run lint
```
```powershell
cd D:\jaggoportal\frontend; npx tsc --noEmit -p .
```
```powershell
cd D:\jaggoportal\frontend; npm audit
```

Backend (isolated audit settings: disposable SQLite, in-memory email):
```powershell
cd D:\jaggoportal\backend; $env:PYTHONPATH="D:\jaggoportal"; $env:DJANGO_SETTINGS_MODULE="audit.tests.api.audit_settings"; $env:DEBUG="false"; .\venv\Scripts\python.exe manage.py test
```
```powershell
cd D:\jaggoportal\backend; $env:PYTHONPATH="D:\jaggoportal"; $env:DJANGO_SETTINGS_MODULE="audit.tests.api.audit_settings"; $env:DEBUG="false"; .\venv\Scripts\python.exe manage.py test audit.tests.api -v 2
```
```powershell
cd D:\jaggoportal\backend; .\venv\Scripts\python.exe manage.py check; .\venv\Scripts\python.exe manage.py makemigrations --check --dry-run
```
```powershell
cd D:\jaggoportal\backend; $env:DEBUG="false"; .\venv\Scripts\python.exe manage.py check --deploy
```

Live API verification (start the `audit-backend` preview server first, after seeding with `audit/tests/e2e/seed_audit_db.py`; see `audit/tests/README.md`):
```powershell
cd D:\jaggoportal; .\backend\venv\Scripts\python.exe audit\stage3\verify_live.py
```

Dependency and secret scans:
```powershell
D:\jaggoportal\audit\.tools-venv\Scripts\pip-audit.exe -r D:\jaggoportal\backend\requirements.txt
```
```powershell
cd D:\jaggoportal; .\audit\.tools-venv\Scripts\bandit.exe -r backend -x backend/venv -q
```
```powershell
cd D:\jaggoportal; .\audit\.tools-venv\Scripts\detect-secrets.exe scan
```

E2E: no Playwright suite exists in the repository. Until one is added, repeat the browser walk-through in `audit/tests/README.md` (local audit servers) after UI changes. Expected as of 2026-12-07 (working tree, local run): `manage.py test` 554 tests OK with 8 skipped on SQLite (the PostgreSQL concurrency tests, which pass on PostgreSQL); the six audit API modules listed above 59 tests OK (the Stage 3 audit suite's five known failures are fixed in code); `npm test` 30 pass; `npm run lint` 0 errors and 7 warnings; `tsc --noEmit` and `npm run build` pass. `verify_live.py` was **not** re-run, so its Stage 3 result (38/41) is historical.

---

## 9. Final limitations

- **Production environment:** not accessible. HTTPS/TLS, DNS, WAF, Cloudflare/Nitro settings, backend host, environment variables, database permissions, backups, logging and monitoring are all **Unverified**.
- **Real email delivery** (Gmail SMTP, Resend) was never exercised; only the in-memory backend and mocks.
- **External integrations** (Resend API, Lovable error reporting) were not contacted.
- **PostgreSQL:** Stage 3 used SQLite only. In Stage 4 the JAAGO-020 concurrency tests (8) ran on a temporary local PostgreSQL 17.11 database; the deployed database version and configuration were not tested, and other database behaviour (integer limits) was observed on SQLite.
- **Stage 4 environment:** most Stage 4 runs used local Django 5.2.19, DRF 3.18.3 and Pillow 12.1.0. On 2026-12-08 the full backend suite was re-run on the pinned versions (Django 6.1.1, DRF 3.18.2, Pillow 13.0.0, PyJWT 2.15.1, redis 6.4.0) in a separate virtual environment on Python 3.14.2, which Django 6.1.1 supports: 562 tests OK, 8 PostgreSQL-only skipped. Still unverified: real Redis behaviour, the PostgreSQL-only tests on the pinned environment, Python 3.12/3.13, and production dependency versions. The PyJWT `InsecureKeyLengthWarning` in that run came from a 29-byte temporary test key; the production `SECRET_KEY` length has not been checked and needs owner-authorized verification.
- **Stage 4 browser/SSR checks** (JAAGO-022, -029) used the Vite dev server and headless Chrome only, with test values in `localStorage` and no backend; not the production Cloudflare worker runtime and not a real sign-in. Playwright was still not installed.
- **No production verification:** every status in this report is based on local testing. Statuses marked Fixed-Pending-Deployment or Partially-Fixed stay open until the owner or hosting team completes the listed deployment steps.
- **Dependency advisories:** `npm audit` was re-run on 2026-12-08 (0 vulnerabilities); `pip-audit` was re-run the same day (no known vulnerabilities after the Pillow 13.0.0 and PyJWT 2.15.1 pins). `resend` is still unpinned and both scans are point-in-time.
- **Exploit replay** for the TanStack XSS and DRF DoS advisories was not performed (no DoS or exploit payloads); fixes were verified by version and advisory data.
- **Tools unavailable:** Semgrep (crashed on Windows), Gitleaks/TruffleHog, Playwright, Lighthouse, k6/autocannon. Substitutes: Bandit, detect-secrets, a masked history regex scan, the built-in browser crawl, bounded Python probes.
- **Branch `demo2`** was not audited.
- **Stage 3 artefacts** (`audit/FINAL-REPORT.md`, updated `audit/findings.json`, `audit/stage3/`) were written to the working tree on `security-audit-fixes`. The Stage 4 changes (code, tests, documentation and these audit files) are in the working tree of `new_main` and are **not committed**.
