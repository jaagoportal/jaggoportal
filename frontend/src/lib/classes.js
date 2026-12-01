// Jaago class naming, mirrored from backend/students/classes.py.
//
// Jaago teaches LKG and Classes 1-10, and each class is its own group:
//   student_class "LKG" -> group "A"  -> "Class A (LKG)"
//   student_class "1".."10" -> group "1".."10" -> "Class 1".."Class 10"
// UKG is no longer offered; older UKG records are grouped with Class A.

const NUMBERS = Array.from({ length: 10 }, (_, i) => String(i + 1));

// Options for the student registration form (values stored as student_class).
export const REGISTRATION_CLASSES = [
  { value: "LKG", label: "Class A (LKG)" },
  ...NUMBERS.map((n) => ({ value: n, label: `Class ${n}` })),
];

// Teaching groups used by Student.group and VolunteerAssignment.assigned_class.
export const CLASS_GROUPS = [
  { value: "A", label: "Class A (LKG)" },
  ...NUMBERS.map((n) => ({ value: n, label: `Class ${n}` })),
];

const ORDER = ["LKG", "A", "UKG", ...NUMBERS];

// Human label for any stored class or group code, including legacy values.
export function classLabel(code) {
  if (code === undefined || code === null || code === "") return "—";
  const value = String(code);
  if (value === "LKG" || value === "A") return "Class A (LKG)";
  if (value === "UKG") return "UKG (Class A)";
  if (NUMBERS.includes(value)) return `Class ${value}`;
  const legacy = value.match(/^Class([A-E])$/);
  if (legacy) return `Old group ${legacy[1]}`;
  return value;
}

// Sort comparator: Class A first, then 1..10 numerically.
export function compareClasses(a, b) {
  const ia = ORDER.indexOf(String(a));
  const ib = ORDER.indexOf(String(b));
  return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
}
