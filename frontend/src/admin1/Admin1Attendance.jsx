import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  AlertCircle,
  AlertTriangle,
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Filter,
  GraduationCap,
  Percent,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  TrendingUp,
  UserCheck,
  Users,
  UserX,
  X,
} from "lucide-react";

import API from "../services/api";
import "./Admin1Attendance.css";
import JaagoBg from "../admin2/JaagoBg";
import Admin1Header from "./Admin1Header";
import { ClassAttendanceBarChart } from "./AttendanceCharts";
import { AnimatedNumber, JaagoSkeleton } from "../student/MotionPrimitives";

function getInitials(name) {
  if (!name) return "?";
  const parts = name.trim().split(" ");
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function secondsUntil(isoTime) {
  if (!isoTime) return 0;
  const diff = Math.round((new Date(isoTime).getTime() - Date.now()) / 1000);
  return Math.max(diff, 0);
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

export default function Admin1Attendance() {
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [holiday, setHoliday] = useState(null);
  const [secondsRemaining, setSecondsRemaining] = useState(0);

  const [students, setStudents] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [todaySummary, setTodaySummary] = useState(null);

  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [message, setMessage] = useState("");
  const [saveSuccessMsg, setSaveSuccessMsg] = useState("");

  // Filters & Search for Students
  const [selectedClass, setSelectedClass] = useState("ALL");
  const [studentStatusFilter, setStudentStatusFilter] = useState("ALL");
  const [studentSearchQuery, setStudentSearchQuery] = useState("");

  // Filters for Volunteers
  const [volunteerTaskFilter, setVolunteerTaskFilter] = useState("ALL");

  // Modal State for Special Added Volunteer
  const [showVolunteerModal, setShowVolunteerModal] = useState(false);
  const [availableVolunteers, setAvailableVolunteers] = useState([]);
  const [selectedAvailableId, setSelectedAvailableId] = useState(null);
  const [newVolunteerRole, setNewVolunteerRole] = useState("TEACHING");
  const [addingVolunteer, setAddingVolunteer] = useState(false);

  /* ========================================================
       LOAD TODAY'S SESSION-DEPENDENT DATA
       ======================================================== */

  const loadStudentsAndVolunteers = useCallback(async () => {
    try {
      const [studentRes, volunteerRes] = await Promise.all([
        API.get("/attendance/students/"),
        API.get("/attendance/volunteers/current/"),
      ]);

      setStudents(studentRes.data.students || []);
      setVolunteers(volunteerRes.data.volunteers || []);
    } catch (error) {
      setMessage(error?.response?.data?.error || "Unable to load today's attendance data.");
    }
  }, []);

  const loadTodaySummary = useCallback(async () => {
    try {
      const summaryRes = await API.get("/attendance/summary/");
      setTodaySummary(summaryRes.data);
    } catch {
      // Summary is supplementary; do not block main flow if unavailable
    }
  }, []);

  const loadSession = useCallback(async () => {
    setLoading(true);
    setMessage("");
    try {
      const response = await API.get("/attendance/session/current/");

      if (response.data.holiday) {
        setHoliday(response.data.holiday);
        setSession(null);
      } else {
        setHoliday(null);
        setSession(response.data.session);

        if (response.data.session) {
          setSecondsRemaining(secondsUntil(response.data.session.expires_at));
          await loadStudentsAndVolunteers();
        } else {
          setStudents([]);
          setVolunteers([]);
          await loadTodaySummary();
        }
      }
    } catch (error) {
      setMessage(error?.response?.data?.error || "Unable to check today's attendance session.");
    } finally {
      setLoading(false);
    }
  }, [loadStudentsAndVolunteers, loadTodaySummary]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  /* ========================================================
       SESSION COUNTDOWN TIMER
       ======================================================== */

  useEffect(() => {
    if (!session) return undefined;

    const timer = setInterval(() => {
      setSecondsRemaining((previous) => {
        if (previous <= 1) {
          clearInterval(timer);
          loadSession();
          return 0;
        }
        return previous - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [session, loadSession]);

  /* ========================================================
       START / END SESSION
       ======================================================== */

  const startSession = async () => {
    setStarting(true);
    setMessage("");
    try {
      const response = await API.post("/attendance/session/start/");
      setSession(response.data.session);
      setSecondsRemaining(secondsUntil(response.data.session.expires_at));
      await loadStudentsAndVolunteers();
    } catch (error) {
      setMessage(error?.response?.data?.error || "Unable to start the attendance session.");
    } finally {
      setStarting(false);
    }
  };

  const endSession = async () => {
    try {
      await API.post("/attendance/session/end/");
    } catch {
      // Even if already expired, reflect closed state
    } finally {
      setSession(null);
      setStudents([]);
      setVolunteers([]);
      await loadSession();
    }
  };

  /* ========================================================
       STUDENT ATTENDANCE TOGGLE (AUTOSAVING)
       ======================================================== */

  const setStudentStatus = async (studentId, newStatus) => {
    // Optimistic UI update
    setStudents((previous) =>
      previous.map((student) =>
        student.student_id === studentId ? { ...student, status: newStatus } : student,
      ),
    );

    try {
      await API.post("/attendance/students/save/", {
        student: studentId,
        status: newStatus,
      });
      setSaveSuccessMsg("Attendance saved");
      setTimeout(() => setSaveSuccessMsg(""), 1800);
    } catch (error) {
      setMessage(error?.response?.data?.error || "Unable to save that student's attendance.");
      loadStudentsAndVolunteers();
    }
  };

  /* ========================================================
       VOLUNTEER ATTENDANCE TOGGLE (AUTOSAVING)
       ======================================================== */

  const setVolunteerStatus = async (attendanceId, newStatus, task) => {
    // Optimistic UI update
    setVolunteers((previous) =>
      previous.map((volunteer) =>
        volunteer.id === attendanceId ? { ...volunteer, status: newStatus } : volunteer,
      ),
    );

    try {
      await API.post("/attendance/volunteers/save/", {
        volunteer: volunteers.find((v) => v.id === attendanceId)?.volunteer,
        status: newStatus,
        task,
      });
      setSaveSuccessMsg("Faculty attendance saved");
      setTimeout(() => setSaveSuccessMsg(""), 1800);
    } catch (error) {
      setMessage(error?.response?.data?.error || "Unable to save that volunteer's attendance.");
      loadStudentsAndVolunteers();
    }
  };

  /* ========================================================
       ADD VOLUNTEER (SPECIAL ADDED) MODAL
       ======================================================== */

  const openVolunteerModal = async () => {
    setMessage("");
    try {
      const response = await API.get("/attendance/volunteers/");
      const alreadyIn = new Set(volunteers.map((v) => v.volunteer));
      const free = (response.data.volunteers || []).filter((v) => !alreadyIn.has(v.id));

      setAvailableVolunteers(free);
      setSelectedAvailableId(free[0]?.id ?? null);
      setNewVolunteerRole("TEACHING");
      setShowVolunteerModal(true);
    } catch (error) {
      setMessage(error?.response?.data?.error || "Unable to load available volunteers.");
      setAvailableVolunteers([]);
      setSelectedAvailableId(null);
      setShowVolunteerModal(true);
    }
  };

  const addVolunteer = async () => {
    const volunteer = availableVolunteers.find((item) => item.id === selectedAvailableId);
    if (!volunteer) return;

    setAddingVolunteer(true);
    try {
      const response = await API.post("/attendance/volunteers/add/", {
        volunteer: volunteer.id,
        task: newVolunteerRole,
      });

      setVolunteers((previous) => [...previous, response.data.attendance]);
      setAvailableVolunteers((previous) => previous.filter((item) => item.id !== volunteer.id));
      setShowVolunteerModal(false);
      setMessage(`${volunteer.name} added as Special Added.`);
    } catch (error) {
      setMessage(error?.response?.data?.error || "Unable to add volunteer.");
    } finally {
      setAddingVolunteer(false);
    }
  };

  /* ========================================================
       COMPUTED METRICS & FILTERING
       ======================================================== */

  // Active student pool (from live session, or fallback to today's summary)
  const activeStudentList = session ? students : (todaySummary?.students || []);
  const activeVolunteerList = session ? volunteers : (todaySummary?.volunteers || []);

  const totalStudentsCount = activeStudentList.length;
  const presentStudentsCount = activeStudentList.filter((s) => s.status === "PRESENT").length;
  const absentStudentsCount = activeStudentList.filter((s) => s.status === "ABSENT").length;
  const attendanceRate = totalStudentsCount > 0 ? Math.round((presentStudentsCount / totalStudentsCount) * 100) : 0;

  const totalVolunteersCount = activeVolunteerList.length;
  const presentVolunteersCount = activeVolunteerList.filter((v) => v.status === "PRESENT").length;
  const teachingVolunteersCount = activeVolunteerList.filter((v) => v.task === "TEACHING" && v.status === "PRESENT").length;
  const checkingVolunteersCount = activeVolunteerList.filter((v) => v.task === "CHECKING" && v.status === "PRESENT").length;

  // Extract unique classes dynamically for filter tabs
  const uniqueClasses = useMemo(() => {
    const set = new Set();
    activeStudentList.forEach((s) => {
      const c = s.class || s.student_class;
      if (c) set.add(c);
    });
    return Array.from(set).sort();
  }, [activeStudentList]);

  // Filtered Students
  const filteredStudents = useMemo(() => {
    return activeStudentList.filter((s) => {
      const studentClass = s.class || s.student_class || "";
      if (selectedClass !== "ALL" && studentClass !== selectedClass) return false;

      if (studentStatusFilter !== "ALL" && s.status !== studentStatusFilter) return false;

      if (studentSearchQuery.trim()) {
        const query = studentSearchQuery.toLowerCase();
        const nameMatch = (s.name || s.student_name || "").toLowerCase().includes(query);
        const rollMatch = (s.roll_no || "").toLowerCase().includes(query);
        if (!nameMatch && !rollMatch) return false;
      }

      return true;
    });
  }, [activeStudentList, selectedClass, studentStatusFilter, studentSearchQuery]);

  // Filtered Volunteers
  const filteredVolunteers = useMemo(() => {
    return activeVolunteerList.filter((v) => {
      if (volunteerTaskFilter !== "ALL" && v.task !== volunteerTaskFilter) return false;
      return true;
    });
  }, [activeVolunteerList, volunteerTaskFilter]);

  /* ========================================================
       RENDER
       ======================================================== */

  if (loading) {
    return (
      <div className="admin-attendance-page">
        <JaagoBg />
        <div className="jg-page-enter" style={{ paddingTop: "12px" }}>
          <JaagoSkeleton variant="dashboard" message="Loading Admin 1 Academic Operations…" />
        </div>
      </div>
    );
  }

  return (
    <div className="admin-attendance-page">
      <JaagoBg />

      {/* Top Reusable Executive Header */}
      <Admin1Header
        activeTab="attendance"
        session={session}
        secondsRemaining={secondsRemaining}
        starting={starting}
        onStartSession={startSession}
        onEndSession={endSession}
        holiday={holiday}
      />

      <div className="jg-page-enter">
      {/* Flash / Status Messages */}
      {message && (
        <div className="a1-alert-banner warning jg-feedback-in" role="alert">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{message}</span>
          <button type="button" className="a1-alert-close" onClick={() => setMessage("")}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {saveSuccessMsg && (
        <div className="a1-toast-notification" aria-live="polite">
          <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {/* Holiday State Display */}
      {holiday && (
        <section className="a1-holiday-card" aria-label="School Holiday Notice">
          <div className="a1-holiday-badge">CAMPUS OPERATIONS NOTICE</div>
          <h2>🏖 Today is a School Holiday</h2>
          <p className="a1-holiday-subtitle">
            <strong>{holiday.name}</strong> — {formatDisplayDate(holiday.date)}
          </p>
          <p className="a1-holiday-desc">
            Classroom teaching, student attendance tracking, and volunteer duty assignments are
            paused for today. Administrative logs and historical records remain fully accessible.
          </p>
          <div className="a1-holiday-actions">
            <Link to="/admin1/history" className="a1-btn-primary secondary">
              View Past Attendance Sessions
            </Link>
            <Link to="/" className="a1-btn-primary">
              Portal Home
            </Link>
          </div>
        </section>
      )}

      {/* Inactive Session Notice & Preparation Card */}
      {!holiday && !session && (
        <section className="a1-session-prep-banner" aria-label="Session Inactive Preparation">
          <div className="a1-prep-content">
            <div className="a1-prep-badge">DAILY ATTENDANCE PROTOCOL</div>
            <h2>Attendance Session is Currently Inactive</h2>
            <p>
              Starting the session opens the official <strong>10-minute classroom attendance window</strong>.
              All registered student rosters and Admin 2 assigned faculty will be loaded for marking.
            </p>
            {todaySummary?.session ? (
              <div className="a1-completed-session-note">
                <Check className="h-4 w-4 text-emerald-700 mr-1.5" />
                <span>
                  Today&apos;s session was completed on {todaySummary.session.session_date}.
                  Summary metrics and recorded rosters are displayed below.
                </span>
              </div>
            ) : null}
          </div>
          <div className="a1-prep-action">
            <button
              type="button"
              className="a1-btn-start-hero"
              disabled={starting}
              onClick={startSession}
            >
              <Play className="h-5 w-5 fill-current mr-2" aria-hidden="true" />
              <span>{starting ? "Starting Session…" : "Start Attendance Session"}</span>
            </button>
          </div>
        </section>
      )}

      {/* Educational Summary Statistics (6 KPI Cards) */}
      {!holiday && (
        <section className="a1-metrics-grid jg-fade-up" aria-label="Classroom Key Metrics">
          <div className="a1-metric-card tone-green jg-card-enter" style={{ "--jg-stagger": 0 }}>
            <div className="a1-metric-header">
              <span className="a1-metric-title">Total Students</span>
              <div className="a1-metric-icon">
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <div className="a1-metric-value">
              <AnimatedNumber value={totalStudentsCount} />
            </div>
            <div className="a1-metric-desc">Registered learners in cohort</div>
          </div>

          <div className="a1-metric-card tone-green jg-card-enter" style={{ "--jg-stagger": 1 }}>
            <div className="a1-metric-header">
              <span className="a1-metric-title">Students Present</span>
              <div className="a1-metric-icon">
                <UserCheck className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <div className="a1-metric-value">
              <AnimatedNumber value={presentStudentsCount} />
            </div>
            <div className="a1-metric-desc">
              <span className="a1-metric-pill green">{attendanceRate}% Attendance</span>
            </div>
          </div>

          <div className="a1-metric-card tone-red jg-card-enter" style={{ "--jg-stagger": 2 }}>
            <div className="a1-metric-header">
              <span className="a1-metric-title">Students Absent</span>
              <div className="a1-metric-icon">
                <UserX className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <div className="a1-metric-value">
              <AnimatedNumber value={absentStudentsCount} />
            </div>
            <div className="a1-metric-desc">Unverified / absent today</div>
          </div>

          <div className="a1-metric-card tone-gold jg-card-enter" style={{ "--jg-stagger": 3 }}>
            <div className="a1-metric-header">
              <span className="a1-metric-title">Attendance Rate</span>
              <div className="a1-metric-icon">
                <Percent className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <div className="a1-metric-value">
              <AnimatedNumber value={attendanceRate} suffix="%" />
            </div>
            <div className="a1-metric-progress-wrap">
              <div
                className="a1-metric-progress-bar jg-bar-animate"
                style={{ width: `${Math.min(attendanceRate, 100)}%` }}
              />
            </div>
          </div>

          <div className="a1-metric-card tone-teal jg-card-enter" style={{ "--jg-stagger": 4 }}>
            <div className="a1-metric-header">
              <span className="a1-metric-title">Faculty Volunteers</span>
              <div className="a1-metric-icon">
                <Users className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <div className="a1-metric-value">
              <AnimatedNumber value={presentVolunteersCount} />{" "}
              <span className="text-sm font-normal text-[var(--a1-muted)]">/ {totalVolunteersCount}</span>
            </div>
            <div className="a1-metric-desc">
              {teachingVolunteersCount} Teaching • {checkingVolunteersCount} Checking
            </div>
          </div>

          <div className="a1-metric-card tone-indigo jg-card-enter" style={{ "--jg-stagger": 5 }}>
            <div className="a1-metric-header">
              <span className="a1-metric-title">Session Compliance</span>
              <div className="a1-metric-icon">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <div className="a1-metric-value">
              {session?.is_active ? "10m Active" : "Standard"}
            </div>
            <div className="a1-metric-desc">
              {session?.is_active ? "Timer actively counting down" : "10-minute daily window"}
            </div>
          </div>
        </section>
      )}

      {/* Classroom Analytics Section: Progress Bar & Class Comparison Chart */}
      {!holiday && totalStudentsCount > 0 && (
        <section className="a1-analytics-banner" aria-label="Classroom Attendance Analytics">
          <div className="a1-analytics-col">
            <div className="a1-analytics-title-wrap">
              <h3 className="a1-analytics-title">Class-wise Attendance Distribution</h3>
              <p className="a1-analytics-subtitle">Real-time attendance comparison by cohort</p>
            </div>
            <ClassAttendanceBarChart students={activeStudentList} />
          </div>

          <div className="a1-analytics-col a1-ratio-col">
            <div className="a1-analytics-title-wrap">
              <h3 className="a1-analytics-title">Present vs Absent Ratio</h3>
              <p className="a1-analytics-subtitle">Classroom participation proportion</p>
            </div>

            <div className="a1-ratio-visual-wrap">
              <div className="a1-ratio-segmented-bar">
                <div
                  className="a1-seg-present jg-bar-animate"
                  style={{ width: `${attendanceRate}%` }}
                  title={`Present: ${presentStudentsCount} (${attendanceRate}%)`}
                />
                <div
                  className="a1-seg-absent jg-bar-animate"
                  style={{ width: `${100 - attendanceRate}%` }}
                  title={`Absent: ${absentStudentsCount} (${100 - attendanceRate}%)`}
                />
              </div>

              <div className="a1-ratio-legend">
                <div className="a1-legend-item">
                  <span className="a1-legend-dot present" />
                  <span>Present: <strong>{presentStudentsCount}</strong> ({attendanceRate}%)</span>
                </div>
                <div className="a1-legend-item">
                  <span className="a1-legend-dot absent" />
                  <span>Absent: <strong>{absentStudentsCount}</strong> ({100 - attendanceRate}%)</span>
                </div>
              </div>
            </div>

            <div className="a1-academic-note">
              <BookOpen className="h-4 w-4 text-[var(--a1-green)] shrink-0" aria-hidden="true" />
              <span>
                Standard classroom policy: Daily attendance is recorded during the first 10 minutes.
                All student XP transactions and daily activity scores depend on verified presence.
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Attendance Taking Workspace (Students & Volunteers Side-by-Side) */}
      {!holiday && (
        <div className="a1-attendance-workspace-grid">
          {/* STUDENT ATTENDANCE SECTION */}
          <section className="a1-workspace-panel" aria-label="Student Attendance Roster">
            <div className="a1-panel-header">
              <div className="a1-panel-title-group">
                <span className="a1-panel-kicker">STUDENT ROSTER</span>
                <h3 className="a1-panel-title">Classroom Attendance</h3>
              </div>
              <span className="a1-counter-badge">
                {presentStudentsCount} / {totalStudentsCount} Present
              </span>
            </div>

            {/* Filter and Search Bar */}
            <div className="a1-filter-bar">
              {/* Cohort Tabs */}
              <div className="a1-cohort-tabs" role="tablist" aria-label="Class Filter">
                <button
                  type="button"
                  className={`a1-cohort-pill ${selectedClass === "ALL" ? "active" : ""}`}
                  onClick={() => setSelectedClass("ALL")}
                >
                  All Cohorts ({totalStudentsCount})
                </button>
                {uniqueClasses.map((cls) => {
                  const classCount = activeStudentList.filter(
                    (s) => (s.class || s.student_class) === cls,
                  ).length;
                  return (
                    <button
                      type="button"
                      key={cls}
                      className={`a1-cohort-pill ${selectedClass === cls ? "active" : ""}`}
                      onClick={() => setSelectedClass(cls)}
                    >
                      {cls} ({classCount})
                    </button>
                  );
                })}
              </div>

              {/* Status and Search Controls */}
              <div className="a1-controls-row">
                <div className="a1-search-box">
                  <Search className="a1-search-icon" aria-hidden="true" />
                  <input
                    type="text"
                    placeholder="Search by student name or roll #…"
                    value={studentSearchQuery}
                    onChange={(e) => setStudentSearchQuery(e.target.value)}
                    className="a1-search-input"
                  />
                  {studentSearchQuery && (
                    <button
                      type="button"
                      className="a1-search-clear"
                      onClick={() => setStudentSearchQuery("")}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <div className="a1-status-filter-pills">
                  {["ALL", "PRESENT", "ABSENT"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`a1-status-pill ${studentStatusFilter === st ? "active" : ""}`}
                      onClick={() => setStudentStatusFilter(st)}
                    >
                      {st === "ALL" ? "All" : st === "PRESENT" ? "Present" : "Absent"}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Student List */}
            <div className="a1-scrollable-roster">
              {filteredStudents.length === 0 ? (
                <div className="a1-empty-roster">
                  <GraduationCap className="jg-empty-icon h-8 w-8 text-[var(--a1-muted)] mb-2" />
                  <p className="a1-empty-title">No students found matching your filter criteria.</p>
                  <span className="a1-empty-desc">
                    Try clearing search or selecting &quot;All Cohorts&quot;.
                  </span>
                </div>
              ) : (
                filteredStudents.map((student, idx) => {
                  const studentId = student.student_id || student.student || student.id;
                  const studentName = student.name || student.student_name || "Unknown Student";
                  const studentClass = student.class || student.student_class || "General";
                  const rollNo = student.roll_no || "—";
                  const isPresent = student.status === "PRESENT";
                  const isSessionActive = Boolean(session?.is_active);

                  return (
                    <div
                      className={`a1-roster-row jg-row-enter ${isPresent ? "row-present" : "row-absent"}`}
                      style={{ "--jg-stagger": Math.min(idx, 10) }}
                      key={studentId}
                    >
                      <div className="a1-person-avatar">
                        {getInitials(studentName)}
                      </div>
                      <div className="a1-person-details">
                        <strong className="a1-person-name">{studentName}</strong>
                        <div className="a1-person-meta">
                          <span className="a1-roll-pill">Roll: {rollNo}</span>
                          <span className="a1-class-pill">{studentClass}</span>
                        </div>
                      </div>

                      {/* Present / Absent Action Buttons */}
                      <div className="a1-toggle-group" role="group" aria-label={`Attendance for ${studentName}`}>
                        <button
                          type="button"
                          disabled={!isSessionActive}
                          className={`a1-toggle-btn present ${isPresent ? "active" : ""}`}
                          onClick={() => setStudentStatus(studentId, "PRESENT")}
                          title={isSessionActive ? `Mark ${studentName} Present` : "Session is inactive"}
                        >
                          <Check className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                          <span>Present</span>
                        </button>
                        <button
                          type="button"
                          disabled={!isSessionActive}
                          className={`a1-toggle-btn absent ${!isPresent ? "active" : ""}`}
                          onClick={() => setStudentStatus(studentId, "ABSENT")}
                          title={isSessionActive ? `Mark ${studentName} Absent` : "Session is inactive"}
                        >
                          <X className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                          <span>Absent</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* VOLUNTEER FACULTY ATTENDANCE SECTION */}
          <section className="a1-workspace-panel" aria-label="Volunteer Faculty Attendance">
            <div className="a1-panel-header">
              <div className="a1-panel-title-group">
                <span className="a1-panel-kicker">FACULTY ROSTER</span>
                <h3 className="a1-panel-title">Teaching &amp; Checking Duty</h3>
              </div>
              <span className="a1-counter-badge">
                {presentVolunteersCount} / {totalVolunteersCount} Present
              </span>
            </div>

            {/* Volunteer Task Filters */}
            <div className="a1-filter-bar">
              <div className="a1-cohort-tabs" role="tablist" aria-label="Faculty Task Filter">
                {["ALL", "TEACHING", "CHECKING"].map((task) => (
                  <button
                    key={task}
                    type="button"
                    className={`a1-cohort-pill ${volunteerTaskFilter === task ? "active" : ""}`}
                    onClick={() => setVolunteerTaskFilter(task)}
                  >
                    {task === "ALL" ? `All Faculty (${totalVolunteersCount})` : task === "TEACHING" ? `Teaching (${activeVolunteerList.filter((v) => v.task === "TEACHING").length})` : `Checking (${activeVolunteerList.filter((v) => v.task === "CHECKING").length})`}
                  </button>
                ))}
              </div>
            </div>

            {/* Volunteer List */}
            <div className="a1-scrollable-roster">
              {filteredVolunteers.length === 0 ? (
                <div className="a1-empty-roster">
                  <Users className="jg-empty-icon h-8 w-8 text-[var(--a1-muted)] mb-2" />
                  <p className="a1-empty-title">No volunteers scheduled for today&apos;s session.</p>
                  <span className="a1-empty-desc">
                    Assignments are dispatched by Admin 2 or added via Special Added below.
                  </span>
                </div>
              ) : (
                filteredVolunteers.map((vol, idx) => {
                  const volId = vol.id;
                  const volName = vol.volunteer_name || "Faculty Member";
                  const volUserId = vol.user_id || "V-ID";
                  const subject = vol.subject || "General";
                  const task = vol.task || "TEACHING";
                  const isPresent = vol.status === "PRESENT";
                  const source = vol.attendance_source || "ASSIGNED";
                  const isSessionActive = Boolean(session?.is_active);

                  return (
                    <div
                      className={`a1-roster-row jg-row-enter ${isPresent ? "row-present" : "row-absent"}`}
                      style={{ "--jg-stagger": Math.min(idx, 10) }}
                      key={volId}
                    >
                      <div className="a1-person-avatar faculty">
                        {getInitials(volName)}
                      </div>
                      <div className="a1-person-details">
                        <strong className="a1-person-name">{volName}</strong>
                        <div className="a1-person-meta">
                          <span className="a1-faculty-id-pill">{volUserId}</span>
                          <span className="a1-subject-pill">{subject}</span>
                          <span className={`a1-task-badge ${task === "TEACHING" ? "task-teaching" : "task-checking"}`}>
                            {task}
                          </span>
                          {source === "SPECIAL_ADDED" && (
                            <span className="a1-special-pill">Special Added</span>
                          )}
                        </div>
                      </div>

                      {/* Present / Absent Action Buttons */}
                      <div className="a1-toggle-group" role="group" aria-label={`Attendance for ${volName}`}>
                        <button
                          type="button"
                          disabled={!isSessionActive}
                          className={`a1-toggle-btn present ${isPresent ? "active" : ""}`}
                          onClick={() => setVolunteerStatus(volId, "PRESENT", task)}
                          title={isSessionActive ? `Mark ${volName} Present` : "Session is inactive"}
                        >
                          <Check className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                          <span>Present</span>
                        </button>
                        <button
                          type="button"
                          disabled={!isSessionActive}
                          className={`a1-toggle-btn absent ${!isPresent ? "active" : ""}`}
                          onClick={() => setVolunteerStatus(volId, "ABSENT", task)}
                          title={isSessionActive ? `Mark ${volName} Absent` : "Session is inactive"}
                        >
                          <X className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                          <span>Absent</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Panel Footer: Add Special Added Volunteer Button */}
            <div className="a1-panel-footer">
              <button
                type="button"
                className="a1-btn-add-volunteer"
                onClick={openVolunteerModal}
                disabled={!session?.is_active}
                title={session?.is_active ? "Add substitute or unassigned volunteer" : "Active session required"}
              >
                <Plus className="h-4 w-4 mr-1.5" aria-hidden="true" />
                <span>+ Add Volunteer (Special Added)</span>
              </button>
            </div>
          </section>
        </div>
      )}
      </div>

      {/* SPECIAL ADDED VOLUNTEER MODAL */}
      {showVolunteerModal && (
        <div className="a1-modal-backdrop jg-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-vol-title">
          <div className="a1-modal-card jg-modal-card">
            <div className="a1-modal-header">
              <div>
                <span className="a1-modal-kicker">ON-GROUND ALLOCATION</span>
                <h3 id="modal-vol-title" className="a1-modal-title">Add Volunteer (Special Added)</h3>
                <p className="a1-modal-subtitle">
                  Assign an active registered volunteer for today&apos;s classroom operations.
                </p>
              </div>
              <button
                type="button"
                className="a1-modal-close-btn"
                onClick={() => setShowVolunteerModal(false)}
                title="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="a1-modal-body">
              {availableVolunteers.length === 0 ? (
                <div className="a1-modal-empty">
                  <Users className="h-8 w-8 text-[var(--a1-muted)] mb-2" />
                  <strong>No available volunteers</strong>
                  <p>All active registered volunteers are already in today&apos;s attendance roster.</p>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    addVolunteer();
                  }}
                  className="a1-modal-form"
                >
                  <label className="a1-form-field">
                    <span className="a1-field-label">Select Volunteer</span>
                    <select
                      className="a1-select-input"
                      value={selectedAvailableId ?? ""}
                      onChange={(e) => setSelectedAvailableId(Number(e.target.value))}
                      required
                    >
                      {availableVolunteers.map((vol) => (
                        <option key={vol.id} value={vol.id}>
                          {vol.user_id} — {vol.name} ({vol.subject || "General"})
                        </option>
                      ))}
                    </select>
                  </label>

                  <fieldset className="a1-form-field">
                    <legend className="a1-field-label">Operational Task Assignment</legend>
                    <div className="a1-radio-grid">
                      <label
                        className={`a1-radio-card ${newVolunteerRole === "TEACHING" ? "active" : ""}`}
                      >
                        <input
                          type="radio"
                          name="role-select"
                          value="TEACHING"
                          checked={newVolunteerRole === "TEACHING"}
                          onChange={() => setNewVolunteerRole("TEACHING")}
                        />
                        <div className="a1-radio-text">
                          <strong>Teaching Duty</strong>
                          <span>Direct classroom instruction and lesson delivery</span>
                        </div>
                      </label>

                      <label
                        className={`a1-radio-card ${newVolunteerRole === "CHECKING" ? "active" : ""}`}
                      >
                        <input
                          type="radio"
                          name="role-select"
                          value="CHECKING"
                          checked={newVolunteerRole === "CHECKING"}
                          onChange={() => setNewVolunteerRole("CHECKING")}
                        />
                        <div className="a1-radio-text">
                          <strong>Checking Duty</strong>
                          <span>Student homework and exercise verification</span>
                        </div>
                      </label>
                    </div>
                  </fieldset>

                  <div className="a1-modal-footer">
                    <button
                      type="button"
                      className="a1-btn-cancel"
                      onClick={() => setShowVolunteerModal(false)}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="a1-btn-submit"
                      disabled={addingVolunteer || !selectedAvailableId}
                    >
                      {addingVolunteer ? "Adding…" : "Confirm Special Added"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
