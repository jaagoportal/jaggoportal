"""DRF throttling that fails closed, with a deliberate 503, when the cache is down.

DRF's ``SimpleRateThrottle`` talks to the cache directly. If the shared cache
(for example Redis) is unreachable, the raw connection error is not an
``APIException``, so DRF turns it into an unhandled HTTP 500. This module turns
that failure into a generic HTTP 503 raised from ``allow_request`` (inside
``APIView.initial``), so the protected view body never runs and no rate limit
is silently skipped.
"""

import logging

from rest_framework import status
from rest_framework.exceptions import APIException
from rest_framework.throttling import ScopedRateThrottle

from django.core.cache import cache as default_cache

logger = logging.getLogger("jaago.security.throttle")


class ThrottleCacheUnavailable(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "Service temporarily unavailable."
    default_code = "service_unavailable"


class _FailClosedCache:
    """Delegates to the default cache; any cache error becomes a 503."""

    def _call(self, method, *args, **kwargs):
        try:
            return getattr(default_cache, method)(*args, **kwargs)
        except Exception as exc:  # noqa: BLE001 - every backend raises its own types
            # Log only the exception class: connection errors can embed the URL.
            logger.error("Throttle cache unavailable (%s); failing closed.", type(exc).__name__)
            raise ThrottleCacheUnavailable() from None

    def get(self, *args, **kwargs):
        return self._call("get", *args, **kwargs)

    def set(self, *args, **kwargs):
        return self._call("set", *args, **kwargs)


class FailClosedScopedRateThrottle(ScopedRateThrottle):
    """ScopedRateThrottle that returns HTTP 503 instead of 500 on cache failure."""

    cache = _FailClosedCache()
