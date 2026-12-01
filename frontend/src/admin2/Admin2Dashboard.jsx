import { useEffect, useState, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Calendar,
  CalendarOff,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  Layers,
  Shield,
  ShieldCheck,
  TrendingUp,
  Trophy,
  UserCheck,
  Users,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import API from "../services/api";
import "./Admin2.css";
import { AnimatedNumber, JaagoSkeleton } from "../student/MotionPrimitives";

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

function formatChartDate(dateStr) {
  if (!dateStr) return "";
  try {
    const parts = String(dateStr).split("-").map(Number);
    if (parts.length === 3 && !parts.some(isNaN)) {
      const d = new Date(parts[0], parts[1] - 1, parts[2]);
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    }
    return String(dateStr);
  } catch {
    return String(dateStr);
  }
}

function CustomChartTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    return (
      <div className="a2-chart-tooltip">
        <p className="a2-chart-tooltip-title">{label}</p>
        {payload.map((entry, index) => (
          <div key={`tooltip-item-${index}`} className="a2-chart-tooltip-row">
            <span
              className="a2-chart-tooltip-dot"
              style={{ backgroundColor: entry.color || entry.fill }}
            />
            <span className="a2-chart-tooltip-label">{entry.name}:</span>
            <span className="a2-chart-tooltip-value">{entry.value}</span>
          </div>
        ))}
      </div>
    );
  }
  return null;
}

