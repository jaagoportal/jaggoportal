import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarCheck2, UsersRound } from "lucide-react";
import { Badge, PageHead } from "./Admin2Layout";
import { DayChips, EmptyState, PersonCell } from "./ui";
import API from "../services/api";

export default function Admin2Volunteers() {
  const [volunteers, setVolunteers] = useState([]);
  const [presentOnly, setPresentOnly] = useState(false);
  const [presentIds, setPresentIds] = useState(null);
  const [presentDate, setPresentDate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [presentLoading, setPresentLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await API.get("/admin2/volunteers/");
        if (!cancelled) setVolunteers(response.data.volunteers || []);
      } catch (err) {
        if (!cancelled) setError(err?.response?.data?.detail || "Unable to load volunteers.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const togglePresentOnly = async () => {
    const next = !presentOnly;
    setPresentOnly(next);
    if (next && presentIds === null) {
      setPresentLoading(true);
      try {
        const response = await API.get("/admin2/volunteers/present-today/");
        setPresentIds(new Set((response.data.volunteers || []).map((v) => v.id)));
        setPresentDate(response.data.date);
      } catch (err) {
        setError(err?.response?.data?.detail || "Unable to load today's present volunteers.");
        setPresentOnly(false);
      } finally {
        setPresentLoading(false);
      }
    }
  };

  const shown = volunteers.filter((v) => !presentOnly || (presentIds && presentIds.has(v.id)));

  const maxXp = Math.max(1, ...volunteers.map((v) => Number(v.xp) || 0));

  return (
    <>
      <PageHead title="Volunteers" subtitle="Profiles, free days, XP and account status">
        <span className="ppl-stat">
          <strong>{volunteers.length}</strong> registered
        </span>
      </PageHead>
      <section className="a2-panel ppl-panel">
        <div className="ppl-toolbar">
          <span className="ppl-legend">
            <DayChips days={["Monday"]} /> highlighted letters are free days
          </span>
          <button
            type="button"
            className={`ppl-toggle ${presentOnly ? "is-on" : ""}`}
            onClick={togglePresentOnly}
            disabled={presentLoading}
            aria-pressed={presentOnly}
          >
            <CalendarCheck2 size={16} aria-hidden="true" />
            {presentLoading ? "Loading…" : "Present today"}
          </button>
        </div>
        {presentOnly && presentDate ? (
          <p className="ppl-hint">Showing volunteers marked present on {String(presentDate)}.</p>
        ) : null}
        {loading && <p>Loading…</p>}
        {error && <p className="a2-note">{error}</p>}
        {!loading && !error && shown.length === 0 && (
          <EmptyState icon={UsersRound} title="No volunteers match" text="Turn off the present-today filter to see everyone." />
        )}
        {!loading && !error && shown.length > 0 && (
          <div className="a2-table-wrap">
            <table className="a2-table">
              <thead><tr><th>Volunteer</th><th>Subject</th><th>Free days</th><th>XP</th><th>Status</th></tr></thead>
              <tbody>
                {shown.map((v) => (
                  <tr className="clickable" key={v.id}>
                    <td>
                      <Link className="ppl-person-link" to={`/admin2/volunteers/${v.id}`}>
                        <PersonCell name={v.name} sub={v.user_id} />
                      </Link>
                    </td>
                    <td>{v.subject_name}</td>
                    <td><DayChips days={v.free_days || []} /></td>
                    <td>
                      <span className="ppl-xp">
                        <strong>{v.xp}</strong>
                        <i><b style={{ width: `${Math.max(0, (Number(v.xp) || 0) / maxXp) * 100}%` }} /></i>
                      </span>
                    </td>
                    <td><Badge tone={v.status === "CAUTION" ? "gold" : v.status === "REMOVED" ? "red" : ""}>{v.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
