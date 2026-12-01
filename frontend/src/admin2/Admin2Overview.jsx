import { useEffect, useState, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  GraduationCap,
  Users,
  UserCheck,
  UserX,
  BookOpen,
  Calendar,
  ArrowUpRight,
  ChevronRight,
  Layers,
  Sparkles,
} from "lucide-react";
import { PageHead, Badge } from "./Admin2Layout";
import API from "../services/api";
import "./Admin2.css";
import { AnimatedNumber, JaagoSkeleton, PageTransition } from "../student/MotionPrimitives";

const CLASS_TO_GROUP_MAP = {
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

export default function Admin2Overview() {
  const [data, setData] = useState(null);
  const [students, setStudents] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [activeTab, setActiveTab] = useState("all"); // 'all', 'students', 'volunteers'
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [dashRes, studentsRes, volRes] = await Promise.all([
          API.get("/admin2/dashboard/"),
          API.get("/admin2/students/total/").catch(() => ({ data: { students: [] } })),
          API.get("/admin2/volunteers/").catch(() => ({ data: { volunteers: [] } })),
        ]);
        if (!cancelled) {
          setData(dashRes.data);
          setStudents(studentsRes?.data?.students || []);
          setVolunteers(volRes?.data?.volunteers || []);
        }
      } catch (err) {
        if (!cancelled) setError(err?.response?.data?.detail || "Unable to load school overview.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const studentsRegistered = data?.students?.total_registered || 0;
  const presentToday = data?.students?.present_today || 0;
  const absentToday = Math.max(studentsRegistered - presentToday, 0);
  const attendanceRate =
    studentsRegistered > 0 ? Math.round((presentToday / studentsRegistered) * 100) : 0;

  const volunteersRegistered = data?.volunteers?.registered || 0;
  const assignedToday = data?.assignments_today || 0;

  // Student class breakdown
  const classBreakdown = useMemo(() => {
    if (!students || students.length === 0) return [];
    const counts = {};
    students.forEach((s) => {
      const c = s.student_class || "Unassigned";
      counts[c] = (counts[c] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([className, count]) => ({
        className,
        count,
        percent: studentsRegistered > 0 ? Math.round((count / studentsRegistered) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);
  }, [students, studentsRegistered]);

  // Student group breakdown
  const groupBreakdown = useMemo(() => {
    if (!students || students.length === 0) return [];
    const counts = { "Group A": 0, "Group B": 0, "Group C": 0, "Group D": 0, "Group E": 0 };
    students.forEach((s) => {
      const normalized = String(s.student_class || "").replace(/^Class\s*/i, "").trim();
      const groupName = CLASS_TO_GROUP_MAP[normalized] || "Other";
      if (counts[groupName] !== undefined) {
        counts[groupName] += 1;
      }
    });
    return Object.entries(counts).map(([group, count]) => ({
      group,
      count,
      percent: studentsRegistered > 0 ? Math.round((count / studentsRegistered) * 100) : 0,
    }));
  }, [students, studentsRegistered]);

  // Volunteer subject coverage breakdown
  const subjectBreakdown = useMemo(() => {
    if (!volunteers || volunteers.length === 0) return [];
    const counts = {};
    volunteers.forEach((v) => {
      const s = v.subject_name || "General";
      counts[s] = (counts[s] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([subject, count]) => ({
        subject,
        count,
        percent: volunteersRegistered > 0 ? Math.round((count / volunteersRegistered) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);
  }, [volunteers, volunteersRegistered]);

  // Volunteer weekly availability breakdown
  const availabilityBreakdown = useMemo(() => {
    if (!volunteers || volunteers.length === 0) return [];
    const dayCounts = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0 };
    volunteers.forEach((v) => {
      if (Array.isArray(v.free_days)) {
        v.free_days.forEach((day) => {
          const short = day.slice(0, 3);
          if (dayCounts[short] !== undefined) {
            dayCounts[short] += 1;
          }
        });
      }
    });
    return Object.entries(dayCounts).map(([day, count]) => ({ day, count }));
  }, [volunteers]);

  if (loading) {
    return (
      <JaagoSkeleton variant="dashboard" message="Loading institutional overview…" />
    );
  }

  if (error || !data) {
    return (
      <div className="a2-dashboard-error-banner jg-feedback-in" role="alert">
        <span>{error || "Institutional overview is currently unavailable."}</span>
      </div>
    );
  }

  return (
    <>
      <PageHead
        title="Admin 2 Overview"
        subtitle="Institutional body demographics, cohort distribution, and teaching faculty coverage"
      >
        <div className="a2-overview-nav-pills" role="tablist" aria-label="Overview category filter">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "all"}
            className={`a2-pill-btn jg-tab-indicator ${activeTab === "all" ? "active" : ""}`}
            onClick={() => setActiveTab("all")}
          >
            All Areas
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "students"}
            className={`a2-pill-btn jg-tab-indicator ${activeTab === "students" ? "active" : ""}`}
            onClick={() => setActiveTab("students")}
          >
            <GraduationCap className="h-3.5 w-3.5 inline mr-1" />
            Students
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "volunteers"}
            className={`a2-pill-btn jg-tab-indicator ${activeTab === "volunteers" ? "active" : ""}`}
            onClick={() => setActiveTab("volunteers")}
          >
            <Users className="h-3.5 w-3.5 inline mr-1" />
            Volunteers
          </button>
        </div>
      </PageHead>

      {/* Top Level Metric Summary Strip */}
      <section className="a2-overview-kpi-grid" aria-label="Key demographics summary">
        <div className="a2-overview-kpi-card tone-green jg-card-enter" style={{ "--jg-stagger": 0 }}>
          <div className="a2-overview-kpi-icon">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <div className="a2-overview-kpi-val">
              <AnimatedNumber value={studentsRegistered} />
            </div>
            <div className="a2-overview-kpi-label">Total Learners Enrolled</div>
            <div className="a2-overview-kpi-sub">Across all classes and cohorts</div>
          </div>
        </div>

        <div className="a2-overview-kpi-card tone-gold jg-card-enter" style={{ "--jg-stagger": 1 }}>
          <div className="a2-overview-kpi-icon">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="a2-overview-kpi-val">
              <AnimatedNumber value={presentToday} />
            </div>
            <div className="a2-overview-kpi-label">Present in Campus Today</div>
            <div className="a2-overview-kpi-sub">{attendanceRate}% daily attendance rate</div>
          </div>
        </div>

        <div className="a2-overview-kpi-card tone-teal jg-card-enter" style={{ "--jg-stagger": 2 }}>
          <div className="a2-overview-kpi-icon">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <div className="a2-overview-kpi-val">
              <AnimatedNumber value={volunteersRegistered} />
            </div>
            <div className="a2-overview-kpi-label">Teaching Volunteers</div>
            <div className="a2-overview-kpi-sub">Registered academic educators</div>
          </div>
        </div>

        <div className="a2-overview-kpi-card tone-charcoal jg-card-enter" style={{ "--jg-stagger": 3 }}>
          <div className="a2-overview-kpi-icon">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <div className="a2-overview-kpi-val">
              <AnimatedNumber value={assignedToday} />
            </div>
            <div className="a2-overview-kpi-label">Duties Assigned Today</div>
            <div className="a2-overview-kpi-sub">Classroom sessions scheduled</div>
          </div>
        </div>
      </section>

      <PageTransition transitionKey={activeTab}>
      {/* SECTION 1: STUDENTS OVERVIEW */}
      {(activeTab === "all" || activeTab === "students") && (
        <section className="a2-panel a2-overview-section-panel" aria-label="Student Body Demographics">
          <div className="a2-overview-card-header">
            <div>
              <div className="a2-overview-card-kicker">STUDENT BODY ENROLMENT</div>
              <h3 className="a2-overview-card-title">Learners &amp; Attendance Breakdown</h3>
            </div>
            <Link to="/admin2/students" className="a2-section-link">
              <span>View Full Student Directory</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="a2-overview-two-col">
            {/* Left: Attendance & Group Breakdown */}
            <div className="a2-overview-subcard">
              <h4 className="a2-subcard-title">Daily Attendance Status</h4>
              <div className="a2-attendance-stat-row">
                <div className="a2-att-stat-box green">
                  <span className="a2-att-stat-num"><AnimatedNumber value={presentToday} /></span>
                  <span className="a2-att-stat-label">Present Today</span>
                </div>
                <div className="a2-att-stat-box red">
                  <span className="a2-att-stat-num"><AnimatedNumber value={absentToday} /></span>
                  <span className="a2-att-stat-label">Absent / Unrecorded</span>
                </div>
                <div className="a2-att-stat-box gold">
                  <span className="a2-att-stat-num"><AnimatedNumber value={attendanceRate} suffix="%" /></span>
                  <span className="a2-att-stat-label">Turnout Ratio</span>
                </div>
              </div>

              <h4 className="a2-subcard-title" style={{ marginTop: 24 }}>
                Curriculum Group Distribution
              </h4>
              <div className="a2-group-dist-list">
                {groupBreakdown.map((g) => (
                  <div key={g.group} className="a2-group-dist-row">
                    <div className="a2-group-dist-meta">
                      <span className="a2-group-name">{g.group}</span>
                      <span className="a2-group-count">
                        <strong>{g.count}</strong> students ({g.percent}%)
                      </span>
                    </div>
                    <div className="a2-progress-track">
                      <div className="a2-progress-fill gold jg-bar-animate" style={{ width: `${g.percent}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Class Distribution Horizontal Bars */}
            <div className="a2-overview-subcard">
              <h4 className="a2-subcard-title">Class-Wise Distribution</h4>
              {classBreakdown.length === 0 ? (
                <div className="a2-empty-subcard">No student class records found.</div>
              ) : (
                <div className="a2-class-dist-list">
                  {classBreakdown.map((c) => (
                    <div key={c.className} className="a2-class-dist-item">
                      <div className="a2-class-dist-labels">
                        <span className="a2-class-badge">{c.className}</span>
                        <span className="a2-class-count-text">
                          <strong>{c.count}</strong> learners ({c.percent}%)
                        </span>
                      </div>
                      <div className="a2-progress-track">
                        <div
                          className="a2-progress-fill green jg-bar-animate"
                          style={{ width: `${Math.min(c.percent * 2, 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* SECTION 2: VOLUNTEERS OVERVIEW */}
      {(activeTab === "all" || activeTab === "volunteers") && (
        <section
          className="a2-panel a2-overview-section-panel"
          style={{ marginTop: 20 }}
          aria-label="Teaching Faculty & Volunteer Demographics"
        >
          <div className="a2-overview-card-header">
            <div>
              <div className="a2-overview-card-kicker">TEACHING FACULTY</div>
              <h3 className="a2-overview-card-title">Volunteer Roster &amp; Academic Coverage</h3>
            </div>
            <Link to="/admin2/volunteers" className="a2-section-link">
              <span>Manage Volunteer Directory</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="a2-overview-two-col">
            {/* Left: Subject Coverage Summary */}
            <div className="a2-overview-subcard">
              <h4 className="a2-subcard-title">Subject Specialization Coverage</h4>
              {subjectBreakdown.length === 0 ? (
                <div className="a2-empty-subcard">No subject allocations recorded yet.</div>
              ) : (
                <div className="a2-subject-coverage-grid">
                  {subjectBreakdown.map((s) => (
                    <div key={s.subject} className="a2-subject-coverage-card">
                      <div className="a2-subject-name-box">
                        <BookOpen className="h-3.5 w-3.5 text-[#0f4d33]" />
                        <strong>{s.subject}</strong>
                      </div>
                      <div className="a2-subject-count-badge">
                        <span>{s.count}</span> faculty
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="a2-roster-quick-status" style={{ marginTop: 20 }}>
                <span className="a2-quick-status-label">Duty Status Today:</span>
                <Badge tone={assignedToday > 0 ? "green" : "gold"}>
                  {assignedToday > 0
                    ? `${assignedToday} educator(s) assigned`
                    : "No duties dispatched today"}
                </Badge>
              </div>
            </div>

            {/* Right: Weekly Free Day Availability Breakdown */}
            <div className="a2-overview-subcard">
              <h4 className="a2-subcard-title">Weekly Volunteer Availability (Free Days)</h4>
              <p style={{ margin: "0 0 14px", fontSize: "12.5px", color: "var(--a2-muted)" }}>
                Total educators available per weekday according to declared schedules.
              </p>
              <div className="a2-availability-bars">
                {availabilityBreakdown.map((item) => {
                  const maxPossible = Math.max(volunteersRegistered, 1);
                  const fillPercent = Math.round((item.count / maxPossible) * 100);
                  return (
                    <div key={item.day} className="a2-avail-col">
                      <span className="a2-avail-count">{item.count}</span>
                      <div className="a2-avail-track">
                        <div
                          className="a2-avail-bar jg-bar-animate-y"
                          style={{ height: `${Math.max(fillPercent, 10)}%` }}
                        />
                      </div>
                      <span className="a2-avail-day">{item.day}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}
      </PageTransition>
    </>
  );
}
