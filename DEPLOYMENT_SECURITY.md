# Deployment security runbook

This closes the 11 audit findings that code alone cannot close (see `audit/findings.json`
and `audit/FINAL-REPORT.md`). Each one is a setting on the production server, an
owner decision, or a risk the team accepted. Work top to bottom, then run both checks
at the end.

| Tool | Where it runs | What it proves |
|---|---|---|
| `python manage.py check_production` | On the production server, with the production environment | Settings: DEBUG, demo mode, secrets, proxies, cache, HTTPS, logging |
| `python audit/deploy/verify_deployment.py` | From any machine, against your own URLs | What the internet actually sees: TLS, HSTS, redirects, headers, demo login, rate limit |

Both exit with code 1 on any FAIL, so they can gate a deploy pipeline. Neither prints a secret.

---

## 1. Deployment / infrastructure (7 findings)

### JAAGO-003 and JAAGO-024: proxy count for rate limits

Rate limits key on the client IP. Django only knows the real client IP if it knows how
many proxies sit in front of it.

1. Count the proxies **you control** that forward to Django and **append** the client IP to
   `X-Forwarded-For` (load balancer, nginx, the platform router). Most platforms: 1.
2. Set `DRF_NUM_PROXIES` to that number. With no proxy, set `0`.
   - Too low (0 behind a proxy): every visitor shares one bucket; one person can lock everyone out.
   - Too high: attackers can forge `X-Forwarded-For` and dodge the limit (the original JAAGO-024).
3. Verify: `verify_deployment.py --api https://<api> --throttle-probe` must report
   `Blocked with 429`. It sends up to 12 failed logins for a random non-existent user,
   each with a different forged header. Your own IP is then limited for about a minute.

### JAAGO-007: demo mode and DEBUG off

- Production environment: `DEBUG=false`, `DEMO_MODE=false`, `ALLOW_DEMO_IN_PRODUCTION` unset.
- The server refuses to start with `DEMO_MODE=true` and `DEBUG=false` unless
  `ALLOW_DEMO_IN_PRODUCTION=true`. Only a separate public demo server with no real data may set it.
- Verify: `check_production` (DEBUG, DEMO_MODE rows) and `verify_deployment.py` (demo login must be 404,
  no debug 404 page).

### JAAGO-012: TLS, HSTS, SSL redirect, security headers

1. Serve the API and the frontend only over HTTPS with a valid certificate.
2. Redirect HTTP to HTTPS at the platform/proxy, or set `SECURE_SSL_REDIRECT=true`. Behind a
   TLS-terminating proxy also set `SECURE_PROXY_SSL_HEADER_NAME=X-Forwarded-Proto`, but only if
   that proxy overwrites the header on every request.
3. HSTS: start with `SECURE_HSTS_SECONDS=3600`. After a week of working HTTPS raise it to
   `31536000`. Turn on `SECURE_HSTS_INCLUDE_SUBDOMAINS` / `SECURE_HSTS_PRELOAD` only if every
   subdomain is HTTPS; preload is hard to undo.
4. Frontend: the SSR server adds `Content-Security-Policy: frame-ancestors 'none'; ...`,
   `X-Frame-Options`, `nosniff`, `Referrer-Policy` and `Permissions-Policy` to every page. If the
   app must be framed (for example the Lovable editor), set `JAAGO_FRAME_ANCESTORS`.
5. Known gap, still open: no `script-src` CSP. It needs per-request nonces for the inline
   hydration scripts and testing on the real host.
6. Verify: `verify_deployment.py --api ... --frontend ...` (TLS, HSTS, HTTP->HTTPS, header rows).

### JAAGO-013: production error logs

Unhandled errors (HTTP 500) are logged at ERROR to stderr with the request path and traceback.

1. Make sure your platform keeps the app's stderr (Render/Railway/Fly logs, `journalctl`,
   Docker logs) for at least 14 days.
2. Run `python manage.py check_production --emit-test-log`. It prints a marker such as
   `61f357336f90` and writes one ERROR line containing it.
3. Find that marker in the platform's log viewer. If it is not there, errors are being lost.
4. Optional: add an alert on `ERROR django.request`.

### JAAGO-024 and JAAGO-032: Redis for shared rate-limit counters

With more than one worker process, each worker counts separately unless the cache is shared.

