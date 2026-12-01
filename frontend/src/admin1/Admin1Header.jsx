import { Link } from "@tanstack/react-router";
import {
  Calendar,
  CheckCircle2,
  Clock,
  History,
  Home,
  Play,
  Square,
  Users,
} from "lucide-react";

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

function formatDisplayDate(dateStr) {
  if (!dateStr) return "";
  try {
    const parts = String(dateStr).split("-").map(Number);
    if (parts.length === 3 && !parts.some(isNaN)) {
      const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
      return dateObj.toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    }
    return String(dateStr);
  } catch {
    return String(dateStr);
  }
}

export default function Admin1Header({
  activeTab = "attendance",
  session = null,
  secondsRemaining = 0,
  starting = false,
  onStartSession,
  onEndSession,
  date,
  holiday = null,
}) {
  const currentDate = date || session?.session_date || new Date().toISOString().split("T")[0];

  return (
    <header className="a1-executive-header" aria-label="Admin 1 Operations Header">
      {/* Top Bar: Brand, Identity, Live Session Status */}
      <div className="a1-header-top">
        <div className="a1-brand-group">
          <img
            className="a1-header-logo"
            src="/jaago-attendance-logo.jpeg"
            alt="Jaago Educational Initiative"
          />
          <div className="a1-brand-meta">
            <div className="a1-kicker-row">
              <span className="a1-kicker-tag">ADMIN 1</span>
              <span className="a1-kicker-divider">•</span>
              <span className="a1-kicker-text">ACADEMIC MANAGEMENT &amp; TEACHING OPERATIONS</span>
            </div>
            <h1 className="a1-page-heading">Classroom Operations Portal</h1>
            <p className="a1-page-subheading">
              <Calendar className="h-3.5 w-3.5 inline-block mr-1 text-[var(--a1-gold-text)]" />
              <span>{formatDisplayDate(currentDate)}</span>
              {holiday ? (
                <span className="a1-day-status-pill holiday-pill">🏖 School Holiday: {holiday.name}</span>
              ) : session?.is_active ? (
                <span className="a1-day-status-pill active-pill">● Session Live</span>
              ) : (
                <span className="a1-day-status-pill closed-pill">○ Session Inactive</span>
              )}
            </p>
          </div>
        </div>

        {/* Live Session Controls & Timer */}
        <div className="a1-session-control-box">
          {session?.is_active ? (
            <div className="a1-timer-widget">
              <div className="a1-timer-label">
                <span className="a1-pulse-dot" aria-hidden="true" />
                <span>10-MIN WINDOW</span>
              </div>
              <div className="a1-timer-display" aria-live="polite">
                <Clock className="h-4 w-4" aria-hidden="true" />
                <span>{formatTime(secondsRemaining)}</span>
              </div>
              {onEndSession && (
                <button
                  type="button"
                  className="a1-btn-end-session"
                  onClick={onEndSession}
                  title="Close attendance session early"
                >
                  <Square className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                  <span>End Session</span>
                </button>
              )}
            </div>
          ) : !holiday && onStartSession ? (
            <button
              type="button"
              className="a1-btn-start-session"
              disabled={starting}
              onClick={onStartSession}
            >
              <Play className="h-4 w-4 fill-current mr-1.5" aria-hidden="true" />
              <span>{starting ? "Starting Session…" : "Start 10-Min Session"}</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Navigation Bar */}
      <nav className="a1-header-nav" aria-label="Admin 1 Portal Navigation">
        <div className="a1-nav-tabs">
          <Link
            to="/admin1/attendance-dashboard"
            className={`a1-nav-tab jg-tab-indicator ${activeTab === "attendance" ? "active" : ""}`}
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Classroom Attendance</span>
            {session?.is_active && <span className="a1-tab-badge">Active</span>}
          </Link>
          <Link
            to="/admin1/history"
            className={`a1-nav-tab jg-tab-indicator ${activeTab === "history" ? "active" : ""}`}
          >
            <History className="h-4 w-4" aria-hidden="true" />
            <span>Session History &amp; Reports</span>
          </Link>
        </div>

        <div className="a1-nav-actions">
          <Link to="/" className="a1-nav-home-link" title="Return to Portal Landing Page">
            <Home className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
            <span>Portal Home</span>
          </Link>
        </div>
      </nav>
    </header>
  );
}
