import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "./Admin2Layout";
import API from "../services/api";
import "./Admin2.css";
import "../styles/jaago-admin-motion.css";
import { AnimatedNumber, JaagoSkeleton } from "../student/MotionPrimitives";

const ALL_WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const SHORT_WEEKDAYS = [
  { short: "M", full: "Monday" },
  { short: "T", full: "Tuesday" },
  { short: "W", full: "Wednesday" },
  { short: "T", full: "Thursday" },
  { short: "F", full: "Friday" },
  { short: "S", full: "Saturday" },
];

function formatDateTime(val) {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function SubjectChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  return (
    <div
      style={{
        background: "#fffdf9",
        border: "1px solid #e3d9c7",
        borderRadius: 12,
        padding: "10px 13px",
        boxShadow: "0 12px 26px -10px rgba(15, 62, 40, 0.2)",
        fontSize: 12.5,
        color: "#1b2d24",
      }}
    >
      <div style={{ fontWeight: 800, color: "#0f4d33", marginBottom: 4 }}>
        {label} ({row?.total ?? 0})
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <span style={{ color: "#0f4d33", fontWeight: 700 }}>
          Active: {row?.active ?? 0}
        </span>
        <span style={{ color: "#b7841e", fontWeight: 700 }}>
          Caution: {row?.caution ?? 0}
        </span>
        <span style={{ color: "#b91c1c", fontWeight: 700 }}>
          Removed: {row?.removed ?? 0}
        </span>
      </div>
    </div>
  );
}

