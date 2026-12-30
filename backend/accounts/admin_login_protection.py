"""
Brute-force protection for the Django admin login (JAAGO-025).

How it works (reserve first, refund on success)
-----------------------------------------------
Counting failures *after* authentication lets a burst of simultaneous requests
all pass the check before any of them is counted. So every login submission
that is about to be checked **reserves** its place before the password is
checked:

0. ``AdminLoginThrottleMiddleware.process_view`` runs *after*
   ``CsrfViewMiddleware`` (so CSRF-rejected requests never get here) and only
   reserves when the submission will really reach ``authenticate()``. That is
   decided with the admin login form's own field cleaners
   (``attempted_username``), exactly as ``AuthenticationForm.clean()`` does:
   empty, username-only or otherwise invalid submissions are not attempts.
   The password is never stripped or altered for this check.
1. The middleware atomically adds 1 to the per-IP counter
   (and the per-username counter) with ``cache.add`` / ``cache.incr``. The value
   returned by that single atomic step decides the request: above the limit
   means HTTP 429, and the request's own increments are given back at once.
2. If the login then *fails*, nothing more happens: the reservation simply stays
   as the failed attempt. The ``user_login_failed`` receiver only logs, so a
   failure is never counted a second time.
3. If the login *succeeds* (``user_logged_in``), the request gives back exactly
   the increments it made, so successful logins never use up a slot.
4. Backstop (``AdminLoginReservationBackend``): the middleware's decision rests
   on the stock form's fields. A custom ``admin.site.login_form`` (or a future
   Django change) could authenticate in a case the predicate did not foresee.
   So the first entry in ``AUTHENTICATION_BACKENDS`` is a tiny backend that
   Django calls *before* any real backend checks the credentials. For a POST to
   the admin login it does nothing if the request already holds a reservation;
   otherwise it reserves (the same atomic reserve as the middleware) and, if
   that is blocked or the cache is down, raises ``PermissionDenied`` so no
   password is ever verified. It never reads or changes the password. Startup
   refuses a configuration where it is missing, duplicated or not first.

A reservation remembers the exact cache keys it incremented. Keys contain a
time bucket (``now // window``), so a refund can only ever touch the counter it
incremented, never a later window's counter, and can never remove another
request's increment.

Limits (override with Django settings if needed)
------------------------------------------------
* ``ADMIN_LOGIN_IP_LIMIT``   = 10 attempts per ``ADMIN_LOGIN_IP_WINDOW``   = 60 s
* ``ADMIN_LOGIN_USER_LIMIT`` = 5 attempts per ``ADMIN_LOGIN_USER_WINDOW`` = 900 s
Windows are fixed clock buckets, so a burst straddling a bucket boundary can
use up to twice the limit. The username limit is stricter and longer because it
guards a single account; the trade-off is that anyone who knows a staff
username can lock that account out of /admin/ for the rest of the window.

Client identity
---------------
The IP is ``REMOTE_ADDR`` only. ``X-Forwarded-For`` is never read, so it cannot
be used to dodge the limit. Behind a reverse proxy ``REMOTE_ADDR`` is the
proxy's address, so every user then shares one IP limit.

Cache requirements (fail closed)
--------------------------------
The design needs atomic ``add``/``incr``/``decr`` that keep the key's expiry.
Only these backends are accepted: ``LocMemCache`` (atomic, but **per process**:
each gunicorn worker counts separately, and its bounded size (MAX_ENTRIES,
300 by default) can evict counters under cache pressure, so use it for
local/single-process runs only), Django's ``RedisCache``, and ``PyMemcacheCache`` / ``PyLibMCCache``
(shared, atomic). ``DummyCache`` (forgets counters), ``DatabaseCache`` and
``FileBasedCache`` (get-then-set, not atomic, and reset the expiry) and unknown
backends are refused: startup fails with ``ImproperlyConfigured`` and, as a
second line of defence, admin login POSTs get HTTP 503. A backend you have
verified yourself can be opted in with ``ADMIN_LOGIN_EXTRA_ATOMIC_CACHE_BACKENDS``;
that bypasses the allowlist, so a SECURITY WARNING is logged at startup and the
administrator is responsible for verifying atomic add/incr/decr, expiry
preservation and correct behaviour under concurrency.
If the cache errors while reserving, the request is refused with HTTP 503
instead of silently skipping the protection.
"""
import hashlib
import logging
import time
import unicodedata
from dataclasses import dataclass, field

from asgiref.sync import sync_to_async

