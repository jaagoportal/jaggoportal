import { useEffect, useMemo, useState } from "react";
import { Badge, PageHead } from "./Admin2Layout";
import MonthCalendar, { toISODate } from "./MonthCalendar";
import { TreePalm } from "lucide-react";
import { EmptyState } from "./ui";
import API from "../services/api";

const STATUS_MARK = {
  HOLIDAY: { tone: "red", label: "Holiday" },
  PLAYING_DAY: { tone: "gold", label: "Playing day" },
  REGULAR_CLASS: { tone: "green", label: "Regular class" },
};

export default function Admin2Holidays() {
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState("");

  const [savingId, setSavingId] = useState(null);
  const [statuses, setStatuses] = useState([]);

  // Today's and tomorrow's day status, shown on the calendar next to holidays.
  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      API.get("/admin2/daily-status/"),
      API.get("/admin2/daily-status/", { params: { scope: "tomorrow" } }),
    ]).then((results) => {
      if (cancelled) return;
      setStatuses(results.filter((r) => r.status === "fulfilled" && r.value.data?.status).map((r) => r.value.data));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const marks = useMemo(() => {
    const result = {};
    for (const entry of statuses) {
      const mark = STATUS_MARK[entry.status];
      if (mark) result[String(entry.date)] = mark;
    }
    for (const h of holidays) {
      result[String(h.date)] = h.is_active
        ? { tone: "red", label: `Holiday: ${h.name}` }
        : { tone: "muted", label: `${h.name} (inactive)` };
    }
    return result;
  }, [holidays, statuses]);

  const selectedHoliday = holidays.find((h) => String(h.date) === date);

  const todayStart = new Date(`${toISODate(new Date())}T00:00:00`);
  const sorted = [...holidays].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const upcoming = sorted.filter((h) => new Date(`${h.date}T00:00:00`) >= todayStart);
  const past = sorted.filter((h) => new Date(`${h.date}T00:00:00`) < todayStart).reverse();

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await API.get("/admin2/holidays/");
      setHolidays(response.data.holidays || []);
    } catch (err) {
      setError(err?.response?.data?.detail || "Unable to load holidays.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const createHoliday = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!date || !name.trim()) {
      setFormError("Date and name are both required.");
      return;
    }
    setCreating(true);
    try {
      const response = await API.post("/admin2/holidays/", { date, name: name.trim() });
      setHolidays((prev) => [response.data.holiday, ...prev]);
      setDate("");
      setName("");
    } catch (err) {
      const data = err?.response?.data;
      setFormError(data?.date?.[0] || data?.name?.[0] || data?.detail || "Unable to create this holiday.");
    } finally {
      setCreating(false);
    }
  };

  const toggleActive = async (holiday) => {
    setSavingId(holiday.id);
    try {
      const response = await API.patch(`/admin2/holidays/${holiday.id}/`, { is_active: !holiday.is_active });
      setHolidays((prev) => prev.map((h) => (h.id === holiday.id ? response.data.holiday : h)));
    } catch (err) {
      setError(err?.response?.data?.detail || "Unable to update this holiday.");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <>
      <PageHead title="Holidays" subtitle="Plan school holidays on the month calendar" />

      <section className="hol-grid">
        <div className="a2-panel hol-calendar">
          <MonthCalendar
            marks={marks}
            selected={date}
            onSelect={(iso) => setDate(iso)}
            legend={[
              { tone: "red", label: "Holiday" },
              { tone: "gold", label: "Playing day" },
              { tone: "green", label: "Regular class" },
              { tone: "muted", label: "Inactive holiday" },
            ]}
          />
        </div>

        <div className="a2-panel hol-form">
          <h3 style={{ marginTop: 0 }}>Add a holiday</h3>
          <p className="hol-help">Pick a day on the calendar or type a date, then give the holiday a name.</p>
          <form className="hol-fields" onSubmit={createHoliday}>
            <div className="a2-field">
              <label htmlFor="holiday-date">Date</label>
              <input id="holiday-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="a2-field">
              <label htmlFor="holiday-name">Name</label>
              <input id="holiday-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Durga Puja" />
            </div>
            {selectedHoliday && (
              <p className="a2-note">
                {selectedHoliday.date} is already saved as {selectedHoliday.name}
                {selectedHoliday.is_active ? "." : " (inactive). You can activate it from the list below."}
              </p>
            )}
            {formError && <p className="a2-note">{formError}</p>}
            <button className="a2-button" type="submit" disabled={creating}>
              {creating ? "Adding…" : "Add holiday"}
            </button>
          </form>
        </div>
      </section>

      <section className="a2-panel hol-lists" style={{ marginTop: 16 }}>
        {loading && <p>Loading…</p>}
        {error && <p className="a2-note">{error}</p>}
        {!loading && !error && holidays.length === 0 && (
          <EmptyState
            icon={TreePalm}
            title="No holidays planned yet"
            text="Pick a day on the calendar above and give it a name to add one."
          />
        )}
        {!loading && !error && holidays.length > 0 && (
          <div className="hol-columns">
            {[
              ["Upcoming", upcoming],
              ["Past", past],
            ].map(([heading, list]) => (
              <div key={heading}>
                <h3>
                  {heading} <span className="hol-count">{list.length}</span>
                </h3>
                {list.length === 0 ? (
                  <p className="hol-none">Nothing here.</p>
                ) : (
                  <ul className="hol-list">
                    {list.map((h) => {
                      const d = new Date(`${h.date}T00:00:00`);
                      const days = Math.round((d - todayStart) / 86400000);
                      return (
                        <li key={h.id} className={h.is_active ? "" : "is-inactive"}>
                          <span className="hol-date" aria-hidden="true">
                            <span>{d.toLocaleDateString("en-GB", { month: "short" })}</span>
                            <strong>{d.getDate()}</strong>
                          </span>
                          <span className="hol-info">
                            <strong>{h.name}</strong>
                            <small>
                              {d.toLocaleDateString("en-GB", { weekday: "long", year: "numeric" })}
                              {days === 0 ? " · today" : days > 0 ? ` · in ${days} day${days === 1 ? "" : "s"}` : ""}
                              {h.created_by_username ? ` · added by ${h.created_by_username}` : ""}
                            </small>
                          </span>
                          <Badge tone={h.is_active ? "green" : "red"}>{h.is_active ? "Active" : "Inactive"}</Badge>
                          <button
                            className="a2-button small secondary"
                            type="button"
                            disabled={savingId === h.id}
                            onClick={() => toggleActive(h)}
                          >
                            {h.is_active ? "Deactivate" : "Activate"}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