1. Provision Redis (managed Redis, or a container on the private network). Do not expose it publicly;
   use a password and `rediss://` (TLS) when it crosses a network.
2. Set `CACHE_REDIS_URL=rediss://:<password>@<host>:6379/1`. Never commit it.
3. Set `WEB_CONCURRENCY` (or pass `--workers`) so `check_production` knows the worker count;
   it FAILs a local cache with more than one worker.
4. Verify: `check_production` (cache rows: shared, reachable).

### JAAGO-025: Django admin login throttling

`/admin/login/` allows 10 attempts per minute per IP and 5 per 15 minutes per username, counted in
the cache. The server refuses to start on a cache that cannot count atomically (database, file, dummy).

1. Covered by the Redis step above for multi-worker servers.
2. Recommended: restrict `/admin/` to your office/VPN IPs at the proxy, or do not route it publicly.
3. Verify: `check_production` (admin login limit row). By hand, on a staging copy: 11 wrong passwords
   in a minute must show "Too many failed login attempts" (HTTP 429).

### JAAGO-032: Redis outage and recovery (do this on staging, not production)

Expected behaviour: when the cache is unreachable, every rate-limited endpoint answers **HTTP 503**
("Service temporarily unavailable") instead of skipping the limit or crashing with 500. It recovers by
itself when Redis is back.

1. On staging with `CACHE_REDIS_URL` set, sign in once to confirm normal service.
2. Stop Redis (or block its port).
3. `POST /api/auth/login/` and `GET /admin/login/` then POST: expect 503 within about 2 seconds
   (socket timeout), not a hang and not 500. `check_production` shows `cache reachable: FAIL`.
4. Start Redis again. Within a few seconds login works again with no restart.
5. Record the date and result in `audit/findings.json` (JAAGO-032 `verification_result`).

---

## 2. Owner decisions and accepted risks (4 findings)

### JAAGO-006: rotate leaked credentials (owner action, required)

The original Admin 1 / Admin 2 usernames and passwords and a Django `SECRET_KEY` are in Git history.
Removing them from current code does not remove them from history or from anyone's clone.

1. **SECRET_KEY**: generate a new one and set it in the production environment:
   `python -c "from django.core.management.utils import get_random_secret_key as k; print(k())"`.
   All users are signed out and open password-reset links stop working; that is expected.
2. **Admin passwords**: in production, `python manage.py changepassword <admin-username>` for every
   Admin 1, Admin 2 and superuser account. Use long, unique passwords stored in a password manager.
3. Also change `ADMIN1_PASSWORD` / `ADMIN2_PASSWORD` in every environment file that sets them,
   including local `.env` files, so a later seed or bootstrap does not bring the old value back.
4. Consider renaming the admin usernames too: the old ones are public.
5. Verify: `check_production` must show PASS on the three JAAGO-006 rows. It compares the
   SECRET_KEY and admin passwords against fingerprints of the leaked values and checks admin
   accounts for the seed default password, without printing any of them.
6. History rewrite (optional, owner decision): only useful after rotation, needs every collaborator
   to re-clone, and rewrites history on Lovable's side. Recommendation: rotate, do not rewrite.

### JAAGO-018: access token in localStorage (accepted risk)

Access tokens live 30 minutes and no refresh token is issued. Any XSS on the frontend could read the
token. Mitigations in place: React escaping, `dangerouslySetInnerHTML` only with fixed strings (never user data), the patched
TanStack Start version. Revisit if a script-src CSP or HttpOnly cookies are introduced.

### JAAGO-019: dependency drift (accepted risk)

`resend` is intentionally unpinned. Run before each release and act on anything reachable:

    D:\jaggoportal\audit\.tools-venv\Scripts\pip-audit.exe -r backend/requirements.txt
    cd frontend; npm audit --omit=dev

### JAAGO-028: old token after re-approval (accepted risk)

A volunteer's access token issued before removal works again for at most 30 minutes after an Admin 2
re-approves them. Accepted because re-approval is a deliberate admin action and tokens are short-lived.

---

## 3. Release gate

On the server:

    python manage.py check_production --workers <N> --emit-test-log

From anywhere:

    python audit/deploy/verify_deployment.py --api https://<api> --frontend https://<app> --throttle-probe

Release when both report `0 FAIL`, the log marker was found, and the JAAGO-006 rotation is done.
