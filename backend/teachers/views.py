from django.contrib.auth import authenticate
from django.contrib.auth.models import User

from django.db import IntegrityError

from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from config.throttling import FailClosedScopedRateThrottle
from rest_framework.views import APIView

from rest_framework_simplejwt.tokens import AccessToken

from accounts.utils import ensure_teacher_volunteer_profile
from config.integrity import is_unique_violation_of
from admin2.models import VolunteerAccountStatus

from .models import Teacher
from .serializers import TeacherRegistrationSerializer


# ============================================================
# VOLUNTEER REGISTRATION
# ============================================================

class TeacherRegistrationView(generics.CreateAPIView):

    queryset = Teacher.objects.all()

    serializer_class = TeacherRegistrationSerializer

    # Volunteer registration is public.
    permission_classes = [
        AllowAny
    ]
    # Rate limit for public auth endpoints (JAAGO-003).
    throttle_classes = [FailClosedScopedRateThrottle]
    throttle_scope = "registration"

    def perform_create(self, serializer):
        # JAAGO-020: two requests with the same e-mail can both pass the
        # serializer's "email is free" check. The database's unique constraint
        # rejects the second one; answer that with the same 400 the check
        # gives instead of a 500. serializer.save() runs in its own atomic
        # block, which is already rolled back when the error reaches here.
        # Any other database error is raised unchanged.
        try:
            serializer.save()
        except IntegrityError as exc:
            if is_unique_violation_of(
                exc,
                "teachers_teacher_email",
            ):
                raise ValidationError({
                    "email": [
                        "A teacher with this email already exists."
                    ]
                })

            if is_unique_violation_of(
                exc,
                "auth_user_username",
            ):
                raise ValidationError({
                    "email": [
                        "An account with this email already exists."
                    ]
                })

            raise


# ============================================================
# VOLUNTEER LOGIN
# ============================================================

