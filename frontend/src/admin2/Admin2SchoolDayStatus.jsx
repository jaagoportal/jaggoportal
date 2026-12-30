import { useEffect, useState } from "react";
import { BookOpenCheck, Check, Mail, Minus, TreePalm, Trophy } from "lucide-react";
import { PageHead } from "./Admin2Layout";
import API from "../services/api";
import "./DayStatus.css";

// Backend (admin2.DailySchoolStatusView) keeps one status per date and lets
// Admin 2 set TOMORROW's status (?scope=tomorrow) a day ahead. Today's status
// is shown for context only.

const OPTIONS = [
  {
    value: "REGULAR_CLASS",
    title: "Regular class",
    tone: "green",
    icon: BookOpenCheck,
    summary: "A normal teaching day.",
    rules: [
      [true, "Student and volunteer attendance"],
      [true, "Teaching and checking assignments"],
      [true, "Homework and XP"],
    ],
  },
  {
    value: "PLAYING_DAY",
    title: "Playing day",
    tone: "gold",
    icon: Trophy,
    summary: "Games and activities instead of lessons.",
    rules: [
      [true, "Student attendance"],
      [false, "No class assignments or homework"],
      [true, "Every volunteer is emailed when you save"],
    ],
  },
  {
    value: "HOLIDAY",
    title: "Holiday",
    tone: "red",
    icon: TreePalm,
    summary: "School is closed for the day.",
    rules: [
      [false, "No attendance"],
      [false, "No assignments, volunteer work or homework"],
      [true, "Admin 2 can still manage records"],
    ],
  },
];

const LABEL = Object.fromEntries(OPTIONS.map((o) => [o.value, o]));

function DayCard({ heading, entry }) {
  const date = entry?.date ? new Date(`${entry.date}T00:00:00`) : null;
  const option = entry?.status ? LABEL[entry.status] : null;
  return (
    <article className={`ds-day ${option ? `ds-${option.tone}` : ""}`}>
      <div className="ds-date" aria-hidden="true">
        <span>{date ? date.toLocaleDateString("en-GB", { month: "short" }) : "—"}</span>
        <strong>{date ? date.getDate() : "?"}</strong>
      </div>
      <div>
        <p className="ds-day-heading">{heading}</p>
        <strong className="ds-day-name">
          {date ? date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) : "Loading…"}
        </strong>
        <span className="ds-day-status">{option ? option.title : "Not set yet"}</span>
      </div>
    </article>
  );
}

export default function Admin2SchoolDayStatus() {
  const [mode, setMode] = useState("REGULAR_CLASS");
  const [today, setToday] = useState(null);
  const [current, setCurrent] = useState(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [emailResult, setEmailResult] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [todayRes, tomorrowRes] = await Promise.all([
          API.get("/admin2/daily-status/"),
          API.get("/admin2/daily-status/?scope=tomorrow"),
        ]);
        if (cancelled) return;
        setToday(todayRes.data);
        setCurrent(tomorrowRes.data);
        if (tomorrowRes.data.status) setMode(tomorrowRes.data.status);
      } catch (err) {
        if (!cancelled) setError(err?.response?.data?.detail || "Unable to load the day status.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setSaved(false);
    setError("");
    setEmailResult(null);
    setSaving(true);
    try {
      const response = await API.post("/admin2/daily-status/", { status: mode, scope: "tomorrow" });
      setCurrent(response.data);
      setSaved(true);
      if (response.data.playing_day_email_result) setEmailResult(response.data.playing_day_email_result);
    } catch (err) {
      setError(err?.response?.data?.detail || "Unable to save tomorrow's status.");
    } finally {
      setSaving(false);
    }
  };

  const unchanged = current?.status === mode;

  return (
    <>
      <PageHead title="Day status" subtitle="Decide how tomorrow runs. Volunteers and Admin 1 follow this setting." />

      <section className="ds-days" aria-label="Today and tomorrow">
        <DayCard heading="Today" entry={today} />
        <span className="ds-arrow" aria-hidden="true">→</span>
        <DayCard heading="Tomorrow" entry={current} />
      </section>

      <form className="a2-panel ds-panel" onSubmit={save}>
        <div className="ds-panel-head">
          <h3>Set tomorrow&apos;s status</h3>
          {loading && <span className="ds-muted">Loading…</span>}
        </div>

        <div className="ds-options" role="radiogroup" aria-label="Tomorrow's school day status">
          {OPTIONS.map((option) => {
            const Icon = option.icon;
            const selected = mode === option.value;
            return (
              <label key={option.value} className={`ds-option ds-${option.tone} ${selected ? "is-selected" : ""}`}>
                <input
                  type="radio"
                  name="mode"
                  value={option.value}
                  checked={selected}
                  onChange={() => {
                    setMode(option.value);
                    setSaved(false);
                  }}
                />
                <span className="ds-option-top">
                  <span className="ds-option-icon" aria-hidden="true">
                    <Icon size={22} />
                  </span>
                  <span className="ds-radio" aria-hidden="true" />
                </span>
                <strong>{option.title}</strong>
                <span className="ds-summary">{option.summary}</span>
                <ul>
                  {option.rules.map(([on, text]) => (
                    <li key={text} className={on ? "on" : "off"}>
                      {on ? <Check size={14} aria-hidden="true" /> : <Minus size={14} aria-hidden="true" />}
                      {text}
                    </li>
                  ))}
                </ul>
              </label>
            );
          })}
        </div>

        {error && <p className="a2-note">{error}</p>}

        <div className="ds-save">
          <p>
            {mode === "PLAYING_DAY" ? (
              <>
                <Mail size={15} aria-hidden="true" /> Saving a playing day emails every registered volunteer.
              </>
            ) : unchanged ? (
              "This is already tomorrow's status."
            ) : (
              `Tomorrow will be set to ${LABEL[mode].title.toLowerCase()}.`
            )}
          </p>
          <div className="ds-save-actions">
            {saved && (
              <span className="a2-success" role="status">
                Saved
              </span>
            )}
            <button className="a2-button" type="submit" disabled={saving || loading}>
              {saving ? "Saving…" : "Save tomorrow's status"}
            </button>
          </div>
        </div>
        {emailResult && (
          <p className="a2-note">
            Playing day emails: {emailResult.sent ?? emailResult.sent_count ?? "?"} sent
            {emailResult.failed ? `, ${emailResult.failed} failed` : ""}.
          </p>
        )}
      </form>
    </>
  );
}
