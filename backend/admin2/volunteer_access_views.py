from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from config.throttling import FailClosedScopedRateThrottle
from rest_framework.views import APIView

from teachers.models import Teacher

from .models import (
    VolunteerAccessRequest,
    VolunteerAccountStatus,
)


# Shown by the frontend as-is (it displays response.data.message).
GENERIC_ACCESS_REQUEST_MESSAGE = (
    "If this ID belongs to a removed volunteer account, your access "
    "request has been sent to Admin 2."
)


class VolunteerRequestAccessView(APIView):
    permission_classes = [
        AllowAny
    ]
    # Rate limit for public auth endpoints (JAAGO-003).
    throttle_classes = [FailClosedScopedRateThrottle]
    throttle_scope = "access_request"

    def post(self, request):
        user_id = str(
            request.data.get(
                "user_id",
                ""
            )
        ).strip()

        message = str(
            request.data.get(
                "message",
                ""
            )
        ).strip()

        if not user_id:
            return Response(
                {
                    "detail":
                        "Volunteer ID is required."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        # JAAGO-023: this endpoint is public, so it must answer every
        # well-formed request the same way. Different status codes or
        # texts for "unknown ID", "account not removed", "request already
        # pending" and "request created" would let anyone discover which
        # volunteer IDs exist and which accounts were removed. The request
        # is recorded only for a removed volunteer without a pending one;
        # the caller cannot tell whether that happened.
        teacher = Teacher.objects.filter(
            user_id=user_id
        ).first()

        account_status = (
            VolunteerAccountStatus.objects
            .filter(volunteer=teacher)
            .first()
            if teacher
            else None
        )

        if account_status and account_status.status == "REMOVED":
            already_pending = (
                VolunteerAccessRequest.objects
                .filter(
                    volunteer=teacher,
                    status="PENDING",
                )
                .exists()
            )

            if not already_pending:
                VolunteerAccessRequest.objects.create(
                    volunteer=teacher,
                    message=message,
                )

        return Response(
            {
                "message": GENERIC_ACCESS_REQUEST_MESSAGE,
            },
            status=status.HTTP_202_ACCEPTED,
        )
