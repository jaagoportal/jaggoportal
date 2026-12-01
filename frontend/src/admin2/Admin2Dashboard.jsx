import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, CalendarCheck2, ClipboardList, GraduationCap, KeyRound, TriangleAlert, UsersRound } from "lucide-react";
import { PageHead } from "./Admin2Layout";
import API from "../services/api";
import { CLASS_GROUPS } from "../lib/classes";
import SegmentRing from "./SegmentRing";
import "./Dashboard.css";

const STATUS_LABEL = {
  HOLIDAY: { text: "Holiday", tone: "red" },
  PLAYING_DAY: { text: "Playing day", tone: "gold" },
  REGULAR_CLASS: { text: "Regular class", tone: "green" },
};

/* Group a student list by teaching group (Class A = LKG/UKG, then 1-10). */
function countByClass(students) {
  const counts = Object.fromEntries(CLASS_GROUPS.map((group) => [group.value, 0]));
  for (const student of students) {
    const code = student.student_class === "LKG" || student.student_class === "UKG" ? "A" : String(student.student_class);
    if (code in counts) counts[code] += 1;
  }
  return counts;
}

export default function Admin2Dashboard() {
  const [data, setData] = useState(null);
  const [dayStatus, setDayStatus] = useState(null);
  const [students, setStudents] = useState([]);
  const [present, setPresent] = useState([]);
  const [cautions, setCautions] = useState([]);
  const [requests, setRequests] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [dashboardRes, statusRes] = await Promise.all([
          API.get("/admin2/dashboard/"),
          API.get("/admin2/daily-status/"),
        ]);
        if (cancelled) return;
        setData(dashboardRes.data);
        setDayStatus(statusRes.data);
      } catch (err) {
        if (!cancelled) setError(err?.response?.data?.detail || "Unable to load the dashboard.");
      } finally {
        if (!cancelled) setLoading(false);
      }
      // Extra detail for the charts; the dashboard still works if any of these fail.
      const extras = await Promise.allSettled([
        API.get("/admin2/students/total/"),
        API.get("/admin2/students/present-today/"),
        API.get("/admin2/cautions/"),
        API.get("/admin2/access-requests/"),
      ]);
      if (cancelled) return;
      const [all, today, caution, access] = extras;
      if (all.status === "fulfilled") setStudents(all.value.data.students || []);
      if (today.status === "fulfilled") setPresent(today.value.data.students || []);
      if (caution.status === "fulfilled") setCautions(caution.value.data.cautions || []);
      if (access.status === "fulfilled") setRequests(access.value.data.requests || []);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const registeredByClass = useMemo(() => countByClass(students), [students]);
  const presentByClass = useMemo(() => countByClass(present), [present]);
  const maxClass = Math.max(1, ...Object.values(registeredByClass));

  const totalStudents = data?.students.total_registered ?? 0;
  const presentToday = data?.students.present_today ?? 0;
  const alerts = (data?.active_cautions ?? 0) + (data?.pending_access_requests ?? 0);
  const status = STATUS_LABEL[dayStatus?.status];

  const tiles = data
    ? [
        {
          icon: GraduationCap,
          label: "Students present",
          value: presentToday,
          of: totalStudents,
          note: totalStudents ? `${Math.round((presentToday / totalStudents) * 100)}% of registered` : "No students yet",
          tone: "green",
        },
        {
          icon: UsersRound,
          label: "Volunteers registered",
          value: data.volunteers.registered,
          note: "Teaching and checking teams",
          tone: "violet",
        },
        {
          icon: ClipboardList,
          label: "Assignments today",
          value: data.assignments_today,
          note: "Classes with a volunteer on duty",
          tone: "gold",
        },
        {
          icon: Bell,
          label: "Open alerts",
          value: alerts,
          note: `${data.active_cautions} cautions, ${data.pending_access_requests} requests`,
          tone: alerts ? "red" : "green",
        },
      ]
    : [];

  return (
    <>
      {dayStatus && dayStatus.status && dayStatus.status !== "REGULAR_CLASS" && (
        <section className={`d2-banner ${status?.tone || "gold"}`} aria-label="School day status">
          <CalendarCheck2 size={22} aria-hidden="true" />
          <div>
            <strong>{status?.text || dayStatus.status} today</strong>
            <p>
              Attendance, assignments and volunteer work are paused. Students, volunteers, alerts and records can
              still be managed.
            </p>
          </div>
        </section>
      )}

      <PageHead
        title="Dashboard"
        subtitle={data ? `Today's school overview, ${String(data.date)}` : "Today's school overview"}
      >
        {status && <span className={`d2-chip ${status.tone}`}>{status.text}</span>}
        <Link className="a2-button" to="/admin2/school-day-status">
          Update day status
        </Link>
      </PageHead>

      {loading && <p>Loading…</p>}
      {error && <p className="a2-note">{error}</p>}

      {!loading && !error && (
        <>
          <section className="d2-tiles" aria-label="Today at a glance">
            {tiles.map(({ icon: Icon, label, value, of, note, tone }) => (
              <article className={`d2-tile ${tone}`} key={label}>
                <div className="d2-tile-top">
                  <span className="d2-tile-icon" aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <span className="d2-tile-label">{label}</span>
                </div>
                <strong className="d2-tile-value">
                  {value}
                  {of !== undefined && <span> / {of}</span>}
                </strong>
                {of !== undefined && (
                  <div className="d2-bar" aria-hidden="true">
                    <i style={{ width: `${of ? Math.min(100, (value / of) * 100) : 0}%` }} />
                  </div>
                )}
                <p className="d2-tile-note">{note}</p>
              </article>
            ))}
          </section>

          <section className="d2-grid">
            <article className="d2-panel">
              <div className="d2-panel-head">
                <h3>Students by class</h3>
                <div className="d2-legend">
                  <span><i className="reg" /> Registered</span>
                  <span><i className="pre" /> Present today</span>
                </div>
              </div>
              <div className="d2-classes">
                {CLASS_GROUPS.map((group) => {
                  const registered = registeredByClass[group.value] || 0;
                  const here = presentByClass[group.value] || 0;
                  return (
                    <div className="d2-class-row" key={group.value} title={`${group.label}: ${here} of ${registered} present`}>
                      <span className="d2-class-name">{group.value === "A" ? "A" : group.value}</span>
                      <span className="d2-class-track">
                        <i className="reg" style={{ width: `${(registered / maxClass) * 100}%` }} />
                        <i className="pre" style={{ width: `${(here / maxClass) * 100}%` }} />
                      </span>
                      <span className="d2-class-count">
                        {here}/{registered}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="d2-foot">Class A is LKG. Hover a row to see its numbers.</p>
            </article>

            <article className="d2-panel d2-today">
              <h3>Today&apos;s attendance</h3>
              <SegmentRing value={presentToday} total={totalStudents} label="present" size={168} />
              <dl className="d2-today-list">
                <div><dt>Present</dt><dd>{presentToday}</dd></div>
                <div><dt>Not marked present</dt><dd>{Math.max(0, totalStudents - presentToday)}</dd></div>
                <div><dt>Registered</dt><dd>{totalStudents}</dd></div>
              </dl>
            </article>

            <article className="d2-panel d2-attention">
              <div className="d2-panel-head">
                <h3>Needs attention</h3>
                <span className="d2-count">{cautions.length + requests.length}</span>
              </div>
              {cautions.length + requests.length === 0 ? (
                <div className="d2-empty">
                  <span aria-hidden="true">✓</span>
                  <p>All clear. No cautions or access requests are waiting.</p>
                </div>
              ) : (
                <ul className="d2-alerts">
                  {cautions.slice(0, 4).map((c) => (
                    <li key={`c-${c.id}`}>
                      <span className="d2-alert-icon red" aria-hidden="true"><TriangleAlert size={16} /></span>
                      <span className="d2-alert-text">
                        <strong>{c.volunteer_name}</strong>
                        <span>Missed {c.absence_streak} assigned classes in a row</span>
                      </span>
                      <Link to="/admin2/caution" className="a2-button small secondary">Review</Link>
                    </li>
                  ))}
                  {requests.slice(0, 4).map((r) => (
                    <li key={`r-${r.id}`}>
                      <span className="d2-alert-icon gold" aria-hidden="true"><KeyRound size={16} /></span>
                      <span className="d2-alert-text">
                        <strong>{r.volunteer_name}</strong>
                        <span>{r.message ? `"${r.message}"` : "Asked for access again"}</span>
                      </span>
                      <Link to="/admin2/access-requests" className="a2-button small secondary">Decide</Link>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </section>
        </>
      )}
    </>
  );
}
