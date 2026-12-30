"""Access rules for individual student records (JAAGO-001).

- Admin 2 (and superusers) can read every student's record.
- A volunteer can read a student only when the student is in the class
  group of one of the volunteer's assignments for today.
- Everyone else (Admin 1, unknown roles) is denied.
"""
from django.utils import timezone
from rest_framework.permissions import BasePermission

from accounts.permissions import IsAdmin2, IsTeacherVolunteer


class CanViewStudentRecords(BasePermission):
    message = "You do not have permission to view this student's records."

    def has_permission(self, request, view):
        return IsAdmin2().has_permission(request, view) or IsTeacherVolunteer().has_permission(request, view)


def volunteer_can_view_student(user, student):
    """True when the volunteer has an assignment today for the student's group."""
    from admin2.models import VolunteerAssignment

    return VolunteerAssignment.objects.filter(
        volunteer__auth_user=user,
        assignment_date=timezone.localdate(),
        assigned_class=student.group,
    ).exists()


def can_view_student(request, student):
    if IsAdmin2().has_permission(request, None):
        return True
    return volunteer_can_view_student(request.user, student)