class TeacherLoginView(APIView):

    # Login is public because the volunteer does not
    # have a JWT before logging in.
    permission_classes = [
        AllowAny
    ]
    # Rate limit for public auth endpoints (JAAGO-003).
    throttle_classes = [FailClosedScopedRateThrottle]
    throttle_scope = "login"

    @staticmethod
    def _removed_response():
        # Unchanged payload; the frontend uses ``access_request_allowed``.
        return Response(
            {
                "error": (
                    "Your volunteer account has "
                    "been removed by Admin 2."
                ),

                "code":
                    "VOLUNTEER_REMOVED",

                "access_request_allowed":
                    True,

                "message": (
                    "You must request permission "
                    "from Admin 2 before you can "
                    "access your volunteer dashboard."
                ),
            },
            status=status.HTTP_403_FORBIDDEN
        )

    def post(self, request):

        # ----------------------------------------------------
        # GET LOGIN DATA
        # ----------------------------------------------------

        # A JSON body that is not an object (list, string, number, null)
        # has no .get(); answer 400 instead of failing with a 500.
        if not hasattr(request.data, "get"):

            return Response(
                {
                    "error":
                        "Invalid request body."
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        user_id = request.data.get(
            "user_id",
            ""
        )

        password = request.data.get(
            "password",
            ""
        )

        if not isinstance(user_id, str):
            user_id = str(user_id)

        user_id = user_id.strip()

        if not user_id:

            return Response(
                {
                    "error":
                        "Teacher User ID is required."
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        # PostgreSQL cannot store or compare NUL characters in text, so the
        # lookup below would raise and answer 500. No valid ID contains one.
        if "\x00" in user_id:

            return Response(
                {
                    "error":
                        "Invalid Teacher User ID."
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        if not password:

            return Response(
                {
                    "error":
                        "Password is required."
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        # The password must be text. This is checked before the user ID is
        # looked up, so the answer is the same for known and unknown IDs, and
        # before any hashing (set_password / check_password raise TypeError on
        # dicts, lists and numbers, which would be a 500).
        if not isinstance(password, str):

            return Response(
                {
                    "error":
                        "Password must be text."
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        # ----------------------------------------------------
        # FIND VOLUNTEER
        # ----------------------------------------------------

        try:

            teacher = Teacher.objects.select_related(
                "auth_user",
                "course",
                "subject",
            ).get(
                user_id=user_id
            )

        except Teacher.DoesNotExist:

            # JAAGO-016: do the same password-hashing work as for a real
            # account so response time does not reveal that the ID is unknown.
            User().set_password(password)

            return Response(
                {
                    "error":
                        "Invalid Teacher User ID or password."
                },
                status=status.HTTP_401_UNAUTHORIZED
            )

        # ----------------------------------------------------
        # CHECK THE PASSWORD BEFORE REVEALING ANY ACCOUNT STATE
        # ----------------------------------------------------
        #
        # JAAGO-016: a wrong password must get the same generic 401
        # whether the volunteer is active, inactive, removed or does not
        # exist. "Removed" / "inactive" are only reported to someone who
        # proved they know the password, so the frontend's
        # "Request Access" flow keeps working for the real volunteer.
        #
        # ----------------------------------------------------

        account_status = (
            VolunteerAccountStatus.objects
            .filter(
                volunteer=teacher
            )
            .first()
        )

        removed = bool(
            account_status
            and account_status.status == "REMOVED"
        )

        invalid_login_response = Response(
            {
                "error":
                    "Invalid Teacher User ID or password."
            },
            status=status.HTTP_401_UNAUTHORIZED
        )

        # ----------------------------------------------------
        # EXISTING LEGACY VOLUNTEER
        # ----------------------------------------------------
        #
        # This supports volunteers that were created before
        # the Django User authentication account was linked.
        #
        # ----------------------------------------------------

        if teacher.auth_user is None:

            from django.contrib.auth.hashers import (
                check_password
            )

            if not check_password(
                password,
                teacher.password
            ):

                return invalid_login_response

            # Removed by Admin 2: report it (password is proven)
            # and do not create a login account.
            if removed:

                return self._removed_response()

            # ------------------------------------------------
            # CREATE DJANGO AUTH USER
            # ------------------------------------------------

            try:

                auth_user = User.objects.create_user(
                    username=teacher.email,
                    email=teacher.email,
                    password=password,
                    first_name=teacher.name,
                )

            except Exception:

                return Response(
                    {
                        "error": (
                            "Unable to create the "
                            "authentication account."
                        )
                    },
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR
                )

            teacher.auth_user = auth_user

            teacher.save(
                update_fields=[
                    "auth_user"
                ]
            )

        # ----------------------------------------------------
        # NORMAL VOLUNTEER LOGIN
        # ----------------------------------------------------

        else:

            auth_user = teacher.auth_user

            # ------------------------------------------------
            # REMOVED OR INACTIVE ACCOUNT
            # ------------------------------------------------
            #
            # authenticate() refuses inactive users even with the
            # right password, so the password is checked directly
            # here (one hash, as in the normal path). Only after it
            # is correct is the account state reported.
            #
            # ------------------------------------------------

            if removed or not auth_user.is_active:

                if not auth_user.check_password(
                    password
                ):

                    return invalid_login_response

                if removed:

                    return self._removed_response()

                return Response(
                    {
                        "error":
                            "This teacher account is inactive."
                    },
                    status=status.HTTP_403_FORBIDDEN
                )

            # ------------------------------------------------
            # CHECK PASSWORD
            # ------------------------------------------------

            authenticated_user = authenticate(
                username=auth_user.username,
                password=password
            )

            if authenticated_user is None:

                return invalid_login_response

            # Use the authenticated user object.
            auth_user = authenticated_user

        # ----------------------------------------------------
        # ENSURE VOLUNTEER ROLE
        # ----------------------------------------------------
        #
        # Teacher and Volunteer are one role in Jaago Portal:
        #
        # TEACHER_VOLUNTEER
        #
        # ----------------------------------------------------

        profile = ensure_teacher_volunteer_profile(
            auth_user
        )

        # ----------------------------------------------------
        # GENERATE JWT
        # ----------------------------------------------------

        # Access token only; there is no refresh endpoint (JAAGO-018).
        access_token = AccessToken.for_user(
            auth_user
        )

        # ----------------------------------------------------
        # LOGIN SUCCESS RESPONSE
        # ----------------------------------------------------

        return Response(
            {
                "message":
                    "Login successful.",

                "user_id":
                    teacher.user_id,

                "name":
                    teacher.name,

                "email":
                    teacher.email,

                "course":
                    teacher.course.name,

                "subject":
                    teacher.subject.name,

                "role":
                    profile.role,

                "access":
                    str(
                        access_token
                    ),

            },
            status=status.HTTP_200_OK
        )