from django.conf import settings
from django.core.cache import DEFAULT_CACHE_ALIAS, cache
from django.contrib.auth.backends import ModelBackend
from django.core.exceptions import ImproperlyConfigured, PermissionDenied, ValidationError
from django.http import HttpResponse
from django.urls import Resolver404, resolve

logger = logging.getLogger("jaago.security.admin_login")

DEFAULT_IP_LIMIT = 10
DEFAULT_IP_WINDOW = 60
DEFAULT_USER_LIMIT = 5
DEFAULT_USER_WINDOW = 900

SUPPORTED_CACHE_BACKENDS = frozenset({
    "django.core.cache.backends.locmem.LocMemCache",
    "django.core.cache.backends.redis.RedisCache",
    "django.core.cache.backends.memcached.PyMemcacheCache",
    "django.core.cache.backends.memcached.PyLibMCCache",
})

RESERVATION_ATTR = "_jaago_admin_login_reservation"
BLOCKED_ATTR = "_jaago_admin_login_blocked"  # set once a request was refused: later authenticate() calls stay refused
_MAX_USERNAME_LEN = 150  # django.contrib.auth User.username max_length
_RESERVE_RETRIES = 3


def _setting(name, default):
    return getattr(settings, name, default)


def _now():
    return time.time()


# ---------------------------------------------------------------- identity ---

def client_ip(request):
    """The connecting address. Deliberately ignores X-Forwarded-For."""
    return request.META.get("REMOTE_ADDR") or "unknown"


def normalise_username(raw):
    value = unicodedata.normalize("NFKC", str(raw or "")).strip().lower()
    return value[:_MAX_USERNAME_LEN]


def _loggable(value):
    """Escape control characters so a username cannot forge log lines."""
    return str(value).encode("unicode_escape").decode("ascii")[:_MAX_USERNAME_LEN]


def is_admin_login_request(request):
    """True only for the admin login URL itself, with or without a mount prefix.

    ``request.path_info`` never contains SCRIPT_NAME, and ``resolve`` matches
    the real URL pattern, so ``/app/admin/login/`` (SCRIPT_NAME=/app) matches
    while ``/admin/login/extra/`` or ``/admin/login`` do not.
    """
    try:
        match = resolve(request.path_info, getattr(request, "urlconf", None))
    except Resolver404:
        return False
    return match.view_name == "admin:login"


def _login_form_class():
    from django.contrib import admin
    from django.contrib.admin.forms import AdminAuthenticationForm

    return admin.site.login_form or AdminAuthenticationForm


def attempted_username(request):
    """The username Django will authenticate for this POST, or None.

    ``AuthenticationForm.clean()`` calls ``authenticate()`` only when the
    cleaned ``username`` is not None and the cleaned ``password`` is truthy.
    This runs the login form's *own* field cleaners on the submitted data, so
    it follows Django's rules (required, null characters, ...) instead of a
    hand-written copy. The password is passed through untouched. If anything
    unexpected happens it errs on the side of counting the attempt.
    """
    try:
        form = _login_form_class()(request=request, data=request.POST, files=request.FILES)
        cleaned = {}
        for name in ("username", "password"):
            try:
                cleaned[name] = form.fields[name].clean(form[name].data)
            except ValidationError:
                return None
        if cleaned["username"] is None or not cleaned["password"]:
            return None
        return normalise_username(cleaned["username"])
    except Exception:
        logger.exception("Could not evaluate the admin login form; counting the attempt")
        return normalise_username(request.POST.get("username", ""))


def submission_will_authenticate(request):
    return attempted_username(request) is not None


# ------------------------------------------------------------ cache support ---

def configured_cache_backend():
    return settings.CACHES.get(DEFAULT_CACHE_ALIAS, {}).get("BACKEND", "")


def extra_atomic_backends():
    """Custom backends the administrator explicitly opted in to (may be empty)."""
    extra = _setting("ADMIN_LOGIN_EXTRA_ATOMIC_CACHE_BACKENDS", ())
    if isinstance(extra, str):  # a single dotted path, not a set of characters
        extra = (extra,)
    return frozenset(extra)


def cache_backend_supported():
    backend = configured_cache_backend()
    return backend in SUPPORTED_CACHE_BACKENDS or backend in extra_atomic_backends()


