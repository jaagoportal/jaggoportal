import { useEffect, useState, useMemo } from "react";
import { Badge, PageHead } from "./Admin2Layout";
import API, { getMediaUrl } from "../services/api";
import "./Admin2.css";
import { AnimatedNumber, JaagoSkeleton } from "../student/MotionPrimitives";
import {
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Download,
  FileSpreadsheet,
  FileText,
  Paperclip,
  Calendar,
  Users,
  Search,
  BookOpen,
  UserCheck,
  Clock,
  Printer,
  ShieldAlert,
} from "lucide-react";

/* ============================================================
   1. ADMIN 2 CAUTION — CONSECUTIVE ASSIGNED ABSENCES
   ============================================================ */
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
    return () => {
      cancelled = true;
    };
  }, []);

  const severeCautions = cautions.filter((c) => (c.absence_streak || 0) >= 3);
  const warningCautions = cautions.filter((c) => (c.absence_streak || 0) < 3);

  return (
    <>
      <PageHead
        title="Attendance Caution Register"
        subtitle="Monitors consecutive absences on scheduled volunteer duty days"
      />

      {/* KPI Policy & Summary Strip */}
      <div className="a2-overview-kpi-grid" style={{ marginBottom: 20 }}>
        <article className="a2-card white a2-stat-card jg-card-enter" style={{ "--jg-stagger": 0 }}>
          <div className="a2-stat-header">
            <span className="a2-stat-label">Active Cautions</span>
            <div className="a2-stat-icon-wrap gold">
              <AlertTriangle className="h-4 w-4 text-amber-800" />
            </div>
          </div>
          <strong className="a2-stat-value"><AnimatedNumber value={cautions.length} /></strong>
          <span className="a2-stat-caption">Volunteers currently on watch</span>
        </article>

        <article className="a2-card white a2-stat-card jg-card-enter" style={{ "--jg-stagger": 1 }}>
          <div className="a2-stat-header">
            <span className="a2-stat-label">Action Threshold (3 Streaks)</span>
            <div className="a2-stat-icon-wrap red">
              <ShieldAlert className="h-4 w-4 text-rose-800" />
            </div>
          </div>
          <strong className={`a2-stat-value ${severeCautions.length > 0 ? "a2-red-num" : ""}`}>
            <AnimatedNumber value={severeCautions.length} />
          </strong>
          <span className="a2-stat-caption">Reached or exceeded 3 absences</span>
        </article>

        <article className="a2-card white a2-stat-card jg-card-enter" style={{ "--jg-stagger": 2 }}>
          <div className="a2-stat-header">
            <span className="a2-stat-label">Early Warning (1-2 Streaks)</span>
            <div className="a2-stat-icon-wrap green">
              <Clock className="h-4 w-4 text-emerald-800" />
            </div>
          </div>
          <strong className="a2-stat-value"><AnimatedNumber value={warningCautions.length} /></strong>
          <span className="a2-stat-caption">Developing absence patterns</span>
        </article>
      </div>

      {/* Caution Rule Explanation Box */}
      <div className="a2-caution-rule-banner" style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" style={{ marginTop: 2 }} />
          <div>
            <strong style={{ color: "#92400e", fontSize: "0.95em", display: "block", marginBottom: 2 }}>
              Institutional Caution Policy
            </strong>
            <p style={{ margin: 0, fontSize: "0.85em", color: "#78350f", lineHeight: 1.5 }}>
              Only <strong>assigned volunteer duty absences</strong> contribute toward the 3-consecutive-absence
              threshold. Special Added sessions and Playing Day activities are intentionally excluded to protect volunteer flexibility.
              Reaching 3 consecutive absences alerts Admin 2 to review faculty roster standing.
            </p>
          </div>
        </div>
      </div>

      <section className="a2-panel">
        {loading && <JaagoSkeleton variant="table" message="Loading caution register…" />}
        {error && <p className="a2-note jg-feedback-in" style={{ color: "#b3261e" }}>{error}</p>}
        {!loading && !error && (
          <div className="a2-table-wrap">
            <table className="a2-table">
              <thead>
                <tr>
                  <th>Faculty Member</th>
                  <th>Absence Streak / Threshold</th>
                  <th>Institutional Status</th>
                  <th>Recorded Caution Date</th>
                  <th>Administrative Notes</th>
                </tr>
              </thead>
              <tbody>
                {cautions.map((c, idx) => {
                  const streak = c.absence_streak || 0;
                  const isCritical = streak >= 3;

                  return (
                    <tr key={c.id} className="jg-row-enter" style={{ "--jg-stagger": Math.min(idx, 10) }}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <div className="a2-vol-avatar-small">
                            {(c.volunteer_name || "V").slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <strong style={{ color: "var(--a2-ink-strong)" }}>{c.volunteer_name}</strong>
                            <span className="a2-user-id-sub">#{c.volunteer_user_id}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <div className={`a2-streak-indicator ${isCritical ? "critical" : "warning"}`}>
                            <strong>{streak}</strong> / 3
                          </div>
                          <span style={{ fontSize: "0.8em", color: "var(--a2-muted)" }}>
                            {isCritical ? "Threshold breached" : "Consecutive days"}
                          </span>
                        </div>
                      </td>
                      <td>
                        <Badge tone={isCritical ? "red" : "gold"}>{c.status}</Badge>
                      </td>
                      <td>
                        <span style={{ fontSize: "0.9em", color: "var(--a2-ink)" }}>
                          {c.caution_date || "—"}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontSize: "0.85em", color: "var(--a2-muted)" }}>
                          {c.note || "System-generated caution event."}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {cautions.length === 0 && (
              <div className="a2-empty-state-box">
                <ShieldCheck className="h-12 w-12 text-emerald-600 mb-2" />
                <h4 style={{ margin: "0 0 6px", color: "var(--a2-ink-strong)" }}>
                  No Active Cautions Recorded
                </h4>
                <p style={{ margin: 0, color: "var(--a2-muted)", fontSize: "0.9em" }}>
                  All faculty volunteers maintain satisfactory attendance streaks with zero consecutive duty absences.
                </p>
              </div>
            )}
          </div>
        )}
      </section>
    </>
  );
}

/* ============================================================
   2. ADMIN 2 ACCESS REQUESTS — VOLUNTEER ADMISSION QUEUE
   ============================================================ */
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

  useEffect(() => {
    load();
  }, []);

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
      <PageHead
        title="Volunteer Access Requests"
        subtitle="Authorize or reject pending volunteer portal access and onboarding requests"
      />

      <section className="a2-panel">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div>
            <h3 style={{ margin: "0 0 4px", fontSize: "1.05rem", color: "var(--a2-ink-strong)" }}>
              Pending Authorization Queue
            </h3>
            <p style={{ margin: 0, fontSize: "0.85em", color: "var(--a2-muted)" }}>
              {requests.length} applicant(s) awaiting review by Admin 2.
            </p>
          </div>
        </div>

        {loading && <p>Loading access requests…</p>}
        {error && <p className="a2-note" style={{ color: "#b3261e" }}>{error}</p>}

        {!loading && !error && (
          <div className="a2-table-wrap">
            <table className="a2-table">
              <thead>
                <tr>
                  <th>Applicant Name</th>
                  <th>Submission Date</th>
                  <th>Applicant Statement / Message</th>
                  <th style={{ textAlign: "right" }}>Authorization Decision</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div className="a2-vol-avatar-small">
                          {(r.volunteer_name || "A").slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <strong style={{ color: "var(--a2-ink-strong)" }}>{r.volunteer_name}</strong>
                          <span className="a2-user-id-sub">#{r.volunteer_user_id}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span style={{ fontSize: "0.9em", color: "var(--a2-ink)" }}>
                        {r.requested_at ? String(r.requested_at).slice(0, 10) : "—"}
                      </span>
                    </td>
                    <td>
                      <div className="a2-message-quote-box">
                        "{r.message || "Requesting volunteer teaching portal access."}"
                      </div>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <div className="a2-actions" style={{ justifyContent: "flex-end" }}>
                        <button
                          type="button"
                          className="a2-button small"
                          disabled={busyId === r.id}
                          onClick={() => decide(r.id, "APPROVED")}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 inline mr-1" />
                          {busyId === r.id ? "Processing…" : "Approve"}
                        </button>
                        <button
                          type="button"
                          className="a2-button small danger"
                          disabled={busyId === r.id}
                          onClick={() => decide(r.id, "DENIED")}
                        >
                          <XCircle className="h-3.5 w-3.5 inline mr-1" />
                          Deny
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {requests.length === 0 && (
              <div className="a2-empty-state-box">
                <ShieldCheck className="h-12 w-12 text-emerald-600 mb-2" />
                <h4 style={{ margin: "0 0 6px", color: "var(--a2-ink-strong)" }}>
                  No Pending Access Requests
                </h4>
                <p style={{ margin: 0, color: "var(--a2-muted)", fontSize: "0.9em" }}>
                  All volunteer portal applications have been reviewed and decided.
                </p>
              </div>
            )}
          </div>
        )}
      </section>
    </>
  );
}

/* ============================================================
   3. ADMIN 2 ASSIGNMENT HISTORY & DISPATCH AUDIT LOG
   ============================================================ */
export function Admin2Assignments() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryingId, setRetryingId] = useState(null);

  // Filters
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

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

  useEffect(() => {
    load();
  }, []);

  const retry = async (id) => {
    setRetryingId(id);
    setError("");

    try {
      const response = await API.post(`/admin2/assignments/${id}/retry-email/`);
      const updatedAssignment = response.data?.assignment;

      if (updatedAssignment) {
        setRows((items) => items.map((item) => (item.id === id ? updatedAssignment : item)));
      } else {
        await load();
      }
    } catch (err) {
      const backendError =
        err.response?.data?.error || err.response?.data?.detail || "Unable to retry this email dispatch.";
      setError(backendError);
      alert(backendError);
      await load();
    } finally {
      setRetryingId(null);
    }
  };

  const sentCount = useMemo(() => rows.filter((r) => r.email_status === "SENT").length, [rows]);
  const failedCount = useMemo(() => rows.filter((r) => r.email_status === "FAILED").length, [rows]);
  const teachingCount = useMemo(() => rows.filter((r) => r.task === "TEACHING").length, [rows]);
  const checkingCount = useMemo(() => rows.filter((r) => r.task === "CHECKING").length, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.toLowerCase().trim();
    return rows.filter((r) => {
      const matchesSearch =
        !q ||
        (r.volunteer_name && r.volunteer_name.toLowerCase().includes(q)) ||
        (r.assigned_class_display && r.assigned_class_display.toLowerCase().includes(q)) ||
        (r.instruction && r.instruction.toLowerCase().includes(q));
      const matchesStatus = !filterStatus || r.email_status === filterStatus;
      return matchesSearch && matchesStatus;
    });
  }, [rows, search, filterStatus]);

  return (
    <>
      <PageHead
        title="Assignment & Email Dispatch History"
        subtitle="Complete record of all volunteer teaching assignments, instructions, and delivery statuses"
      />

      {/* KPI Stats Strip */}
      <div className="a2-overview-kpi-grid" style={{ marginBottom: 20 }}>
        <article className="a2-card white a2-stat-card">
          <div className="a2-stat-header">
            <span className="a2-stat-label">Total Dispatches</span>
            <div className="a2-stat-icon-wrap green">
              <FileText className="h-4 w-4 text-emerald-800" />
            </div>
          </div>
          <strong className="a2-stat-value">{rows.length}</strong>
          <span className="a2-stat-caption">Historical assignment duties</span>
        </article>

        <article className="a2-card white a2-stat-card">
          <div className="a2-stat-header">
            <span className="a2-stat-label">Delivered (Resend SENT)</span>
            <div className="a2-stat-icon-wrap green">
              <CheckCircle2 className="h-4 w-4 text-emerald-800" />
            </div>
          </div>
          <strong className="a2-stat-value text-emerald-700">{sentCount}</strong>
          <span className="a2-stat-caption">
            {rows.length > 0 ? Math.round((sentCount / rows.length) * 100) : 0}% delivery success
          </span>
        </article>

        <article className="a2-card white a2-stat-card">
          <div className="a2-stat-header">
            <span className="a2-stat-label">Delivery Retries / Failed</span>
            <div className="a2-stat-icon-wrap red">
              <XCircle className="h-4 w-4 text-rose-800" />
            </div>
          </div>
          <strong className={`a2-stat-value ${failedCount > 0 ? "a2-red-num" : ""}`}>
            {failedCount}
          </strong>
          <span className="a2-stat-caption">
            {failedCount > 0 ? "Requires re-dispatch" : "Zero delivery errors"}
          </span>
        </article>

        <article className="a2-card white a2-stat-card">
          <div className="a2-stat-header">
            <span className="a2-stat-label">Teaching vs Checking</span>
            <div className="a2-stat-icon-wrap violet">
              <BookOpen className="h-4 w-4 text-teal-800" />
            </div>
          </div>
          <strong className="a2-stat-value" style={{ fontSize: "1.25rem" }}>
            {teachingCount} / {checkingCount}
          </strong>
          <span className="a2-stat-caption">Sessions vs Homework reviews</span>
        </article>
      </div>

      {/* Filter Row */}
      <section className="a2-panel" style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div style={{ position: "relative", flex: "1 1 280px" }}>
            <input
              type="text"
              placeholder="Search by volunteer name, class group, or instructions…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: "100%", paddingLeft: 32 }}
            />
            <Search
              className="h-4 w-4"
              style={{
                position: "absolute",
                left: 10,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--a2-muted)",
              }}
            />
          </div>

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              style={{ minWidth: 160 }}
            >
              <option value="">All Email Statuses</option>
              <option value="SENT">Delivered (SENT)</option>
              <option value="FAILED">Failed Delivery (FAILED)</option>
            </select>
          </div>
        </div>
      </section>

      <section className="a2-panel">
        {loading && <p>Loading assignment dispatches…</p>}
        {error && <p className="a2-note" style={{ color: "#b3261e" }}>{error}</p>}
        {!loading && (
          <div className="a2-table-wrap">
            <table className="a2-table">
              <thead>
                <tr>
                  <th>Duty Date</th>
                  <th>Volunteer Faculty</th>
                  <th>Class Cohort</th>
                  <th>Subject</th>
                  <th>Task Role</th>
                  <th>Instruction & Attached Modules</th>
                  <th style={{ textAlign: "right" }}>Email Delivery Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.assignment_date}</strong>
                    </td>
                    <td>
                      <span style={{ fontWeight: 600, color: "var(--a2-ink-strong)" }}>
                        {r.volunteer_name}
                      </span>
                    </td>
                    <td>
                      <span className="a2-group-badge">{r.assigned_class_display}</span>
                    </td>
                    <td>
                      <span className="a2-subject-badge">{r.volunteer_subject || "General"}</span>
                    </td>
                    <td>
                      <span className={`a2-task-pill ${r.task === "CHECKING" ? "checking" : "teaching"}`}>
                        {r.task_display || r.task}
                      </span>
                    </td>
                    <td>
                      <div className="a2-instruction-cell">{r.instruction}</div>
                      {/* Attached Modules */}
                      {r.modules && r.modules.length > 0 && (
                        <div style={{ marginTop: 4, display: "flex", flexWrap: "wrap", gap: 4 }}>
                          {r.modules.map((m) => (
                            <span key={m.id} className="a2-module-attach-chip">
                              <BookOpen className="h-3 w-3 inline mr-1" />
                              {m.title}
                            </span>
                          ))}
                        </div>
                      )}
                      {/* Ad-hoc and homework file links */}
                      <div style={{ marginTop: 4, display: "flex", gap: 8, fontSize: "0.8em" }}>
                        {r.attachment && (
                          <a
                            href={getMediaUrl(r.attachment)}
                            target="_blank"
                            rel="noreferrer"
                            className="a2-file-link"
                          >
                            <Paperclip className="h-3 w-3 inline mr-1" /> Document
                          </a>
                        )}
                        {r.homework_attachment && (
                          <a
                            href={getMediaUrl(r.homework_attachment)}
                            target="_blank"
                            rel="noreferrer"
                            className="a2-file-link"
                          >
                            <Paperclip className="h-3 w-3 inline mr-1" /> Homework
                          </a>
                        )}
                      </div>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
                        <Badge
                          tone={
                            r.email_status === "SENT"
                              ? "green"
                              : r.email_status === "FAILED"
                                ? "red"
                                : ""
                          }
                        >
                          {r.email_status === "SENT" ? (
                            <><CheckCircle2 className="h-3 w-3 inline mr-1" /> Sent</>
                          ) : r.email_status === "FAILED" ? (
                            <><XCircle className="h-3 w-3 inline mr-1" /> Failed</>
                          ) : (
                            r.email_status
                          )}
                        </Badge>
                        {r.email_status === "FAILED" && (
                          <button
                            type="button"
                            className="a2-button small danger"
                            disabled={retryingId === r.id}
                            onClick={() => retry(r.id)}
                            style={{ fontSize: "0.78em", padding: "3px 8px" }}
                          >
                            <RotateCcw className="h-3 w-3 inline mr-1" />
                            {retryingId === r.id ? "Retrying…" : "Retry Delivery"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && filteredRows.length === 0 && (
          <p className="a2-empty">No assignments found matching the filter.</p>
        )}
      </section>
    </>
  );
}

/* ============================================================
   4. ADMIN 2 DAILY PNG & EXCEL EXPORT — OFFICIAL SCHOOL REGISTER
   ============================================================ */
export function Admin2DailyPNG() {
  const [todayRows, setTodayRows] = useState([]);
  const [todayInfo, setTodayInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState(false);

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
        if (!cancelled)
          setError(err?.response?.data?.detail || "Unable to load today's assignments.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const downloadBlob = async (path, filename) => {
    setDownloading(true);
    try {
      const response = await API.get(path, { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError("Unable to generate the file export.");
    } finally {
      setDownloading(false);
    }
  };

  const dateLabel = todayInfo ? String(todayInfo.date) : "";

  return (
    <>
      <PageHead
        title="Daily Teaching Register"
        subtitle="Official school register of all volunteer faculty assigned to today's classes"
      >
        <div style={{ display: "flex", gap: 10 }}>
          <button
            type="button"
            className="a2-button secondary"
            disabled={downloading}
            onClick={() =>
              downloadBlob("/admin2/assignments/export-excel/?all=true", "jaago-assignments-all.xlsx")
            }
          >
            <FileSpreadsheet className="h-4 w-4 inline mr-1 text-emerald-700" />
            Export to Excel
          </button>
          <button
            type="button"
            className="a2-button"
            disabled={downloading}
            onClick={() =>
              downloadBlob("/admin2/assignments/export-png/", `jaago-daily-${dateLabel}.png`)
            }
          >
            <Download className="h-4 w-4 inline mr-1" />
            Download Register (PNG)
          </button>
        </div>
      </PageHead>

      {error && <p className="a2-note" style={{ color: "#b3261e" }}>{error}</p>}
      {loading && <p>Generating official school register…</p>}

      {!loading && (
        <section className="a2-png-card">
          <div className="a2-daily-register-header">
            <div className="a2-school-brand-banner">
              <span className="a2-school-kicker">EDUCATIONAL INITIATIVE</span>
              <h2 className="a2-school-title">JAAGO TEACHING PORTAL</h2>
              <span className="a2-school-subtitle">OFFICIAL DAILY TEACHING & FACULTY REGISTER</span>
            </div>
            <div className="a2-register-meta-box">
              <div className="a2-meta-pair">
                <span>Academic Date:</span>
                <strong>{dateLabel || "Today"}</strong>
              </div>
              <div className="a2-meta-pair">
                <span>Faculty On Duty:</span>
                <strong>{todayRows.length} Volunteer(s)</strong>
              </div>
            </div>
          </div>

          <div className="a2-table-wrap" style={{ marginTop: 20 }}>
            <table className="a2-table">
              <thead>
                <tr>
                  <th>Target Class Cohort</th>
                  <th>Assigned Faculty Member</th>
                  <th>Subject Specialization</th>
                  <th>Role / Duty Type</th>
                </tr>
              </thead>
              <tbody>
                {todayRows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <span className="a2-group-badge">{r.assigned_class_display}</span>
                    </td>
                    <td>
                      <strong style={{ color: "var(--a2-ink-strong)" }}>{r.volunteer_name}</strong>
                    </td>
                    <td>
                      <span className="a2-subject-badge">{r.volunteer_subject || "General"}</span>
                    </td>
                    <td>
                      <span className={`a2-task-pill ${r.task === "CHECKING" ? "checking" : "teaching"}`}>
                        {r.task_display || r.task}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {todayRows.length === 0 && (
            <div className="a2-empty-state-box">
              <Users className="h-10 w-10 text-stone-300 mb-2" />
              <h4 style={{ margin: "0 0 4px", color: "var(--a2-ink-strong)" }}>
                No Faculty Assigned for Today
              </h4>
              <p style={{ margin: 0, color: "var(--a2-muted)", fontSize: "0.9em" }}>
                No active volunteer assignments were found for this academic date.
              </p>
            </div>
          )}

          <div className="a2-register-footer">
            <span>Generated from Jaago Portal Operations Database</span>
            <span>Verified by Admin 2 Academic Coordinator</span>
          </div>
        </section>
      )}
    </>
  );
}
