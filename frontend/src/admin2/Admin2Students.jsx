import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarCheck2, GraduationCap, Search } from "lucide-react";
import { PageHead } from "./Admin2Layout";
import { EmptyState, PersonCell } from "./ui";
import API from "../services/api";
import { classLabel, compareClasses } from "../lib/classes";

export default function Admin2Students() {
  const [search, setSearch] = useState("");
  const [className, setClassName] = useState("All");
  const [presentOnly, setPresentOnly] = useState(false);
  const [students, setStudents] = useState([]);
  const [presentIds, setPresentIds] = useState(null);
  const [presentDate, setPresentDate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [presentLoading, setPresentLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await API.get("/admin2/students/total/");
        if (!cancelled) setStudents(response.data.students || []);
      } catch (err) {
        if (!cancelled) setError(err?.response?.data?.detail || "Unable to load students.");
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
        const response = await API.get("/admin2/students/present-today/");
        setPresentIds(new Set((response.data.students || []).map((s) => s.id)));
        setPresentDate(response.data.date);
      } catch (err) {
        setError(err?.response?.data?.detail || "Unable to load today's present students.");
        setPresentOnly(false);
      } finally {
        setPresentLoading(false);
      }
    }
  };

  const classOptions = useMemo(
    () => Array.from(new Set(students.map((s) => s.student_class))).sort(compareClasses),
    [students],
  );

  const shown = students.filter((s) =>
    `${s.roll_no} ${s.name}`.toLowerCase().includes(search.toLowerCase())
    && (className === "All" || s.student_class === className)
    && (!presentOnly || (presentIds && presentIds.has(s.id))));

  return (
    <>
      <PageHead title="Students" subtitle="Everyone registered, from Class A (LKG) to Class 10">
        <span className="ppl-stat">
          <strong>{students.length}</strong> registered
        </span>
      </PageHead>
      <section className="a2-panel ppl-panel">
        <div className="ppl-toolbar">
          <label className="ppl-search">
            <Search size={16} aria-hidden="true" />
            <input
              aria-label="Search students"
              placeholder="Search name or roll number"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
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
        <div className="ppl-chips" role="group" aria-label="Filter by class">
          {["All", ...classOptions].map((option) => (
            <button
              key={option}
              type="button"
              className={className === option ? "is-active" : ""}
              onClick={() => setClassName(option)}
            >
              {option === "All" ? "All classes" : classLabel(option).replace(" (LKG)", "")}
            </button>
          ))}
        </div>
        {presentOnly && presentDate ? (
          <p className="ppl-hint">Showing students marked present on {String(presentDate)}.</p>
        ) : null}
        {loading && <p>Loading…</p>}
        {error && <p className="a2-note">{error}</p>}
        {!loading && !error && shown.length === 0 && (
          <EmptyState icon={GraduationCap} title="No students match" text="Try another class or clear the search." />
        )}
        {!loading && !error && shown.length > 0 && (
          <div className="a2-table-wrap">
            <table className="a2-table">
              <thead>
                <tr>
                  <th>Student</th><th>Class</th><th>School</th><th>Registered</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((s) => (
                  <tr className="clickable" key={s.id}>
                    <td>
                      <Link className="ppl-person-link" to={`/admin2/students/${s.id}`}>
                        <PersonCell name={s.name} sub={s.roll_no} />
                      </Link>
                    </td>
                    <td><span className="ppl-class">{classLabel(s.student_class)}</span></td>
                    <td>{s.school_name}</td>
                    <td>{s.created_at ? String(s.created_at).slice(0, 10) : "—"}</td>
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
