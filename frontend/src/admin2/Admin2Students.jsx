import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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

const GROUP_OPTIONS = ["Group A", "Group B", "Group C", "Group D", "Group E"];

const HERO_WORDS = [
  { text: "Student", accent: false },
  { text: "Directory", accent: false },
  { text: "&", accent: false },
  { text: "Registration", accent: true },
  { text: "Governance", accent: true },
];

const LIGHT_MOTES = [
  { top: "16%", left: "14%", size: "5px", dur: "12s", delay: "0.2s" },
  { top: "28%", right: "12%", size: "6px", dur: "14s", delay: "1.4s" },
  { bottom: "22%", left: "22%", size: "4px", dur: "13s", delay: "2.1s" },
  { bottom: "14%", right: "18%", size: "5px", dur: "10.5s", delay: "0.6s" },
];

const getStudentGroup = (s) => {
  if (!s) return "—";
  if (s.group && RAW_GROUP_TO_LABEL[s.group]) {
    return RAW_GROUP_TO_LABEL[s.group];
  }
  if (s.group && typeof s.group === "string" && s.group.startsWith("Group ")) {
    return s.group;
  }
  const normalizedClass = String(s.student_class || "").replace(/^Class\s*/i, "").trim();
  if (CLASS_TO_GROUP_LABEL[normalizedClass]) {
    return CLASS_TO_GROUP_LABEL[normalizedClass];
  }
  return s.group || "—";
};

function ClassCohortTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const activeCount = payload.find((p) => p.dataKey === "active")?.value ?? 0;
  const inactiveCount = payload.find((p) => p.dataKey === "removed")?.value ?? 0;
  const total = activeCount + inactiveCount;

  return (
    <div className="a2-chart-tooltip">
      <div className="a2-chart-tooltip-title">Class {label}</div>
      <div className="a2-chart-tooltip-row">
        <span className="a2-tooltip-dot" style={{ background: "#0f4d33" }} />
        <span>Active: {activeCount}</span>
      </div>
      <div className="a2-chart-tooltip-row">
        <span className="a2-tooltip-dot" style={{ background: "#c89b3c" }} />
        <span>Inactive / Removed: {inactiveCount}</span>
      </div>
      <div className="a2-chart-tooltip-divider" />
      <div className="a2-chart-tooltip-footer">
        Total Enrolled: <strong>{total}</strong>
      </div>
    </div>
  );
}

