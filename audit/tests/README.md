# JAAGO security audit tests

Everything here runs against **isolated local** resources only:

- `api/audit_settings.py` imports the project settings, then forces a disposable SQLite database (`audit/audit_db.sqlite3`; Django's test runner uses an in-memory copy), the in-memory email backend, no Resend key, a separate media folder and `DEMO_MODE=False`.
- All accounts and records are synthetic (`api/fixtures.py`, `e2e/seed_audit_db.py`). Emails use `example.test`.
- Never run `manage.py test_real_email`.

## API, authorization, contract, reliability and regression tests

From `backend/` (PowerShell):

```powershell
$env:PYTHONPATH = "D:\jaggoportal"; $env:DJANGO_SETTINGS_MODULE = "audit.tests.api.audit_settings"; $env:DEBUG = "false"
.\venv\Scripts\python.exe manage.py test audit.tests.api -v 2
```

`DEBUG=false` turns on the production header block in `config/settings.py`.

| Module | Covers |
|---|---|
| `test_authn.py` | missing/garbage/tampered/`alg=none`/expired/refresh-as-access tokens, removed volunteers, refresh flow |
| `test_authz_matrix.py` | role matrix for every Admin 1, Admin 2, volunteer and student-record endpoint |
| `test_idor_and_public.py` | volunteer A vs B resources, cross-class writes, request-access disclosure, demo login |
| `test_validation_injection.py` | bad types, mass assignment, unicode/XSS/SQL payloads, Excel formula injection, uploads |
| `test_http_config.py` | CORS, methods, content types, security headers, forgotten paths, rate limits, password reset |
| `test_reliability.py` | duplicate submissions, mocked email-provider failure, query counts |
| `test_contract.py` | response shapes used by `frontend/src/services/api.js` and admin pages |
| `test_regression_fixes.py` | seed-password guard (JAAGO-011), Excel helper (JAAGO-009) |

Tests assert the **secure** behaviour. A failing test is an open finding; see `audit/findings.json`. After Stage 2, 5 tests fail on purpose for the unfixed findings JAAGO-012, -014, -016, -017 and -023.

## Local servers for crawling (optional)

`.claude/launch.json` has `audit-backend` (Django on 127.0.0.1:8010 with the audit DB) and `audit-frontend` (Vite on 8090 pointed at 8010). Seed first:

```powershell
cd D:\jaggoportal\backend
$env:PYTHONPATH = "D:\jaggoportal"; $env:DJANGO_SETTINGS_MODULE = "audit.tests.api.audit_settings"
.\venv\Scripts\python.exe ..\audit\tests\e2e\seed_audit_db.py
```

The seed script refuses to run unless the active database is `audit_db.sqlite3`. Synthetic sign-ins: `t_admin1`, `t_admin2`, volunteers `AUDA001`, `AUDB001` (removed: `AUDC001`), password in `api/fixtures.py`.

`e2e/concurrency_probe.py` sends 10 parallel requests to 127.0.0.1:8010 only.

## Static analysis

Tools live in `audit/.tools-venv` (git-ignored). Outputs are in `audit/static/`:

```powershell
D:\jaggoportal\audit\.tools-venv\Scripts\bandit.exe -r backend -x backend/venv -f json -o audit/static/bandit.json
D:\jaggoportal\audit\.tools-venv\Scripts\pip-audit.exe -r backend/requirements.txt -f json -o audit/static/pip-audit-after.json
D:\jaggoportal\audit\.tools-venv\Scripts\detect-secrets.exe scan > audit/static/detect-secrets.json
cd frontend; npm audit --json > ..\audit\static\npm-audit-after.json; npx tsc --noEmit -p .; npm run build
```

Semgrep 1.187.0 could not run on Windows (`semgrep-core` exited with code 1); see `static/semgrep.txt`.
