import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import "./MonthCalendar.css";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const pad = (n) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" in local time (never shifted by the UTC offset). */
export const toISODate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/**
 * Month grid (28–31 days, Monday first).
 * - `marks`: { "YYYY-MM-DD": { tone: "red" | "gold" | "green" | "violet" | "muted", label } }
 * - `selected`, `onSelect(iso)`: optional click-to-pick behaviour.
 * - `legend`: [{ tone, label }] shown under the grid.
 */
export default function MonthCalendar({ marks = {}, selected, onSelect, legend = [], initialMonth }) {
  const today = toISODate(new Date());
  const [cursor, setCursor] = useState(() => {
    const base = initialMonth ? new Date(`${initialMonth}T00:00:00`) : new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const cells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leading = (new Date(year, month, 1).getDay() + 6) % 7; // Monday = 0
    const list = Array.from({ length: leading }, () => null);
    for (let day = 1; day <= daysInMonth; day += 1) list.push(new Date(year, month, day));
    while (list.length % 7) list.push(null);
    return list;
  }, [cursor]);

  const title = cursor.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const shift = (delta) => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + delta, 1));

  return (
    <div className="mc">
      <div className="mc-head">
        <button type="button" className="mc-nav" onClick={() => shift(-1)} aria-label="Previous month">
          <ChevronLeft size={18} />
        </button>
        <strong aria-live="polite">{title}</strong>
        <button type="button" className="mc-nav" onClick={() => shift(1)} aria-label="Next month">
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="mc-grid" role="grid" aria-label={title}>
        {WEEKDAYS.map((day) => (
          <span key={day} className="mc-weekday" role="columnheader">
            {day}
          </span>
        ))}
        {cells.map((date, index) => {
          if (!date) return <span key={`empty-${index}`} className="mc-cell mc-empty" />;
          const iso = toISODate(date);
          const mark = marks[iso];
          const classes = [
            "mc-cell",
            date.getDay() === 0 ? "mc-sunday" : "",
            iso === today ? "mc-today" : "",
            iso === selected ? "mc-selected" : "",
            mark ? `mc-${mark.tone}` : "",
          ]
            .filter(Boolean)
            .join(" ");
          const label = `${date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}${mark ? `, ${mark.label}` : ""}`;
          const content = (
            <>
              <span className="mc-day">{date.getDate()}</span>
              {mark && <span className="mc-dot" />}
            </>
          );
          return onSelect ? (
            <button key={iso} type="button" className={classes} onClick={() => onSelect(iso)} title={mark?.label} aria-label={label}>
              {content}
            </button>
          ) : (
            <span key={iso} className={classes} title={mark?.label} aria-label={label} role="gridcell">
              {content}
            </span>
          );
        })}
      </div>

      {legend.length > 0 && (
        <div className="mc-legend">
          {legend.map((item) => (
            <span key={item.label}>
              <i className={`mc-${item.tone}`} /> {item.label}
            </span>
          ))}
          <span>
            <i className="mc-today-key" /> Today
          </span>
        </div>
      )}
    </div>
  );
}
