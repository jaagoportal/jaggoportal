# JAAGO Teaching Portal — Final Security Audit Report (Stage 3)

| Item | Value |
|---|---|
| Date | 2026-12-03 |
| Reviewed branch | `security-audit-fixes` at `96d14c3` (11 commits on top of `new_main` `79e28eb`) |
| Base branches | `new_main` = `origin/new_main` = `79e28eb`; `main` = `origin/main` = `9b32307` — both unchanged |
| Review type | Independent re-verification. No application code was changed in Stage 3; only files under `audit/` were written. |
| Evidence folder | `audit/stage3/` (test logs, scans, `verify_live.py` + `verify_live.json`) |

---

## 1. Executive summary

**What was audited.** The `new_main` code line of the JAAGO portal: the Django/DRF backend (`backend/`), the TanStack Start frontend (`frontend/`), their Git history, dependencies and production build output, plus the Stage 2 fix branch. `demo2` was out of scope at the owner's request.

**Actual scope and method.** All dynamic testing ran on an isolated local setup: a disposable SQLite database (`audit/audit_db.sqlite3`, re-created for Stage 3), the in-memory email backend, no Resend key, synthetic accounts (`example.test` emails), and a separate Django server on `127.0.0.1:8010`. No production system, shared data, real email or real person's data was used.

**Overall posture.** Much stronger than the starting point: the Critical frontend advisory and the main access-control gaps (student data, anonymous student creation) are fixed and independently confirmed. Role separation between Admin 1, Admin 2 and volunteers held in every live and automated test. However, the new rate limiting can be bypassed in its default configuration, historical credentials still need rotation, and demo mode remains a configuration-dependent admin backdoor.

| Count | Total | Critical | High | Medium | Low | Info |
|---|---|---|---|---|---|---|
| Findings (incl. 9 found in Stage 3) | 32 | 1 | 7 | 7 | 13 | 4 |
| Verified-Fixed | 9 | 1 | 3 | 4 | 1 | 0 |
| Partially-Fixed | 1 | 0 | 1 | 0 | 0 | 0 |
| Not-Fixed | 18 | 0 | 3 | 2 | 10 | 3 |
| Accepted-Risk | 2 | 0 | 0 | 0 | 2 | 0 |
| Unverified | 2 | 0 | 0 | 1 | 0 | 1 |

**Major limitations:** no access to the production deployment (Cloudflare/Nitro frontend host, backend host, DNS, TLS, environment variables); Semgrep failed on Windows; Gitleaks/TruffleHog, Playwright, Lighthouse and k6 were not installed (they need binary downloads); all database tests ran on SQLite, not PostgreSQL.

---

## 2. Release verdict

# NO-GO

Unresolved High-severity items remain:

1. **JAAGO-024 (High, Confirmed):** the rate limiting added for JAAGO-003 is bypassed by sending a different `X-Forwarded-For` header on each attempt, because `DRF_NUM_PROXIES` is unset by default. Live evidence: 12 wrong Admin 2 logins → `[401 × 12]`, no 429. JAAGO-003 is therefore only **Partially-Fixed**.
2. **JAAGO-006 (High, Confirmed):** real Admin 1/Admin 2 passwords and a Django `SECRET_KEY` remain in Git history; rotation has not been confirmed.
3. **JAAGO-007 (High, configuration-dependent):** with `DEMO_MODE=true`, anyone can obtain Admin 2 tokens. The local `.env` has it enabled; the production value could not be checked.

The verdict can move to **CONDITIONAL GO** once: JAAGO-024 is closed (set `DRF_NUM_PROXIES` correctly or default it to 0) and re-tested; the owner confirms the rotations in §4; and `DEMO_MODE=false` is confirmed on every deployment holding real data. A **GO** additionally needs the deployment checks in §6 (HTTPS/HSTS, headers, logging, backups) to be verified on the real environment.

Severity was not lowered to improve the verdict.

---

## 3. Findings table (by severity)

