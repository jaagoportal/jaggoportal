import { Apple, BookOpen, Calculator, Clock3, Globe2, Lightbulb, PencilLine, Star } from "lucide-react";
import "./AdminBackdrop.css";

/* Calm, lightly animated background for the Admin 1 and Admin 2 portals:
   three soft colour washes that drift and a few faint school doodles.
   Fixed behind the content, transform/opacity only. */
const DOODLES = [
  { Icon: BookOpen, className: "abd-d1" },
  { Icon: PencilLine, className: "abd-d2" },
  { Icon: Star, className: "abd-d3" },
  { Icon: Apple, className: "abd-d4" },
  { Icon: Globe2, className: "abd-d5" },
  { Icon: Clock3, className: "abd-d6" },
  { Icon: Calculator, className: "abd-d7" },
  { Icon: Lightbulb, className: "abd-d8" },
];

export default function AdminBackdrop() {
  return (
    <div className="abd" aria-hidden="true">
      <span className="abd-wash abd-w1" />
      <span className="abd-wash abd-w2" />
      <span className="abd-wash abd-w3" />
      {DOODLES.map(({ Icon, className }) => (
        <Icon key={className} className={`abd-doodle ${className}`} strokeWidth={1.4} />
      ))}
    </div>
  );
}
