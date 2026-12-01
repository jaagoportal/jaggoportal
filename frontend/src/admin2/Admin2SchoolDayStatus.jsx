import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CalendarOff,
  Check,
  CheckCircle2,
  Clock,
  Info,
  Mail,
  ShieldAlert,
  Trophy,
  X,
} from "lucide-react";
import { Badge, PageHead } from "./Admin2Layout";
import API from "../services/api";
import "./Admin2.css";

export default function Admin2SchoolDayStatus() {
  const [activeScope, setActiveScope] = useState("tomorrow");
  const [mode, setMode] = useState("REGULAR_CLASS");
  const [current, setCurrent] = useState(null);
  const [holidays, setHolidays] = useState([]);
  const [holidaysLoaded, setHolidaysLoaded] = useState(false);
  const [holidayError, setHolidayError] = useState("");
  const [saved, setSaved] = useState(false);
  const [unchangedMessage, setUnchangedMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [emailResult, setEmailResult] = useState(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // Synchronous submission lock to prevent rapid repeated POST submissions
  const isSubmittingRef = useRef(false);

  // Load daily status for current activeScope and holiday records independently
  useEffect(() => {
    let isCancelled = false;

    const loadData = async () => {
      setLoading(true);
      setError("");
      setSaved(false);
      setUnchangedMessage("");
      setEmailResult(null);
      setHolidayError("");
      setHolidaysLoaded(false);

      // 1. Primary essential daily-status request
      try {
        const statusRes = await API.get(`/admin2/daily-status/?scope=${activeScope}`);
        if (isCancelled) return;

        setCurrent(statusRes.data);
        if (statusRes.data?.status) {
          setMode(statusRes.data.status);
        } else {
          setMode("REGULAR_CLASS");
        }
      } catch (err) {
        if (isCancelled) return;
        setError(err?.response?.data?.detail || `Unable to load ${activeScope}'s school status.`);
        setLoading(false);
        return; // Halt if primary daily-status failed
      }

      if (isCancelled) return;
      setLoading(false);

      // 2. Independent holiday calendar cross-reference request
      try {
        const holidaysRes = await API.get("/admin2/holidays/");
        if (isCancelled) return;
        setHolidays(holidaysRes.data?.holidays || []);
        setHolidaysLoaded(true);
      } catch (err) {
        if (isCancelled) return;
        setHolidaysLoaded(false);
        setHolidayError(
          "Holiday Calendar cross-reference data could not be loaded. Daily operating status management remains available.",
        );
      }
    };

    loadData();

    return () => {
      isCancelled = true;
    };
  }, [activeScope]);

  const handleScopeChange = (newScope) => {
    // Prevent switching scope while saving or while the confirmation modal is open
    if (showConfirmModal || saving) return;
    if (newScope !== activeScope) {
      setActiveScope(newScope);
      setUnchangedMessage("");
    }
  };

  // Target date string from server
  const targetDateStr = current?.date ? String(current.date) : "";
  const isHolidayPending = !holidaysLoaded && !holidayError;
  const matchedHoliday = holidaysLoaded ? holidays.find((h) => h.date === targetDateStr) : null;
  const isHolidayActiveInCalendar = Boolean(matchedHoliday && matchedHoliday.is_active);

  const getStatusLabel = (s) => {
    if (s === "REGULAR_CLASS") return "Regular Class";
    if (s === "PLAYING_DAY") return "Playing Day";
    if (s === "HOLIDAY") return "School Holiday";
    return s || "Unknown";
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isSubmittingRef.current || saving || loading) return;
    setSaved(false);
    setError("");
    setEmailResult(null);
    setUnchangedMessage("");

    // 1. Prevent duplicate submission if selected mode is identical to currently saved status
    if (mode === current?.status) {
      setShowConfirmModal(false);
      const label = getStatusLabel(mode);
      setUnchangedMessage(
        `${label} is already saved as the operating status for ${activeScope} (${targetDateStr}). No changes were submitted and no notification emails were dispatched.`,
      );
      return;
    }

    // 2. If changing to Playing Day or Holiday, prompt for confirmation first
    if (mode === "PLAYING_DAY" || mode === "HOLIDAY") {
      setShowConfirmModal(true);
    } else {
      executeSave();
    }
  };

  const executeSave = async () => {
    // No-op protection check before starting network request
    if (mode === current?.status) {
      setShowConfirmModal(false);
      const label = getStatusLabel(mode);
      setUnchangedMessage(
        `${label} is already saved as the operating status for ${activeScope} (${targetDateStr}). No changes were submitted and no notification emails were dispatched.`,
      );
      return;
    }

    // Acquire synchronous lock before starting the POST request
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;

    setShowConfirmModal(false);
    setSaving(true);
    setError("");
    try {
      const response = await API.post("/admin2/daily-status/", {
        status: mode,
        scope: activeScope,
      });

      setCurrent(response.data);
      setSaved(true);
      if (response.data.playing_day_email_result) {
        setEmailResult(response.data.playing_day_email_result);
      }
    } catch (err) {
      setError(err?.response?.data?.detail || `Unable to save ${activeScope}'s status.`);
    } finally {
      // Release synchronous lock in finally block
      isSubmittingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <>
      <PageHead
        title="School Day Status & Planning"
        subtitle="Manage daily operating modes for today and tomorrow"
      />

      {/* Scope Navigation Tabs (Today vs Tomorrow) */}
      <div className="a2-scope-nav" role="tablist" aria-label="Day status scope">
        <button
          type="button"
          role="tab"
          aria-selected={activeScope === "today"}
          className={`a2-scope-btn ${activeScope === "today" ? "active" : ""}`}
          onClick={() => handleScopeChange("today")}
          disabled={showConfirmModal || saving}
        >
          <Clock size={16} /> Today's Status
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeScope === "tomorrow"}
          className={`a2-scope-btn ${activeScope === "tomorrow" ? "active" : ""}`}
          onClick={() => handleScopeChange("tomorrow")}
          disabled={showConfirmModal || saving}
        >
          <Calendar size={16} /> Tomorrow's Planning
        </button>
      </div>

      <form className="a2-panel" onSubmit={handleSubmit}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 10 }}>
          <div>
            <h3 style={{ margin: 0 }}>
              {activeScope === "today" ? "Today's Operating Status" : "Tomorrow's Operating Planning"}
            </h3>
            <p style={{ margin: "4px 0 0", color: "var(--a2-muted)", fontSize: "14px" }}>
              Target Date: <strong>{targetDateStr || "Loading…"}</strong> ({activeScope})
            </p>
          </div>

          {current?.status && (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 13, color: "var(--a2-muted)" }}>Current Saved Mode:</span>
              <Badge tone={current.status === "REGULAR_CLASS" ? "green" : current.status === "PLAYING_DAY" ? "gold" : "red"}>
                {getStatusLabel(current.status)}
              </Badge>
            </div>
          )}
        </div>

        {loading && <p>Loading operating status…</p>}
        {error && <p className="a2-note" style={{ color: "var(--a2-red)" }}>{error}</p>}

        {!loading && (
          <>
            {/* Non-blocking Warning if Holiday Calendar failed to load */}
            {holidayError && (
              <div className="a2-cross-ref-alert info-note" role="status">
                <AlertTriangle className="h-5 w-5 shrink-0 text-[#8f6515]" aria-hidden="true" />
                <div>
                  <strong>Holiday Cross-Reference Notice:</strong>
                  <p style={{ margin: "4px 0 0", fontSize: "12.5px" }}>
                    {holidayError}
                  </p>
                </div>
              </div>
            )}

            {/* Cross-reference with School Holiday Calendar (when successfully loaded) */}
            {holidaysLoaded && matchedHoliday && (
              <div
                className={`a2-cross-ref-alert ${matchedHoliday.is_active ? "active-holiday" : "inactive-holiday"}`}
                role="status"
              >
                {matchedHoliday.is_active ? (
                  <AlertTriangle className="h-5 w-5 shrink-0 text-[#8f6515]" aria-hidden="true" />
                ) : (
                  <Info className="h-5 w-5 shrink-0 text-[#991b1b]" aria-hidden="true" />
                )}
                <div>
                  <strong>
                    {matchedHoliday.is_active
                      ? `Official Holiday Record: "${matchedHoliday.name}" is scheduled in the Holiday Calendar.`
                      : `Inactive Holiday Record: "${matchedHoliday.name}" exists in the Holiday Calendar, but is currently inactive.`}
                  </strong>
                  <p style={{ margin: "4px 0 0", fontSize: "12.5px" }}>
                    {matchedHoliday.is_active
                      ? "An active record exists in attendance.Holiday for this date. Admin 1 attendance session lockout is enforced by that Holiday record, even if DailySchoolStatus is set to Regular Class or Playing Day."
                      : "This date is currently marked inactive in the Holiday Calendar. If regular classes are running, select Regular Class or Playing Day below."}
                  </p>
                </div>
              </div>
            )}

            {/* Note when selecting Holiday without a matching Holiday Record */}
            {holidaysLoaded && !matchedHoliday && mode === "HOLIDAY" && (
              <div className="a2-cross-ref-alert info-note">
                <Info className="h-5 w-5 shrink-0 text-[#0f4d33]" aria-hidden="true" />
                <div>
                  <strong>Backend Record Notice:</strong>
                  <p style={{ margin: "4px 0 0", fontSize: "12.5px" }}>
                    DailySchoolStatus and attendance.Holiday records are stored separately in the backend. Setting DailySchoolStatus to Holiday sets the operational mode for {activeScope}{activeScope === "tomorrow" ? " (blocking tomorrow's volunteer duty allocations)" : ""}, but does not create an entry in attendance.Holiday or independently lock out Admin 1 attendance sessions without an active Holiday record.
                  </p>
                </div>
              </div>
            )}

            {/* Status Card Selection */}
            <div className="a2-field full" style={{ marginTop: 20 }}>
              <span className="a2-label" style={{ fontSize: "13px", fontWeight: 700 }}>
                Select Operating Mode for {activeScope === "today" ? "Today" : "Tomorrow"}
              </span>
              <div className="a2-mode-cards-grid">
                {/* 1. Regular Class */}
                <div
                  role="button"
                  tabIndex={0}
                  className={`a2-mode-card regular ${mode === "REGULAR_CLASS" ? "selected" : ""}`}
                  onClick={() => {
                    if (!showConfirmModal && !saving) {
                      setMode("REGULAR_CLASS");
                      setSaved(false);
                      setUnchangedMessage("");
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      setMode("REGULAR_CLASS");
                    }
                  }}
                >
                  <div className="a2-mode-card-top">
                    <div className="a2-mode-icon-box regular">
                      <CheckCircle2 className="h-5 w-5" />
                    </div>
                    {mode === "REGULAR_CLASS" && (
                      <span className="a2-mode-selected-badge">Selected</span>
                    )}
                  </div>
                  <h4 className="a2-mode-card-title">Regular Class</h4>
                  <p className="a2-mode-card-desc">
                    Standard classroom teaching, homework checking, and scheduled duty allocations.
                  </p>
                </div>

                {/* 2. Playing Day */}
                <div
                  role="button"
                  tabIndex={0}
                  className={`a2-mode-card playing ${mode === "PLAYING_DAY" ? "selected" : ""}`}
                  onClick={() => {
                    if (!showConfirmModal && !saving) {
                      setMode("PLAYING_DAY");
                      setSaved(false);
                      setUnchangedMessage("");
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      setMode("PLAYING_DAY");
                    }
                  }}
                >
                  <div className="a2-mode-card-top">
                    <div className="a2-mode-icon-box playing">
                      <Trophy className="h-5 w-5" />
                    </div>
                    {mode === "PLAYING_DAY" && (
                      <span className="a2-mode-selected-badge gold">Selected</span>
                    )}
                  </div>
                  <h4 className="a2-mode-card-title">Playing Day</h4>
                  <p className="a2-mode-card-desc">
                    Sports &amp; recreational games. Dispatches volunteer attendance emails (+10 XP).
                  </p>
                </div>

                {/* 3. School Holiday */}
                <div
                  role="button"
                  tabIndex={0}
                  className={`a2-mode-card holiday ${mode === "HOLIDAY" ? "selected" : ""}`}
                  onClick={() => {
                    if (!showConfirmModal && !saving) {
                      setMode("HOLIDAY");
                      setSaved(false);
                      setUnchangedMessage("");
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      setMode("HOLIDAY");
                    }
                  }}
                >
                  <div className="a2-mode-card-top">
                    <div className="a2-mode-icon-box holiday">
                      <CalendarOff className="h-5 w-5" />
                    </div>
                    {mode === "HOLIDAY" && (
                      <span className="a2-mode-selected-badge red">Selected</span>
                    )}
                  </div>
                  <h4 className="a2-mode-card-title">School Holiday</h4>
                  <p className="a2-mode-card-desc">
                    Campus closed. Regular teaching &amp; duty allocations paused. Admin 2 remains open.
                  </p>
                </div>
              </div>
            </div>

            {/* Compact Operational Effects Checklist */}
            <div className="a2-checklist-panel">
              <div className="a2-checklist-head">
                <h4 className="a2-checklist-title">
                  Operational Effects Matrix ({getStatusLabel(mode)} · {activeScope === "today" ? "Today" : "Tomorrow"})
                </h4>
                <span className="a2-checklist-scope-tag">
                  Target: {targetDateStr || activeScope}
                </span>
              </div>

              <div className="a2-checklist-grid">
                {/* Effect 1: Classroom Teaching */}
                <div className="a2-checklist-item">
                  <div className={`a2-check-icon ${mode === "REGULAR_CLASS" ? "allowed" : "blocked"}`}>
                    {mode === "REGULAR_CLASS" ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                  </div>
                  <div className="a2-check-text">
                    <strong>Classroom Teaching &amp; Homework Checking</strong>
                    <p>
                      {mode === "REGULAR_CLASS"
                        ? "Active across all student cohorts and assigned faculty."
                        : "Paused for the day. No regular curriculum teaching sessions conducted."}
                    </p>
                  </div>
                </div>

                {/* Effect 2: Volunteer Duty Allocation */}
                <div className="a2-checklist-item">
                  <div className={`a2-check-icon ${mode === "REGULAR_CLASS" ? "allowed" : "blocked"}`}>
                    {mode === "REGULAR_CLASS" ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                  </div>
                  <div className="a2-check-text">
                    <strong>
                      {activeScope === "tomorrow" ? "Tomorrow's Duty Allocation" : "Daily Session Dispatches"}
                    </strong>
                    <p>
                      {mode === "REGULAR_CLASS"
                        ? activeScope === "tomorrow"
                          ? "Permitted. Admin 2 can assign volunteers and modules for tomorrow."
                          : "Volunteers can launch classroom work sessions."
                        : "Blocked. Backend requires Regular Class to create roster assignments."}
                    </p>
                  </div>
                </div>

                {/* Effect 3: Timed Attendance Sessions */}
                <div className="a2-checklist-item">
                  <div
                    className={`a2-check-icon ${
                      isHolidayActiveInCalendar
                        ? "blocked"
                        : mode !== "HOLIDAY"
                        ? "allowed"
                        : "caution"
                    }`}
                  >
                    {isHolidayActiveInCalendar || mode === "HOLIDAY" ? (
                      <X className="h-3.5 w-3.5" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                  </div>
                  <div className="a2-check-text">
                    <strong>10-Minute Timed Attendance Session</strong>
                    <p>
                      {isHolidayActiveInCalendar
                        ? "Locked out by active record in School Holiday Calendar (attendance.Holiday)."
                        : mode === "REGULAR_CLASS"
                        ? "Admin 1 conducts standard 10-minute student and volunteer presence session."
                        : mode === "PLAYING_DAY"
                        ? "Permitted. Active registered volunteers are eligible for attendance (+10 XP)."
                        : "Campus closed. Ensure Holiday Calendar record is also scheduled to lock out Admin 1."}
                    </p>
                  </div>
                </div>

                {/* Effect 4: Management Continuity */}
                <div className="a2-checklist-item">
                  <div className="a2-check-icon allowed">
                    <Check className="h-3.5 w-3.5" />
                  </div>
                  <div className="a2-check-text">
                    <strong>Admin 2 Management Continuity</strong>
                    <p>
                      Always active. Students, volunteers, cautions, access requests, and reports remain fully accessible.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Save Action & Feedback */}
            <div style={{ marginTop: 24, display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
              <button className="a2-button" type="submit" disabled={showConfirmModal || saving}>
                {saving ? "Saving…" : `Save Status for ${activeScope === "today" ? "Today" : "Tomorrow"}`}
              </button>

              {saved && (
                <span className="a2-success" role="status">
                  Operating status saved successfully.
                </span>
              )}
            </div>

            {/* Informational Notice when Selected Status is Already Saved */}
            {unchangedMessage && (
              <div className="a2-cross-ref-alert info-note" style={{ marginTop: 14 }} role="status">
                <Info className="h-5 w-5 shrink-0 text-[#0f4d33]" aria-hidden="true" />
                <div>
                  <strong>Status Already Active:</strong>
                  <p style={{ margin: "4px 0 0", fontSize: "13px" }}>{unchangedMessage}</p>
                </div>
              </div>
            )}

            {/* Playing Day Email Dispatch Feedback */}
            {emailResult && (
              <div
                className="a2-cross-ref-alert info-note"
                style={{ marginTop: 16 }}
                role="status"
              >
                <Mail className="h-5 w-5 shrink-0 text-[#0f4d33]" aria-hidden="true" />
                <div>
                  <strong>Playing Day Volunteer Notifications Dispatched:</strong>
                  <p style={{ margin: "4px 0 0", fontSize: "13px" }}>
                    Sent: <strong>{emailResult.sent ?? emailResult.sent_count ?? 0}</strong> volunteer emails successfully
                    {emailResult.failed ? `, ${emailResult.failed} failed` : ""}.
                  </p>
                </div>
              </div>
            )}
          </>
        )}
      </form>

      {/* Confirmation Modal before Dispatching/Changing Status */}
      {showConfirmModal && (
        <div className="a2-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <div className="a2-modal-dialog">
            <h3 id="modal-title" style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {mode === "PLAYING_DAY" ? (
                <>
                  <Mail className="text-[#8f6515]" /> Confirm Playing Day Activation
                </>
              ) : (
                <>
                  <ShieldAlert className="text-[#991b1b]" /> Confirm School Holiday Status
                </>
              )}
            </h3>

            {mode === "PLAYING_DAY" ? (
              <p>
                Setting <strong>{activeScope} ({targetDateStr})</strong> to <strong>PLAYING DAY</strong> will automatically trigger the server to dispatch email notifications to all active registered volunteers. Regular classroom teaching assignments will be paused{activeScope === "tomorrow" ? " and duty allocations for tomorrow will be blocked" : ""}, while student attendance remains open unless blocked by a Holiday Calendar record. Do you want to proceed?
              </p>
            ) : (
              <p>
                Setting <strong>{activeScope} ({targetDateStr})</strong> to <strong>HOLIDAY</strong> sets the operational mode in DailySchoolStatus{activeScope === "tomorrow" ? " and prevents volunteer duty allocations for tomorrow" : ""}. Please note that Admin 1 attendance lockout is guarded separately by active records in the School Holiday Calendar. Do you want to proceed?
              </p>
            )}

            <div className="a2-modal-actions">
              <button
                type="button"
                className="a2-button secondary"
                onClick={() => setShowConfirmModal(false)}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`a2-button ${mode === "HOLIDAY" ? "danger" : ""}`}
                onClick={executeSave}
                disabled={saving}
              >
                {saving
                  ? "Saving…"
                  : mode === "PLAYING_DAY"
                  ? "Confirm & Dispatch Emails"
                  : "Confirm & Save Holiday"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
