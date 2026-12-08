import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import "../signup/signup.css";
import "../auth/auth.css";
import "../volunteer/dashboard.css";
import { CalendarDays, ClipboardList, GraduationCap, Layers, School, Timer } from "lucide-react";
import API, { getCurrentUser, logout } from "../services/api";
import { classLabel } from "@/lib/classes";

/* "REGULAR_CLASS" -> "Regular class" for display only. */
function readable(value) {
  if (value === null || value === undefined || value === "") return "—";
  const text = String(value).replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/* One small card per fact. Icon, label and value follow the card on hover,
   focus or tap (see .fx-card in styles.css). */
function StatCard({ icon: Icon, label, value }) {
  return (
    <div className="vd-stat fx-card">
      <span className="vd-stat-icon fx-media" aria-hidden="true">
        <Icon size={18} strokeWidth={2.1} />
      </span>
      <dt className="vd-stat-label fx-title">{label}</dt>
      <dd className="vd-stat-value fx-meta">{value}</dd>
    </div>
  );
}

export const Route = createFileRoute("/volunteer/dashboard")({
  head: () => ({
    meta: [
      { title: "Volunteer Dashboard — Jaago Teaching Portal" },
      { name: "description", content: "Volunteer dashboard: assignments, work sessions and XP." },
      { property: "og:title", content: "Volunteer Dashboard — Jaago Teaching Portal" },
      {
        property: "og:description",
        content: "Volunteer dashboard: assignments, work sessions and XP.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VolunteerDashboard,
});

function VolunteerDashboard() {
  const navigate = useNavigate();

  // The stored user lives in localStorage, which does not exist during server
  // rendering (JAAGO-022). Start empty (the same on the server and on the first
  // client render) and read it after mount, in the effect below.
  const [cachedUser, setCachedUser] = useState(null);

  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [removed, setRemoved] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const loadDashboard = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await API.get("/teachers/dashboard/");
      setDashboard(response.data);
    } catch (err) {
      if (err?.response?.status === 403 && err.response.data?.code === "VOLUNTEER_REMOVED") {
        setError(err.response.data.message || err.response.data.error);
        setRemoved(true);
      } else {
        setError(err?.response?.data?.error || "Unable to load your dashboard. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const stored = getCurrentUser();
    setCachedUser(stored && typeof stored === "object" ? stored : null);
  }, []);

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSignOut = () => {
    logout();
    navigate({ to: "/teacher/signin" });
  };

  const startSession = async () => {
    setActionLoading(true);
    setActionError("");
    try {
      await API.post("/teachers/session/start/");
      await loadDashboard();
    } catch (err) {
      setActionError(err?.response?.data?.error || "Unable to start work session.");
    } finally {
      setActionLoading(false);
    }
  };

  const endSession = async () => {
    setActionLoading(true);
    setActionError("");
    try {
      await API.post("/teachers/session/end/");
      await loadDashboard();
    } catch (err) {
      setActionError(err?.response?.data?.error || "Unable to end work session.");
    } finally {
      setActionLoading(false);
    }
  };

  const volunteer = dashboard?.volunteer || cachedUser || {};
  const assignment = dashboard?.assignment;
  const workSession = assignment?.work_session;

  return (
    <div className="signup-page jaago-page auth-page">
      <img className="jaago-ornament jaago-ornament-gold" src="/jaago-bg-gold-motif.webp" alt="" />
      <img
        className="jaago-ornament jaago-ornament-violet"
        src="/jaago-bg-violet-motif.webp"
        alt=""
      />
      <img className="jaago-watermark" src="/jaago-bg-watermark.webp" alt="" />

      <div className="signup-card auth-card vd-card">
        <div className="signup-header">
          <h1>Volunteer Dashboard</h1>
          <p>
            {volunteer.name
              ? `Welcome, ${volunteer.name}`
              : "Your assigned classes, work sessions and XP."}
          </p>
        </div>

        {loading ? <p>Loading your dashboard…</p> : null}
        {error ? <p className="auth-message auth-error">{error}</p> : null}
        {removed ? (
          <p className="auth-message">
            <Link to="/volunteer/request-access">Request access from Admin 2 →</Link>
          </p>
        ) : null}

        {!loading && !error && dashboard ? (
          <div style={{ textAlign: "left", width: "100%" }}>
            <dl className="vd-stats">
              <StatCard icon={CalendarDays} label="Date" value={String(dashboard.date)} />
              <StatCard icon={School} label="School status" value={readable(dashboard.school_status)} />
              <StatCard icon={Layers} label="Work source" value={readable(dashboard.work_source)} />
              {assignment ? (
                <>
                  <StatCard
                    icon={GraduationCap}
                    label="Class"
                    value={
                      assignment.assigned_class_display || classLabel(assignment.assigned_class)
                    }
                  />
                  <StatCard
                    icon={ClipboardList}
                    label="Task"
                    value={assignment.task_display || assignment.task}
                  />
                  <StatCard
                    icon={Timer}
                    label="Work session"
                    value={readable(workSession ? workSession.status : "NOT_STARTED")}
                  />
                </>
              ) : null}
            </dl>

            {!assignment ? (
              <>
                <p className="auth-message">{dashboard.message || "No work assigned for today."}</p>
                <Link
                  to="/volunteer/special-added"
                  className="signup-button"
                  style={{ display: "inline-block", textAlign: "center", textDecoration: "none" }}
                >
                  Check for Special Added work
                </Link>
              </>
            ) : (
              <>
                {assignment.instruction ? (
                  <p className="vd-instruction">
                    <strong>Instruction:</strong> {assignment.instruction}
                  </p>
                ) : null}

                {actionError ? <p className="auth-message auth-error">{actionError}</p> : null}

                {(!workSession || workSession.status === "NOT_STARTED") && (
                  <button
                    className="signup-button"
                    type="button"
                    disabled={actionLoading}
                    onClick={startSession}
                  >
                    {actionLoading ? "Please wait…" : "Start work session"}
                  </button>
                )}

                {workSession && workSession.status === "IN_PROGRESS" && (
                  <>
                    {assignment.task === "TEACHING" && (
                      <Link
                        to="/volunteer/teaching"
                        className="signup-button"
                        style={{
                          display: "inline-block",
                          textAlign: "center",
                          textDecoration: "none",
                          marginBottom: 10,
                        }}
                      >
                        Open Track Progress
                      </Link>
                    )}
                    {assignment.task === "CHECKING" && (
                      <Link
                        to="/volunteer/checking"
                        className="signup-button"
                        style={{
                          display: "inline-block",
                          textAlign: "center",
                          textDecoration: "none",
                          marginBottom: 10,
                        }}
                      >
                        Open Homework Checking
                      </Link>
                    )}
                    <button
                      className="signup-button"
                      type="button"
                      disabled={actionLoading}
                      onClick={endSession}
                    >
                      {actionLoading ? "Please wait…" : "End work session"}
                    </button>
                  </>
                )}

                {workSession && workSession.status === "COMPLETED" && (
                  <p className="auth-message auth-success">Today's work is complete.</p>
                )}
              </>
            )}

            {dashboard.special_added_access ? (
              <p>
                <strong>Special Added:</strong> covering for{" "}
                {dashboard.special_added_access.original_volunteer} (
                {dashboard.special_added_access.original_volunteer_id})
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="auth-links">
          <button type="button" className="signup-button auth-test-button" onClick={handleSignOut}>
            Sign out
          </button>
          <Link to="/">Back to home</Link>
        </div>
      </div>
    </div>
  );
}
