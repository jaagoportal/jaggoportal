/* Small shared pieces for the Admin 2 pages. */

const TINTS = [
  ["#e7f5e9", "#2e7d32"],
  ["#ede3fb", "#6d28d9"],
  ["#fdf3d6", "#9a6a06"],
  ["#e0f0fb", "#1f6aa5"],
  ["#fde8e4", "#a63b25"],
  ["#e6f4f1", "#21706a"],
];

function tintFor(name = "") {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[hash % TINTS.length];
}

export function initials(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return ((parts[0][0] || "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** Round initials avatar with a stable colour per name. */
export function Avatar({ name, size = 34 }) {
  const [bg, fg] = tintFor(name);
  return (
    <span className="ui-avatar" style={{ width: size, height: size, background: bg, color: fg }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

/** Name cell: avatar, name and a muted second line. */
export function PersonCell({ name, sub }) {
  return (
    <span className="ui-person">
      <Avatar name={name} />
      <span>
        <strong>{name}</strong>
        {sub && <small>{sub}</small>}
      </span>
    </span>
  );
}

const WEEK = [
  ["Monday", "M"],
  ["Tuesday", "T"],
  ["Wednesday", "W"],
  ["Thursday", "T"],
  ["Friday", "F"],
  ["Saturday", "S"],
  ["Sunday", "S"],
];

/** Seven day letters; the volunteer's free days are highlighted. */
export function DayChips({ days = [] }) {
  const free = new Set(days.map((d) => String(d).toLowerCase()));
  return (
    <span className="ui-days" aria-label={days.length ? `Free on ${days.join(", ")}` : "No free days set"}>
      {WEEK.map(([full, short]) => (
        <span key={full} className={free.has(full.toLowerCase()) ? "is-on" : ""} title={full}>
          {short}
        </span>
      ))}
    </span>
  );
}

/** Friendly empty state with an icon, a title and one line of help. */
export function EmptyState({ icon: Icon, title, text, tone = "green" }) {
  return (
    <div className={`ui-empty ui-${tone}`}>
      {Icon && (
        <span className="ui-empty-icon" aria-hidden="true">
          <Icon size={24} />
        </span>
      )}
      <strong>{title}</strong>
      {text && <p>{text}</p>}
    </div>
  );
}

/** Segmented control for switching views. */
export function Segmented({ options, value, onChange, label }) {
  return (
    <div className="ui-seg" role="tablist" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          className={value === option.value ? "is-active" : ""}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.count !== undefined && <span>{option.count}</span>}
        </button>
      ))}
    </div>
  );
}