| ID | Title | Sev. | Category | File / endpoint | Final status | Fix commit | Verification evidence |
|---|---|---|---|---|---|---|---|
| JAAGO-004 | TanStack Start SSR reflected-XSS advisory | Critical | Frontend | `frontend/package.json` | Verified-Fixed | `9ac0707` | `npm ls`: start-server-core 1.169.45, seroval 1.8.4; npm audit lists no @tanstack item; tsc + build pass |
| JAAGO-001 | Student XP/history/leaderboard open to all roles | High | Authorization | `students/views.py`, `student_records_views_14day.py` | Verified-Fixed | `fc981fa` | Live: volunteer→other class 403, own class 200; Admin 1 403; leaderboard Admin 2 only |
| JAAGO-002 | Anonymous student registration | High | Authorization | `POST /api/students/register/` | Verified-Fixed | `4f3638f` | Live: anonymous 401, volunteer 201 |
| JAAGO-003 | No rate limiting on public auth endpoints | High | Authentication | accounts/teachers/admin2 views | **Partially-Fixed** | `b5f9169` | Same IP → 429; spoofed XFF → no 429; `/admin/login/` unthrottled |
| JAAGO-005 | DRF 3.18.1 DoS advisories | High | Infrastructure | `backend/requirements.txt` | Verified-Fixed | `b2db029` | pip-audit: no DRF advisory; 160/160 tests |
| JAAGO-006 | Admin credentials + SECRET_KEY in Git history | High | Configuration | commits `2de13a9`^, `670f037` | **Not-Fixed** | — | `git show` (masked): values still in history |
| JAAGO-007 | Demo login issues admin tokens when enabled | High | Authentication | `POST /api/auth/demo-login/` | **Not-Fixed** | — | Live: 404 with DEMO_MODE=false; Stage 2: admin token with true |
| JAAGO-024 | Rate limit bypass via X-Forwarded-For | High | Authentication | `settings.py` NUM_PROXIES | **Not-Fixed** | — | `verify_live.json`: `[401 × 12]` with rotating XFF |
| JAAGO-008 | Public request-access echoed name/email | Medium | Data | `admin2/volunteer_access_views.py` | Verified-Fixed | `3490c79` | Live: keys `[message, request_id]` / `[detail]`, no PII |
| JAAGO-009 | Excel formula injection | Medium | Injection | `admin2/views.py` export | Verified-Fixed | `edb29a6` | Live end-to-end export: 0 formula cells |
| JAAGO-010 | Reset oracle on mail failure; reset URL ignored | Medium | Authentication | `accounts/views.py` | Verified-Fixed | `87929ca` | Live: identical 200 bodies; mocked SMTP failure same response |
| JAAGO-011 | Seed default admin password | Medium | Configuration | `seed_demo_data.py` | Verified-Fixed | `5cea08a` | Independent run: CommandError with DEBUG off and no passwords |
| JAAGO-012 | No HSTS/SSL redirect; no frontend CSP/frame headers | Medium | Configuration | `settings.py`, build `_headers` | Unverified | — | `check --deploy` W004/W008; `_headers` has only cache-control |
| JAAGO-013 | 500 errors not logged | Medium | Reliability | `settings.py` (no LOGGING) | Not-Fixed | — | Code review |
| JAAGO-025 | `/admin/login/` not rate limited | Medium | Authentication | `POST /admin/login/` | Not-Fixed | — | In-process: 15 wrong passwords → 15 × 200 |
| JAAGO-015 | Unknown student id → 500 | Low | Reliability | `GET /api/students/<id>/xp/` | Verified-Fixed | `fc981fa` | Live: 404 |
| JAAGO-014 | Uploads checked by extension only | Low | Data | `admin2/serializers.py` | Not-Fixed | — | Audit test still fails |
| JAAGO-016 | Removed status shown before password check | Low | Authentication | `POST /api/teachers/login/` | Not-Fixed | — | Audit test still fails |
| JAAGO-017 | Manual XP unbounded | Low | Data | `POST /api/admin2/xp/adjust/` | Not-Fixed | — | Audit test still fails |
| JAAGO-019 | Other dependency advisories | Low | Infrastructure | package.json / requirements.txt | Accepted-Risk | `9ac0707` (seroval) | npm 2C/7H/7M all dev/build or unused; Pillow 42, PyJWT 2 |
| JAAGO-021 | Legacy public toolkit pages | Low | Frontend | `frontend/public/toolkit`, `zippreview` | Not-Fixed | — | Code review |
| JAAGO-022 | Volunteer dashboard SSR crash | Low | Frontend | `volunteer.dashboard.jsx` | Not-Fixed | — | Stage 2 console capture |
| JAAGO-023 | Request-access codes reveal valid IDs | Low | Data | request-access endpoint | Not-Fixed | — | Audit test still fails |
| JAAGO-026 | Student id existence oracle (404 vs 403) | Low | Authorization | student record endpoints | Not-Fixed | — | Live: 404 vs 403 |
| JAAGO-027 | Excel shows leading apostrophe (fix side effect) | Low | Reliability | `admin2/views.py:1016` | Not-Fixed | — | Live export values `'-negative start` |
| JAAGO-028 | Pre-removal token valid again after re-approval | Low | Authentication | access-request approve | Accepted-Risk | — | Live: 401 after removal, 200 after approval |
| JAAGO-029 | Anonymous visitors still sent to student sign-up | Low | Frontend | `/student/signup` | Not-Fixed | — | Landing link + live 401 |
| JAAGO-030 | Reset links valid 3 days | Low | Authentication | `PASSWORD_RESET_TIMEOUT` | Not-Fixed | — | Setting value 259200 |
| JAAGO-018 | Refresh token unusable; tokens in localStorage | Info | Authentication | `settings.py`, `api.js` | Not-Fixed | — | 404 for refresh paths |
| JAAGO-020 | Concurrent writes 500 on SQLite | Info | Reliability | SQLite | Unverified | — | Stage 2 probe; PostgreSQL untested |
| JAAGO-031 | Docs do not match fix branch | Info | Configuration | ARCHITECTURE/SETUP_GUIDE/README | Not-Fixed | — | Doc grep |
| JAAGO-032 | Per-process throttle cache; bun.lock stale | Info | Infrastructure | `settings.py`, `bun.lock` | Not-Fixed | — | Code review |

