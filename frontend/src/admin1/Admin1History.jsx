import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  History,
  RefreshCw,
  Search,
  Sparkles,
  UserCheck,
  Users,
  X,
} from "lucide-react";

import API from "../services/api";
import "./Admin1Attendance.css";
import "../styles/jaago-admin-motion.css";
import JaagoBg from "../admin2/JaagoBg";
import Admin1Header from "./Admin1Header";
import { HistoricalTrendLineChart } from "./AttendanceCharts";
import { AnimatedNumber, JaagoSkeleton, RevealSection } from "../student/MotionPrimitives";

const HERO_WORDS = [
  { text: "Attendance", accent: false },
  { text: "History", accent: false },
  { text: "&", accent: false },
  { text: "Session", accent: true },
  { text: "Archive", accent: true },
];

const LIGHT_MOTES = [
  { top: "14%", left: "11%", size: "6px", dur: "11s", delay: "0s" },
  { top: "24%", right: "14%", size: "5px", dur: "13s", delay: "1.1s" },
  { bottom: "26%", left: "18%", size: "5px", dur: "14s", delay: "1.9s" },
  { bottom: "16%", right: "20%", size: "6px", dur: "10.5s", delay: "0.5s" },
  { top: "48%", left: "6%", size: "4px", dur: "15s", delay: "2.4s" },
  { top: "58%", right: "8%", size: "4px", dur: "12.5s", delay: "0.8s" },
];

