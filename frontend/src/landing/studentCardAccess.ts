// JAAGO-029: where the landing page's "student" card should lead.
//
// Students do not sign in. The backend only lets a signed-in volunteer, Admin 1
// or Admin 2 register one (POST /api/students/register/), so a signed-out visitor
// who opens /student/signup just fills the form to be rejected. Send them to
// sign in first; send people who may register straight to the form.

export const STUDENT_REGISTRAR_ROLES = ["TEACHER_VOLUNTEER", "ADMIN1", "ADMIN2"] as const;

export type StudentCardState = {
  signedIn?: boolean;
  role?: string | null;
};

export type StudentCardAccess = {
  to: string;
  action: string;
  description: string;
  links: { label: string; to: string }[];
};

const SIGNED_OUT: StudentCardAccess = {
  to: "/teacher/signin",
  action: "Sign in to register a student",
  description:
    "Students are registered by a signed-in volunteer or admin. Sign in first, then register the learner: pick their class, add their school, and the portal issues a roll number straight away.",
  links: [
    { label: "Admin 1 sign in", to: "/admin1/signin" },
    { label: "Admin 2 sign in", to: "/admin2/signin" },
  ],
};

const SIGNED_IN: StudentCardAccess = {
  to: "/student/signup",
  action: "Register a student",
  description:
    "Register a new learner in under a minute. Pick their class, add their school, and the portal issues a roll number straight away.",
  links: [],
};

export function studentCardAccess({
  signedIn = false,
  role = null,
}: StudentCardState = {}): StudentCardAccess {
  const mayRegister =
    signedIn &&
    typeof role === "string" &&
    (STUDENT_REGISTRAR_ROLES as readonly string[]).includes(role);
  return mayRegister ? SIGNED_IN : SIGNED_OUT;
}