Full detail per finding (original evidence, verification test, result, remaining risk) is in `audit/findings.json`.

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
| npm audit | 2 critical, 7 high, 7 moderate (dev/build tools, unused `xlsx`) | `audit/stage3/npm-audit.json` |
| pip-audit | Pillow 12.3.0 (42), PyJWT 2.14.0 (2) | `audit/stage3/pip-audit.json` |
| Bandit | 73 Low (B105/B106 heuristics on synthetic test passwords) | `audit/stage3/bandit.json` |
| Secret scans | see §4 | `audit/stage3/secret-scan-masked.txt`, `detect-secrets.json` |
| Playwright E2E | **not run** (tool not installed); Stage 2 used the built-in browser crawl instead | — |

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

### Confirmed (priority order)

1. **JAAGO-024 (High)** — brute-force protection bypassable by `X-Forwarded-For` spoofing unless `DRF_NUM_PROXIES` is set.
2. **JAAGO-006 (High)** — leaked admin passwords/SECRET_KEY in public history; full admin takeover if still valid.
3. **JAAGO-007 (High, config)** — demo mode = Admin 2 for anyone.
4. **JAAGO-025 (Medium)** — unlimited password guessing on Django `/admin/` (superuser = full database).
5. **JAAGO-013 (Medium)** — errors and attacks leave no server log.
6. **Low:** JAAGO-014 uploads, 016 removed-status leak, 017 XP bounds, 023/026 id enumeration, 027 apostrophe in Excel, 028 token after re-approval (≤30 min), 029 sign-up UX, 030 3-day reset links, 021 legacy pages, 022 SSR crash, 019 dependency backlog.
7. **Info:** JAAGO-018 refresh/localStorage design, 031 doc drift, 032 per-process throttle counters and stale `bun.lock`.

### Unverified

- **JAAGO-012** — HSTS/TLS and frontend security headers depend on the hosting platform.
- **JAAGO-020** — concurrency behaviour on PostgreSQL.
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
- [ ] Set `DEMO_MODE=false`, `DEBUG=false`, a correct `DRF_NUM_PROXIES`, and a shared cache on production; then re-run `audit/stage3/verify_live.py`-style checks against a staging copy.
- [ ] Restrict or protect `/admin/` (network allow-list, VPN, or login throttling).
- [ ] Confirm HTTPS/TLS, then enable HSTS and SSL redirect; add CSP and `frame-ancestors` headers on the frontend host.
- [ ] Configure production logging (without PII) and monitoring/alerting.
- [ ] Verify PostgreSQL backups and a tested restore procedure.
- [ ] Regenerate `frontend/bun.lock` if Lovable builds with bun.
- [ ] Update README/SETUP_GUIDE/ARCHITECTURE (JAAGO-031).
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
- [ ] Remove unused `xlsx`; keep `package-lock.json` and `bun.lock` in sync.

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

E2E: no Playwright suite exists in the repository. Until one is added, repeat the browser walk-through in `audit/tests/README.md` (local audit servers) after UI changes. Expected today: backend suite all pass; audit suite 5 known failures (JAAGO-012, -014, -016, -017, -023); `verify_live.py` 38/41 (JAAGO-024, -025, -026).

---

## 9. Final limitations

- **Production environment:** not accessible. HTTPS/TLS, DNS, WAF, Cloudflare/Nitro settings, backend host, environment variables, database permissions, backups, logging and monitoring are all **Unverified**.
- **Real email delivery** (Gmail SMTP, Resend) was never exercised; only the in-memory backend and mocks.
- **External integrations** (Resend API, Lovable error reporting) were not contacted.
- **PostgreSQL** was not used; all database behaviour (concurrency, integer limits) was observed on SQLite.
- **Exploit replay** for the TanStack XSS and DRF DoS advisories was not performed (no DoS or exploit payloads); fixes were verified by version and advisory data.
- **Tools unavailable:** Semgrep (crashed on Windows), Gitleaks/TruffleHog, Playwright, Lighthouse, k6/autocannon. Substitutes: Bandit, detect-secrets, a masked history regex scan, the built-in browser crawl, bounded Python probes.
- **Branch `demo2`** was not audited.
- **Stage 3 artefacts** (`audit/FINAL-REPORT.md`, updated `audit/findings.json`, `audit/stage3/`) are written to the working tree on `security-audit-fixes` and are **not committed**.