export default function Admin2Students() {
  const [activeTab, setActiveTab] = useState("students");

  // Students list state
  const [search, setSearch] = useState("");
  const [className, setClassName] = useState("All");
  const [groupFilter, setGroupFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [presentOnly, setPresentOnly] = useState(false);
  const [students, setStudents] = useState([]);
  const [presentIds, setPresentIds] = useState(null);
  const [presentDate, setPresentDate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [presentLoading, setPresentLoading] = useState(false);
  const [error, setError] = useState("");

  // Client-side pagination for Students & Reviews
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [reviewPage, setReviewPage] = useState(1);
  const [selectedStudentId, setSelectedStudentId] = useState(null);

  // Reviews state
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsError, setReviewsError] = useState("");
  const [reviewStatusFilter, setReviewStatusFilter] = useState("PENDING");
  const [activeActionId, setActiveActionId] = useState(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionNotice, setActionNotice] = useState("");

  const reducedMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const fetchStudents = useCallback(async ({ isRefresh = false } = {}) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      const response = await API.get("/admin2/students/total/");
      setStudents(response.data.students || []);
    } catch (err) {
      setError(err?.response?.data?.detail || "Unable to load students.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const fetchReviews = useCallback(async () => {
    try {
      setReviewsLoading(true);
      setReviewsError("");
      const response = await API.get("/admin2/student-reviews/");
      setReviews(response.data.reviews || []);
    } catch (err) {
      setReviewsError(err?.response?.data?.detail || "Unable to load registration reviews.");
    } finally {
      setReviewsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStudents();
    fetchReviews();
  }, [fetchStudents, fetchReviews]);

  const handleRefreshAll = () => {
    fetchStudents({ isRefresh: true });
    fetchReviews();
  };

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

  const handleApproveReview = async (reviewId) => {
    setActionLoading(true);
    setActionNotice("");
    try {
      const response = await API.post(`/admin2/student-reviews/${reviewId}/approve/`, {
        reason: decisionReason.trim() || "Approved by Admin 2.",
      });
      setActionNotice(
        `Review approved. Assigned roll number: ${response.data.student.roll_no}`,
      );
      setActiveActionId(null);
      setDecisionReason("");
      fetchReviews();
      fetchStudents({ isRefresh: true });
    } catch (err) {
      setActionNotice(err?.response?.data?.detail || "Unable to approve registration.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectReview = async (reviewId) => {
    if (!decisionReason.trim()) {
      setActionNotice("A rejection reason is required.");
      return;
    }
    setActionLoading(true);
    setActionNotice("");
    try {
      await API.post(`/admin2/student-reviews/${reviewId}/reject/`, {
        reason: decisionReason.trim(),
      });
      setActionNotice("Registration rejected.");
      setActiveActionId(null);
      setDecisionReason("");
      fetchReviews();
    } catch (err) {
      setActionNotice(err?.response?.data?.detail || "Unable to reject registration.");
    } finally {
      setActionLoading(false);
    }
  };

  const classOptions = useMemo(
    () => Array.from(new Set(students.map((s) => s.student_class).filter(Boolean))).sort(),
    [students],
  );

  const activeStudentsCount = useMemo(
    () => students.filter((s) => (s.status || "ACTIVE") !== "REMOVED").length,
    [students],
  );
  const inactiveStudentsCount = useMemo(
    () => students.filter((s) => s.status === "REMOVED").length,
    [students],
  );
  const activeRate =
    students.length > 0 ? Math.round((activeStudentsCount / students.length) * 100) : 0;

  const pendingCount = useMemo(
    () => reviews.filter((r) => r.status === "PENDING").length,
    [reviews],
  );
  const approvedReviewCount = useMemo(
    () => reviews.filter((r) => r.status === "APPROVED").length,
    [reviews],
  );
  const rejectedReviewCount = useMemo(
    () => reviews.filter((r) => r.status === "REJECTED").length,
    [reviews],
  );

  // Genuine Class Distribution Chart Data
  const classChartData = useMemo(() => {
    const counts = {};
    students.forEach((s) => {
      const cls = s.student_class || "Unassigned";
      if (!counts[cls]) counts[cls] = { classLabel: cls, active: 0, removed: 0 };
      if (s.status === "REMOVED") counts[cls].removed += 1;
      else counts[cls].active += 1;
    });
    return Object.values(counts).sort((a, b) => a.classLabel.localeCompare(b.classLabel));
  }, [students]);

  // Genuine Group Cohort Distribution (Group A..E)
  const cohortDistribution = useMemo(() => {
    const map = {};
    GROUP_OPTIONS.forEach((g) => {
      map[g] = { name: g, total: 0, active: 0, removed: 0 };
    });
    students.forEach((s) => {
      const grp = getStudentGroup(s);
      if (!map[grp]) map[grp] = { name: grp, total: 0, active: 0, removed: 0 };
      map[grp].total += 1;
      if (s.status === "REMOVED") map[grp].removed += 1;
      else map[grp].active += 1;
    });
    return Object.values(map).filter(
      (item) => GROUP_OPTIONS.includes(item.name) || item.total > 0,
    );
  }, [students]);

  const shownStudents = useMemo(
    () =>
      students.filter(
        (s) =>
          `${s.roll_no} ${s.name} ${s.school_name || ""}`
            .toLowerCase()
            .includes(search.trim().toLowerCase()) &&
          (className === "All" || s.student_class === className) &&
          (groupFilter === "All" || getStudentGroup(s) === groupFilter) &&
          (statusFilter === "All" || (s.status || "ACTIVE") === statusFilter) &&
          (!presentOnly || (presentIds && presentIds.has(s.id))),
      ),
    [students, search, className, groupFilter, statusFilter, presentOnly, presentIds],
  );

  const shownReviews = useMemo(
    () =>
      reviews.filter(
        (r) => reviewStatusFilter === "ALL" || r.status === reviewStatusFilter,
      ),
    [reviews, reviewStatusFilter],
  );

  // Reset pagination whenever filters or tab change
  useEffect(() => {
    setCurrentPage(1);
  }, [search, className, groupFilter, statusFilter, presentOnly, pageSize]);

  useEffect(() => {
    setReviewPage(1);
  }, [reviewStatusFilter, pageSize]);

  const hasActiveStudentFilters =
    Boolean(search.trim()) ||
    className !== "All" ||
    groupFilter !== "All" ||
    statusFilter !== "All" ||
    presentOnly;

  const resetStudentFilters = () => {
    setSearch("");
    setClassName("All");
    setGroupFilter("All");
    setStatusFilter("All");
    setPresentOnly(false);
  };

  // Pagination slices for Enrolled Students
  const totalStudentPages = Math.max(1, Math.ceil(shownStudents.length / pageSize));
  const safeStudentPage = Math.min(currentPage, totalStudentPages);
  const paginatedStudents = useMemo(() => {
    const start = (safeStudentPage - 1) * pageSize;
    return shownStudents.slice(start, start + pageSize);
  }, [shownStudents, safeStudentPage, pageSize]);

  const studentPageNumbers = useMemo(() => {
    const nums = [];
    let start = Math.max(1, safeStudentPage - 2);
    const end = Math.min(totalStudentPages, start + 4);
    if (end - start + 1 < 5) start = Math.max(1, end - 4);
    for (let i = start; i <= end; i += 1) nums.push(i);
    return nums;
  }, [safeStudentPage, totalStudentPages]);

  // Pagination slices for Registration Reviews
  const totalReviewPages = Math.max(1, Math.ceil(shownReviews.length / pageSize));
  const safeReviewPage = Math.min(reviewPage, totalReviewPages);
  const paginatedReviews = useMemo(() => {
    const start = (safeReviewPage - 1) * pageSize;
    return shownReviews.slice(start, start + pageSize);
  }, [shownReviews, safeReviewPage, pageSize]);

  const reviewPageNumbers = useMemo(() => {
    const nums = [];
    let start = Math.max(1, safeReviewPage - 2);
    const end = Math.min(totalReviewPages, start + 4);
    if (end - start + 1 < 5) start = Math.max(1, end - 4);
    for (let i = start; i <= end; i += 1) nums.push(i);
    return nums;
  }, [safeReviewPage, totalReviewPages]);

  return (
    <div className="a2-students-stage">
      {/* Subtle Warm-Ivory Atmospheric Radial Accents */}
      <div className="jg-light-ambient" aria-hidden="true">
        <div className="jg-light-orb-gold" />
        <div className="jg-light-orb-green" />
        {LIGHT_MOTES.map((m, idx) => (
          <span
            key={idx}
            className="jg-light-mote"
            style={{
              top: m.top,
              bottom: m.bottom,
              left: m.left,
              right: m.right,
              width: m.size,
              height: m.size,
              "--mote-dur": m.dur,
              "--mote-delay": m.delay,
            }}
          />
        ))}
      </div>

      <div className="jg-admin-page-enter">
        {/* Editorial Light-Theme Students Masthead */}
        <section className="jg-light-hero" aria-labelledby="a2-students-hero-title">
          <div className="jg-light-hero-grid">
            <div>
              <div className="jg-light-eyebrow">
                <span className="jg-light-eyebrow-dot" aria-hidden="true" />
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Learner Directory &amp; Registry</span>
              </div>

              <h2 id="a2-students-hero-title" className="jg-light-title">
                {HERO_WORDS.map((word, idx) => (
                  <span key={word.text} className="jg-word-mask">
                    <span
                      className={`jg-word-inner ${word.accent ? "jg-word-accent" : ""}`}
                      style={{ "--word-idx": idx }}
                    >
                      {word.text}
                    </span>
                  </span>
                ))}
              </h2>

              <div className="jg-gold-rule" aria-hidden="true" />

              <p className="jg-light-subtitle">
                Search learner records by roll number or campus, inspect class and cohort
                distribution, manage active or removed statuses, and verify student
                re-registration reviews.
              </p>
            </div>

            <div className="jg-light-hero-actions">
              <div className="jg-light-stat-pill">
                <span>Enrolled:</span>
                <strong>
                  <AnimatedNumber value={students.length} duration={680} />
                </strong>
              </div>
              <button
                type="button"
                className={`jg-light-btn secondary ${refreshing ? "jg-light-btn-spin" : ""}`}
                onClick={handleRefreshAll}
                disabled={refreshing || loading}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{refreshing ? "Refreshing…" : "Refresh Directory"}</span>
              </button>
              <Link to="/student/signup" className="jg-light-btn">
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Student Registration</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Main Tab Navigation */}
        <div className="a2-tabs" role="tablist" aria-label="Students Management Views" style={{ marginBottom: 18 }}>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "students"}
            className={`a2-tab jg-btn-interactive ${activeTab === "students" ? "active" : ""}`}
            onClick={() => setActiveTab("students")}
          >
            <span>Enrolled Students</span>
            <span className="jg-pill-count">{students.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "reviews"}
            className={`a2-tab jg-btn-interactive ${activeTab === "reviews" ? "active" : ""}`}
            onClick={() => setActiveTab("reviews")}
          >
            <span>Registration Reviews</span>
            <span
              className="jg-pill-count"
              style={
                pendingCount > 0 && activeTab !== "reviews"
                  ? { background: "#fef3c7", color: "#92400e" }
                  : undefined
              }
            >
              {pendingCount > 0 ? `${pendingCount} Pending` : reviews.length}
            </span>
          </button>
        </div>

        {actionNotice && (
          <div
            className="a2-note jg-feedback-in"
            role="status"
            style={{
              marginBottom: 18,
              background: actionNotice.toLowerCase().includes("rejected") ? "#fee2e2" : "#edfbf3",
              borderColor: actionNotice.toLowerCase().includes("rejected") ? "#fecaca" : "#bcf0da",
              color: actionNotice.toLowerCase().includes("rejected") ? "#991b1b" : "#0f4d33",
            }}
          >
            {actionNotice}
          </div>
        )}

        {/* TAB 1: ENROLLED STUDENTS */}
        {activeTab === "students" && (
          <div className="jg-page-enter">
            {/* 4 Animated KPI Summary Cards */}
            <section className="jg-light-kpi-grid" aria-label="Student Summary Metrics">
              <button
                type="button"
                className="jg-light-kpi-card is-clickable"
                style={{ "--jg-stagger": 0 }}
                onClick={() => {
                  setStatusFilter("All");
                  setPresentOnly(false);
                }}
                title="Show all enrolled students"
              >
                <div className="jg-light-kpi-header">
                  <span className="jg-light-kpi-title">Total Students</span>
                  <div className="jg-light-kpi-icon">
                    <GraduationCap className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <div className="jg-light-kpi-value">
                  <AnimatedNumber value={students.length} duration={780} />
                </div>
                <div className="jg-light-kpi-desc">
                  Across {classOptions.length} registered class levels
                </div>
              </button>

              <button
                type="button"
                className="jg-light-kpi-card tone-teal is-clickable"
                style={{ "--jg-stagger": 1 }}
                onClick={() => {
                  setStatusFilter("ACTIVE");
                  setPresentOnly(false);
                }}
                title="Filter active students"
              >
                <div className="jg-light-kpi-header">
                  <span className="jg-light-kpi-title">
                    {presentIds && presentOnly ? "Present Today" : "Active Students"}
                  </span>
                  <div className="jg-light-kpi-icon">
                    <UserCheck className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <div className="jg-light-kpi-value">
                  <AnimatedNumber
                    value={presentIds && presentOnly ? presentIds.size : activeStudentsCount}
                    duration={780}
                  />{" "}
                  <span className="jg-light-kpi-sub">/ {students.length}</span>
                </div>
                <div className="jg-light-kpi-desc">
                  {presentIds && presentOnly
                    ? "Verified in today's session"
                    : `${activeRate}% in active standing`}
                </div>
                <div className="jg-light-progress-track" aria-hidden="true">
                  <div
                    className="jg-light-progress-fill jg-bar-animate"
                    style={{ width: `${activeRate}%` }}
                  />
                </div>
              </button>

              <button
                type="button"
                className="jg-light-kpi-card tone-red is-clickable"
                style={{ "--jg-stagger": 2 }}
                onClick={() => {
                  setStatusFilter((prev) => (prev === "REMOVED" ? "All" : "REMOVED"));
                  setPresentOnly(false);
                }}
                title="Filter inactive / removed students"
              >
                <div className="jg-light-kpi-header">
                  <span className="jg-light-kpi-title">Inactive / Removed</span>
                  <div className="jg-light-kpi-icon">
                    <UserX className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <div className="jg-light-kpi-value">
                  <AnimatedNumber value={inactiveStudentsCount} duration={720} />
                </div>
                <div className="jg-light-kpi-desc">
                  {statusFilter === "REMOVED"
                    ? "Showing removed records (click to clear)"
                    : "Records preserved with full history"}
                </div>
              </button>

              <button
                type="button"
                className="jg-light-kpi-card tone-gold is-clickable"
                style={{ "--jg-stagger": 3 }}
                onClick={() => setActiveTab("reviews")}
                title="Open registration reviews"
              >
                <div className="jg-light-kpi-header">
                  <span className="jg-light-kpi-title">Registration Reviews</span>
                  <div className="jg-light-kpi-icon">
                    <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <div className="jg-light-kpi-value">
                  <AnimatedNumber value={pendingCount} duration={700} />{" "}
                  <span className="jg-light-kpi-sub">pending</span>
                </div>
                <div className="jg-light-kpi-desc">
                  {approvedReviewCount} approved · {rejectedReviewCount} rejected
                </div>
              </button>
            </section>

            {/* Real-Data Visualizations: Class Distribution Chart & Interactive Cohort Breakdown */}
            {!loading && !error && students.length > 0 && (
              <RevealSection
                className="jg-analytics-two-col"
                aria-label="Class and Cohort Distribution"
              >
                <div className="jg-light-panel">
                  <div className="jg-light-panel-header">
                    <div>
                      <span className="a2-label">CLASS BREAKDOWN</span>
                      <h3 style={{ margin: "2px 0 0", fontFamily: "Georgia, serif", fontSize: 16 }}>
                        Enrollment by Class Level
                      </h3>
                    </div>
                    <Badge tone="green">{classOptions.length} Classes</Badge>
                  </div>
                  <div style={{ padding: "16px 18px 12px", height: 230 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={classChartData}
                        margin={{ top: 10, right: 12, left: -16, bottom: 4 }}
                        barCategoryGap="24%"
                      >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eae3d2" />
                        <XAxis
                          dataKey="classLabel"
                          stroke="#596a60"
                          fontSize={12}
                          tickLine={false}
                          axisLine={{ stroke: "#e3d9c7" }}
                        />
                        <YAxis
                          stroke="#596a60"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          allowDecimals={false}
                        />
                        <Tooltip content={<ClassCohortTooltip />} />
                        <Legend
                          iconType="circle"
                          wrapperStyle={{ fontSize: 12, paddingTop: 6 }}
                        />
                        <Bar
                          dataKey="active"
                          name="Active"
                          fill="#0f4d33"
                          radius={[4, 4, 0, 0]}
                          isAnimationActive={!reducedMotion}
                          animationDuration={720}
                          animationEasing="ease-out"
                        />
                        <Bar
                          dataKey="removed"
                          name="Inactive / Removed"
                          fill="#c89b3c"
                          radius={[4, 4, 0, 0]}
                          isAnimationActive={!reducedMotion}
                          animationDuration={720}
                          animationEasing="ease-out"
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="jg-light-panel">
                  <div className="jg-light-panel-header">
                    <div>
                      <span className="a2-label">BATCH / COHORT GROUPS</span>
                      <h3 style={{ margin: "2px 0 0", fontFamily: "Georgia, serif", fontSize: 16 }}>
                        Group Distribution (Click to Filter)
                      </h3>
                    </div>
                    {groupFilter !== "All" && (
                      <button
                        type="button"
                        className="jg-page-btn"
                        onClick={() => setGroupFilter("All")}
                      >
                        Clear: {groupFilter}
                      </button>
                    )}
                  </div>
                  <div
                    style={{
                      padding: "14px 16px",
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    {cohortDistribution.map((grp) => {
                      const pct =
                        students.length > 0 ? Math.round((grp.total / students.length) * 100) : 0;
                      const isGroupSelected = groupFilter === grp.name;
                      return (
                        <button
                          key={grp.name}
                          type="button"
                          className={`jg-cohort-bar-row ${isGroupSelected ? "is-active" : ""}`}
                          onClick={() =>
                            setGroupFilter((prev) => (prev === grp.name ? "All" : grp.name))
                          }
                          aria-pressed={isGroupSelected}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              fontSize: 12.5,
                              fontWeight: 700,
                              color: "#1b2d24",
                            }}
                          >
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                              <Users className="h-3.5 w-3.5 text-[#0f4d33]" aria-hidden="true" />
                              <span>{grp.name}</span>
                            </span>
                            <span style={{ fontVariantNumeric: "tabular-nums", color: "#0f4d33" }}>
                              {grp.total} ({pct}%)
                            </span>
                          </div>
                          <div className="jg-light-progress-track" style={{ marginTop: 2 }}>
                            <div
                              className="jg-light-progress-fill jg-bar-animate"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </RevealSection>
            )}

            {/* Main Students Directory Table Panel */}
            <RevealSection className="jg-light-panel" aria-label="Student Records Directory">
              <div className="jg-light-panel-header">
                <div>
                  <span className="a2-label">STUDENT RECORDS</span>
                  <h3 style={{ margin: "2px 0 0", fontFamily: "Georgia, serif", fontSize: 18 }}>
                    Enrolled Learners Roster
                  </h3>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <Badge tone="green">
                    <AnimatedNumber value={shownStudents.length} duration={420} /> Matching
                  </Badge>
                  {hasActiveStudentFilters && (
                    <button
                      type="button"
                      className="jg-page-btn"
                      onClick={resetStudentFilters}
                    >
                      Reset Filters
                    </button>
                  )}
                </div>
              </div>

              <div style={{ padding: "18px 20px 8px" }}>
                <div className="a2-filters">
                  <div className="a2-search-input-wrap" style={{ minWidth: 200, flex: 1 }}>
                    <Search size={15} className="a2-search-icon" aria-hidden="true" />
                    <input
                      aria-label="Search students"
                      placeholder="Search student name, roll number, or school…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="a2-search-input jg-input-animated"
                    />
                    {search && (
                      <button
                        type="button"
                        onClick={() => setSearch("")}
                        aria-label="Clear search"
                        style={{
                          position: "absolute",
                          right: 10,
                          top: "50%",
                          transform: "translateY(-50%)",
                          background: "transparent",
                          border: 0,
                          cursor: "pointer",
                          color: "#596a60",
                        }}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <select
                    aria-label="Filter by class"
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                  >
                    <option value="All">All Classes</option>
                    {classOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by group"
                    value={groupFilter}
                    onChange={(e) => setGroupFilter(e.target.value)}
                  >
                    <option value="All">All Groups</option>
                    {GROUP_OPTIONS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="All">All Statuses</option>
                    <option value="ACTIVE">Active</option>
                    <option value="REMOVED">Removed / Inactive</option>
                  </select>

                  <button
                    type="button"
                    className={`a2-button small jg-btn-interactive ${
                      presentOnly ? "" : "secondary"
                    }`}
                    onClick={togglePresentOnly}
                    disabled={presentLoading}
                  >
                    {presentLoading
                      ? "Loading…"
                      : presentOnly
                        ? "Present Today ✓"
                        : "Present Today"}
                  </button>
                </div>

                {presentOnly && presentDate ? (
                  <p className="a2-note jg-feedback-in" style={{ marginTop: 0 }}>
                    Showing students marked present on{" "}
                    <strong>{String(presentDate)}</strong>.
                  </p>
                ) : null}

                {loading && (
                  <JaagoSkeleton variant="table" message="Loading student records…" />
                )}

                {error && (
                  <p className="a2-note jg-feedback-in" style={{ color: "var(--a2-red)" }}>
                    {error}
                  </p>
                )}

                {!loading && !error && (
                  <div className="a2-table-wrap">
                    <table className="a2-table">
                      <thead>
                        <tr>
                          <th style={{ width: 110 }}>Roll No</th>
                          <th>Student Name</th>
                          <th style={{ width: 110 }}>Class</th>
                          <th style={{ width: 110 }}>Group</th>
                          <th>School / Campus</th>
                          <th style={{ width: 115 }}>Status</th>
                          <th style={{ width: 115 }}>Enrolled</th>
                          <th style={{ width: 125, textAlign: "right" }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody key={`${className}-${groupFilter}-${statusFilter}-${safeStudentPage}-${pageSize}`}>
                        {paginatedStudents.map((s, idx) => {
                          const isSelected = selectedStudentId === s.id;
                          return (
                            <tr
                              className={`clickable jg-light-row-reveal jg-light-table-row ${
                                isSelected ? "is-selected" : ""
                              }`}
                              style={{ "--jg-stagger": Math.min(idx, 10) }}
                              key={s.id}
                              onClick={() =>
                                setSelectedStudentId(isSelected ? null : s.id)
                              }
                            >
                              <td>
                                <span className="a2-roll-badge">{s.roll_no}</span>
                              </td>
                              <td>
                                <Link
                                  className="a2-link a2-student-name-link"
                                  to={`/admin2/students/${s.id}`}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <strong>{s.name}</strong>
                                </Link>
                              </td>
                              <td>
                                <span className="a2-class-tag">{s.student_class}</span>
                              </td>
                              <td>
                                <span className="a2-group-tag">{getStudentGroup(s)}</span>
                              </td>
                              <td>
                                <span className="a2-school-text">
                                  {s.school_name || "Jaago Campus"}
                                </span>
                              </td>
                              <td>
                                <Badge tone={s.status === "REMOVED" ? "red" : "green"}>
                                  {s.status || "ACTIVE"}
                                </Badge>
                              </td>
                              <td>
                                <span className="a2-date-sub">
                                  {s.created_at ? String(s.created_at).slice(0, 10) : "—"}
                                </span>
                              </td>
                              <td style={{ textAlign: "right" }}>
                                <Link
                                  className="a2-button small secondary jg-btn-interactive"
                                  to={`/admin2/students/${s.id}`}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <span>View</span>
                                  <ArrowUpRight className="h-3 w-3 inline ml-1" />
                                </Link>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {!loading && !error && !shownStudents.length && (
                  <div className="a2-empty-state-box" style={{ marginTop: 14, marginBottom: 14 }}>
                    <GraduationCap className="jg-empty-icon h-8 w-8 text-[#0f4d33] opacity-55 mb-2" />
                    <p>No student records match the active search and filter criteria.</p>
                    {hasActiveStudentFilters && (
                      <button
                        type="button"
                        className="jg-page-btn"
                        style={{ marginTop: 8 }}
                        onClick={resetStudentFilters}
                      >
                        Reset All Filters
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Pagination Footer */}
              {!loading && !error && (
                <div className="jg-light-pagination" aria-label="Students Pagination">
                  <div>
                    {shownStudents.length === 0
                      ? "Showing 0 students"
                      : `Showing ${(safeStudentPage - 1) * pageSize + 1}–${Math.min(
                          shownStudents.length,
                          safeStudentPage * pageSize,
                        )} of ${shownStudents.length} students`}
                  </div>

                  <div className="jg-light-pagination-controls">
                    <label className="flex items-center gap-2 text-xs font-semibold">
                      <span>Rows:</span>
                      <select
                        className="jg-page-size-select"
                        value={pageSize}
                        onChange={(e) => setPageSize(Number(e.target.value))}
                        aria-label="Students rows per page"
                      >
                        <option value={10}>10</option>
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                      </select>
                    </label>

                    <button
                      type="button"
                      className="jg-page-btn"
                      disabled={safeStudentPage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      aria-label="Previous student page"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="ml-0.5">Prev</span>
                    </button>

                    {studentPageNumbers.map((num) => (
                      <button
                        key={num}
                        type="button"
                        className={`jg-page-btn ${safeStudentPage === num ? "is-current" : ""}`}
                        onClick={() => setCurrentPage(num)}
                        aria-label={`Student page ${num}`}
                        aria-current={safeStudentPage === num ? "page" : undefined}
                      >
                        {num}
                      </button>
                    ))}

                    <button
                      type="button"
                      className="jg-page-btn"
                      disabled={safeStudentPage >= totalStudentPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalStudentPages, p + 1))}
                      aria-label="Next student page"
                    >
                      <span className="mr-0.5">Next</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </RevealSection>
          </div>
        )}

        {/* TAB 2: REGISTRATION REVIEWS */}
        {activeTab === "reviews" && (
          <div className="jg-page-enter">
            <section className="jg-light-panel" aria-label="Student Registration Reviews">
              <div className="jg-light-panel-header">
                <div>
                  <span className="a2-label">RE-REGISTRATION AUDIT</span>
                  <h3 style={{ margin: "2px 0 0", fontFamily: "Georgia, serif", fontSize: 18 }}>
                    Student Registration Reviews
                  </h3>
                  <p style={{ margin: "3px 0 0", color: "var(--a2-muted)", fontSize: "13px" }}>
                    Verify suspected re-registration attempts of previously removed learners.
                  </p>
                </div>
                <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                  {["PENDING", "ALL", "APPROVED", "REJECTED"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`a2-button small jg-btn-interactive ${
                        reviewStatusFilter === st ? "" : "secondary"
                      }`}
                      onClick={() => setReviewStatusFilter(st)}
                    >
                      {st === "PENDING"
                        ? `Pending (${pendingCount})`
                        : st === "ALL"
                          ? `All (${reviews.length})`
                          : st.charAt(0) + st.slice(1).toLowerCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ padding: "18px 20px" }}>
                {reviewsLoading && (
                  <JaagoSkeleton variant="table" message="Loading registration reviews…" />
                )}
                {reviewsError && (
                  <p className="a2-note jg-feedback-in">{reviewsError}</p>
                )}

                {!reviewsLoading && !reviewsError && (
                  <div className="a2-table-wrap">
                    <table className="a2-table">
                      <thead>
                        <tr>
                          <th>Candidate</th>
                          <th>Class</th>
                          <th>School</th>
                          <th>Suspected Match</th>
                          <th>Status</th>
                          <th>Audit &amp; Decisions</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody key={`${reviewStatusFilter}-${safeReviewPage}-${pageSize}`}>
                        {paginatedReviews.map((r, idx) => {
                          const isPending = r.status === "PENDING";
                          const isDeciding = activeActionId === r.id;

                          return (
                            <tr
                              key={r.id}
                              className="jg-light-row-reveal jg-light-table-row"
                              style={{ "--jg-stagger": Math.min(idx, 10) }}
                            >
                              <td>
                                <strong>{r.name}</strong>
                                <br />
                                <small style={{ color: "var(--a2-muted)" }}>
                                  Review #{r.id} · {String(r.created_at).slice(0, 10)}
                                </small>
                              </td>
                              <td>
                                <span className="a2-class-tag">{r.student_class}</span>
                              </td>
                              <td>{r.school_name}</td>
                              <td>
                                <div style={{ fontSize: "13px" }}>
                                  <strong>{r.matched_student_name}</strong> (Roll:{" "}
                                  {r.matched_student_roll_no})
                                  <br />
                                  <small style={{ color: "var(--a2-muted)" }}>
                                    School: {r.matched_student_school} · Class{" "}
                                    {r.matched_student_class}
                                  </small>
                                  {r.match_reasons?.combined_score && (
                                    <div
                                      style={{
                                        fontSize: "11px",
                                        color: "var(--a2-gold, #b45309)",
                                        fontWeight: 700,
                                      }}
                                    >
                                      Match confidence:{" "}
                                      {(r.match_reasons.combined_score * 100).toFixed(0)}%
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td>
                                <Badge
                                  tone={
                                    r.status === "APPROVED"
                                      ? "green"
                                      : r.status === "REJECTED"
                                        ? "red"
                                        : "gold"
                                  }
                                >
                                  {r.status}
                                </Badge>
                              </td>
                              <td>
                                {r.status === "PENDING" ? (
                                  <span style={{ color: "var(--a2-muted)", fontSize: "12px" }}>
                                    Awaiting Admin 2 decision
                                  </span>
                                ) : (
                                  <div style={{ fontSize: "12px" }}>
                                    <div>
                                      <strong>
                                        {r.status === "APPROVED" ? "Approved" : "Rejected"}
                                      </strong>{" "}
                                      by {r.decided_by_username || "Admin 2"} on{" "}
                                      {r.decided_at ? String(r.decided_at).slice(0, 10) : "—"}
                                    </div>
                                    {r.decision_reason && (
                                      <div style={{ color: "var(--a2-muted)", marginTop: 2 }}>
                                        Reason: &ldquo;{r.decision_reason}&rdquo;
                                      </div>
                                    )}
                                    {r.created_student_roll_no && (
                                      <div
                                        style={{
                                          color: "var(--a2-green, #166534)",
                                          fontWeight: 600,
                                          marginTop: 2,
                                        }}
                                      >
                                        Assigned Roll: {r.created_student_roll_no}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td>
                                {isPending && !isDeciding && (
                                  <button
                                    type="button"
                                    className="a2-button small jg-btn-interactive"
                                    onClick={() => {
                                      setActiveActionId(r.id);
                                      setDecisionReason("");
                                      setActionNotice("");
                                    }}
                                  >
                                    Decide
                                  </button>
                                )}

                                {isPending && isDeciding && (
                                  <div
                                    className="jg-feedback-in"
                                    style={{
                                      display: "flex",
                                      flexDirection: "column",
                                      gap: 6,
                                      minWidth: 210,
                                    }}
                                  >
                                    <input
                                      placeholder="Decision reason (required for reject)"
                                      value={decisionReason}
                                      onChange={(e) => setDecisionReason(e.target.value)}
                                      className="jg-input-animated"
                                      style={{
                                        fontSize: "12px",
                                        padding: "6px 10px",
                                        borderRadius: 8,
                                        border: "1px solid #d5cab5",
                                      }}
                                    />
                                    <div style={{ display: "flex", gap: 6 }}>
                                      <button
                                        type="button"
                                        className="a2-button small jg-btn-interactive"
                                        disabled={actionLoading}
                                        onClick={() => handleApproveReview(r.id)}
                                      >
                                        {actionLoading ? "…" : "Approve"}
                                      </button>
                                      <button
                                        type="button"
                                        className="a2-button danger small jg-btn-interactive"
                                        disabled={actionLoading || !decisionReason.trim()}
                                        onClick={() => handleRejectReview(r.id)}
                                      >
                                        {actionLoading ? "…" : "Reject"}
                                      </button>
                                      <button
                                        type="button"
                                        className="a2-button secondary small jg-btn-interactive"
                                        onClick={() => {
                                          setActiveActionId(null);
                                          setDecisionReason("");
                                        }}
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {!reviewsLoading && !reviewsError && !shownReviews.length && (
                  <div className="a2-empty-state-box" style={{ marginTop: 12 }}>
                    <ShieldAlert className="jg-empty-icon h-7 w-7 text-[#0f4d33] opacity-50 mb-2" />
                    <p>No registration reviews match this filter.</p>
                  </div>
                )}
              </div>

              {!reviewsLoading && !reviewsError && (
                <div className="jg-light-pagination" aria-label="Reviews Pagination">
                  <div>
                    {shownReviews.length === 0
                      ? "Showing 0 reviews"
                      : `Showing ${(safeReviewPage - 1) * pageSize + 1}–${Math.min(
                          shownReviews.length,
                          safeReviewPage * pageSize,
                        )} of ${shownReviews.length} reviews`}
                  </div>
                  <div className="jg-light-pagination-controls">
                    <button
                      type="button"
                      className="jg-page-btn"
                      disabled={safeReviewPage <= 1}
                      onClick={() => setReviewPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Prev</span>
                    </button>
                    {reviewPageNumbers.map((num) => (
                      <button
                        key={num}
                        type="button"
                        className={`jg-page-btn ${safeReviewPage === num ? "is-current" : ""}`}
                        onClick={() => setReviewPage(num)}
                      >
                        {num}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="jg-page-btn"
                      disabled={safeReviewPage >= totalReviewPages}
                      onClick={() => setReviewPage((p) => Math.min(totalReviewPages, p + 1))}
                    >
                      <span>Next</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
