"""
Single source of truth for Jaago class naming.

Jaago teaches LKG and Classes 1-10. Each class is taught as its own
group, so a volunteer assigned to a class only sees students of that
exact class:

    LKG        -> group "A"   ("Class A (LKG)")
    1 ... 10   -> group "1" ... "10"  ("Class 1" ... "Class 10")

UKG is no longer offered for new registrations. Existing UKG records
are kept and folded into Class A.
"""

CLASS_A = "A"

CLASS_NUMBERS = [str(number) for number in range(1, 11)]

# Values a student can register with (stored in Student.student_class).
REGISTRATION_CLASS_CHOICES = [("LKG", "Class A (LKG)")] + [
    (number, f"Class {number}") for number in CLASS_NUMBERS
]

LEGACY_CLASS_CHOICES = [("UKG", "UKG (legacy, Class A)")]

STUDENT_CLASS_CHOICES = REGISTRATION_CLASS_CHOICES + LEGACY_CLASS_CHOICES

# Teaching groups (Student.group and VolunteerAssignment.assigned_class).
GROUP_CHOICES = [(CLASS_A, "Class A (LKG)")] + [
    (number, f"Class {number}") for number in CLASS_NUMBERS
]


def group_for_class(student_class):
    """Return the teaching group code for a stored student class."""
    if student_class in ("LKG", "UKG"):
        return CLASS_A

    if student_class in CLASS_NUMBERS:
        return student_class

    return None