def validate_cache_backend():
    """Startup check: refuse caches that cannot count reliably.

    Backends opted in through ADMIN_LOGIN_EXTRA_ATOMIC_CACHE_BACKENDS skip the
    built-in allowlist, so a security warning is logged whenever that setting
    is used. Only the dotted class paths are logged, never cache settings.
    """
    extra = extra_atomic_backends()
    if extra:
        logger.warning(
            "SECURITY WARNING: ADMIN_LOGIN_EXTRA_ATOMIC_CACHE_BACKENDS allows "
            "custom cache backend(s) %s for the admin login rate limit "
            "(JAAGO-025), bypassing the built-in allowlist. You are "
            "responsible for verifying that the backend provides atomic "
            "add/incr/decr, preserves counter expiry, and behaves correctly "
            "under concurrent requests (and is shared by all workers in a "
            "multi-worker deployment). An unverified backend can silently "
            "disable brute-force protection.",
            ", ".join(sorted(_loggable(b) for b in extra)),
        )
    if cache_backend_supported():
        return
    raise ImproperlyConfigured(
        "The admin login rate limit (JAAGO-025) needs a cache with atomic "
        "add/incr/decr that keeps expiry. CACHES['default']['BACKEND'] is "
        f"{configured_cache_backend()!r}, which is not supported. Use "
        "LocMemCache (single process only), RedisCache, PyMemcacheCache or "
        "PyLibMCCache."
    )


# ------------------------------------------------------------- reservations ---

@dataclass
class Reservation:
    """The exact cache keys one request incremented, so it can undo only those."""

    keys: list = field(default_factory=list)
    released: bool = False


