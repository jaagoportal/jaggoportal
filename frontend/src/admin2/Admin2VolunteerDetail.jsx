import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileCheck,
  GraduationCap,
  HelpCircle,
  Mail,
  MinusCircle,
  Phone,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  UserX,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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

function formatWords(text) {
  return String(text || "Volunteer")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export default function Admin2VolunteerDetail() {
  const { id } = useParams({ strict: false });
  const [tab, setTab] = useState("Profile");

  const [volunteer, setVolunteer] = useState(null);
  const [accountStatus, setAccountStatus] = useState(null);
  const [caution, setCaution] = useState(null);
  const [xpData, setXpData] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [direction, setDirection] = useState("add");
  const [points, setPoints] = useState("");
  const [reason, setReason] = useState("");
  const [savingXp, setSavingXp] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeTone, setNoticeTone] = useState("success");

  const [removeReason, setRemoveReason] = useState("");
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeNotice, setRemoveNotice] = useState("");

  const [assignPage, setAssignPage] = useState(1);
  const [xpPage, setXpPage] = useState(1);
  const pageSize = 10;

  const load = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const [listRes, statusRes, xpRes, historyRes, cautionRes] =
        await Promise.all([
          API.get("/admin2/volunteers/"),
          API.get(`/admin2/volunteers/${id}/status/`),
          API.get(`/admin2/xp/${id}/`),
          API.get("/admin2/assignments/history/"),
          API.get("/admin2/cautions/"),
        ]);
      const found = (listRes.data.volunteers || []).find(
        (v) => String(v.id) === String(id)
      );
      setVolunteer(found || null);
      setAccountStatus(statusRes.data);
      setXpData(xpRes.data);
      setAssignments(
        (historyRes.data.assignments || []).filter(
          (a) => String(a.volunteer) === String(id)
        )
      );
      setCaution(
        (cautionRes.data.cautions || []).find(
          (c) => String(c.volunteer) === String(id)
        ) || null
      );
    } catch (err) {
      setError(err?.response?.data?.detail || "Unable to load this volunteer.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load(false);
  }, [id]);

  const saveXp = async (e) => {
    e.preventDefault();
    setNotice("");
    const amount = Number(points);
    if (!amount || amount < 1 || !reason.trim()) {
      setNoticeTone("error");
      setNotice("Enter points and a reason before saving.");
      return;
    }
    const delta = direction === "add" ? amount : -amount;
    setSavingXp(true);
    try {
      const response = await API.post("/admin2/xp/adjust/", {
        volunteer: id,
        points: delta,
        reason: reason.trim(),
      });
      setNoticeTone("success");
      setNotice(
        `${delta > 0 ? "+" : "−"}${Math.abs(delta)} XP successfully saved.`
      );
      setPoints("");
      setReason("");
      setXpData((prev) => ({
        ...prev,
        xp: response.data.current_xp,
        transactions: [response.data.transaction, ...(prev?.transactions || [])],
      }));
      setXpPage(1);
    } catch (err) {
      setNoticeTone("error");
      setNotice(err?.response?.data?.detail || "Unable to save XP adjustment.");
    } finally {
      setSavingXp(false);
    }
  };

  const removeVolunteer = async (e) => {
    e.preventDefault();
    if (!confirmRemoval) return;
    setRemoveNotice("");
    setRemoving(true);
    try {
      await API.post(`/admin2/volunteers/${id}/remove/`, {
        reason: removeReason.trim() || "Removed by Admin 2.",
      });
      setRemoveNotice("Volunteer removed from active teaching roster.");
      setConfirmRemoval(false);
      load(true);
    } catch (err) {
      setRemoveNotice(
        err?.response?.data?.detail || "Unable to remove volunteer."
      );
    } finally {
      setRemoving(false);
    }
  };

  const transactions = xpData?.transactions || [];
  const totalEarned = useMemo(
    () =>
      transactions
        .filter((t) => (t.points || 0) > 0)
        .reduce((sum, t) => sum + t.points, 0),
    [transactions]
  );
  const totalDeducted = useMemo(
    () =>
      transactions
        .filter((t) => (t.points || 0) < 0)
        .reduce((sum, t) => sum + Math.abs(t.points), 0),
    [transactions]
  );

  const xpSummaryChartData = useMemo(() => {
    return [
      { label: "Earned XP", value: totalEarned, fill: "#0f4d33" },
      { label: "Deducted XP", value: totalDeducted, fill: "#dc2626" },
      {
        label: "Net Balance",
        value: Math.max(0, Number(xpData?.xp ?? volunteer?.xp ?? 0)),
        fill: "#c89b3c",
      },
    ];
  }, [totalEarned, totalDeducted, xpData?.xp, volunteer?.xp]);

  const assignmentTaskChart = useMemo(() => {
    const teaching = assignments.filter((a) => a.task !== "CHECKING").length;
    const checking = assignments.filter((a) => a.task === "CHECKING").length;
    return [
      { label: "Teaching Duty", value: teaching, fill: "#0f4d33" },
      { label: "Attendance / Check", value: checking, fill: "#c89b3c" },
    ];
  }, [assignments]);

  const assignTotalPages = Math.max(
    1,
    Math.ceil(assignments.length / pageSize)
  );
  const assignShown = assignments.slice(
    (assignPage - 1) * pageSize,
    assignPage * pageSize
  );

  const xpTotalPages = Math.max(1, Math.ceil(transactions.length / pageSize));
  const xpShown = transactions.slice(
    (xpPage - 1) * pageSize,
    xpPage * pageSize
  );

  if (loading) {
    return (
      <div className="a2-volunteers-stage">
        <div className="jg-admin-page-enter">
          <div className="jg-light-panel" style={{ padding: 24 }}>
            <JaagoSkeleton rows={6} />
          </div>
        </div>
      </div>
    );
  }

  if (error || !volunteer) {
    return (
      <div className="a2-volunteers-stage">
        <div className="jg-admin-page-enter">
          <div
            className="jg-light-panel"
            style={{ padding: 36, textAlign: "center" }}
          >
            <p className="a2-note" style={{ color: "#991b1b", fontWeight: 700 }}>
              {error || "Volunteer not found."}
            </p>
            <Link
              className="jg-light-btn"
              to="/admin2/volunteers"
              style={{ marginTop: 16 }}
            >
              <ArrowLeft size={14} /> Return to Volunteers Directory
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const statusTone =
    accountStatus?.status === "REMOVED" || volunteer.status === "REMOVED"
      ? "red"
      : accountStatus?.status === "CAUTION" || volunteer.status === "CAUTION"
      ? "gold"
      : "green";

  const statusLabel = accountStatus?.status ?? volunteer.status ?? "ACTIVE";
  const currentXp = xpData?.xp ?? volunteer.xp ?? 0;

  const initials = (volunteer.name || "V")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const nameWords = formatWords(volunteer.name);

  const tabs = [
    { key: "Profile", label: "Faculty Profile" },
    { key: "Assignments", label: "Assignments", badge: assignments.length },
    {
      key: "XP History",
      label: "Academic XP Log",
      badge: transactions.length,
    },
    { key: "Removal", label: "Account Status & Removal" },
  ];

  return (
    <div className="a2-volunteers-stage">
      <div className="jg-light-ambient" aria-hidden="true">
        <div className="jg-light-orb jg-light-orb-gold" />
        <div className="jg-light-orb jg-light-orb-green" />
      </div>

      <div className="jg-admin-page-enter">
        {/* Editorial Masthead */}
        <header className="jg-light-hero">
          <div className="jg-light-hero-grid">
            <div>
              <span className="jg-light-eyebrow">
                <span className="jg-light-eyebrow-dot" />
                Volunteer Profile · #{volunteer.user_id}
              </span>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  flexWrap: "wrap",
                }}
              >
                <div
                  className="a2-profile-avatar-large"
                  style={{ width: 58, height: 58, fontSize: 20 }}
                >
                  {initials}
                </div>
                <div>
                  <h1 className="jg-light-title" style={{ marginBottom: 4 }}>
                    {nameWords.map((word, idx) => (
                      <span className="jg-word-mask" key={`${word}-${idx}`}>
                        <span
                          className={`jg-word-inner ${
                            idx === nameWords.length - 1 ? "jg-word-accent" : ""
                          }`}
                          style={{ "--word-idx": idx }}
                        >
                          {word}
                        </span>
                      </span>
                    ))}
                  </h1>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      flexWrap: "wrap",
                    }}
                  >
                    <span className="a2-volunteer-id-chip">
                      #{volunteer.user_id}
                    </span>
                    <Badge tone={statusTone}>{statusLabel}</Badge>
                    <span
                      style={{
                        fontSize: 13,
                        color: "#526359",
                        fontWeight: 600,
                      }}
                    >
                      <BookOpen className="h-3.5 w-3.5 inline mr-1 text-[#0f4d33]" />
                      {volunteer.subject_name || "General"}
                    </span>
                    {volunteer.course && (
                      <span
                        style={{
                          fontSize: 13,
                          color: "#526359",
                          fontWeight: 600,
                        }}
                      >
                        <GraduationCap className="h-3.5 w-3.5 inline mr-1 text-[#c89b3c]" />
                        {volunteer.course}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="jg-gold-rule" aria-hidden="true" />
              <p className="jg-light-subtitle">
                {(volunteer.free_days || []).length > 0
                  ? `Teaching schedule: ${(volunteer.free_days || []).join(", ")}`
                  : "No weekly availability days declared yet."}
              </p>
            </div>

            <div className="jg-light-hero-actions">
              <button
                type="button"
                className={`jg-light-btn secondary ${
                  refreshing ? "jg-light-btn-spin" : ""
                }`}
                onClick={() => load(true)}
                disabled={refreshing}
              >
                <RefreshCw size={14} />
                {refreshing ? "Syncing…" : "Sync Profile"}
              </button>

              <Link className="jg-light-btn" to="/admin2/volunteers">
                <ArrowLeft size={14} /> Back to Directory
              </Link>
            </div>
          </div>
        </header>

        {/* 4 Animated Profile Metrics */}
        <section className="jg-light-kpi-grid" aria-label="Volunteer metrics">
          <div className="jg-light-kpi-card tone-gold" style={{ "--jg-stagger": 0 }}>
            <div className="jg-light-kpi-header">
              <span className="jg-light-kpi-title">Academic XP Balance</span>
              <span className="jg-light-kpi-icon">
                <Award size={15} />
              </span>
            </div>
            <div className="jg-light-kpi-value">
              <AnimatedNumber value={currentXp} duration={700} />
            </div>
            <div className="jg-light-kpi-desc">
              +{totalEarned} earned · −{totalDeducted} deducted
            </div>
            <div className="jg-light-progress-track">
              <div
                className="jg-light-progress-fill"
                style={{ width: currentXp > 0 ? "100%" : "0%" }}
              />
            </div>
          </div>

          <div className="jg-light-kpi-card" style={{ "--jg-stagger": 1 }}>
            <div className="jg-light-kpi-header">
              <span className="jg-light-kpi-title">Class Dispatches</span>
              <span className="jg-light-kpi-icon">
                <FileCheck size={15} />
              </span>
            </div>
            <div className="jg-light-kpi-value">
              <AnimatedNumber value={assignments.length} duration={750} />
            </div>
            <div className="jg-light-kpi-desc">
              Assigned teaching &amp; duty logs
            </div>
            <div className="jg-light-progress-track">
              <div
                className="jg-light-progress-fill"
                style={{ width: assignments.length > 0 ? "100%" : "0%" }}
              />
            </div>
          </div>

          <div className="jg-light-kpi-card tone-teal" style={{ "--jg-stagger": 2 }}>
            <div className="jg-light-kpi-header">
              <span className="jg-light-kpi-title">Weekly Free Slots</span>
              <span className="jg-light-kpi-icon">
                <Clock size={15} />
              </span>
            </div>
            <div className="jg-light-kpi-value">
              <AnimatedNumber
                value={(volunteer.free_days || []).length}
                duration={800}
              />
            </div>
            <div className="jg-light-kpi-desc">Out of 6 Mon–Sat teaching days</div>
            <div className="jg-light-progress-track">
              <div
                className="jg-light-progress-fill"
                style={{
                  width: `${Math.round(
                    ((volunteer.free_days || []).length / 6) * 100
                  )}%`,
                }}
              />
            </div>
          </div>

          <div
            className={`jg-light-kpi-card ${
              caution?.status === "ACTIVE" ? "tone-red" : ""
            }`}
            style={{ "--jg-stagger": 3 }}
          >
            <div className="jg-light-kpi-header">
              <span className="jg-light-kpi-title">Absence Streak</span>
              <span className="jg-light-kpi-icon">
                <AlertTriangle size={15} />
              </span>
            </div>
            <div className="jg-light-kpi-value">
              <AnimatedNumber
                value={caution?.absence_streak ?? 0}
                duration={850}
              />
            </div>
            <div className="jg-light-kpi-desc">
              {caution?.status === "ACTIVE"
                ? `Active caution (${caution.caution_date})`
                : "No active caution alert"}
            </div>
            <div className="jg-light-progress-track">
              <div
                className="jg-light-progress-fill"
                style={{
                  width: caution?.absence_streak ? "100%" : "0%",
                }}
              />
            </div>
          </div>
        </section>

        {/* Profile Sub-Navigation Tabs */}
        <div className="a2-tabs" role="tablist">
          {tabs.map((t) => (
            <button
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              className={`a2-tab ${tab === t.key ? "active" : ""}`}
              onClick={() => setTab(t.key)}
              key={t.key}
            >
              <span>{t.label}</span>
              {typeof t.badge === "number" && t.badge > 0 && (
                <span className="a2-tab-count">{t.badge}</span>
              )}
            </button>
          ))}
        </div>

        {/* TAB 1: PROFILE */}
        {tab === "Profile" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <section className="jg-light-panel">
              <div className="jg-light-panel-header">
                <div>
                  <h2 className="jg-light-panel-title">
                    Contact &amp; Availability Ledger
                  </h2>
                  <p className="jg-light-panel-sub">
                    Official faculty onboarding details and Mon–Sat availability matrix
                  </p>
                </div>
              </div>

              <div style={{ padding: 20 }}>
                <div className="a2-info-grid">
                  <div className="a2-info-item">
                    <span className="a2-info-label">
                      <Mail className="h-3.5 w-3.5 mr-1.5" /> Email Address
                    </span>
                    <p className="a2-info-value">{volunteer.email || "—"}</p>
                  </div>

                  <div className="a2-info-item">
                    <span className="a2-info-label">
                      <Phone className="h-3.5 w-3.5 mr-1.5" /> WhatsApp Number
                    </span>
                    <p className="a2-info-value">
                      {volunteer.whatsapp_number || "—"}
                    </p>
                  </div>

                  <div className="a2-info-item">
                    <span className="a2-info-label">
                      <Calendar className="h-3.5 w-3.5 mr-1.5" /> Joining Year
                    </span>
                    <p className="a2-info-value">
                      {volunteer.joining_year || "—"}
                    </p>
                  </div>

                  <div className="a2-info-item">
                    <span className="a2-info-label">
                      <BookOpen className="h-3.5 w-3.5 mr-1.5" /> Academic Course &amp; Subject
                    </span>
                    <p className="a2-info-value">
                      {[volunteer.course, volunteer.subject_name || "General"]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>

                  <div className="a2-info-item full">
                    <span className="a2-info-label">
                      <Clock className="h-3.5 w-3.5 mr-1.5" /> Declared Teaching Availability
                    </span>
                    <div
                      className="a2-week-schedule-chips"
                      style={{ marginTop: 8 }}
                    >
                      {ALL_WEEKDAYS.map((day) => {
                        const isAvailable = (
                          volunteer.free_days || []
                        ).includes(day);
                        return (
                          <span
                            key={day}
                            className={`a2-day-pill ${
                              isAvailable ? "available" : "unavailable"
                            }`}
                          >
                            {isAvailable ? `✓ ${day}` : day}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {caution?.status === "ACTIVE" && (
                  <div
                    className="a2-caution-notice-box"
                    style={{ marginTop: 18 }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 4,
                      }}
                    >
                      <AlertTriangle className="h-4 w-4 text-[#d97706]" />
                      <strong style={{ color: "#92400e", fontSize: 13.5 }}>
                        Active Attendance Caution Notice
                      </strong>
                    </div>
                    <p
                      style={{
                        margin: 0,
                        fontSize: 13.5,
                        color: "#78350f",
                      }}
                    >
                      {caution.absence_streak} consecutive assigned absence(s)
                      as of {caution.caution_date}.
                      {caution.note ? ` Note: ${caution.note}` : ""}
                    </p>
                  </div>
                )}

                {accountStatus?.status === "REMOVED" && (
                  <div
                    className="a2-removal-notice-box"
                    style={{ marginTop: 18 }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 4,
                      }}
                    >
                      <UserX className="h-4 w-4 text-[#dc2626]" />
                      <strong style={{ color: "#991b1b", fontSize: 13.5 }}>
                        Removed Faculty Record
                      </strong>
                    </div>
                    <p
                      style={{
                        margin: 0,
                        fontSize: 13.5,
                        color: "#7f1d1d",
                      }}
                    >
                      Removed on{" "}
                      {accountStatus.removed_at
                        ? String(accountStatus.removed_at).slice(0, 10)
                        : "—"}
                      .
                      {accountStatus.removal_reason
                        ? ` Reason: ${accountStatus.removal_reason}`
                        : ""}
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* Real-data mini analytics charts */}
            {(transactions.length > 0 || assignments.length > 0) && (
              <section className="jg-analytics-two-col">
                <div className="jg-light-panel" style={{ marginBottom: 0 }}>
                  <div className="jg-light-panel-header">
                    <div>
                      <h3 className="jg-light-panel-title">XP Ledger Breakdown</h3>
                      <p className="jg-light-panel-sub">
                        Cumulative points earned vs deducted from ledger events
                      </p>
                    </div>
                  </div>
                  <div style={{ padding: "12px 16px", height: 210 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={xpSummaryChartData}
                        margin={{ top: 10, right: 12, left: -14, bottom: 2 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="rgba(15, 77, 51, 0.08)"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="label"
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
                        <Tooltip />
                        <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={38}>
                          {xpSummaryChartData.map((entry, idx) => (
                            <Cell key={idx} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="jg-light-panel" style={{ marginBottom: 0 }}>
                  <div className="jg-light-panel-header">
                    <div>
                      <h3 className="jg-light-panel-title">Duty Mix Breakdown</h3>
                      <p className="jg-light-panel-sub">
                        Recorded classroom teaching vs attendance-checking assignments
                      </p>
                    </div>
                  </div>
                  <div style={{ padding: "12px 16px", height: 210 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={assignmentTaskChart}
                        margin={{ top: 10, right: 12, left: -14, bottom: 2 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="rgba(15, 77, 51, 0.08)"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="label"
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
                        <Tooltip />
                        <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={46}>
                          {assignmentTaskChart.map((entry, idx) => (
                            <Cell key={idx} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </section>
            )}
          </div>
        )}

        {/* TAB 2: ACADEMIC XP LOG */}
        {tab === "XP History" && (
          <section className="jg-light-panel">
            <div className="jg-light-panel-header">
              <div>
                <h2 className="jg-light-panel-title">Academic XP Audit Ledger</h2>
                <p className="jg-light-panel-sub">
                  Verified transactions contributing to faculty point balance
                </p>
              </div>
              <span
                style={{
                  fontWeight: 800,
                  color: "#0f4d33",
                  background: "#edfbf3",
                  border: "1px solid #bcf0da",
                  padding: "6px 12px",
                  borderRadius: 999,
                  fontSize: 13,
                }}
              >
                {currentXp} XP Balance
              </span>
            </div>

            {xpShown.length > 0 ? (
              <>
                <div className="a2-table-wrap" style={{ border: "none", borderRadius: 0 }}>
                  <table className="a2-table">
                    <thead>
                      <tr>
                        <th style={{ width: 120 }}>Date</th>
                        <th style={{ width: 150 }}>Source</th>
                        <th>Audit Reason / Note</th>
                        <th style={{ width: 120, textAlign: "right" }}>Points</th>
                      </tr>
                    </thead>
                    <tbody>
                      {xpShown.map((t, idx) => {
                        const isPositive = (t.points || 0) > 0;
                        return (
                          <tr
                            key={t.id}
                            className="jg-light-table-row jg-light-row-reveal"
                            style={{ "--jg-stagger": Math.min(idx, 10) }}
                          >
                            <td className="a2-table-date-cell">
                              {t.created_at ? String(t.created_at).slice(0, 10) : "—"}
                            </td>
                            <td>
                              <span className="a2-source-pill">
                                {t.source || "SYSTEM"}
                              </span>
                            </td>
                            <td>{t.reason || "—"}</td>
                            <td style={{ textAlign: "right" }}>
                              <Badge tone={isPositive ? "green" : "red"}>
                                {isPositive ? `+${t.points}` : t.points} XP
                              </Badge>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {xpTotalPages > 1 && (
                  <div className="jg-light-pagination">
                    <div className="jg-page-info">
                      Page {xpPage} of {xpTotalPages} ({transactions.length} transactions)
                    </div>
                    <div className="jg-page-controls">
                      <button
                        type="button"
                        className="jg-page-btn"
                        disabled={xpPage <= 1}
                        onClick={() => setXpPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft size={14} /> Prev
                      </button>
                      <button
                        type="button"
                        className="jg-page-btn"
                        disabled={xpPage >= xpTotalPages}
                        onClick={() =>
                          setXpPage((p) => Math.min(xpTotalPages, p + 1))
                        }
                      >
                        Next <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="a2-empty-state-box" style={{ margin: 20 }}>
                <Award className="h-8 w-8 text-[#c89b3c] opacity-60 mb-2" />
                <p>No XP transactions logged yet for this volunteer.</p>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: ASSIGNMENTS */}
        {tab === "Assignments" && (
          <section className="jg-light-panel">
            <div className="jg-light-panel-header">
              <div>
                <h2 className="jg-light-panel-title">
                  Class &amp; Duty Dispatch History
                </h2>
                <p className="jg-light-panel-sub">
                  All daily teaching and checking assignments assigned to this volunteer
                </p>
              </div>
            </div>

            {assignShown.length > 0 ? (
              <>
                <div className="a2-table-wrap" style={{ border: "none", borderRadius: 0 }}>
                  <table className="a2-table">
                    <thead>
                      <tr>
                        <th style={{ width: 120 }}>Date</th>
                        <th style={{ width: 140 }}>Assigned Class</th>
                        <th style={{ width: 150 }}>Duty Type</th>
                        <th>Dispatch Instruction</th>
                        <th style={{ width: 130, textAlign: "right" }}>Email Dispatch</th>
                      </tr>
                    </thead>
                    <tbody>
                      {assignShown.map((a, idx) => (
                        <tr
                          key={a.id}
                          className="jg-light-table-row jg-light-row-reveal"
                          style={{ "--jg-stagger": Math.min(idx, 10) }}
                        >
                          <td className="a2-table-date-cell">
                            <strong>{a.assignment_date}</strong>
                          </td>
                          <td>
                            <span className="a2-group-badge">
                              {a.assigned_class_display || a.assigned_class}
                            </span>
                          </td>
                          <td>
                            <span
                              className={`a2-task-pill ${
                                a.task === "CHECKING" ? "checking" : "teaching"
                              }`}
                            >
                              {a.task_display || a.task}
                            </span>
                          </td>
                          <td>
                            <span className="a2-instruction-cell">
                              {a.instruction || "—"}
                            </span>
                          </td>
                          <td style={{ textAlign: "right" }}>
                            <Badge
                              tone={
                                a.email_status === "SENT"
                                  ? "green"
                                  : a.email_status === "FAILED"
                                  ? "red"
                                  : "gold"
                              }
                            >
                              {a.email_status === "SENT" ? (
                                <CheckCircle2 className="h-3 w-3 inline mr-1" />
                              ) : a.email_status === "FAILED" ? (
                                <XCircle className="h-3 w-3 inline mr-1" />
                              ) : (
                                <HelpCircle className="h-3 w-3 inline mr-1" />
                              )}
                              {a.email_status || "PENDING"}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {assignTotalPages > 1 && (
                  <div className="jg-light-pagination">
                    <div className="jg-page-info">
                      Page {assignPage} of {assignTotalPages} ({assignments.length} assignments)
                    </div>
                    <div className="jg-page-controls">
                      <button
                        type="button"
                        className="jg-page-btn"
                        disabled={assignPage <= 1}
                        onClick={() => setAssignPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft size={14} /> Prev
                      </button>
                      <button
                        type="button"
                        className="jg-page-btn"
                        disabled={assignPage >= assignTotalPages}
                        onClick={() =>
                          setAssignPage((p) => Math.min(assignTotalPages, p + 1))
                        }
                      >
                        Next <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="a2-empty-state-box" style={{ margin: 20 }}>
                <FileCheck className="h-8 w-8 text-[#596a60] opacity-40 mb-2" />
                <p>No assignment history found for this volunteer.</p>
              </div>
            )}
          </section>
        )}

        {/* TAB 4: ACCOUNT STATUS & REMOVAL */}
        {tab === "Removal" && (
          <section className="jg-light-panel">
            <div className="jg-light-panel-header">
              <div>
                <h2 className="jg-light-panel-title">
                  Account Standing &amp; Roster Deactivation
                </h2>
                <p className="jg-light-panel-sub">
                  Permanent roster removal controls preserving historical audit logs
                </p>
              </div>
              <Badge tone={statusTone}>{statusLabel}</Badge>
            </div>

            <div style={{ padding: 20 }}>
              {accountStatus?.status === "REMOVED" ? (
                <div className="a2-removal-notice-box">
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 6,
                    }}
                  >
                    <UserX className="h-4 w-4 text-[#dc2626]" />
                    <strong style={{ color: "#991b1b" }}>
                      Account Permanently Removed
                    </strong>
                  </div>
                  <p style={{ margin: "0 0 6px", color: "#7f1d1d" }}>
                    Removed on{" "}
                    <strong>
                      {accountStatus.removed_at
                        ? String(accountStatus.removed_at).slice(0, 10)
                        : "—"}
                    </strong>
                    .
                  </p>
                  <p style={{ margin: 0, color: "#7f1d1d" }}>
                    <strong>Documented Reason:</strong>{" "}
                    {accountStatus.removal_reason || "Removed by Admin 2."}
                  </p>
                </div>
              ) : (
                <form className="a2-form" onSubmit={removeVolunteer}>
                  <div className="a2-caution-notice-box" style={{ marginBottom: 14 }}>
                    <strong style={{ color: "#92400e", display: "block", marginBottom: 4 }}>
                      Roster Deactivation Warning
                    </strong>
                    <span style={{ fontSize: 13.5, color: "#78350f" }}>
                      Removing this volunteer prevents future teaching dispatches while
                      retaining all past XP ledger entries and attendance logs.
                    </span>
                  </div>

                  <label style={{ display: "block", marginBottom: 12 }}>
                    <span
                      style={{
                        display: "block",
                        fontWeight: 700,
                        fontSize: 13,
                        marginBottom: 6,
                        color: "#1b2d24",
                      }}
                    >
                      Documented Reason for Removal
                    </span>
                    <textarea
                      className="a2-textarea"
                      rows={3}
                      placeholder="Specify reason (e.g., Term completed, prolonged inactivity)…"
                      value={removeReason}
                      onChange={(e) => setRemoveReason(e.target.value)}
                    />
                  </label>

                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 16,
                      fontSize: 13.5,
                      fontWeight: 600,
                      color: "#1b2d24",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={confirmRemoval}
                      onChange={(e) => setConfirmRemoval(e.target.checked)}
                    />
                    Confirm permanent removal of {volunteer.name} from active roster
                  </label>

                  {removeNotice && (
                    <div
                      className="a2-notice success"
                      style={{ marginBottom: 14 }}
                    >
                      {removeNotice}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="a2-button danger"
                    disabled={!confirmRemoval || removing}
                  >
                    <UserX className="h-4 w-4 inline mr-1.5" />
                    {removing ? "Processing…" : "Deactivate Volunteer Account"}
                  </button>
                </form>
              )}
            </div>
          </section>
        )}

        {/* MANUAL ACADEMIC XP ADJUSTMENT CONSOLE */}
        <section className="jg-light-panel" style={{ marginTop: 22 }}>
          <div className="jg-light-panel-header">
            <div>
              <h2 className="jg-light-panel-title">
                Manual Academic XP Adjustment
              </h2>
              <p className="jg-light-panel-sub">
                Award bonus XP or record documented deductions to {volunteer.name}&apos;s ledger
              </p>
            </div>
            <Badge tone="green">
              <ShieldCheck className="h-3.5 w-3.5 inline mr-1" />
              Audited Action
            </Badge>
          </div>

          <form onSubmit={saveXp} style={{ padding: 20 }}>
            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                marginBottom: 16,
                alignItems: "center",
              }}
            >
              <button
                type="button"
                className={`a2-tab ${direction === "add" ? "active" : ""}`}
                onClick={() => setDirection("add")}
              >
                <PlusCircle className="h-4 w-4 inline mr-1.5" />
                Add Bonus XP
              </button>
              <button
                type="button"
                className={`a2-tab ${direction === "deduct" ? "active" : ""}`}
                style={
                  direction === "deduct"
                    ? { background: "#991b1b", borderColor: "#991b1b", color: "#fff" }
                    : {}
                }
                onClick={() => setDirection("deduct")}
              >
                <MinusCircle className="h-4 w-4 inline mr-1.5" />
                Deduct XP
              </button>

              <div style={{ display: "inline-flex", gap: 6, marginLeft: "auto" }}>
                {[5, 10, 25].map((preset) => (
                  <button
                    type="button"
                    key={preset}
                    className="jg-page-btn"
                    onClick={() => setPoints(String(preset))}
                  >
                    {direction === "add" ? `+${preset}` : `−${preset}`} XP
                  </button>
                ))}
              </div>
            </div>

            <div className="a2-vol-xp-form-grid">
              <label style={{ display: "block" }}>
                <span
                  style={{
                    display: "block",
                    fontSize: 12,
                    fontWeight: 700,
                    color: "#46584e",
                    marginBottom: 5,
                    textTransform: "uppercase",
                  }}
                >
                  Points
                </span>
                <input
                  type="number"
                  min={1}
                  className="a2-input"
                  placeholder="e.g. 15"
                  value={points}
                  onChange={(e) => setPoints(e.target.value)}
                />
              </label>

              <label style={{ display: "block" }}>
                <span
                  style={{
                    display: "block",
                    fontSize: 12,
                    fontWeight: 700,
                    color: "#46584e",
                    marginBottom: 5,
                    textTransform: "uppercase",
                  }}
                >
                  Audit Reason
                </span>
                <input
                  type="text"
                  className="a2-input"
                  placeholder="e.g., Led extra Mathematics remedial session"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>

              <button
                type="submit"
                className="jg-light-btn"
                disabled={savingXp}
                style={{ height: 42 }}
              >
                {savingXp
                  ? "Saving…"
                  : direction === "add"
                  ? "Credit XP"
                  : "Record Deduction"}
              </button>
            </div>

            {notice && (
              <div
                className={`a2-notice ${noticeTone}`}
                style={{ marginTop: 14 }}
              >
                {notice}
              </div>
            )}
          </form>
        </section>
      </div>
    </div>
  );
}
