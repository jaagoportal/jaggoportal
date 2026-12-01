import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "@tanstack/react-router";
import { ArrowLeft, Award, BookOpen, Calendar, ShieldAlert } from "lucide-react";
import { Badge } from "./Admin2Layout";
import API from "../services/api";
import "./Admin2.css";
import "../styles/jaago-admin-motion.css";
import { AnimatedNumber, JaagoSkeleton, RevealSection } from "../student/MotionPrimitives";

const RAW_GROUP_TO_LABEL = {
  ClassA: "Group A",
  ClassB: "Group B",
  ClassC: "Group C",
  ClassD: "Group D",
  ClassE: "Group E",
};

const CLASS_TO_GROUP_LABEL = {
  LKG: "Group A",
  UKG: "Group A",
  "1": "Group B",
  "2": "Group B",
  "3": "Group B",
  "4": "Group C",
  "5": "Group C",
  "6": "Group C",
  "7": "Group D",
  "8": "Group D",
  "9": "Group E",
  "10": "Group E",
};

const formatStudentGroup = (group, studentClass) => {
  if (group && RAW_GROUP_TO_LABEL[group]) return RAW_GROUP_TO_LABEL[group];
  if (group && typeof group === "string" && group.startsWith("Group ")) return group;
  const normalizedClass = String(studentClass || "").replace(/^Class\s*/i, "").trim();
  if (CLASS_TO_GROUP_LABEL[normalizedClass]) return CLASS_TO_GROUP_LABEL[normalizedClass];
  return group || "—";
};

const formatTransactionDate = (dateStr) => {
  if (!dateStr) return "—";
  const str = String(dateStr);
  if (str.length >= 10 && /^\d{4}-\d{2}-\d{2}/.test(str)) {
    const datePart = str.slice(0, 10);
    const timeMatch = str.match(/T(\d{2}:\d{2})/);
    return timeMatch ? `${datePart} ${timeMatch[1]}` : datePart;
  }
  return str;
};

