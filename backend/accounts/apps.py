from django.apps import AppConfig


class AccountsConfig(AppConfig):
    name = 'accounts'

    def ready(self):
        # JAAGO-025: admin login rate limit. Refuse to start on a cache that
        # cannot count reliably or whose MIDDLEWARE lacks the throttle, then connect the receivers. dispatch_uid
        # guarantees each receiver is connected exactly once.
        from django.contrib.auth.signals import user_logged_in, user_login_failed

        from .admin_login_protection import (
            record_failed_admin_login,
            release_on_successful_admin_login,
            validate_authentication_backends,
            validate_cache_backend,
            validate_middleware_order,
        )

        validate_cache_backend()
        validate_middleware_order()
        validate_authentication_backends()
        user_login_failed.connect(
            record_failed_admin_login,
            dispatch_uid="jaago-admin-login-failed",
        )
        user_logged_in.connect(
            release_on_successful_admin_login,
            dispatch_uid="jaago-admin-login-succeeded",
        )