export default function Admin2Dashboard() {
  const [data, setData] = useState(null);
  const [dayStatus, setDayStatus] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [dashboardRes, statusRes, historyRes] = await Promise.all([
          API.get("/admin2/dashboard/"),
          API.get("/admin2/daily-status/"),
          API.get("/admin2/assignments/history/").catch(() => ({ data: { assignments: [] } })),
        ]);
        if (!cancelled) {
          setData(dashboardRes.data);
          setDayStatus(statusRes.data);
          setAssignments(historyRes?.data?.assignments || []);
        }
      } catch (err) {
        if (!cancelled) setError(err?.response?.data?.detail || "Unable to load the dashboard.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Compute calculated metrics from authentic database records
  const totalStudents = data?.students?.total_registered || 0;
  const presentStudents = data?.students?.present_today || 0;
  const attendancePercent =
    totalStudents > 0 ? Math.round((presentStudents / totalStudents) * 100) : 0;

  const todayStr = data?.date;
  const todayAssignments = useMemo(() => {
    if (!todayStr || !assignments) return [];
    return assignments.filter((a) => a.assignment_date === todayStr);
  }, [assignments, todayStr]);

  const todayTeachingCount = todayAssignments.filter((a) => a.task === "TEACHING").length;
  const todayCheckingCount = todayAssignments.filter((a) => a.task === "CHECKING").length;

  const volunteersAssignedTotal = useMemo(() => {
    return new Set(assignments.map((a) => a.volunteer).filter(Boolean)).size;
  }, [assignments]);

  const subjectsCoveredCount = useMemo(() => {
    return new Set(assignments.map((a) => a.volunteer_subject).filter(Boolean)).size;
  }, [assignments]);

  const sessionsCompletedCount = useMemo(() => {
    return assignments.filter((a) => a.email_status === "SENT").length;
  }, [assignments]);

  // Daily session activity timeline from actual assignment dates
  const timelineData = useMemo(() => {
    if (!assignments || assignments.length === 0) return [];
    const dateMap = {};
    assignments.forEach((a) => {
      const d = a.assignment_date;
      if (!d) return;
      if (!dateMap[d]) {
        dateMap[d] = {
          date: d,
          displayDate: formatChartDate(d),
          teaching: 0,
          checking: 0,
          total: 0,
        };
      }
      if (a.task === "TEACHING") dateMap[d].teaching += 1;
      else if (a.task === "CHECKING") dateMap[d].checking += 1;
      dateMap[d].total += 1;
    });
    return Object.values(dateMap)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-7);
  }, [assignments]);

  // Subject-wise teaching distribution
  const subjectData = useMemo(() => {
    if (!assignments || assignments.length === 0) return [];
    const subjMap = {};
    assignments.forEach((a) => {
      const s = a.volunteer_subject || "General";
      if (!subjMap[s]) {
        subjMap[s] = {
          subject: s,
          teaching: 0,
          checking: 0,
          total: 0,
        };
      }
      if (a.task === "TEACHING") subjMap[s].teaching += 1;
      else if (a.task === "CHECKING") subjMap[s].checking += 1;
      subjMap[s].total += 1;
    });
    return Object.values(subjMap)
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [assignments]);

  // Recent 5 assignments
  const recentAssignments = useMemo(() => {
    if (!assignments || assignments.length === 0) return [];
    return [...assignments]
      .sort((a, b) => (b.id || 0) - (a.id || 0))
      .slice(0, 5);
  }, [assignments]);

  const reducedMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const stats = data
    ? [
        {
          id: "students",
          label: "Students",
          sublabel: "Registered learners",
          value: totalStudents,
          secondaryText: "Total learners across all cohorts",
          icon: GraduationCap,
          to: "/admin2/students",
          tone: "green",
          accentColor: "#0f4d33",
          bgSoft: "#edfbf3",
        },
        {
          id: "present_today",
          label: "Present Today",
          sublabel: "Attendance recorded",
          value: presentStudents,
          secondaryText:
            totalStudents > 0
              ? `${attendancePercent}% attendance (${presentStudents}/${totalStudents})`
              : "No cohort recorded",
          hasProgress: totalStudents > 0,
          progressValue: attendancePercent,
          icon: UserCheck,
          to: "/admin2/overview",
          tone: "gold",
          accentColor: "#c89b3c",
          bgSoft: "#fef9ed",
        },
        {
          id: "volunteers",
          label: "Volunteers",
          sublabel: "Teaching faculty",
          value: data.volunteers.registered,
          secondaryText: `${volunteersAssignedTotal} assigned in active roster`,
          icon: Users,
          to: "/admin2/volunteers",
          tone: "green",
          accentColor: "#0f4d33",
          bgSoft: "#edfbf3",
        },
        {
          id: "assignments_today",
          label: "Assignments Today",
          sublabel: "Active roster duties",
          value: data.assignments_today,
          secondaryText:
            data.assignments_today > 0
              ? `${todayTeachingCount} teaching • ${todayCheckingCount} checking`
              : "No duties scheduled today",
          icon: Layers,
          to: "/admin2/assignments",
          tone: "teal",
          accentColor: "#0d9488",
          bgSoft: "#f0fdfa",
        },
        {
          id: "active_cautions",
          label: "Active Cautions",
          sublabel: "Disciplinary notices",
          value: data.active_cautions,
          secondaryText:
            data.active_cautions === 0
              ? "Good standing (0 notices)"
              : `${data.active_cautions} require review`,
          statusDot: data.active_cautions > 0 ? "red" : "green",
          icon: AlertTriangle,
          to: "/admin2/caution",
          tone: "red",
          accentColor: "#9b1c1c",
          bgSoft: "#fdf2f2",
        },
        {
          id: "pending_requests",
          label: "Pending Requests",
          sublabel: "Access verification",
          value: data.pending_access_requests,
          secondaryText:
            data.pending_access_requests === 0
              ? "All requests processed"
              : `${data.pending_access_requests} awaiting decision`,
          statusDot: data.pending_access_requests > 0 ? "amber" : "green",
          icon: Shield,
          to: "/admin2/access-requests",
          tone: "amber",
          accentColor: "#d97706",
          bgSoft: "#fffbeb",
        },
      ]
    : [];

  const renderDayStatusBanner = () => {
    if (!dayStatus || !dayStatus.status) return null;

    if (dayStatus.status === "HOLIDAY") {
      return (
        <section className="a2-status-banner holiday" aria-label="School day status: Holiday">
          <div className="a2-status-icon-wrap" aria-hidden="true">
            <CalendarOff className="h-5 w-5" />
          </div>
          <div className="a2-status-banner-content">
            <div className="a2-status-banner-header">
              <span className="a2-status-tag tag-holiday">School Holiday</span>
              <span className="a2-status-date-badge">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {formatDisplayDate(dayStatus.date) || String(dayStatus.date)}
              </span>
            </div>
            <h2>Campus Closed — Operations Paused</h2>
            <p>
              School is closed today. Attendance sessions, volunteer duty assignments, and homework
              checking are unavailable. Admin 2 management operations remain fully accessible.
            </p>
          </div>
          <div className="a2-status-banner-side-action">
            <Link to="/admin2/school-day-status" className="a2-status-link-btn">
              <span>Change Status</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      );
    }

    if (dayStatus.status === "PLAYING_DAY") {
      return (
        <section className="a2-status-banner playing-day" aria-label="School day status: Playing Day">
          <div className="a2-status-icon-wrap" aria-hidden="true">
            <Trophy className="h-5 w-5" />
          </div>
          <div className="a2-status-banner-content">
            <div className="a2-status-banner-header">
              <span className="a2-status-tag tag-playing-day">Playing Day</span>
              <span className="a2-status-date-badge">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {formatDisplayDate(dayStatus.date) || String(dayStatus.date)}
              </span>
            </div>
            <h2>Sports &amp; Recreational Activities</h2>
            <p>
              Sports and recreational activities are scheduled for today. Student attendance is
              permitted, and active registered volunteers are eligible for attendance (+10 XP).
              Regular classroom teaching and homework checking assignments are paused. Admin 2
              management operations remain fully accessible.
            </p>
          </div>
          <div className="a2-status-banner-side-action">
            <Link to="/admin2/school-day-status" className="a2-status-link-btn">
              <span>Change Status</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      );
    }

    if (dayStatus.status === "REGULAR_CLASS") {
      return (
        <section className="a2-status-banner regular-class" aria-label="School day status: Regular Class">
          <div className="a2-status-icon-wrap" aria-hidden="true">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="a2-status-banner-content">
            <div className="a2-status-banner-header">
              <span className="a2-status-tag tag-regular">Regular Class</span>
              <span className="a2-status-date-badge">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {formatDisplayDate(dayStatus.date) || String(dayStatus.date)}
              </span>
            </div>
            <h2>Standard Academic Operations Active</h2>
            <p>
              Regular classes are running as scheduled. Student attendance sessions, volunteer
              teaching assignments, and homework verification are active across all cohorts.
            </p>
          </div>
          <div className="a2-status-banner-side-action">
            <Link to="/admin2/school-day-status" className="a2-status-link-btn">
              <span>Schedule Details</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      );
    }

    return null;
  };

  return (
    <>
      {renderDayStatusBanner()}

      <header className="a2-dashboard-head" aria-label="Dashboard Overview">
        <div>
          <div className="a2-dashboard-kicker">
            <span>ADMIN 2 MANAGEMENT</span>
            <span className="a2-dashboard-kicker-dot" />
            <span>OPERATIONAL OVERVIEW</span>
          </div>
          <h1 className="a2-dashboard-title">Dashboard</h1>
          <p className="a2-dashboard-subtitle">
            {data?.date
              ? `Today's school overview — ${formatDisplayDate(data.date)}`
              : "Today's school overview"}
          </p>
        </div>
        <div className="a2-actions">
          <Link
            className="a2-button a2-button-header"
            to="/admin2/school-day-status"
            title="Configure school day operating status"
          >
            <Calendar className="h-4 w-4" aria-hidden="true" />
            <span>Update Day Status</span>
          </Link>
        </div>
      </header>

      {loading && (
        <JaagoSkeleton variant="dashboard" message="Loading dashboard analytics…" />
      )}

      {error && (
        <div className="a2-dashboard-error-banner jg-feedback-in" role="alert">
          <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {!loading && !error && (
        <>
          {/* 1. Primary 6 KPI Cards */}
          <section className="a2-dashboard-stats-grid" aria-label="Dashboard statistics">
            {stats.map((item, idx) => {
              const IconComponent = item.icon;
              return (
                <Link
                  to={item.to}
                  key={item.id}
                  className={`a2-stat-card jg-card-enter tone-${item.tone}`}
                  style={{ "--jg-stagger": Math.min(idx, 10) }}
                  title={`View ${item.label}`}
                >
                  <div className="a2-stat-card-top">
                    <div
                      className="a2-stat-icon-wrapper"
                      style={{ backgroundColor: item.bgSoft, color: item.accentColor }}
                    >
                      <IconComponent className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="a2-stat-action-indicator">
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                  <div className="a2-stat-card-body">
                    <span className="a2-stat-card-label">{item.label}</span>
                    <div className="a2-stat-card-value">
                      <AnimatedNumber value={item.value} />
                    </div>
                    <span className="a2-stat-card-sublabel">{item.sublabel}</span>

                    {item.hasProgress && (
                      <div className="a2-stat-progress-wrap" aria-hidden="true">
                        <div
                          className="a2-stat-progress-bar jg-bar-animate"
                          style={{ width: `${Math.min(item.progressValue, 100)}%` }}
                        />
                      </div>
                    )}

                    <div className="a2-stat-secondary-row">
                      {item.statusDot && (
                        <span className={`a2-stat-dot dot-${item.statusDot}`} aria-hidden="true" />
                      )}
                      <span className="a2-stat-secondary-text">{item.secondaryText}</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </section>

          {/* 2. Operational Activity Summary Section */}
          <section className="a2-summary-section" aria-label="Operational Activity Summary">
            <div className="a2-section-head">
              <div>
                <span className="a2-section-kicker">ROSTER &amp; ATTENDANCE RECORDS</span>
                <h2 className="a2-section-title">Teaching Operations Summary</h2>
              </div>
              <span className="a2-section-badge">Verified System Records</span>
            </div>

            <div className="a2-activity-summary-grid">
              <div className="a2-summary-metric-card tone-green jg-card-enter" style={{ "--jg-stagger": 0 }}>
                <div className="a2-summary-metric-icon">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div className="a2-summary-metric-content">
                  <div className="a2-summary-metric-value">
                    <AnimatedNumber value={sessionsCompletedCount} />
                  </div>
                  <div className="a2-summary-metric-label">Assignments Dispatched</div>
                  <div className="a2-summary-metric-sub">Email delivery confirmed (SENT)</div>
                </div>
              </div>

              <div className="a2-summary-metric-card tone-gold jg-card-enter" style={{ "--jg-stagger": 1 }}>
                <div className="a2-summary-metric-icon">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div className="a2-summary-metric-content">
                  <div className="a2-summary-metric-value">
                    <AnimatedNumber value={presentStudents} />
                  </div>
                  <div className="a2-summary-metric-label">Present Learners Today</div>
                  <div className="a2-summary-metric-sub">
                    Recorded attendance ({totalStudents} enrolled)
                  </div>
                </div>
              </div>

              <div className="a2-summary-metric-card tone-teal jg-card-enter" style={{ "--jg-stagger": 2 }}>
                <div className="a2-summary-metric-icon">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div className="a2-summary-metric-content">
                  <div className="a2-summary-metric-value">
                    <AnimatedNumber value={subjectsCoveredCount} />
                  </div>
                  <div className="a2-summary-metric-label">Subjects Covered</div>
                  <div className="a2-summary-metric-sub">Active academic disciplines</div>
                </div>
              </div>

              <div className="a2-summary-metric-card tone-charcoal jg-card-enter" style={{ "--jg-stagger": 3 }}>
                <div className="a2-summary-metric-icon">
                  <Users className="h-5 w-5" />
                </div>
                <div className="a2-summary-metric-content">
                  <div className="a2-summary-metric-value">
                    <AnimatedNumber value={volunteersAssignedTotal} />
                  </div>
                  <div className="a2-summary-metric-label">Assigned Volunteers</div>
                  <div className="a2-summary-metric-sub">Faculty allocated across assignments</div>
                </div>
              </div>
            </div>
          </section>

          {/* 3. Teaching Analytics Charts */}
          <section className="a2-analytics-section" aria-label="Teaching Analytics">
            <div className="a2-section-head">
              <div>
                <span className="a2-section-kicker">INSTITUTIONAL METRICS</span>
                <h2 className="a2-section-title">Teaching &amp; Operational Analytics</h2>
              </div>
              <div className="a2-chart-legend-top">
                <span className="a2-chart-legend-item">
                  <span className="a2-legend-color-box bg-green" />
                  Teaching Duties
                </span>
                <span className="a2-chart-legend-item">
                  <span className="a2-legend-color-box bg-gold" />
                  Checking Duties
                </span>
              </div>
            </div>

            <div className="a2-dashboard-analytics-grid">
              {/* Chart 1: Daily Session Volume Timeline */}
              <div className="a2-chart-card">
                <div className="a2-chart-card-header">
                  <div>
                    <h3 className="a2-chart-title">Daily Session &amp; Duty Timeline</h3>
                    <p className="a2-chart-subtitle">
                      Daily volume of teaching and checking assignments across recent sessions
                    </p>
                  </div>
                  <span className="a2-chart-badge">
                    <TrendingUp className="h-3.5 w-3.5" />
                    <span>Recent Sessions</span>
                  </span>
                </div>

                <div className="a2-chart-container">
                  {timelineData.length === 0 ? (
                    <div className="a2-chart-empty-state">
                      <Calendar className="h-8 w-8 a2-chart-empty-icon jg-empty-icon" />
                      <h4>No Historical Sessions Recorded</h4>
                      <p>
                        Daily operational trends will appear as volunteer teaching and checking
                        duties are scheduled.
                      </p>
                      <Link to="/admin2/assignments" className="a2-chart-empty-btn">
                        <span>Schedule Assignment</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ) : isMounted ? (
                    <ResponsiveContainer width="100%" height={270}>
                      <BarChart
                        data={timelineData}
                        margin={{ top: 12, right: 12, left: -16, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0ebe1" vertical={false} />
                        <XAxis
                          dataKey="displayDate"
                          stroke="#7c8e83"
                          fontSize={12}
                          tickLine={false}
                          axisLine={{ stroke: "#e3d9c7" }}
                        />
                        <YAxis
                          stroke="#7c8e83"
                          fontSize={12}
                          tickLine={false}
                          axisLine={{ stroke: "#e3d9c7" }}
                          allowDecimals={false}
                        />
                        <Tooltip content={<CustomChartTooltip />} />
                        <Bar
                          dataKey="teaching"
                          name="Teaching"
                          fill="#0f4d33"
                          radius={[4, 4, 0, 0]}
                          isAnimationActive={!reducedMotion}
                          animationDuration={740}
                          animationEasing="ease-out"
                        />
                        <Bar
                          dataKey="checking"
                          name="Checking"
                          fill="#c89b3c"
                          radius={[4, 4, 0, 0]}
                          isAnimationActive={!reducedMotion}
                          animationDuration={740}
                          animationEasing="ease-out"
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="a2-chart-loading-placeholder" />
                  )}
                </div>
              </div>

              {/* Chart 2: Subject-wise Teaching Distribution */}
              <div className="a2-chart-card">
                <div className="a2-chart-card-header">
                  <div>
                    <h3 className="a2-chart-title">Subject-Wise Teaching Activity</h3>
                    <p className="a2-chart-subtitle">
                      Curriculum distribution across teaching and checking duties
                    </p>
                  </div>
                  <span className="a2-chart-badge">
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>{subjectData.length} Subjects</span>
                  </span>
                </div>

                <div className="a2-chart-container">
                  {subjectData.length === 0 ? (
                    <div className="a2-chart-empty-state">
                      <BookOpen className="h-8 w-8 a2-chart-empty-icon jg-empty-icon" />
                      <h4>No Subject Activity Available</h4>
                      <p>
                        Subject breakdown will automatically populate as assignments are assigned to
                        teaching faculty.
                      </p>
                      <Link to="/admin2/volunteers" className="a2-chart-empty-btn">
                        <span>View Volunteers</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ) : isMounted ? (
                    <ResponsiveContainer width="100%" height={270}>
                      <BarChart
                        data={subjectData}
                        margin={{ top: 12, right: 12, left: -16, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0ebe1" vertical={false} />
                        <XAxis
                          dataKey="subject"
                          stroke="#7c8e83"
                          fontSize={12}
                          tickLine={false}
                          axisLine={{ stroke: "#e3d9c7" }}
                        />
                        <YAxis
                          stroke="#7c8e83"
                          fontSize={12}
                          tickLine={false}
                          axisLine={{ stroke: "#e3d9c7" }}
                          allowDecimals={false}
                        />
                        <Tooltip content={<CustomChartTooltip />} />
                        <Bar
                          dataKey="teaching"
                          name="Teaching"
                          fill="#0f4d33"
                          stackId="a"
                          radius={[0, 0, 0, 0]}
                          isAnimationActive={!reducedMotion}
                          animationDuration={740}
                          animationEasing="ease-out"
                        />
                        <Bar
                          dataKey="checking"
                          name="Checking"
                          fill="#c89b3c"
                          stackId="a"
                          radius={[4, 4, 0, 0]}
                          isAnimationActive={!reducedMotion}
                          animationDuration={740}
                          animationEasing="ease-out"
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="a2-chart-loading-placeholder" />
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* 4. Recent Educational Activity Section */}
          <section className="a2-recent-activity-panel" aria-label="Recent Operational Activity">
            <div className="a2-section-head">
              <div>
                <span className="a2-section-kicker">OPERATIONAL STREAM</span>
                <h2 className="a2-section-title">Recent Educational Activity</h2>
              </div>
              <Link to="/admin2/assignments" className="a2-section-link">
                <span>View Full Assignment History</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {recentAssignments.length === 0 ? (
              <div className="a2-activity-empty-state">
                <FileText className="h-7 w-7 a2-activity-empty-icon jg-empty-icon" aria-hidden="true" />
                <p>No recent educational duty assignments recorded in the system.</p>
                <Link to="/admin2/assignments" className="a2-activity-empty-link">
                  Create First Assignment
                </Link>
              </div>
            ) : (
              <div className="a2-activity-table-wrap">
                <table className="a2-activity-table">
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Volunteer</th>
                      <th scope="col">Curriculum &amp; Class</th>
                      <th scope="col">Task</th>
                      <th scope="col">Modules</th>
                      <th scope="col">Dispatch Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentAssignments.map((a, idx) => {
                      const isTeaching = a.task === "TEACHING";
                      const isSent = a.email_status === "SENT";
                      const isFailed = a.email_status === "FAILED";

                      return (
                        <tr key={a.id} className="jg-row-enter" style={{ "--jg-stagger": Math.min(idx, 10) }}>
                          <td className="a2-col-date">
                            <span className="a2-date-text">
                              {formatChartDate(a.assignment_date) || a.assignment_date}
                            </span>
                          </td>
                          <td className="a2-col-volunteer">
                            <strong className="a2-volunteer-name">
                              {a.volunteer_name || "Volunteer"}
                            </strong>
                            {a.volunteer_user_id && (
                              <span className="a2-volunteer-id">{a.volunteer_user_id}</span>
                            )}
                          </td>
                          <td className="a2-col-curriculum">
                            <span className="a2-curriculum-subject">
                              {a.volunteer_subject || "General"}
                            </span>
                            <span className="a2-curriculum-divider">•</span>
                            <span className="a2-curriculum-class">
                              {a.assigned_class_display || a.assigned_class || "Assigned Cohort"}
                            </span>
                          </td>
                          <td className="a2-col-task">
                            <span
                              className={`a2-task-pill ${isTeaching ? "pill-teaching" : "pill-checking"}`}
                            >
                              {a.task_display || (isTeaching ? "Teaching" : "Checking")}
                            </span>
                          </td>
                          <td className="a2-col-modules">
                            {a.modules && a.modules.length > 0 ? (
                              <span className="a2-modules-badge" title="Teaching modules attached">
                                <FileText className="h-3 w-3" />
                                <span>
                                  {a.modules.length} module{a.modules.length > 1 ? "s" : ""}
                                </span>
                              </span>
                            ) : (
                              <span className="a2-modules-none">—</span>
                            )}
                          </td>
                          <td className="a2-col-status">
                            <span
                              className={`a2-status-chip ${
                                isSent ? "status-sent" : isFailed ? "status-failed" : "status-pending"
                              }`}
                            >
                              {isSent ? (
                                <>
                                  <CheckCircle2 className="h-3 w-3" />
                                  <span>Dispatched</span>
                                </>
                              ) : isFailed ? (
                                <>
                                  <AlertCircle className="h-3 w-3" />
                                  <span>Failed</span>
                                </>
                              ) : (
                                <>
                                  <Clock className="h-3 w-3" />
                                  <span>Pending</span>
                                </>
                              )}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* 5. Management Continuity Notice */}
      <section className="a2-continuity-panel" aria-label="Administrative Continuity Information">
        <div className="a2-continuity-header">
          <div className="a2-continuity-icon-wrap" aria-hidden="true">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="a2-continuity-title-wrap">
            <div className="a2-continuity-badge">ADMINISTRATIVE CONTINUITY</div>
            <h3>Management remains open</h3>
          </div>
        </div>
        <p className="a2-continuity-description">
          Admin2 can continue managing students, volunteers, cautions, access requests, assignment
          history, and daily records throughout the holiday.
        </p>
        <div className="a2-continuity-quicklinks">
          <span className="a2-continuity-nav-label">Quick Management Access:</span>
          <div className="a2-continuity-pills">
            <Link to="/admin2/students" className="a2-continuity-pill">
              <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Students</span>
            </Link>
            <Link to="/admin2/volunteers" className="a2-continuity-pill">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Volunteers</span>
            </Link>
            <Link to="/admin2/assignments" className="a2-continuity-pill">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Assignments</span>
            </Link>
            <Link to="/admin2/access-requests" className="a2-continuity-pill">
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Access Requests</span>
            </Link>
            <Link to="/admin2/caution" className="a2-continuity-pill">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cautions</span>
            </Link>
            <Link to="/admin2/holidays" className="a2-continuity-pill">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Academic Calendar</span>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