function formatDisplayDate(dateStr) {
  if (!dateStr) return "";
  try {
    const parts = String(dateStr).split("-").map(Number);
    if (parts.length === 3 && !parts.some(isNaN)) {
      const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
      return dateObj.toLocaleDateString("en-US", {
        weekday: "short",
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    }
    return String(dateStr);
  } catch {
    return String(dateStr);
  }
}

function calculateDuration(startedAt, endedAt) {
  if (!startedAt) return "—";
  if (!endedAt) return "In Progress";
  const start = new Date(startedAt).getTime();
  const end = new Date(endedAt).getTime();
  const diffSec = Math.max(0, Math.round((end - start) / 1000));
  const min = Math.floor(diffSec / 60);
  const sec = diffSec % 60;
  return `${min}m ${String(sec).padStart(2, "0")}s`;
}

export default function Admin1History() {
  const [summary, setSummary] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  // Search, Filter & Client-Side Pagination
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedSessionId, setSelectedSessionId] = useState(null);

  const loadHistoryData = useCallback(async ({ isRefresh = false } = {}) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [summaryRes, historyRes] = await Promise.all([
        API.get("/attendance/summary/"),
        API.get("/attendance/history/"),
      ]);
      setSummary(summaryRes.data);
      setHistory(historyRes.data.sessions || []);
      setError("");
    } catch (err) {
      setError(err?.response?.data?.error || "Unable to load attendance history.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [summaryRes, historyRes] = await Promise.all([
          API.get("/attendance/summary/"),
          API.get("/attendance/history/"),
        ]);
        if (!cancelled) {
          setSummary(summaryRes.data);
          setHistory(historyRes.data.sessions || []);
        }
      } catch (err) {
        if (!cancelled)
          setError(err?.response?.data?.error || "Unable to load attendance history.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const presentStudents = summary?.students?.filter((s) => s.status === "PRESENT").length ?? 0;
  const totalStudents = summary?.students?.length ?? 0;
  const studentPct = totalStudents > 0 ? Math.round((presentStudents / totalStudents) * 100) : 0;

  const presentVolunteers = summary?.volunteers?.filter((v) => v.status === "PRESENT").length ?? 0;
  const totalVolunteers = summary?.volunteers?.length ?? 0;
  const volunteerPct =
    totalVolunteers > 0 ? Math.round((presentVolunteers / totalVolunteers) * 100) : 0;

  const statusCounts = useMemo(() => {
    let active = 0;
    let expired = 0;
    let closed = 0;
    for (const s of history) {
      if (s.is_active) active += 1;
      else if (s.has_expired) expired += 1;
      else closed += 1;
    }
    return { ALL: history.length, ACTIVE: active, EXPIRED: expired, CLOSED: closed };
  }, [history]);

  // Filtered History
  const filteredSessions = useMemo(() => {
    return history.filter((s) => {
      if (statusFilter === "ACTIVE" && !s.is_active) return false;
      if (statusFilter === "EXPIRED" && (!s.has_expired || s.is_active)) return false;
      if (statusFilter === "CLOSED" && (s.is_active || s.has_expired)) return false;

      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const rawDate = String(s.session_date || "").toLowerCase();
        const formattedDate = formatDisplayDate(s.session_date).toLowerCase();
        const idStr = String(s.id || "");
        if (
          !rawDate.includes(query) &&
          !formattedDate.includes(query) &&
          !idStr.includes(query)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [history, statusFilter, searchQuery]);

  // Reset pagination cleanly when filters or page size change
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, searchQuery, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredSessions.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedSessions = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredSessions.slice(start, start + pageSize);
  }, [filteredSessions, safePage, pageSize]);

  const visibleStart = filteredSessions.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const visibleEnd = Math.min(filteredSessions.length, safePage * pageSize);

  const pageNumbers = useMemo(() => {
    const pages = [];
    const maxButtons = 5;
    let start = Math.max(1, safePage - 2);
    const end = Math.min(totalPages, start + maxButtons - 1);
    if (end - start + 1 < maxButtons) {
      start = Math.max(1, end - maxButtons + 1);
    }
    for (let p = start; p <= end; p += 1) pages.push(p);
    return pages;
  }, [safePage, totalPages]);

  return (
    <div className="admin-attendance-page a1-history-light-page">
      <JaagoBg />

      {/* Subtle Warm-Ivory & Muted-Gold Atmospheric Lighting */}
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

      {/* Shared Executive Header (Screenshot 2 Identity) */}
      <Admin1Header
        activeTab="history"
        session={summary?.session}
        date={summary?.date}
        holiday={summary?.holiday}
      />

      {error && (
        <div className="a1-alert-banner warning jg-feedback-in" role="alert">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
          <button type="button" className="a1-alert-close" onClick={() => setError("")}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="jg-admin-page-enter">
        {/* Light-Theme Editorial Masthead & Staggered Title Reveal */}
        <section className="jg-light-hero" aria-labelledby="a1-history-hero-title">
          <div className="jg-light-hero-grid">
            <div>
              <div className="jg-light-eyebrow">
                <span className="jg-light-eyebrow-dot" aria-hidden="true" />
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Institutional Audit Ledger</span>
              </div>

              <h2 id="a1-history-hero-title" className="jg-light-title">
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
                Chronological ledger of daily 10-minute classroom attendance windows, verified
                student and faculty turnout, and session timing compliance across Jaago cohorts.
              </p>
            </div>

            <div className="jg-light-hero-actions">
              <div className="jg-light-stat-pill">
                <span>Archived Windows:</span>
                <strong>
                  <AnimatedNumber value={history.length} duration={700} />
                </strong>
              </div>
              <button
                type="button"
                className={`jg-light-btn secondary ${refreshing ? "jg-light-btn-spin" : ""}`}
                onClick={() => loadHistoryData({ isRefresh: true })}
                disabled={refreshing || loading}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{refreshing ? "Refreshing…" : "Refresh Ledger"}</span>
              </button>
              <Link to="/admin1/attendance-dashboard" className="jg-light-btn">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Attendance Console</span>
              </Link>
            </div>
          </div>
        </section>

        {loading ? (
          <JaagoSkeleton variant="table" message="Loading historical attendance records…" />
        ) : (
          <div>
            {/* Historical Summary Cards (4 KPIs) */}
            <section className="jg-light-kpi-grid" aria-label="Historical Summary Metrics">
              <article className="jg-light-kpi-card" style={{ "--jg-stagger": 0 }}>
                <div className="jg-light-kpi-header">
                  <span className="jg-light-kpi-title">Total Sessions Run</span>
                  <div className="jg-light-kpi-icon">
                    <History className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <div className="jg-light-kpi-value">
                  <AnimatedNumber value={history.length} duration={800} />
                </div>
                <div className="jg-light-kpi-desc">Recorded attendance windows</div>
              </article>

              <article className="jg-light-kpi-card tone-gold" style={{ "--jg-stagger": 1 }}>
                <div className="jg-light-kpi-header">
                  <span className="jg-light-kpi-title">Today&apos;s Session State</span>
                  <div className="jg-light-kpi-icon">
                    <Clock className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <div className="jg-light-kpi-value">
                  {summary?.session?.is_active
                    ? "Live"
                    : summary?.session
                      ? "Recorded"
                      : "Not Started"}
                </div>
                <div className="jg-light-kpi-desc">
                  {summary?.session?.is_active && (
                    <span className="a1-pulse-dot" aria-hidden="true" />
                  )}
                  <span>
                    {summary?.session
                      ? `Session Date: ${summary.session.session_date}`
                      : "No session active today"}
                  </span>
                </div>
              </article>

              <article className="jg-light-kpi-card" style={{ "--jg-stagger": 2 }}>
                <div className="jg-light-kpi-header">
                  <span className="jg-light-kpi-title">Students Verified Today</span>
                  <div className="jg-light-kpi-icon">
                    <UserCheck className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <div className="jg-light-kpi-value">
                  <AnimatedNumber value={presentStudents} duration={760} />{" "}
                  <span className="jg-light-kpi-sub">/ {totalStudents}</span>
                </div>
                <div className="jg-light-kpi-desc">
                  {totalStudents > 0 ? `${studentPct}% Present` : "No student records"}
                </div>
                <div className="jg-light-progress-track" aria-hidden="true">
                  <div
                    className="jg-light-progress-fill jg-bar-animate"
                    style={{ width: `${studentPct}%` }}
                  />
                </div>
              </article>

              <article className="jg-light-kpi-card tone-teal" style={{ "--jg-stagger": 3 }}>
                <div className="jg-light-kpi-header">
                  <span className="jg-light-kpi-title">Faculty Verified Today</span>
                  <div className="jg-light-kpi-icon">
                    <Users className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <div className="jg-light-kpi-value">
                  <AnimatedNumber value={presentVolunteers} duration={760} />{" "}
                  <span className="jg-light-kpi-sub">/ {totalVolunteers}</span>
                </div>
                <div className="jg-light-kpi-desc">
                  {presentVolunteers} Volunteers on ground
                </div>
                <div className="jg-light-progress-track" aria-hidden="true">
                  <div
                    className="jg-light-progress-fill jg-bar-animate"
                    style={{ width: `${volunteerPct}%` }}
                  />
                </div>
              </article>
            </section>

            {/* Historical Trend Line Chart (Light Forest Green + Muted Gold Identity) */}
            <RevealSection
              className="jg-light-panel"
              style={{ marginBottom: 24 }}
              aria-label="Session Trends Chart"
            >
              <div className="jg-light-panel-header">
                <div className="a1-panel-title-group">
                  <span className="a1-panel-kicker">HISTORICAL TREND</span>
                  <h3 className="a1-panel-title">Session Compliance &amp; Duration Overview</h3>
                </div>
                <span className="a1-counter-badge">Last 10 Recorded Sessions</span>
              </div>
              <div style={{ padding: "18px 22px" }}>
                <HistoricalTrendLineChart sessions={history} />
              </div>
            </RevealSection>

            {/* Structured Past Sessions Table */}
            <RevealSection className="jg-light-panel" aria-label="Past Attendance Sessions Table">
              <div className="jg-light-panel-header">
                <div className="a1-panel-title-group">
                  <span className="a1-panel-kicker">ARCHIVAL RECORDS</span>
                  <h3 className="a1-panel-title">Past Attendance Sessions Log</h3>
                </div>
                <span className="a1-counter-badge">
                  <AnimatedNumber value={filteredSessions.length} duration={450} /> Recorded
                  Sessions
                </span>
              </div>

              {/* Table Filters & Search */}
              <div className="a1-filter-bar">
                <div className="a1-controls-row">
                  <div className="a1-search-box">
                    <Search className="a1-search-icon" aria-hidden="true" />
                    <input
                      type="text"
                      placeholder="Search by date (YYYY-MM-DD) or session ID…"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="a1-search-input jg-input-animated"
                      aria-label="Search attendance sessions by date or ID"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        className="a1-search-clear"
                        onClick={() => setSearchQuery("")}
                        aria-label="Clear search query"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div
                    className="a1-status-filter-pills"
                    role="group"
                    aria-label="Filter by session status"
                  >
                    {["ALL", "ACTIVE", "EXPIRED", "CLOSED"].map((st) => (
                      <button
                        key={st}
                        type="button"
                        className={`a1-status-pill jg-btn-interactive ${
                          statusFilter === st ? "active" : ""
                        }`}
                        onClick={() => setStatusFilter(st)}
                        aria-pressed={statusFilter === st}
                      >
                        <span>{st === "ALL" ? "All Sessions" : st}</span>
                        <span className="jg-pill-count">{statusCounts[st]}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Table */}
              <div className="a1-table-responsive-wrap">
                <table className="a1-history-table">
                  <thead>
                    <tr>
                      <th>Session Date</th>
                      <th>Start Time</th>
                      <th>End Time</th>
                      <th>Duration</th>
                      <th>Status</th>
                      <th>Session ID</th>
                    </tr>
                  </thead>
                  <tbody key={`${statusFilter}-${safePage}-${pageSize}`}>
                    {paginatedSessions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="a1-table-empty-row">
                          <History
                            className="jg-empty-icon h-6 w-6 text-[var(--a1-muted)] mx-auto mb-2"
                            aria-hidden="true"
                          />
                          <div className="mb-2">
                            No attendance sessions match the current filter criteria.
                          </div>
                          {(statusFilter !== "ALL" || searchQuery.trim()) && (
                            <button
                              type="button"
                              className="jg-page-btn"
                              onClick={() => {
                                setStatusFilter("ALL");
                                setSearchQuery("");
                              }}
                            >
                              Reset Filters
                            </button>
                          )}
                        </td>
                      </tr>
                    ) : (
                      paginatedSessions.map((s, idx) => {
                        const startTime = s.started_at
                          ? new Date(s.started_at).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                              second: "2-digit",
                            })
                          : "—";
                        const endTime = s.ended_at
                          ? new Date(s.ended_at).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                              second: "2-digit",
                            })
                          : s.is_active
                            ? "Counting down…"
                            : "—";
                        const duration = calculateDuration(s.started_at, s.ended_at);
                        const statusClass = s.is_active
                          ? "status-active"
                          : s.has_expired
                            ? "status-expired"
                            : "status-closed";
                        const statusLabel = s.is_active
                          ? "Live Active"
                          : s.has_expired
                            ? "Expired (10m)"
                            : "Closed";
                        const isSelected = selectedSessionId === s.id;

                        return (
                          <tr
                            key={s.id}
                            className={`jg-light-row-reveal jg-light-table-row ${
                              isSelected ? "is-selected" : ""
                            }`}
                            style={{ "--jg-stagger": Math.min(idx, 10) }}
                            onClick={() => setSelectedSessionId(isSelected ? null : s.id)}
                            tabIndex={0}
                            aria-selected={isSelected}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setSelectedSessionId(isSelected ? null : s.id);
                              }
                            }}
                          >
                            <td>
                              <strong>{formatDisplayDate(s.session_date)}</strong>
                              <span className="a1-table-subtext">{s.session_date}</span>
                            </td>
                            <td>{startTime}</td>
                            <td>{endTime}</td>
                            <td>
                              <span className="a1-duration-badge">{duration}</span>
                            </td>
                            <td>
                              <span
                                className={`a1-table-status-pill jg-pill-animated ${statusClass}`}
                              >
                                {s.is_active && (
                                  <span className="a1-pulse-dot" aria-hidden="true" />
                                )}
                                <span>{statusLabel}</span>
                              </span>
                            </td>
                            <td className="a1-table-code">#{s.id}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Client-side Pagination Footer */}
              <div className="jg-light-pagination" aria-label="Sessions Pagination">
                <div>
                  {filteredSessions.length === 0
                    ? "Showing 0 sessions"
                    : `Showing ${visibleStart}–${visibleEnd} of ${filteredSessions.length} sessions`}
                </div>

                <div className="jg-light-pagination-controls">
                  <label className="flex items-center gap-2 text-xs font-semibold">
                    <span>Rows:</span>
                    <select
                      className="jg-page-size-select"
                      value={pageSize}
                      onChange={(e) => setPageSize(Number(e.target.value))}
                      aria-label="Rows per page"
                    >
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                    </select>
                  </label>

                  <button
                    type="button"
                    className="jg-page-btn"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="ml-0.5">Prev</span>
                  </button>

                  {pageNumbers.map((pageNum) => (
                    <button
                      key={pageNum}
                      type="button"
                      className={`jg-page-btn ${safePage === pageNum ? "is-current" : ""}`}
                      onClick={() => setCurrentPage(pageNum)}
                      aria-label={`Page ${pageNum}`}
                      aria-current={safePage === pageNum ? "page" : undefined}
                    >
                      {pageNum}
                    </button>
                  ))}

                  <button
                    type="button"
                    className="jg-page-btn"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Next page"
                  >
                    <span className="mr-0.5">Next</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </RevealSection>
          </div>
        )}
      </div>
    </div>
  );
}
