"""
Helpers for turning a specific unique-constraint ``IntegrityError`` into a
controlled answer (JAAGO-020).

A "check, then insert" sequence is racy: two requests can both pass the check,
and the database's unique constraint then rejects the second insert. The
constraint is correct and stays; this helper only lets a view recognise
*which* constraint fired, so that only the expected duplicate is reported as
a 4xx and every other database error is still raised.
"""


def violated_constraint(exc):
    """
    Return what the database reports as the violated constraint, or None.

    PostgreSQL (psycopg) exposes the constraint name. SQLite only gives a
    message such as ``UNIQUE constraint failed: table.column``; that message is
    returned in that case.
    """
    diag = getattr(getattr(exc, "__cause__", None), "diag", None)
    name = getattr(diag, "constraint_name", None)
    if name:
        return name

    message = str(exc)
    if message.startswith("UNIQUE constraint failed"):
        return message

    return None


def is_unique_violation_of(exc, *prefixes):
    """
    True only if ``exc`` is a unique violation of a constraint whose name
    starts with one of ``prefixes`` (PostgreSQL), or whose SQLite message
    mentions one of them as ``table.column``.

    Prefixes are used because Django names automatic unique constraints
    ``<table>_<column>_key`` or ``<table>_<column>_<hash>_uniq``.
    """
    found = violated_constraint(exc)
    if not found:
        return False

    if found.startswith("UNIQUE constraint failed"):
        # e.g. "UNIQUE constraint failed: auth_user.username"
        columns = [part.strip() for part in found.split(":", 1)[1].split(",")]
        return any(
            column.replace(".", "_").startswith(prefix)
            for column in columns
            for prefix in prefixes
        )

    return any(found.startswith(prefix) for prefix in prefixes)