def _counter_key(kind, identifier, window):
    bucket = int(_now() // window)
    digest = hashlib.sha256(identifier.encode()).hexdigest()
    return f"admin-login:{kind}:{window}:{bucket}:{digest}"


def _reserve_one(key, window):
    """Atomically add 1 and return the new value (raises if it cannot)."""
    for _ in range(_RESERVE_RETRIES):
        if cache.add(key, 1, timeout=window * 2):
            return 1
        try:
            return cache.incr(key)
        except ValueError:
            continue  # expired between add() and incr(); try again
    raise RuntimeError("could not reserve an admin login attempt in the cache")


def release(reservation):
    """Give back the increments this reservation made (once, only its own)."""
    if reservation.released:
        return
    reservation.released = True
    for key in reservation.keys:
        try:
            cache.decr(key)
        except ValueError:
            pass  # key already expired: nothing to give back
        except Exception:
            logger.exception("Could not release an admin login reservation")


def reserve(ip, username):
    """Reserve one attempt. Returns ``(reservation, None)`` or ``(None, reason)``.

    Raises if the cache fails; any partial reservation is given back first.
    """
    ip_limit = _setting("ADMIN_LOGIN_IP_LIMIT", DEFAULT_IP_LIMIT)
    user_limit = _setting("ADMIN_LOGIN_USER_LIMIT", DEFAULT_USER_LIMIT)
    ip_window = _setting("ADMIN_LOGIN_IP_WINDOW", DEFAULT_IP_WINDOW)
    user_window = _setting("ADMIN_LOGIN_USER_WINDOW", DEFAULT_USER_WINDOW)
    reservation = Reservation()
    try:
        key = _counter_key("ip", ip, ip_window)
        count = _reserve_one(key, ip_window)
        reservation.keys.append(key)
        if count > ip_limit:
            release(reservation)
            return None, "ip"
        if username:
            key = _counter_key("user", username, user_window)
            count = _reserve_one(key, user_window)
            reservation.keys.append(key)
            if count > user_limit:
                release(reservation)
                return None, "username"
    except Exception:
        release(reservation)
        raise
    return reservation, None


def current_counts(ip, username):
    """(ip, username) counters for the current windows. For tests/diagnostics."""
    ip_n = cache.get(_counter_key("ip", ip, _setting("ADMIN_LOGIN_IP_WINDOW", DEFAULT_IP_WINDOW))) or 0
    user_n = cache.get(
        _counter_key("user", normalise_username(username), _setting("ADMIN_LOGIN_USER_WINDOW", DEFAULT_USER_WINDOW))
    ) or 0
    return ip_n, user_n


# --------------------------------------------------------------- middleware ---

def _unavailable():
    return HttpResponse(
        "Login temporarily unavailable.", status=503, content_type="text/plain"
    )


THROTTLE_MIDDLEWARE_PATH = "accounts.admin_login_protection.AdminLoginThrottleMiddleware"
CSRF_MIDDLEWARE_PATH = "django.middleware.csrf.CsrfViewMiddleware"


def validate_middleware_order():
    """Startup check: the throttle must be installed once, after CSRF.

    process_view hooks run in MIDDLEWARE order and stop at the first response.
    Without the throttle there is no protection at all; listed twice it counts
    every attempt twice; listed before CsrfViewMiddleware it would reserve
    attempts for forged cross-site POSTs that CSRF then rejects. The list is
    rejected, never silently corrected. Reads settings.MIDDLEWARE at call time
    so it also covers environment-specific settings and override_settings.
    """
    middleware = settings.MIDDLEWARE
    if isinstance(middleware, str):
        middleware = [middleware]
    middleware = list(middleware)
    problems = []
    throttle_at = [i for i, m in enumerate(middleware) if m == THROTTLE_MIDDLEWARE_PATH]
    csrf_at = [i for i, m in enumerate(middleware) if m == CSRF_MIDDLEWARE_PATH]
    if not throttle_at:
        problems.append(
            f"{THROTTLE_MIDDLEWARE_PATH!r} is missing from MIDDLEWARE, so admin "
            "login attempts would not be rate limited"
        )
    elif len(throttle_at) > 1:
        problems.append(
            f"{THROTTLE_MIDDLEWARE_PATH!r} is listed {len(throttle_at)} times in "
            "MIDDLEWARE; it must appear exactly once or attempts are counted twice"
        )
    if not csrf_at:
        problems.append(
            f"{CSRF_MIDDLEWARE_PATH!r} is missing from MIDDLEWARE; the admin login "
            "throttle must run after it"
        )
    if throttle_at and csrf_at and min(throttle_at) < max(csrf_at):
        problems.append(
            f"{THROTTLE_MIDDLEWARE_PATH!r} is listed before {CSRF_MIDDLEWARE_PATH!r}; "
            "it must come after, otherwise forged cross-site POSTs that CSRF "
            "rejects would use up login attempts"
        )
    if problems:
        raise ImproperlyConfigured(
            "Invalid MIDDLEWARE for the admin login rate limit (JAAGO-025): "
            + "; ".join(problems)
            + ". Fix the MIDDLEWARE setting; it is not corrected automatically."
        )


class AdminLoginThrottleMiddleware:
    """Must be listed *after* CsrfViewMiddleware in MIDDLEWARE: Django runs
    ``process_view`` hooks in list order and stops at the first response, so a
    CSRF rejection (403) means this hook never reserves a slot."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        return self.get_response(request)

    def process_view(self, request, view_func, view_args, view_kwargs):
        if request.method != "POST" or not is_admin_login_request(request):
            return None
        username = attempted_username(request)
        if username is None:
            return None  # Django will not check a password for this POST
        ip = client_ip(request)
        if not cache_backend_supported():
            logger.error(
                "Admin login refused: cache backend %r is not supported "
                "for rate limiting (ip=%s)",
                configured_cache_backend(), _loggable(ip),
            )
            return _unavailable()
        try:
            reservation, reason = reserve(ip, username)
        except Exception:
            logger.exception(
                "Admin login protection cache unavailable; refusing admin "
                "login POST from ip=%s", _loggable(ip),
            )
            return _unavailable()
        if reason:
            logger.warning(
                "Admin login blocked by rate limit (%s limit): ip=%s",
                reason, _loggable(ip),
            )
            # Same body for both limits and for existing/unknown usernames.
            return HttpResponse(
                "Too many failed login attempts. Please try again later.",
                status=429, content_type="text/plain",
            )
        setattr(request, RESERVATION_ATTR, reservation)
        return None


# ----------------------------------------------- pre-authentication backend ---

BACKEND_PATH = "accounts.admin_login_protection.AdminLoginReservationBackend"


class AdminLoginReservationBackend(ModelBackend):
    """Reserve an admin login attempt *before* any real backend checks credentials.

    Django's ``authenticate()`` asks each backend in ``AUTHENTICATION_BACKENDS``
    in order and stops the whole loop when one raises ``PermissionDenied``.
    Listed first, this backend runs before ``ModelBackend`` verifies a password.
    It never authenticates anyone (always returns ``None`` or refuses), and it
    never reads or alters the password: ``**credentials`` is not inspected apart
    from the username.

    It subclasses ``ModelBackend`` only for ``get_user`` and permissions: Django
    ``force_login()`` / ``login(request, user)`` without an explicit backend use
    the first entry of ``AUTHENTICATION_BACKENDS`` and later reload the user from
    the session through that same backend, so it must be able to load users.

    ``ModelBackend`` also has its own ``aauthenticate()`` that verifies the
    password directly and never calls ``authenticate()``. Inherited as is, it
    would let ``aauthenticate()`` callers skip the reservation (and even make
    this backend authenticate a user), so it is overridden below.
    """

    def authenticate(self, request, username=None, **credentials):
        if request is None or getattr(request, "method", None) != "POST":
            return None
        if not is_admin_login_request(request):
            return None
        if getattr(request, BLOCKED_ATTR, False):
            raise PermissionDenied("admin login attempt refused")
        if getattr(request, RESERVATION_ATTR, None) is not None:
            return None  # the middleware (or an earlier call) already reserved it
        if username is None:
            from django.contrib.auth import get_user_model

            username = credentials.get(get_user_model().USERNAME_FIELD)
        ip = client_ip(request)
        if not cache_backend_supported():
            logger.error(
                "Admin login refused: cache backend %r is not supported for "
                "rate limiting (ip=%s)", configured_cache_backend(), _loggable(ip),
            )
            setattr(request, BLOCKED_ATTR, True)
            raise PermissionDenied("admin login rate limit unavailable")
        try:
            reservation, reason = reserve(ip, normalise_username(username or ""))
        except Exception:
            logger.exception(
                "Admin login protection cache unavailable; refusing the admin "
                "login attempt from ip=%s", _loggable(ip),
            )
            setattr(request, BLOCKED_ATTR, True)
            raise PermissionDenied("admin login rate limit unavailable")
        if reason:
            logger.warning(
                "Admin login blocked by rate limit (%s limit) before authentication: ip=%s",
                reason, _loggable(ip),
            )
            setattr(request, BLOCKED_ATTR, True)
            raise PermissionDenied("admin login rate limit reached")
        setattr(request, RESERVATION_ATTR, reservation)
        return None


    async def aauthenticate(self, request, username=None, **credentials):
        """Asynchronous twin of ``authenticate``: same rules, same outcome.

        Django's ``aauthenticate()`` handles ``PermissionDenied`` exactly like
        the sync version (it stops, no later backend runs). The reservation uses
        blocking cache calls, so it runs in a worker thread instead of on the
        event loop. This returns ``None`` or raises ``PermissionDenied``; it must
        never fall through to ``ModelBackend.aauthenticate`` (which would verify
        the password itself) and never authenticate anyone.
        """
        return await sync_to_async(self.authenticate)(request, username=username, **credentials)


def validate_authentication_backends():
    """Startup check: the reservation backend must be listed once, and first.

    A backend listed before it could verify credentials without a reservation.
    The list is rejected, never silently corrected.
    """
    backends = settings.AUTHENTICATION_BACKENDS
    if isinstance(backends, str):
        backends = [backends]
    backends = list(backends)
    found = [i for i, b in enumerate(backends) if b == BACKEND_PATH]
    problem = None
    if not found:
        problem = f"{BACKEND_PATH!r} is missing from AUTHENTICATION_BACKENDS, so a custom admin login form could be tried without limit"
    elif len(found) > 1:
        problem = f"{BACKEND_PATH!r} is listed {len(found)} times in AUTHENTICATION_BACKENDS; it must appear exactly once"
    elif found[0] != 0:
        problem = (
            f"{BACKEND_PATH!r} must be the first entry of AUTHENTICATION_BACKENDS "
            "(before ModelBackend and any other backend); a backend listed before "
            "it could check credentials before the attempt is reserved"
        )
    if problem:
        raise ImproperlyConfigured(
            f"Invalid AUTHENTICATION_BACKENDS for the admin login rate limit (JAAGO-025): {problem}. "
            "Fix the AUTHENTICATION_BACKENDS setting; it is not corrected automatically."
        )


# ------------------------------------------------------- signal receivers ---

def record_failed_admin_login(sender, credentials, request=None, **kwargs):
    """``user_login_failed`` receiver: log only. Counting happens *before*
    authentication (middleware or ``AdminLoginReservationBackend``), so counting
    here as well would double-count."""
    if request is None:
        return
    raw_username = (credentials or {}).get("username", "")
    # Never log anything but the username and IP (no password/credentials).
    logger.warning(
        "Failed login: username=%r ip=%s path=%s",
        _loggable(raw_username), _loggable(client_ip(request)),
        _loggable(request.path_info),
    )


def release_on_successful_admin_login(sender, request=None, user=None, **kwargs):
    """``user_logged_in`` receiver: a success gives its reserved slot back."""
    reservation = getattr(request, RESERVATION_ATTR, None)
    if reservation is not None:
        release(reservation)