export default function Admin2Volunteers() {
  const [activeTab, setActiveTab] = useState("directory");
  const [volunteers, setVolunteers] = useState([]);
  const [accessRequests, setAccessRequests] = useState([]);
  const [cautions, setCautions] = useState([]);
  const [presentOnly, setPresentOnly] = useState(false);
  const [presentIds, setPresentIds] = useState([]);
  const [presentDate, setPresentDate] = useState(null);

  const [search, setSearch] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("All");
  const [selectedStatus, setSelectedStatus] = useState("All");
  const [selectedDay, setSelectedDay] = useState("All");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [actionNotice, setActionNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [decidingId, setDecidingId] = useState(null);

  const loadDirectoryData = async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError("");
    try {
      const [volRes, presentRes, reqRes, cautionRes] = await Promise.allSettled([
        API.get("/admin2/volunteers/"),
        API.get("/admin2/volunteers/present-today/"),
        API.get("/admin2/access-requests/"),
        API.get("/admin2/cautions/"),
      ]);

      if (volRes.status === "fulfilled") {
        setVolunteers(volRes.value.data?.volunteers || []);
      } else {
        throw volRes.reason;
      }

      if (presentRes.status === "fulfilled") {
        const list = presentRes.value.data?.volunteers || [];
        setPresentIds(list.map((v) => v.id));
        setPresentDate(presentRes.value.data?.date || null);
      }

      if (reqRes.status === "fulfilled") {
        setAccessRequests(reqRes.value.data?.requests || []);
      }

      if (cautionRes.status === "fulfilled") {
        setCautions(cautionRes.value.data?.cautions || []);
      }
    } catch (err) {
      setError(
        err?.response?.data?.detail || "Unable to load volunteer directory."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadDirectoryData(false);
  }, []);

  const togglePresentOnly = async () => {
    if (presentOnly) {
      setPresentOnly(false);
      return;
    }
    try {
      const { data } = await API.get("/admin2/volunteers/present-today/");
      setPresentIds((data?.volunteers || []).map((v) => v.id));
      setPresentDate(data?.date || null);
      setPresentOnly(true);
      setActiveTab("directory");
    } catch (err) {
      setError(
        err?.response?.data?.detail || "Unable to load present-today roster."
      );
    }
  };

  const handleDecision = async (reqId, decision, volunteerName) => {
    setDecidingId(reqId);
    setActionNotice("");
    setActionError("");
    try {
      await API.post(`/admin2/access-requests/${reqId}/decide/`, { decision });
      setAccessRequests((prev) => prev.filter((item) => item.id !== reqId));
      setActionNotice(
        decision === "APPROVED"
          ? `${volunteerName || "Volunteer"} approved for full teaching portal access.`
          : `${volunteerName || "Volunteer"} access request was denied.`
      );
      const volRes = await API.get("/admin2/volunteers/");
      setVolunteers(volRes.data?.volunteers || []);
    } catch (err) {
      setActionError(
        err?.response?.data?.detail ||
          "Unable to record decision for this volunteer access request."
      );
    } finally {
      setDecidingId(null);
    }
  };

  const presentSet = useMemo(() => new Set(presentIds), [presentIds]);

  const subjectOptions = useMemo(() => {
    return Array.from(
      new Set(volunteers.map((v) => v.subject_name).filter(Boolean))
    ).sort();
  }, [volunteers]);

  const stats = useMemo(() => {
    const total = volunteers.length;
    const active = volunteers.filter(
      (v) => (v.status || "ACTIVE") === "ACTIVE"
    ).length;
    const caution = volunteers.filter((v) => v.status === "CAUTION").length;
    const removed = volunteers.filter((v) => v.status === "REMOVED").length;
    const present = volunteers.filter((v) => presentSet.has(v.id)).length;
    const maxXp = volunteers.reduce(
      (acc, v) => Math.max(acc, Number(v.xp) || 0),
      0
    );
    const avgXp = total
      ? Math.round(
          volunteers.reduce((acc, v) => acc + (Number(v.xp) || 0), 0) / total
        )
      : 0;
    const activePool = Math.max(1, total - removed);
    return {
      total,
      active,
      caution,
      removed,
      present,
      avgXp,
      maxXp,
      activePool,
    };
  }, [volunteers, presentSet]);

  const subjectChartData = useMemo(() => {
    const map = new Map();
    volunteers.forEach((v) => {
      const label = v.subject_name || "General";
      if (!map.has(label)) {
        map.set(label, {
          subject: label,
          active: 0,
          caution: 0,
          removed: 0,
          total: 0,
        });
      }
      const entry = map.get(label);
      const st = v.status || "ACTIVE";
      if (st === "CAUTION") entry.caution += 1;
      else if (st === "REMOVED") entry.removed += 1;
      else entry.active += 1;
      entry.total += 1;
    });
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 7);
  }, [volunteers]);

  const weekdayCoverage = useMemo(() => {
    const pool = volunteers.filter((v) => v.status !== "REMOVED");
    const denom = Math.max(1, pool.length);
    return ALL_WEEKDAYS.map((day) => {
      const count = pool.filter(
        (v) => Array.isArray(v.free_days) && v.free_days.includes(day)
      ).length;
      return {
        day,
        short: day.slice(0, 3),
        count,
        pct: Math.round((count / denom) * 100),
      };
    });
  }, [volunteers]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return volunteers.filter((v) => {
      const matchesSearch =
        !term ||
        String(v.user_id || "")
          .toLowerCase()
          .includes(term) ||
        String(v.name || "")
          .toLowerCase()
          .includes(term) ||
        String(v.email || "")
          .toLowerCase()
          .includes(term) ||
        String(v.subject_name || "")
          .toLowerCase()
          .includes(term) ||
        String(v.course || "")
          .toLowerCase()
          .includes(term);

      const matchesSubject =
        selectedSubject === "All" ||
        (v.subject_name || "General") === selectedSubject;

      const vStatus = v.status || "ACTIVE";
      const matchesStatus =
        selectedStatus === "All" || vStatus === selectedStatus;

      const matchesDay =
        selectedDay === "All" ||
        (Array.isArray(v.free_days) && v.free_days.includes(selectedDay));

      const matchesPresent = !presentOnly || presentSet.has(v.id);

      return (
        matchesSearch &&
        matchesSubject &&
        matchesStatus &&
        matchesDay &&
        matchesPresent
      );
    });
  }, [
    volunteers,
    search,
    selectedSubject,
    selectedStatus,
    selectedDay,
    presentOnly,
    presentSet,
  ]);

  useEffect(() => {
    setPage(1);
  }, [search, selectedSubject, selectedStatus, selectedDay, presentOnly, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const shown = filtered.slice(startIndex, startIndex + pageSize);

  const visiblePageNumbers = useMemo(() => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const start = Math.max(1, Math.min(safePage - 2, totalPages - 4));
    return Array.from({ length: 5 }, (_, i) => start + i);
  }, [totalPages, safePage]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    selectedSubject !== "All" ||
    selectedStatus !== "All" ||
    selectedDay !== "All" ||
    presentOnly;

  const resetFilters = () => {
    setSearch("");
    setSelectedSubject("All");
    setSelectedStatus("All");
    setSelectedDay("All");
    setPresentOnly(false);
    setPage(1);
  };

  return (
    <div className="a2-volunteers-stage">
      <div className="jg-light-ambient" aria-hidden="true">
        <div className="jg-light-orb jg-light-orb-gold" />
        <div className="jg-light-orb jg-light-orb-green" />
        <div
          className="jg-light-mote"
          style={{ top: "14%", left: "16%", "--jg-delay": "0s", "--jg-dur": "9s" }}
        />
        <div
          className="jg-light-mote"
          style={{ top: "40%", left: "82%", "--jg-delay": "2.4s", "--jg-dur": "11s" }}
        />
        <div
          className="jg-light-mote"
          style={{ top: "74%", left: "26%", "--jg-delay": "1.2s", "--jg-dur": "10s" }}
        />
      </div>

      <div className="jg-admin-page-enter">
        {/* Editorial Light Masthead */}
        <header className="jg-light-hero">
          <div className="jg-light-hero-grid">
            <div>
              <span className="jg-light-eyebrow">
                <span className="jg-light-eyebrow-dot" />
                Faculty Governance &amp; Academic Workforce
              </span>
              <h1 className="jg-light-title">
                <span className="jg-word-mask">
                  <span className="jg-word-inner" style={{ "--word-idx": 0 }}>
                    Volunteer
                  </span>
                </span>
                <span className="jg-word-mask">
                  <span className="jg-word-inner" style={{ "--word-idx": 1 }}>
                    Directory &amp;
                  </span>
                </span>
                <span className="jg-word-mask">
                  <span
                    className="jg-word-inner jg-word-accent"
                    style={{ "--word-idx": 2 }}
                  >
                    Faculty Registry
                  </span>
                </span>
              </h1>
              <div className="jg-gold-rule" aria-hidden="true" />
              <p className="jg-light-subtitle">
                Monitor {stats.total} registered teaching volunteers, daily teaching
                presence, subject allocation, weekly availability, XP standing, and
                pending access approvals.
              </p>
            </div>

            <div className="jg-light-hero-actions">
              <button
                type="button"
                className={`jg-light-btn secondary ${
                  refreshing ? "jg-light-btn-spin" : ""
                }`}
                onClick={() => loadDirectoryData(true)}
                disabled={refreshing}
              >
                <RefreshCw size={14} />
                {refreshing ? "Refreshing…" : "Refresh Directory"}
              </button>

              <button
                type="button"
                className={`jg-light-btn ${presentOnly ? "" : "secondary"}`}
                onClick={togglePresentOnly}
              >
                <Sparkles size={14} />
                {presentOnly ? "Showing Present Today" : `Present Today (${stats.present})`}
              </button>

              <Link className="jg-light-btn" to="/admin2/roster">
                <Calendar size={14} />
                Assign Daily Rosters
              </Link>
            </div>
          </div>
        </header>

        {/* 4 Animated KPI Summary Cards */}
        <section className="jg-light-kpi-grid" aria-label="Volunteer summary metrics">
          <div
            className="jg-light-kpi-card is-clickable"
            style={{ "--jg-stagger": 0 }}
            onClick={() => {
              setActiveTab("directory");
              setSelectedStatus("All");
              setPresentOnly(false);
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                setActiveTab("directory");
                setSelectedStatus("All");
              }
            }}
          >
            <div className="jg-light-kpi-header">
              <span className="jg-light-kpi-title">Total Volunteers</span>
              <span className="jg-light-kpi-icon">
                <Users size={15} />
              </span>
            </div>
            <div className="jg-light-kpi-value">
              <AnimatedNumber value={stats.total} duration={700} />
            </div>
            <div className="jg-light-kpi-desc">
              {stats.active + stats.caution} active · {stats.removed} removed
            </div>
            <div className="jg-light-progress-track">
              <div
                className="jg-light-progress-fill"
                style={{
                  width: `${stats.total ? Math.round((stats.activePool / stats.total) * 100) : 0}%`,
                }}
              />
            </div>
          </div>

          <div
            className="jg-light-kpi-card is-clickable tone-teal"
            style={{ "--jg-stagger": 1 }}
            onClick={() => {
              setActiveTab("directory");
              setSelectedStatus("ACTIVE");
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                setActiveTab("directory");
                setSelectedStatus("ACTIVE");
              }
            }}
          >
            <div className="jg-light-kpi-header">
              <span className="jg-light-kpi-title">Active Standing</span>
              <span className="jg-light-kpi-icon">
                <ShieldCheck size={15} />
              </span>
            </div>
            <div className="jg-light-kpi-value">
              <AnimatedNumber value={stats.active} duration={750} />
            </div>
            <div className="jg-light-kpi-desc">
              {stats.caution > 0
                ? `${stats.caution} on caution · Avg ${stats.avgXp} XP`
                : `Avg ${stats.avgXp} XP · ${subjectOptions.length} subjects`}
            </div>
            <div className="jg-light-progress-track">
              <div
                className="jg-light-progress-fill"
                style={{
                  width: `${stats.total ? Math.round((stats.active / stats.total) * 100) : 0}%`,
                }}
              />
            </div>
          </div>

          <div
            className="jg-light-kpi-card is-clickable tone-gold"
            style={{ "--jg-stagger": 2 }}
            onClick={togglePresentOnly}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") togglePresentOnly();
            }}
          >
            <div className="jg-light-kpi-header">
              <span className="jg-light-kpi-title">Present Today</span>
              <span className="jg-light-kpi-icon">
                <UserCheck size={15} />
              </span>
            </div>
            <div className="jg-light-kpi-value">
              <AnimatedNumber value={stats.present} duration={800} />
            </div>
            <div className="jg-light-kpi-desc">
              {presentDate
                ? `Attendance · ${presentDate}`
                : "Filter active faculty today"}
            </div>
            <div className="jg-light-progress-track">
              <div
                className="jg-light-progress-fill"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((stats.present / stats.activePool) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>

          <div
            className="jg-light-kpi-card is-clickable tone-gold"
            style={{ "--jg-stagger": 3 }}
            onClick={() => setActiveTab("approvals")}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") setActiveTab("approvals");
            }}
          >
            <div className="jg-light-kpi-header">
              <span className="jg-light-kpi-title">Pending Approvals</span>
              <span className="jg-light-kpi-icon">
                <Clock size={15} />
              </span>
            </div>
            <div className="jg-light-kpi-value">
              <AnimatedNumber value={accessRequests.length} duration={850} />
            </div>
            <div className="jg-light-kpi-desc">
              {accessRequests.length > 0
                ? "Click to review awaiting queue"
                : `${cautions.length} caution records logged`}
            </div>
            <div className="jg-light-progress-track">
              <div
                className="jg-light-progress-fill"
                style={{
                  width: accessRequests.length > 0 ? "100%" : "0%",
                }}
              />
            </div>
          </div>
        </section>

        {/* Real-Data Analytics Band */}
        {!loading && volunteers.length > 0 && (
          <section className="jg-analytics-two-col" aria-label="Volunteer analytics">
            <div className="jg-light-panel" style={{ marginBottom: 0 }}>
              <div className="jg-light-panel-header">
                <div>
                  <h2 className="jg-light-panel-title">
                    Subject Specialization &amp; Standing
                  </h2>
                  <p className="jg-light-panel-sub">
                    Click any subject column to filter the directory table below
                  </p>
                </div>
                {selectedSubject !== "All" && (
                  <button
                    type="button"
                    className="jg-light-btn secondary"
                    style={{ padding: "5px 10px", fontSize: 12 }}
                    onClick={() => setSelectedSubject("All")}
                  >
                    <RotateCcw size={12} /> Clear: {selectedSubject}
                  </button>
                )}
              </div>
              <div style={{ padding: "14px 16px 10px", height: 245 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={subjectChartData}
                    margin={{ top: 8, right: 10, left: -16, bottom: 2 }}
                    onClick={(state) => {
                      const clickedLabel = state?.activeLabel;
                      if (clickedLabel) {
                        setSelectedSubject((cur) =>
                          cur === clickedLabel ? "All" : clickedLabel
                        );
                        setActiveTab("directory");
                      }
                    }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(15, 77, 51, 0.08)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="subject"
                      tick={{ fontSize: 11.5, fill: "#46584e", fontWeight: 700 }}
                      axisLine={{ stroke: "#e3d9c7" }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11.5, fill: "#5b6d62", fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={<SubjectChartTooltip />}
                      cursor={{ fill: "rgba(15, 77, 51, 0.05)" }}
                    />
                    <Bar
                      dataKey="active"
                      stackId="vol"
                      fill="#0f4d33"
                      barSize={44}
                      style={{ cursor: "pointer" }}
                    />
                    <Bar
                      dataKey="caution"
                      stackId="vol"
                      fill="#c89b3c"
                      barSize={44}
                      style={{ cursor: "pointer" }}
                    />
                    <Bar
                      dataKey="removed"
                      stackId="vol"
                      fill="#dc2626"
                      barSize={44}
                      radius={[6, 6, 0, 0]}
                      style={{ cursor: "pointer" }}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="jg-light-panel" style={{ marginBottom: 0 }}>
              <div className="jg-light-panel-header">
                <div>
                  <h2 className="jg-light-panel-title">
                    Weekly Availability Coverage
                  </h2>
                  <p className="jg-light-panel-sub">
                    Active volunteer teaching slots Mon–Sat (click a day to filter)
                  </p>
                </div>
                {selectedDay !== "All" && (
                  <button
                    type="button"
                    className="jg-light-btn secondary"
                    style={{ padding: "5px 10px", fontSize: 12 }}
                    onClick={() => setSelectedDay("All")}
                  >
                    <RotateCcw size={12} /> {selectedDay}
                  </button>
                )}
              </div>
              <div
                style={{
                  padding: "14px 16px 16px",
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 9,
                }}
              >
                {weekdayCoverage.map((item) => {
                  const isActive = selectedDay === item.day;
                  return (
                    <button
                      type="button"
                      key={item.day}
                      className={`jg-cohort-bar-row ${isActive ? "is-active" : ""}`}
                      onClick={() => {
                        setSelectedDay((cur) => (cur === item.day ? "All" : item.day));
                        setActiveTab("directory");
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          width: "100%",
                        }}
                      >
                        <span
                          style={{
                            fontWeight: 800,
                            fontSize: 12.5,
                            color: isActive ? "#0f4d33" : "#1b2d24",
                          }}
                        >
                          {item.day}
                        </span>
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            color: "#5b6d62",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {item.count} ({item.pct}%)
                        </span>
                      </div>
                      <div className="jg-light-progress-track" style={{ marginTop: 4 }}>
                        <div
                          className="jg-light-progress-fill"
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Unified Sub-Navigation Tabs */}
        <div className="a2-tabs" role="tablist" aria-label="Volunteer workspace views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "directory"}
            className={`a2-tab ${activeTab === "directory" ? "active" : ""}`}
            onClick={() => setActiveTab("directory")}
          >
            <Users size={14} />
            <span>Faculty Directory</span>
            <span className="a2-tab-count">{filtered.length}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "approvals"}
            className={`a2-tab ${activeTab === "approvals" ? "active" : ""}`}
            onClick={() => setActiveTab("approvals")}
          >
            <UserCheck size={14} />
            <span>Pending Approvals</span>
            <span
              className={`a2-tab-count ${
                accessRequests.length > 0 ? "is-alert" : ""
              }`}
            >
              {accessRequests.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "cautions"}
            className={`a2-tab ${activeTab === "cautions" ? "active" : ""}`}
            onClick={() => setActiveTab("cautions")}
          >
            <AlertTriangle size={14} />
            <span>Caution Watchlist</span>
            <span className="a2-tab-count">{cautions.length}</span>
          </button>
        </div>

        {actionNotice && (
          <div className="a2-notice success" style={{ marginBottom: 16 }}>
            <CheckCircle2 className="h-4 w-4 inline mr-1.5" />
            {actionNotice}
          </div>
        )}
        {actionError && (
          <div className="a2-error-box" style={{ marginBottom: 16 }}>
            {actionError}
          </div>
        )}

        {/* TAB 1: VOLUNTEER DIRECTORY */}
        {activeTab === "directory" && (
          <section className="jg-light-panel">
            <div className="jg-light-panel-header">
              <div>
                <h2 className="jg-light-panel-title">Registered Teaching Faculty</h2>
                <p className="jg-light-panel-sub">
                  {presentOnly && presentDate
                    ? `Filtered to volunteers present on ${presentDate}`
                    : `${filtered.length} of ${volunteers.length} volunteer profiles matching active criteria`}
                </p>
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  className="jg-light-btn secondary"
                  onClick={resetFilters}
                  style={{ padding: "6px 12px", fontSize: 12.5 }}
                >
                  <RotateCcw size={13} /> Reset Filters
                </button>
              )}
            </div>

            <div style={{ padding: "16px 20px 8px" }}>
              <div className="a2-filters">
                <div className="a2-search-input-wrap">
                  <Search className="a2-search-icon" size={16} />
                  <input
                    className="a2-input a2-search-with-icon"
                    placeholder="Search ID, name, email, course, or subject…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                <select
                  className="a2-select"
                  aria-label="Filter by subject"
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                >
                  <option value="All">All Subjects</option>
                  {subjectOptions.map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))}
                </select>

                <select
                  className="a2-select"
                  aria-label="Filter by standing status"
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                >
                  <option value="All">All Statuses</option>
                  <option value="ACTIVE">Active Standing</option>
                  <option value="CAUTION">Under Caution</option>
                  <option value="REMOVED">Removed / Inactive</option>
                </select>

                <select
                  className="a2-select"
                  aria-label="Filter by weekday availability"
                  value={selectedDay}
                  onChange={(e) => setSelectedDay(e.target.value)}
                >
                  <option value="All">Any Weekday</option>
                  {ALL_WEEKDAYS.map((day) => (
                    <option key={day} value={day}>
                      Free: {day}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  className={`jg-light-btn ${presentOnly ? "" : "secondary"}`}
                  onClick={togglePresentOnly}
                  title="Filter to volunteers marked present today"
                >
                  <Sparkles size={14} />
                  {presentOnly ? "Present Only" : "Present Today"}
                </button>
              </div>
            </div>

            {loading && (
              <div style={{ padding: "12px 20px 20px" }}>
                <JaagoSkeleton rows={5} />
              </div>
            )}

            {error && !loading && (
              <div className="a2-error-box" style={{ margin: "12px 20px 20px" }}>
                {error}
              </div>
            )}

            {!loading && !error && shown.length > 0 && (
              <>
                <div className="a2-table-wrap" style={{ border: "none", borderRadius: 0 }}>
                  <table className="a2-table">
                    <thead>
                      <tr>
                        <th style={{ width: 118 }}>Volunteer ID</th>
                        <th>Faculty Member</th>
                        <th style={{ width: 145 }}>Subject</th>
                        <th style={{ width: 195 }}>Weekly Schedule</th>
                        <th style={{ width: 115 }}>Earned XP</th>
                        <th style={{ width: 145 }}>Standing</th>
                        <th style={{ width: 120, textAlign: "right" }}>Profile</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((v, idx) => {
                        const freeDaysSet = new Set(v.free_days || []);
                        const xpNum = Number(v.xp) || 0;
                        const xpPct =
                          stats.maxXp > 0
                            ? Math.min(100, Math.round((xpNum / stats.maxXp) * 100))
                            : 0;
                        const isPresentToday = presentSet.has(v.id);
                        const metaLine = [
                          v.course ? `Course ${v.course}` : null,
                          v.joining_year ? `Joined ${v.joining_year}` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ");

                        return (
                          <tr
                            className="clickable jg-light-table-row jg-light-row-reveal"
                            style={{ "--jg-stagger": Math.min(idx, 12) }}
                            key={v.id}
                          >
                            <td>
                              <span className="a2-roll-badge">{v.user_id}</span>
                            </td>
                            <td>
                              <Link
                                className="a2-link a2-student-name-link"
                                to={`/admin2/volunteers/${v.id}`}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 8,
                                    flexWrap: "wrap",
                                  }}
                                >
                                  <strong>{v.name}</strong>
                                  {isPresentToday && (
                                    <span
                                      style={{
                                        fontSize: 10.5,
                                        fontWeight: 800,
                                        padding: "2px 7px",
                                        borderRadius: 999,
                                        background: "#edfbf3",
                                        color: "#0f4d33",
                                        border: "1px solid #bcf0da",
                                      }}
                                    >
                                      Present Today
                                    </span>
                                  )}
                                </div>
                                {v.email && (
                                  <span className="a2-sub-email" style={{ display: "block" }}>
                                    {v.email}
                                  </span>
                                )}
                                {metaLine && (
                                  <span
                                    className="a2-sub-email"
                                    style={{ display: "block", fontSize: 11.5 }}
                                  >
                                    {metaLine}
                                  </span>
                                )}
                              </Link>
                            </td>
                            <td>
                              <span className="a2-subject-tag">
                                <BookOpen className="h-3 w-3 inline mr-1 text-[#0f4d33]" />
                                {v.subject_name || "General"}
                              </span>
                            </td>
                            <td>
                              <div
                                className="a2-day-pills-row"
                                title={`Free on: ${
                                  (v.free_days || []).join(", ") || "None declared"
                                }`}
                              >
                                {SHORT_WEEKDAYS.map(({ short, full }, dIdx) => {
                                  const isFree = freeDaysSet.has(full);
                                  return (
                                    <span
                                      key={dIdx}
                                      className={`a2-day-pill ${
                                        isFree ? "available active" : "unavailable inactive"
                                      }`}
                                    >
                                      {short}
                                    </span>
                                  );
                                })}
                              </div>
                            </td>
                            <td>
                              <div className="a2-xp-badge">
                                <Award className="h-3.5 w-3.5 text-[#c89b3c]" />
                                <span>{xpNum}</span>
                              </div>
                              {stats.maxXp > 0 && (
                                <div
                                  className="a2-vol-xp-meter"
                                  title={`${xpPct}% of highest cohort XP`}
                                >
                                  <div
                                    className="a2-vol-xp-meter-fill"
                                    style={{ width: `${xpPct}%` }}
                                  />
                                </div>
                              )}
                            </td>
                            <td>
                              <Badge
                                tone={
                                  v.status === "CAUTION"
                                    ? "gold"
                                    : v.status === "REMOVED"
                                    ? "red"
                                    : "green"
                                }
                              >
                                {v.status || "ACTIVE"}
                              </Badge>
                            </td>
                            <td style={{ textAlign: "right" }}>
                              <Link
                                className="jg-light-btn secondary"
                                style={{ padding: "5px 11px", fontSize: 12 }}
                                to={`/admin2/volunteers/${v.id}`}
                              >
                                <span>Manage</span>
                                <ArrowUpRight size={13} />
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Bar */}
                <div className="jg-light-pagination">
                  <div className="jg-page-info">
                    Showing{" "}
                    <strong>
                      {startIndex + 1}–{Math.min(startIndex + pageSize, filtered.length)}
                    </strong>{" "}
                    of <strong>{filtered.length}</strong> volunteers
                  </div>

                  <div className="jg-page-controls">
                    <label
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: 12.5,
                        color: "#5b6d62",
                        fontWeight: 600,
                      }}
                    >
                      Rows
                      <select
                        className="jg-page-size-select"
                        aria-label="Volunteers per page"
                        value={pageSize}
                        onChange={(e) => setPageSize(Number(e.target.value))}
                      >
                        <option value={10}>10</option>
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                      </select>
                    </label>

                    <button
                      type="button"
                      className="jg-page-btn"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={safePage <= 1}
                    >
                      <ChevronLeft size={14} /> Prev
                    </button>

                    {visiblePageNumbers.map((num) => (
                      <button
                        type="button"
                        key={num}
                        className={`jg-page-btn ${num === safePage ? "is-active" : ""}`}
                        onClick={() => setPage(num)}
                      >
                        {num}
                      </button>
                    ))}

                    <button
                      type="button"
                      className="jg-page-btn"
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={safePage >= totalPages}
                    >
                      Next <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              </>
            )}

            {!loading && !error && !shown.length && (
              <div className="a2-empty-state-box" style={{ margin: "12px 20px 20px" }}>
                <Users className="h-8 w-8 text-[#596a60] opacity-40 mb-2" />
                <p>No volunteer records match the active search and filter criteria.</p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    className="jg-light-btn secondary"
                    style={{ marginTop: 10 }}
                    onClick={resetFilters}
                  >
                    <RotateCcw size={13} /> Clear All Filters
                  </button>
                )}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: PENDING ACCESS REQUESTS / APPROVALS */}
        {activeTab === "approvals" && (
          <section className="jg-light-panel">
            <div className="jg-light-panel-header">
              <div>
                <h2 className="jg-light-panel-title">
                  Volunteer Portal Approval Queue
                </h2>
                <p className="jg-light-panel-sub">
                  Review newly registered volunteer access applications and approve or deny teaching access
                </p>
              </div>
              <Link className="jg-light-btn secondary" to="/admin2/access-requests">
                Open Dedicated Queue <ArrowUpRight size={13} />
              </Link>
            </div>

            {accessRequests.length > 0 ? (
              <div className="a2-table-wrap" style={{ border: "none", borderRadius: 0 }}>
                <table className="a2-table">
                  <thead>
                    <tr>
                      <th style={{ width: 130 }}>Applicant ID</th>
                      <th>Volunteer Name</th>
                      <th>Requested On</th>
                      <th>Note / Statement</th>
                      <th style={{ width: 220, textAlign: "right" }}>Decision</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accessRequests.map((req, idx) => (
                      <tr
                        key={req.id}
                        className="jg-light-table-row jg-light-row-reveal"
                        style={{ "--jg-stagger": Math.min(idx, 10) }}
                      >
                        <td>
                          <span className="a2-roll-badge">
                            {req.volunteer_user_id || `#${req.id}`}
                          </span>
                        </td>
                        <td>
                          <strong>{req.volunteer_name || "Applicant"}</strong>
                        </td>
                        <td className="a2-table-date-cell">
                          {formatDateTime(req.requested_at)}
                        </td>
                        <td style={{ color: "#55685d" }}>
                          {req.message || "Requesting teaching portal onboarding approval."}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <div
                            style={{
                              display: "inline-flex",
                              gap: 8,
                              justifyContent: "flex-end",
                            }}
                          >
                            <button
                              type="button"
                              className="jg-light-btn"
                              style={{ padding: "5px 11px", fontSize: 12 }}
                              disabled={decidingId === req.id}
                              onClick={() =>
                                handleDecision(req.id, "APPROVED", req.volunteer_name)
                              }
                            >
                              <CheckCircle2 size={13} />
                              {decidingId === req.id ? "Saving…" : "Approve"}
                            </button>
                            <button
                              type="button"
                              className="jg-light-btn secondary"
                              style={{
                                padding: "5px 11px",
                                fontSize: 12,
                                color: "#991b1b",
                                borderColor: "#fecaca",
                              }}
                              disabled={decidingId === req.id}
                              onClick={() =>
                                handleDecision(req.id, "DENIED", req.volunteer_name)
                              }
                            >
                              <XCircle size={13} />
                              Deny
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="a2-empty-state-box" style={{ margin: 20 }}>
                <CheckCircle2 className="h-8 w-8 text-[#0f4d33] opacity-70 mb-2" />
                <p>No pending volunteer access requests awaiting review.</p>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: CAUTION WATCHLIST */}
        {activeTab === "cautions" && (
          <section className="jg-light-panel">
            <div className="jg-light-panel-header">
              <div>
                <h2 className="jg-light-panel-title">
                  Consecutive Absence Caution Watchlist
                </h2>
                <p className="jg-light-panel-sub">
                  Active and historical attendance caution notices requiring coordinator review
                </p>
              </div>
              <Link className="jg-light-btn secondary" to="/admin2/caution">
                Full Caution Console <ArrowUpRight size={13} />
              </Link>
            </div>

            {cautions.length > 0 ? (
              <div className="a2-table-wrap" style={{ border: "none", borderRadius: 0 }}>
                <table className="a2-table">
                  <thead>
                    <tr>
                      <th style={{ width: 120 }}>Volunteer ID</th>
                      <th>Faculty Member</th>
                      <th style={{ width: 130 }}>Absence Streak</th>
                      <th style={{ width: 130 }}>Caution Date</th>
                      <th style={{ width: 120 }}>Status</th>
                      <th>Note</th>
                      <th style={{ width: 110, textAlign: "right" }}>Inspect</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cautions.map((c, idx) => (
                      <tr
                        key={c.id}
                        className="clickable jg-light-table-row jg-light-row-reveal"
                        style={{ "--jg-stagger": Math.min(idx, 10) }}
                      >
                        <td>
                          <span className="a2-roll-badge">
                            {c.volunteer_user_id || `#${c.volunteer}`}
                          </span>
                        </td>
                        <td>
                          <Link
                            className="a2-link"
                            to={`/admin2/volunteers/${c.volunteer}`}
                          >
                            <strong>{c.volunteer_name || "Volunteer"}</strong>
                          </Link>
                        </td>
                        <td>
                          <Badge tone="gold">{c.absence_streak ?? 0} days</Badge>
                        </td>
                        <td className="a2-table-date-cell">
                          {formatDateTime(c.caution_date)}
                        </td>
                        <td>
                          <Badge tone={c.status === "ACTIVE" ? "red" : "green"}>
                            {c.status || "ACTIVE"}
                          </Badge>
                        </td>
                        <td style={{ color: "#55685d" }}>{c.note || "—"}</td>
                        <td style={{ textAlign: "right" }}>
                          <Link
                            className="jg-light-btn secondary"
                            style={{ padding: "5px 11px", fontSize: 12 }}
                            to={`/admin2/volunteers/${c.volunteer}`}
                          >
                            Profile <ArrowUpRight size={13} />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="a2-empty-state-box" style={{ margin: 20 }}>
                <ShieldCheck className="h-8 w-8 text-[#0f4d33] opacity-70 mb-2" />
                <p>No volunteer caution incidents logged.</p>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
