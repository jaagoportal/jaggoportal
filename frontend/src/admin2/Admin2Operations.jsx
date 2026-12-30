import { useEffect, useState } from "react";
import { Badge, PageHead } from "./Admin2Layout";
import API, { getMediaUrl } from "../services/api";
import { ClipboardList, FileSpreadsheet, ImageDown, KeyRound, Printer, ShieldCheck, TriangleAlert } from "lucide-react";
import { CLASS_GROUPS } from "../lib/classes";
import { EmptyState, PersonCell } from "./ui";

export function Admin2Caution() {
  const [cautions, setCautions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await API.get("/admin2/cautions/");
        if (!cancelled) setCautions(response.data.cautions || []);
      } catch (err) {
        if (!cancelled) setError(err?.response?.data?.detail || "Unable to load cautions.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return (
    <>
      <PageHead title="Cautions" subtitle="Volunteers who missed assigned classes in a row">
        <span className="ppl-stat"><strong>{cautions.length}</strong> active</span>
      </PageHead>
      <p className="al-rule">
        <TriangleAlert size={16} aria-hidden="true" />
        Only <b>assigned</b> absences count. Three in a row raises a caution; special-added and playing-day absences are ignored.
      </p>
      <section className="a2-panel">
        {loading && <p>Loading…</p>}
        {error && <p className="a2-note">{error}</p>}
        {!loading && !error && cautions.length === 0 && (
          <EmptyState icon={ShieldCheck} title="No active cautions" text="Every assigned volunteer has been turning up." />
        )}
        {!loading && !error && cautions.length > 0 && (
          <ul className="al-list">
            {cautions.map((c) => (
              <li key={c.id} className={c.absence_streak >= 3 ? "is-high" : ""}>
                <PersonCell name={c.volunteer_name} sub={`${c.volunteer_user_id}${c.volunteer_subject ? ` · ${c.volunteer_subject}` : ""}`} />
                <span className="al-streak" aria-label={`${c.absence_streak} absences in a row`}>
                  {[1, 2, 3].map((n) => (
                    <i key={n} className={n <= c.absence_streak ? "on" : ""} />
                  ))}
                  <b>{c.absence_streak} in a row</b>
                </span>
                <span className="al-meta">
                  <small>Since</small>
                  {c.caution_date || "—"}
                </span>
                <span className="al-note">{c.note || "No note"}</span>
                <Badge tone={c.absence_streak >= 3 ? "red" : "gold"}>{c.status}</Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export function Admin2AccessRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await API.get("/admin2/access-requests/");
      setRequests(response.data.requests || []);
    } catch (err) {
      setError(err?.response?.data?.detail || "Unable to load access requests.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const decide = async (id, decision) => {
    setBusyId(id);
    try {
      await API.post(`/admin2/access-requests/${id}/decide/`, { decision });
      setRequests((items) => items.filter((item) => item.id !== id));
    } catch (err) {
      setError(err?.response?.data?.detail || "Unable to record this decision.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <PageHead title="Access requests" subtitle="Removed volunteers asking to come back">
        <span className="ppl-stat"><strong>{requests.length}</strong> waiting</span>
      </PageHead>
      <section className="a2-panel">
        {loading && <p>Loading…</p>}
        {error && <p className="a2-note">{error}</p>}
        {!loading && !error && requests.length === 0 && (
          <EmptyState icon={KeyRound} title="No requests waiting" text="When a removed volunteer asks for access, it appears here." tone="violet" />
        )}
        {!loading && !error && requests.length > 0 && (
          <ul className="al-cards">
            {requests.map((r) => (
              <li key={r.id}>
                <div className="al-card-top">
                  <PersonCell name={r.volunteer_name} sub={`${r.volunteer_user_id}${r.volunteer_subject ? ` · ${r.volunteer_subject}` : ""}`} />
                  <small>{r.requested_at ? `Asked on ${String(r.requested_at).slice(0, 10)}` : ""}</small>
                </div>
                <blockquote>{r.message || "No message was added."}</blockquote>
                <div className="al-card-actions">
                  <button className="a2-button small danger" disabled={busyId === r.id} onClick={() => decide(r.id, "DENIED")}>Deny</button>
                  <button className="a2-button small" disabled={busyId === r.id} onClick={() => decide(r.id, "APPROVED")}>Approve access</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export function Admin2Assignments() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryingId, setRetryingId] = useState(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await API.get("/admin2/assignments/history/");
      setRows(response.data.assignments || []);
    } catch (err) {
      setError(err?.response?.data?.detail || "Unable to load assignment history.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const retry = async (id) => {
    setRetryingId(id);
    setError("");

    try {
        const response = await API.post(
            `/admin2/assignments/${id}/retry-email/`
        );

        console.log("RETRY EMAIL RESPONSE:", response.data);

        const updatedAssignment = response.data?.assignment;

        if (updatedAssignment) {
            setRows((items) =>
                items.map((item) =>
                    item.id === id ? updatedAssignment : item
                )
            );
        } else {
            await load();
        }

    } catch (err) {
        console.error("========== EMAIL RETRY FAILED ==========");
        console.error("HTTP STATUS:", err.response?.status);
        console.error("BACKEND RESPONSE:", err.response?.data);
        console.error("ERROR MESSAGE:", err.message);
        console.error("========================================");

        const backendError =
            err.response?.data?.error ||
            err.response?.data?.detail ||
            "Unable to retry this email.";

        setError(backendError);

        alert(backendError);

        await load();

    } finally {
        setRetryingId(null);
    }
};

  return (
    <>
      <PageHead title="Assignment History" subtitle="Everything Admin 2 has assigned — volunteer instructions, email delivery and work sessions" />
      <section className="a2-panel">
        {loading && <p>Loading…</p>}
        {error && <p className="a2-note">{error}</p>}
        {!loading && (
          <div className="a2-table-wrap">
            <table className="a2-table">
              <thead><tr><th>Date</th><th>Volunteer</th><th>Class</th><th>Subject</th><th>Task</th><th>Instruction</th><th>Email Status</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.assignment_date}</td>
                    <td>{r.volunteer_name}</td>
                    <td>{r.assigned_class_display}</td>
                    <td>{r.volunteer_subject}</td>
                    <td>{r.task_display}</td>
                    <td>
                      {r.instruction}
                      {r.attachment && (
                        <>
                          {" "}
                          <a href={getMediaUrl(r.attachment)} target="_blank" rel="noreferrer">📎 module</a>
                        </>
                      )}
                      {r.homework_attachment && (
                        <>
                          {" "}
                          <a href={getMediaUrl(r.homework_attachment)} target="_blank" rel="noreferrer">📎 homework</a>
                        </>
                      )}
                    </td>
                    <td>
                      <Badge tone={r.email_status === "SENT" ? "green" : r.email_status === "FAILED" ? "red" : ""}>{r.email_status}</Badge>
                      {r.email_status === "FAILED" && (
                        <button className="a2-button small danger" style={{ marginTop: 7 }} disabled={retryingId === r.id} onClick={() => retry(r.id)}>
                          {retryingId === r.id ? "Retrying…" : "Retry Email"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && rows.length === 0 && <p className="a2-empty">No assignments yet.</p>}
      </section>
    </>
  );
}

export function Admin2DailyPNG() {
  const [todayRows, setTodayRows] = useState([]);
  const [todayInfo, setTodayInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await API.get("/admin2/assignments/today/");
        if (!cancelled) {
          setTodayRows(response.data.assignments || []);
          setTodayInfo(response.data);
        }
      } catch (err) {
        if (!cancelled) setError(err?.response?.data?.detail || "Unable to load today's assignments.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const downloadBlob = async (kind, path, filename) => {
    setDownloading(kind);
    try {
      const response = await API.get(path, { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch {
      setError("Unable to generate the download.");
    } finally {
      setDownloading("");
    }
  };

  const dateValue = todayInfo?.date ? String(todayInfo.date) : "";
  const dateObj = dateValue ? new Date(`${dateValue}T00:00:00`) : new Date();
  const longDate = dateObj.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  // Group today's duty by class (Class A, 1-10); anything else goes under "Other".
  const byClass = Object.fromEntries(CLASS_GROUPS.map((g) => [g.value, []]));
  const other = [];
  for (const row of todayRows) {
    if (byClass[row.assigned_class]) byClass[row.assigned_class].push(row);
    else other.push(row);
  }
  const covered = CLASS_GROUPS.filter((g) => byClass[g.value].length > 0).length;
  const taskCount = (task) => todayRows.filter((r) => r.task === task).length;

  return (
    <>
      <PageHead title="Daily duty sheet" subtitle="Who is on duty in each class today. Print it, share it as an image, or export it.">
        <button className="a2-button secondary" type="button" onClick={() => window.print()}>
          <Printer size={16} aria-hidden="true" /> Print
        </button>
        <button
          className="a2-button secondary"
          type="button"
          disabled={Boolean(downloading)}
          onClick={() => downloadBlob("excel", "/admin2/assignments/export-excel/?all=true", "jaago-assignments-all.xlsx")}
        >
          <FileSpreadsheet size={16} aria-hidden="true" /> {downloading === "excel" ? "Preparing…" : "Export to Excel"}
        </button>
        <button
          className="a2-button"
          type="button"
          disabled={Boolean(downloading)}
          onClick={() => downloadBlob("png", "/admin2/assignments/export-png/", `jaago-daily-${dateValue}.png`)}
        >
          <ImageDown size={16} aria-hidden="true" /> {downloading === "png" ? "Preparing…" : "Download PNG"}
        </button>
      </PageHead>

      {error && <p className="a2-note">{error}</p>}
      {loading && <p>Loading…</p>}

      {!loading && (
        <>
          <section className="dd-summary" aria-label="Today's duty at a glance">
            <div><strong>{todayRows.length}</strong><span>Volunteers on duty</span></div>
            <div><strong>{covered}<small> / {CLASS_GROUPS.length}</small></strong><span>Classes covered</span></div>
            <div><strong>{taskCount("TEACHING")}</strong><span>Teaching</span></div>
            <div><strong>{taskCount("CHECKING")}</strong><span>Checking</span></div>
            <div><strong>{taskCount("INVIGILATOR")}</strong><span>Invigilating</span></div>
          </section>

          <article className="dd-sheet">
            <header className="dd-sheet-head">
              <img src="/brand/jaago-mark-sm.webp" alt="" width={48} height={40} />
              <div>
                <p>Jaago Teaching Portal</p>
                <h3>Daily duty sheet</h3>
              </div>
              <time dateTime={dateValue}>{longDate}</time>
            </header>

            {todayRows.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="No one is on duty today"
                text="Assignments are made a day ahead from Duty → Roster and assign."
                tone="gold"
              />
            ) : (
              <div className="dd-grid">
                {CLASS_GROUPS.map((group) => {
                  const rows = byClass[group.value];
                  return (
                    <section key={group.value} className={`dd-class ${rows.length ? "" : "is-empty"}`}>
                      <h4>
                        <span>{group.value}</span>
                        {group.label}
                      </h4>
                      {rows.length === 0 ? (
                        <p className="dd-none">No volunteer assigned</p>
                      ) : (
                        <ul>
                          {rows.map((r) => (
                            <li key={r.id}>
                              <strong>{r.volunteer_name}</strong>
                              <small>{r.volunteer_subject || "—"}</small>
                              <em className={`dd-task dd-${String(r.task || "").toLowerCase()}`}>{r.task_display}</em>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  );
                })}
                {other.length > 0 && (
                  <section className="dd-class">
                    <h4><span>?</span>Other</h4>
                    <ul>
                      {other.map((r) => (
                        <li key={r.id}>
                          <strong>{r.volunteer_name}</strong>
                          <small>{r.assigned_class_display}</small>
                          <em className="dd-task">{r.task_display}</em>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            )}

            <footer className="dd-sheet-foot">
              <span>{todayRows.length} volunteers · {covered} of {CLASS_GROUPS.length} classes covered</span>
              <span>Uddhare Daatmanatmanam</span>
            </footer>
          </article>
        </>
      )}
    </>
  );
}