const formatSource = (source) => {
  if (!source) return "—";
  const str = String(source);
  if (str === "HOMEWORK_COMPLETED") return "Homework Completed";
  return str
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const getHomeworkId = (homework) => {
  if (homework === null || homework === undefined || homework === "") return null;
  if (typeof homework === "object") {
    const val = homework.id ?? homework.homework_id ?? homework.pk ?? null;
    return val !== null && val !== undefined && val !== "" ? String(val) : null;
  }
  const str = String(homework).trim();
  if (!str || str === "[object Object]" || str === "null" || str === "undefined") {
    return null;
  }
  return str;
};

const safeTotalXp = (val) => {
  if (val === null || val === undefined || val === "") return 0;
  const num = Number(val);
  return isNaN(num) ? 0 : num;
};

const safeTransactionCount = (xpData) => {
  if (!xpData) return 0;
  if (
    xpData.transaction_count !== null &&
    xpData.transaction_count !== undefined &&
    xpData.transaction_count !== ""
  ) {
    const num = Number(xpData.transaction_count);
    if (!isNaN(num)) return num;
  }
  if (Array.isArray(xpData.transactions)) {
    return xpData.transactions.length;
  }
  return 0;
};

const formatPoints = (points) => {
  if (points === null || points === undefined || points === "") return "0 XP";
  const num = Number(points);
  if (isNaN(num)) return "0 XP";
  if (num > 0) return `+${num} XP`;
  if (num < 0) return `${num} XP`;
  return "0 XP";
};

const getPointsColor = (points) => {
  if (points === null || points === undefined || points === "") return "inherit";
  const num = Number(points);
  if (isNaN(num) || num === 0) return "inherit";
  return num > 0 ? "var(--a2-green, #166534)" : "var(--a2-red, #991b1b)";
};

export default function Admin2StudentDetail() {
  const { rollNo: id } = useParams({ strict: false });
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  // Student removal state
  const [removeReason, setRemoveReason] = useState("");
  const [removeNotice, setRemoveNotice] = useState("");
  const [removeLoading, setRemoveLoading] = useState(false);

  // Independent XP History state
  const [xpData, setXpData] = useState(null);
  const [xpLoading, setXpLoading] = useState(true);
  const [xpError, setXpError] = useState("");

  // Request sequence token to prevent race conditions across concurrent / retry requests
  const requestSeqRef = useRef(0);

  const fetchXpHistory = useCallback(async (targetId) => {
    if (!targetId) {
      setXpLoading(false);
      return;
    }
    const token = ++requestSeqRef.current;
    setXpLoading(true);
    setXpError("");

    try {
      const response = await API.get(`/students/${targetId}/xp/`);
      if (requestSeqRef.current === token) {
        setXpData(response.data);
      }
    } catch (err) {
      if (requestSeqRef.current === token) {
        setXpError(
          err?.response?.data?.detail ||
            err?.response?.data?.error ||
            "Unable to load student XP history.",
        );
      }
    } finally {
      if (requestSeqRef.current === token) {
        setXpLoading(false);
      }
    }
  }, []);

  // Fetch XP history independently whenever id changes; invalidate outstanding on change/unmount
  useEffect(() => {
    requestSeqRef.current += 1;
    setXpData(null);
    fetchXpHistory(id);

    return () => {
      requestSeqRef.current += 1;
    };
  }, [id, fetchXpHistory]);

  const handleRetryXp = () => {
    fetchXpHistory(id);
  };

  const fetchStudentHistory = useCallback(async (targetId) => {
    if (!targetId) return;
    setLoading(true);
    setError("");
    try {
      const response = await API.get(`/students/${targetId}/14-day-history/`);
      setData(response.data);
    } catch (err) {
      setError(err?.response?.data?.error || "Unable to load this student's record.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStudentHistory(id);
  }, [id, fetchStudentHistory]);

  const handleRemoveStudent = async (e) => {
    e.preventDefault();
    if (!removeReason.trim()) {
      setRemoveNotice("Please enter a removal reason.");
      return;
    }
    setRemoveNotice("");
    setRemoveLoading(true);
    try {
      await API.post(`/admin2/students/${id}/remove/`, {
        reason: removeReason.trim(),
      });
      setRemoveNotice("Student removed successfully.");
      setRemoveReason("");
      fetchStudentHistory(id);
    } catch (err) {
      setRemoveNotice(err?.response?.data?.detail || "Unable to remove student.");
    } finally {
      setRemoveLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="a2-students-stage jg-admin-page-enter">
        <JaagoSkeleton
          variant="detail"
          message="Loading student profile and 14-day history…"
        />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="a2-students-stage jg-admin-page-enter">
        <div className="a2-note jg-feedback-in">{error || "Student not found."}</div>
        <Link className="jg-light-btn secondary" to="/admin2/students">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Students</span>
        </Link>
      </div>
    );
  }

  const { student, period, records } = data;

  const presentDays = records.filter((r) => r.attendance_status === "PRESENT").length;
  const absentDays = records.filter((r) => r.attendance_status === "ABSENT").length;
  const totalXp = records.reduce((sum, r) => sum + (r.total_xp_earned || 0), 0);
  const homeworkCompleted = records.reduce((sum, r) => sum + (r.homework_completed || 0), 0);
  const homeworkPending = records.reduce((sum, r) => sum + (r.homework_pending || 0), 0);
  const homeworkTotal = homeworkCompleted + homeworkPending;
  const attendancePct =
    presentDays + absentDays > 0 ? Math.round((presentDays / (presentDays + absentDays)) * 100) : 0;

  const attendanceTone = (status) => {
    if (status === "PRESENT") return "green";
    if (status === "ABSENT") return "red";
    if (status === "HOLIDAY") return "gold";
    return "";
  };

  return (
    <div className="a2-students-stage jg-admin-page-enter">
      {/* Light-Theme Editorial Student Dossier Hero */}
      <section className="jg-light-hero" aria-label="Student Dossier Profile">
        <div className="jg-light-hero-grid">
          <div>
            <div className="jg-light-eyebrow">
              <span className="jg-light-eyebrow-dot" aria-hidden="true" />
              <span>Learner Record · Roll {student.roll_no}</span>
            </div>

            <h2 className="jg-light-title">
              {String(student.name || "Student Profile")
                .split(/\s+/)
                .filter(Boolean)
                .map((word, idx) => (
                  <span key={`${word}-${idx}`} className="jg-word-mask">
                    <span className="jg-word-inner" style={{ "--word-idx": idx }}>
                      {word}
                    </span>
                  </span>
                ))}
            </h2>

            <div className="jg-gold-rule" aria-hidden="true" />

            <div className="a2-meta" style={{ marginTop: 12 }}>
              <span>
                <strong>Roll No:</strong> {student.roll_no}
              </span>
              <span>
                <strong>Class:</strong> {student.student_class}
              </span>
              <span>
                <strong>Group:</strong> {formatStudentGroup(student.group, student.student_class)}
              </span>
              <span>
                <strong>School:</strong> {student.school_name}
              </span>
            </div>
          </div>

          <div className="jg-light-hero-actions">
            <Badge tone={student.status === "REMOVED" ? "red" : "green"}>
              {student.status || "ACTIVE"}
            </Badge>
            <Link className="jg-light-btn secondary" to="/admin2/students">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Students</span>
            </Link>
          </div>
        </div>

        {student.status === "REMOVED" && (
          <div
            className="a2-note jg-feedback-in"
            style={{ marginTop: 14, marginBottom: 0, borderLeft: "3px solid var(--a2-red, #dc2626)" }}
          >
            <strong>Removed Student Record:</strong> Removed on{" "}
            {student.removed_at ? String(student.removed_at).slice(0, 10) : "—"}
            {student.removal_reason ? ` — Reason: "${student.removal_reason}"` : ""}
            {student.removed_by ? ` (by ${student.removed_by})` : ""}. All historical records,
            attendance, and XP remain preserved.
          </div>
        )}
      </section>

      {/* 3 Staggered Metric Cards */}
      <section className="a2-grid a2-detail-grid" aria-label="14-Day Student Performance Metrics">
        <article className="jg-light-kpi-card" style={{ "--jg-stagger": 0 }}>
          <div className="jg-light-kpi-header">
            <span className="jg-light-kpi-title">14-Day Attendance Record</span>
            <div className="jg-light-kpi-icon">
              <Calendar className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="jg-light-kpi-value">
            <AnimatedNumber value={attendancePct} suffix="%" duration={760} />
          </div>
          <div className="jg-light-kpi-desc">
            {presentDays} present · {absentDays} absent ({period.days} calendar days)
          </div>
          <div className="jg-light-progress-track" aria-hidden="true">
            <div
              className="jg-light-progress-fill jg-bar-animate"
              style={{ width: `${attendancePct}%` }}
            />
          </div>
        </article>

        <article className="jg-light-kpi-card tone-gold" style={{ "--jg-stagger": 1 }}>
          <div className="jg-light-kpi-header">
            <span className="jg-light-kpi-title">14-Day Academic XP Earned</span>
            <div className="jg-light-kpi-icon">
              <Award className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="jg-light-kpi-value">
            <AnimatedNumber value={totalXp} prefix="+" suffix=" XP" duration={760} />
          </div>
          <div className="jg-light-kpi-desc">From verified homework &amp; learning milestones</div>
        </article>

        <article className="jg-light-kpi-card tone-teal" style={{ "--jg-stagger": 2 }}>
          <div className="jg-light-kpi-header">
            <span className="jg-light-kpi-title">Homework &amp; Assignments</span>
            <div className="jg-light-kpi-icon">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="jg-light-kpi-value">
            <AnimatedNumber value={homeworkTotal} duration={720} />
          </div>
          <div className="jg-light-kpi-desc">
            {homeworkCompleted} completed · {homeworkPending} pending evaluation
          </div>
        </article>
      </section>

      {/* 14-Day Attendance Timeline Visualization */}
      <RevealSection className="jg-light-panel" style={{ marginTop: 22 }}>
        <div className="jg-light-panel-header">
          <div>
            <h3 style={{ margin: 0, fontFamily: "Georgia, serif", fontSize: 18 }}>
              Attendance Timeline &amp; Daily Sessions
            </h3>
            <p style={{ margin: "4px 0 0", color: "var(--a2-muted)", fontSize: "13px" }}>
              Period: {period.start_date} to {period.end_date} · 14-day tracking window
            </p>
          </div>
          <div style={{ display: "flex", gap: 12, fontSize: "12px", color: "var(--a2-muted)" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#166534" }} />{" "}
              Present
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#dc2626" }} />{" "}
              Absent
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#c89b3c" }} />{" "}
              Holiday
            </span>
          </div>
        </div>

        <div style={{ padding: "18px 20px" }}>
          <div className="a2-timeline-day-strip">
            {records.map((r, idx) => {
              const isPres = r.attendance_status === "PRESENT";
              const isAbs = r.attendance_status === "ABSENT";
              const isHol = r.attendance_status === "HOLIDAY";

              return (
                <div
                  key={r.date}
                  style={{ "--jg-stagger": Math.min(idx, 13) }}
                  className={`a2-timeline-day-box jg-calendar-cell-enter ${
                    isPres ? "present" : isAbs ? "absent" : isHol ? "holiday" : ""
                  }`}
                >
                  <span className="a2-timeline-day-name">{r.day.slice(0, 3)}</span>
                  <span className="a2-timeline-day-num">{r.date.slice(-2)}</span>
                  <span className="a2-timeline-status-tag">
                    {isPres ? "P" : isAbs ? "A" : isHol ? "H" : "—"}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="a2-table-wrap" style={{ marginTop: 20 }}>
            <table className="a2-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Day</th>
                  <th>Attendance Status</th>
                  <th>Homework Assessment</th>
                  <th>Academic XP</th>
                </tr>
              </thead>
              <tbody>
                {records.map((row, idx) => (
                  <tr
                    key={row.date}
                    className="jg-light-row-reveal jg-light-table-row"
                    style={{ "--jg-stagger": Math.min(idx, 13) }}
                  >
                    <td>
                      <strong>{row.date}</strong>
                      {row.is_today ? " (today)" : ""}
                    </td>
                    <td>{row.day}</td>
                    <td>
                      <Badge tone={attendanceTone(row.attendance_status)}>
                        {row.attendance_status}
                      </Badge>
                    </td>
                    <td>
                      {row.homework_total
                        ? `${row.homework_completed}/${row.homework_total} completed`
                        : "—"}
                    </td>
                    <td>
                      {row.total_xp_earned > 0 ? (
                        <strong style={{ color: "var(--a2-green)" }}>
                          +{row.total_xp_earned} XP
                        </strong>
                      ) : (
                        <span style={{ color: "var(--a2-muted)" }}>0 XP</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </RevealSection>

      {/* Complete Student XP History Section */}
      <RevealSection className="jg-light-panel" style={{ marginTop: 22 }}>
        <div className="jg-light-panel-header">
          <div>
            <h3 style={{ margin: 0, fontFamily: "Georgia, serif", fontSize: 18 }}>
              Complete XP History
            </h3>
            <p style={{ margin: "4px 0 0", color: "var(--a2-muted)", fontSize: "13px" }}>
              Lifetime XP ledger and transaction history
            </p>
          </div>
          {xpLoading && (
            <span style={{ fontSize: "13px", color: "var(--a2-muted)" }}>Loading XP history…</span>
          )}
        </div>

        <div style={{ padding: "18px 20px" }}>
          {xpLoading && !xpData && !xpError && (
            <JaagoSkeleton variant="table" message="Loading XP transactions…" />
          )}

          {xpError && (
            <div
              className="a2-note jg-feedback-in"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 12,
                marginBottom: 16,
              }}
            >
              <span>{xpError}</span>
              <button
                type="button"
                className="a2-button secondary jg-btn-interactive"
                onClick={handleRetryXp}
                style={{ padding: "4px 12px", fontSize: "13px" }}
                disabled={xpLoading}
              >
                {xpLoading ? "Retrying…" : "Retry"}
              </button>
            </div>
          )}

          {xpData && (
            <>
              <div
                className="a2-grid"
                style={{
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 16,
                  marginBottom: 20,
                }}
              >
                <article className="jg-light-kpi-card tone-gold" style={{ "--jg-stagger": 0 }}>
                  <div className="jg-light-kpi-header">
                    <span className="jg-light-kpi-title">Total Lifetime XP</span>
                  </div>
                  <div className="jg-light-kpi-value">
                    <AnimatedNumber value={safeTotalXp(xpData.total_xp)} suffix=" XP" duration={720} />
                  </div>
                  <div className="jg-light-kpi-desc">Cumulative all-time earned XP</div>
                </article>

                <article className="jg-light-kpi-card" style={{ "--jg-stagger": 1 }}>
                  <div className="jg-light-kpi-header">
                    <span className="jg-light-kpi-title">Total Transactions</span>
                  </div>
                  <div className="jg-light-kpi-value">
                    <AnimatedNumber value={safeTransactionCount(xpData)} duration={680} />
                  </div>
                  <div className="jg-light-kpi-desc">Recorded XP events</div>
                </article>
              </div>

              {!xpData.transactions || xpData.transactions.length === 0 ? (
                <p className="a2-empty">No XP transactions recorded for this student.</p>
              ) : (
                <div className="a2-table-wrap">
                  <table className="a2-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Source</th>
                        <th>Reason</th>
                        <th>Points</th>
                      </tr>
                    </thead>
                    <tbody>
                      {xpData.transactions.map((tx, idx) => {
                        const hwId = getHomeworkId(tx.homework);
                        return (
                          <tr
                            key={tx.id ?? `tx-${idx}`}
                            className="jg-light-row-reveal jg-light-table-row"
                            style={{ "--jg-stagger": Math.min(idx, 10) }}
                          >
                            <td>{formatTransactionDate(tx.created_at)}</td>
                            <td>
                              <Badge tone="gold">{formatSource(tx.source)}</Badge>
                            </td>
                            <td>
                              {tx.reason ? String(tx.reason) : "—"}
                              {hwId ? (
                                <span
                                  style={{
                                    color: "var(--a2-muted)",
                                    fontSize: "12px",
                                    marginLeft: 6,
                                  }}
                                >
                                  (Homework #{hwId})
                                </span>
                              ) : null}
                            </td>
                            <td>
                              <strong style={{ color: getPointsColor(tx.points) }}>
                                {formatPoints(tx.points)}
                              </strong>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </RevealSection>

      {/* Student Removal / Status Management Section */}
      <RevealSection className="jg-light-panel" style={{ marginTop: 22 }}>
        <div className="jg-light-panel-header">
          <div>
            <h3 style={{ margin: 0, fontFamily: "Georgia, serif", fontSize: 18 }}>
              Student Removal &amp; Status
            </h3>
            <p style={{ margin: "4px 0 0", color: "var(--a2-muted)", fontSize: "13px" }}>
              Remove this student from active attendance and operations. All historical data,
              homework, and XP are permanently preserved.
            </p>
          </div>
          <ShieldAlert className="h-5 w-5 text-[#991b1b] opacity-75" aria-hidden="true" />
        </div>

        <div style={{ padding: "18px 20px" }}>
          {student.status === "REMOVED" ? (
            <div
              className="a2-note jg-feedback-in"
              style={{ margin: 0, borderLeft: "3px solid var(--a2-red, #dc2626)" }}
            >
              <p style={{ margin: 0 }}>
                <strong>Status: REMOVED</strong> — This student was removed from active roster on{" "}
                {student.removed_at ? String(student.removed_at).slice(0, 10) : "—"}.
              </p>
              {student.removal_reason && (
                <p style={{ margin: "6px 0 0" }}>
                  <strong>Reason:</strong> {student.removal_reason}
                </p>
              )}
              <p style={{ margin: "6px 0 0", color: "var(--a2-muted)", fontSize: "13px" }}>
                The student&apos;s attendance records, XP history, and roll number remain fully
                intact and cannot be re-registered without Admin 2 approval.
              </p>
            </div>
          ) : (
            <form className="a2-form-grid" onSubmit={handleRemoveStudent}>
              <div className="a2-field full">
                <label htmlFor="remove-student-reason">Removal reason (required)</label>
                <input
                  id="remove-student-reason"
                  className="jg-input-animated"
                  value={removeReason}
                  onChange={(e) => setRemoveReason(e.target.value)}
                  placeholder="Reason for removing this student"
                  required
                />
              </div>
              <div>
                <button
                  className="a2-button danger jg-btn-interactive"
                  type="submit"
                  disabled={removeLoading || !removeReason.trim()}
                >
                  {removeLoading ? "Removing…" : "Remove Student"}
                </button>
                {removeNotice && (
                  <span
                    className="a2-success jg-feedback-in"
                    role="status"
                    style={{ marginLeft: 12 }}
                  >
                    {removeNotice}
                  </span>
                )}
              </div>
            </form>
          )}
        </div>
      </RevealSection>
    </div>
  );
}
