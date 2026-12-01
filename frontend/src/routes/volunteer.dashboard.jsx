import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  FileText,
  GraduationCap,
  HelpCircle,
  Info,
  LogOut,
  Mail,
  Paperclip,
  Phone,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  StopCircle,
  User,
  Users,
} from "lucide-react";
import API, { getCurrentUser, logout } from "../services/api";
import JaagoBg from "../admin2/JaagoBg";
import VolunteerNav from "../volunteer/VolunteerNav";
import { JaagoSkeleton, PageTransition } from "../student/MotionPrimitives";
import "../volunteer/volunteer.css";

export const Route = createFileRoute("/volunteer/dashboard")({
  head: () => ({
    meta: [
      { title: "Volunteer Faculty Dashboard — Jaago Teaching Portal" },
      {
        name: "description",
        content: "Volunteer faculty dashboard: assignments, classroom duties, teaching materials, and work sessions.",
      },
      { property: "og:title", content: "Volunteer Faculty Dashboard — Jaago Teaching Portal" },
      {
        property: "og:description",
        content: "Volunteer faculty dashboard: assignments, classroom duties, teaching materials, and work sessions.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VolunteerDashboard,
});

function VolunteerDashboard() {
  const navigate = useNavigate();
  const cachedUser = getCurrentUser();

  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [removed, setRemoved] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("assignment"); // 'assignment' | 'profile' | 'xp'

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

  // Formatting date nicely
  const formattedDate = dashboard?.date
    ? new Date(dashboard.date).toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : new Date().toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      });

  const getInitials = (name) => {
    if (!name) return "VF";
    return name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("");
  };

  // Helper for free days
  const allDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const userFreeDays = Array.isArray(volunteer?.free_days)
    ? volunteer.free_days
    : Array.isArray(cachedUser?.free_days)
      ? cachedUser.free_days
      : [];

  return (
    <div className="vp-page">
      <JaagoBg />

      {/* Top Navigation */}
      <VolunteerNav volunteer={volunteer} activeRoute="dashboard" />

      <main className="vp-container jg-page-enter">
        {/* Account Deactivated Warning */}
        {removed && (
          <div className="my-6 rounded-2xl border border-[#f8b4b4] bg-[#fdf2f2] p-6 text-left shadow-sm">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-6 w-6 text-[#9b1c1c] flex-shrink-0" />
              <div>
                <h3 className="font-serif text-base font-bold text-[#9b1c1c]">
                  Account Status: Deactivated by Admin 2
                </h3>
                <p className="mt-1 text-xs text-[#596a60]">
                  Your volunteer account has been deactivated. You cannot start work sessions or access classroom assignments until reinstated.
                </p>
                <div className="mt-4">
                  <Link
                    to="/volunteer/request-access"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#9b1c1c] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#801515]"
                  >
                    Submit Re-Access Request to Admin 2 →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Hero Banner */}
        <section className="vp-hero">
          <div className="vp-hero-content">
            <div className="vp-hero-left">
              <div className="vp-avatar-lg">
                {getInitials(volunteer.name)}
              </div>
              <div className="vp-hero-text">
                <h1>{volunteer.name ? `Welcome, ${volunteer.name}` : "Faculty Teaching Portal"}</h1>
                <div className="vp-hero-meta">
                  <span className="font-medium text-[#1b2d24]">
                    {volunteer.subject ? `${volunteer.subject} Faculty` : "Teaching Volunteer"}
                  </span>
                  <span>·</span>
                  <span>{formattedDate}</span>
                  {volunteer.user_id && (
                    <>
                      <span>·</span>
                      <span className="rounded-md border border-[#e3d9c7] bg-[#fbf9f4] px-2 py-0.5 font-mono text-xs font-bold text-[#0f4d33]">
                        ID: {volunteer.user_id}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="vp-hero-right">
              {dashboard && (
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-2xs ${
                      dashboard.school_status === "REGULAR_CLASS"
                        ? "border border-[#bcf0da] bg-[#edfbf3] text-[#0f4d33]"
                        : dashboard.school_status === "PLAYING_DAY"
                          ? "border border-[#fde68a] bg-[#fef9ed] text-[#8f6515]"
                          : "border border-[#ded3c1] bg-[#fbf9f4] text-[#596a60]"
                    }`}
                  >
                    {dashboard.school_status === "REGULAR_CLASS" && "📚 Regular Teaching Day"}
                    {dashboard.school_status === "PLAYING_DAY" && "🏏 Activity & Playing Day"}
                    {dashboard.school_status !== "REGULAR_CLASS" &&
                      dashboard.school_status !== "PLAYING_DAY" &&
                      "🏖 Scheduled Holiday"}
                  </span>

                  <button
                    type="button"
                    onClick={loadDashboard}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e3d9c7] bg-white text-[#596a60] transition-colors hover:border-[#0f4d33] hover:text-[#0f4d33]"
                    title="Refresh Dashboard"
                  >
                    <RotateCcw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Global Loading */}
        {loading && !dashboard && (
          <div className="my-8">
            <JaagoSkeleton
              variant="cards"
              message="Loading teaching assignments and classroom schedules…"
            />
          </div>
        )}

        {/* Global Error */}
        {error && !removed && (
          <div className="jg-feedback-in my-6 rounded-2xl border border-[#f8b4b4] bg-[#fdf2f2] p-4 text-xs font-medium text-[#9b1c1c]">
            {error}
          </div>
        )}

        {!loading && dashboard && (
          <div className="space-y-6">
            {/* KPI Stats Strip */}
            <div className="vp-stats-strip">
              <div className="vp-stat-card jg-card-enter" style={{ "--jg-stagger": 0 }}>
                <div className="vp-stat-icon bg-[#edfbf3] text-[#0f4d33] border border-[#bcf0da]">
                  <GraduationCap className="h-6 w-6" />
                </div>
                <div>
                  <div className="vp-stat-val">
                    {assignment?.assigned_class_display || assignment?.assigned_class || "—"}
                  </div>
                  <div className="vp-stat-lbl">Assigned Class</div>
                </div>
              </div>

              <div className="vp-stat-card jg-card-enter" style={{ "--jg-stagger": 1 }}>
                <div className="vp-stat-icon bg-[#fef9ed] text-[#8f6515] border border-[#fde68a]">
                  <BookOpen className="h-6 w-6" />
                </div>
                <div>
                  <div className="vp-stat-val">
                    {assignment?.task_display || assignment?.task || "Unscheduled"}
                  </div>
                  <div className="vp-stat-lbl">Today's Duty</div>
                </div>
              </div>

              <div className="vp-stat-card jg-card-enter" style={{ "--jg-stagger": 2 }}>
                <div
                  className={`vp-stat-icon ${
                    workSession?.status === "COMPLETED"
                      ? "bg-[#edfbf3] text-[#0f4d33] border border-[#bcf0da]"
                      : workSession?.status === "IN_PROGRESS"
                        ? "bg-[#fef9ed] text-[#8f6515] border border-[#fde68a]"
                        : "bg-[#f6f2e9] text-[#596a60] border border-[#ded3c1]"
                  }`}
                >
                  <Clock className="h-6 w-6" />
                </div>
                <div>
                  <div className="vp-stat-val text-sm font-bold">
                    {workSession?.status === "COMPLETED"
                      ? "Completed"
                      : workSession?.status === "IN_PROGRESS"
                        ? "Session Active"
                        : "Not Started"}
                  </div>
                  <div className="vp-stat-lbl">Session Lifecycle</div>
                </div>
              </div>

              <div className="vp-stat-card jg-card-enter" style={{ "--jg-stagger": 3 }}>
                <div className="vp-stat-icon bg-[#fdfbf7] text-[#c89b3c] border border-[#fde68a]">
                  <Award className="h-6 w-6" />
                </div>
                <div>
                  <div className="vp-stat-val text-sm font-bold text-[#c89b3c]">
                    {dashboard.work_source === "SPECIAL_ADDED" ? "Substitution" : "Standard Cohort"}
                  </div>
                  <div className="vp-stat-lbl">Duty Authorization</div>
                </div>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-[#e3d9c7] pb-3">
              <button
                type="button"
                onClick={() => setActiveTab("assignment")}
                className={`jg-tab-indicator inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold active:scale-95 ${
                  activeTab === "assignment"
                    ? "active bg-[#0f4d33] text-white shadow-xs"
                    : "bg-white text-[#596a60] hover:bg-[#f6f2e9] border border-[#e3d9c7]"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                Today's Teaching Duty
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("profile")}
                className={`jg-tab-indicator inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold active:scale-95 ${
                  activeTab === "profile"
                    ? "active bg-[#0f4d33] text-white shadow-xs"
                    : "bg-white text-[#596a60] hover:bg-[#f6f2e9] border border-[#e3d9c7]"
                }`}
              >
                <User className="h-3.5 w-3.5" />
                Faculty Profile & Availability
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("xp")}
                className={`jg-tab-indicator inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold active:scale-95 ${
                  activeTab === "xp"
                    ? "active bg-[#0f4d33] text-white shadow-xs"
                    : "bg-white text-[#596a60] hover:bg-[#f6f2e9] border border-[#e3d9c7]"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#c89b3c]" />
                XP & Activity Guide
              </button>
            </div>

            <PageTransition transitionKey={activeTab}>
            {/* TAB 1: TODAY'S ASSIGNMENT */}
            {activeTab === "assignment" && (
              <div>
                {!assignment ? (
                  /* No Duty Assigned State */
                  <div className="vp-card text-center py-12">
                    <div className="jg-empty-icon mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#fef9ed] text-[#c89b3c] border border-[#fde68a]">
                      <BookOpen className="h-8 w-8" />
                    </div>
                    <h3 className="font-serif text-xl font-bold text-[#1b2d24]">
                      No Teaching Duty Assigned For Today
                    </h3>
                    <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-[#596a60]">
                      {dashboard.message ||
                        "You are not assigned to a primary cohort for today. If you are physically present at the centre, you can inspect available Special Added substitution duties to cover for absent colleagues and earn recognized teaching XP."}
                    </p>
                    <div className="mt-6 flex flex-wrap justify-center gap-3">
                      <Link
                        to="/volunteer/special-added"
                        className="jaago-btn-gold inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold shadow-xs"
                      >
                        <Sparkles className="h-4 w-4" /> Browse Substitution Duties →
                      </Link>
                    </div>
                  </div>
                ) : (
                  /* Duty Assigned Showcase Card */
                  <div
                    className={`vp-card vp-assignment-showcase ${
                      assignment.task === "CHECKING" ? "checking-mode" : ""
                    }`}
                  >
                    {/* Header */}
                    <div className="vp-card-header">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`vp-duty-badge ${
                              assignment.task === "TEACHING"
                                ? "vp-duty-teaching"
                                : assignment.task === "CHECKING"
                                  ? "vp-duty-checking"
                                  : "vp-duty-invigilator"
                            }`}
                          >
                            {assignment.task === "TEACHING" && "Teaching Duty"}
                            {assignment.task === "CHECKING" && "Homework Checking"}
                            {assignment.task === "INVIGILATOR" && "Exam Invigilation"}
                            {assignment.task !== "TEACHING" &&
                              assignment.task !== "CHECKING" &&
                              assignment.task !== "INVIGILATOR" &&
                              assignment.task}
                          </span>

                          <span className="text-xs font-semibold text-[#596a60]">
                            Class Cohort:{" "}
                            <strong className="text-[#0f4d33]">
                              {assignment.assigned_class_display || assignment.assigned_class}
                            </strong>
                          </span>
                        </div>

                        <h2 className="mt-2 font-serif text-2xl font-bold text-[#1b2d24]">
                          {assignment.assigned_class_display || assignment.assigned_class} —{" "}
                          {assignment.task_display || assignment.task}
                        </h2>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                            workSession?.status === "COMPLETED"
                              ? "bg-[#edfbf3] text-[#0f4d33] border border-[#bcf0da]"
                              : workSession?.status === "IN_PROGRESS"
                                ? "bg-[#fef9ed] text-[#8f6515] border border-[#fde68a]"
                                : "bg-[#f6f2e9] text-[#596a60] border border-[#ded3c1]"
                          }`}
                        >
                          {workSession?.status === "IN_PROGRESS" && (
                            <span className="h-2 w-2 rounded-full bg-[#8f6515]" aria-hidden="true" />
                          )}
                          {workSession ? workSession.status : "NOT_STARTED"}
                        </span>
                      </div>
                    </div>

                    {/* Special Added Notice */}
                    {dashboard.special_added_access && (
                      <div className="mb-4 rounded-xl border border-[#d4a338] bg-[#fef9ed] p-4 text-xs">
                        <span className="font-bold text-[#8f6515]">
                          Special Added Substitution Duty:
                        </span>{" "}
                        You are covering this classroom session for{" "}
                        <strong>{dashboard.special_added_access.original_volunteer}</strong> (
                        {dashboard.special_added_access.original_volunteer_id}).
                      </div>
                    )}

                    {/* Admin Instructions Banner */}
                    <div className="vp-instruction-banner">
                      <div className="vp-instruction-title">
                        <Info className="h-3.5 w-3.5" />
                        Admin Pedagogical Instructions
                      </div>
                      <p>
                        {assignment.instruction ? (
                          assignment.instruction
                        ) : (
                          <span className="italic text-[#596a60]">
                            No specific custom instructions provided. Follow standard textbook chapter and classroom lesson schedule.
                          </span>
                        )}
                      </p>
                    </div>

                    {/* Assigned Educational Modules and Attachments (CHG-007 compliant) */}
                    <div className="mt-6">
                      <h4 className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#0f4d33] uppercase">
                        <Paperclip className="h-3.5 w-3.5" />
                        Assigned Learning Materials & Documents
                      </h4>

                      {assignment.attachment || assignment.homework_attachment ? (
                        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                          {assignment.attachment && (
                            <div className="vp-attachment-box">
                              <div className="vp-attachment-info">
                                <div className="vp-attachment-icon">
                                  <FileText className="h-5 w-5" />
                                </div>
                                <div>
                                  <div className="vp-attachment-name">Teaching Module / Material</div>
                                  <div className="vp-attachment-desc">Official curriculum document</div>
                                </div>
                              </div>
                              <a
                                href={assignment.attachment}
                                target="_blank"
                                rel="noreferrer"
                                download
                                className="vp-btn-download"
                              >
                                <Download className="h-3.5 w-3.5" />
                                Download Module
                              </a>
                            </div>
                          )}

                          {assignment.homework_attachment && (
                            <div className="vp-attachment-box">
                              <div className="vp-attachment-info">
                                <div className="vp-attachment-icon text-[#8f6515]">
                                  <FileCheck2 className="h-5 w-5" />
                                </div>
                                <div>
                                  <div className="vp-attachment-name">Homework Worksheet</div>
                                  <div className="vp-attachment-desc">Student homework assignment sheet</div>
                                </div>
                              </div>
                              <a
                                href={assignment.homework_attachment}
                                target="_blank"
                                rel="noreferrer"
                                download
                                className="vp-btn-download"
                              >
                                <Download className="h-3.5 w-3.5" />
                                Download Worksheet
                              </a>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="mt-3 rounded-xl border border-[#ded3c1] bg-[#fbf9f4] p-4 text-xs text-[#596a60]">
                          <span className="font-semibold text-[#1b2d24]">No digital attachments:</span>{" "}
                          Use standard classroom physical textbooks, blackboards, and student exercise notebooks for today's session.
                        </div>
                      )}
                    </div>

                    {/* Action Error */}
                    {actionError && (
                      <div className="mt-4 rounded-xl border border-[#f8b4b4] bg-[#fdf2f2] p-3.5 text-xs font-semibold text-[#9b1c1c]">
                        {actionError}
                      </div>
                    )}

                    {/* Work Session Lifecycle Controls */}
                    <div className="vp-session-panel">
                      {(!workSession || workSession.status === "NOT_STARTED") && (
                        <div>
                          <p className="mb-3 text-xs text-[#596a60]">
                            When ready to begin teaching, click below to log your work session start time and record your classroom attendance.
                          </p>
                          <button
                            type="button"
                            className="vp-btn-primary"
                            disabled={actionLoading || removed}
                            onClick={startSession}
                          >
                            <Play className="h-4 w-4" />
                            {actionLoading ? "Starting Session…" : "Start Work Session"}
                          </button>
                        </div>
                      )}

                      {workSession && workSession.status === "IN_PROGRESS" && (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between rounded-xl border border-[#bcf0da] bg-[#edfbf3] p-4">
                            <div className="flex items-center gap-3">
                              <span className="relative flex h-3 w-3">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0f4d33] opacity-75" />
                                <span className="relative inline-flex h-3 w-3 rounded-full bg-[#0f4d33]" />
                              </span>
                              <div>
                                <strong className="text-sm text-[#0f4d33]">Session Active</strong>
                                <p className="text-xs text-[#596a60]">
                                  Started at {new Date(workSession.started_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                </p>
                              </div>
                            </div>

                            <span className="font-mono text-xs font-bold text-[#0f4d33]">
                              IN PROGRESS
                            </span>
                          </div>

                          {/* Task Action Buttons */}
                          <div className="space-y-3">
                            {assignment.task === "TEACHING" && (
                              <Link to="/volunteer/teaching" className="vp-btn-primary">
                                <GraduationCap className="h-4 w-4" />
                                Open Track Progress (Classroom Roster) →
                              </Link>
                            )}

                            {assignment.task === "CHECKING" && (
                              <Link to="/volunteer/checking" className="vp-btn-gold">
                                <FileCheck2 className="h-4 w-4" />
                                Open Homework Checking Workflow →
                              </Link>
                            )}

                            <button
                              type="button"
                              className="vp-btn-danger-outline"
                              disabled={actionLoading}
                              onClick={endSession}
                            >
                              <StopCircle className="h-4 w-4" />
                              {actionLoading ? "Ending Session…" : "Complete & End Work Session"}
                            </button>
                          </div>
                        </div>
                      )}

                      {workSession && workSession.status === "COMPLETED" && (
                        <div className="rounded-xl border border-[#bcf0da] bg-[#edfbf3] p-6 text-center">
                          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-[#0f4d33] text-white">
                            <CheckCircle2 className="h-6 w-6" />
                          </div>
                          <h3 className="font-serif text-lg font-bold text-[#0f4d33]">
                            Today's Work Session Completed!
                          </h3>
                          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#596a60]">
                            Thank you for your dedicated teaching service today. Attendance has been logged and student progress records have been stored in the central portal.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: PROFILE & AVAILABILITY */}
            {activeTab === "profile" && (
              <div className="space-y-6">
                <div className="vp-card">
                  <div className="vp-card-header">
                    <div>
                      <h3 className="vp-card-title">
                        <User className="h-5 w-5 text-[#0f4d33]" />
                        Faculty Profile Information
                      </h3>
                      <p className="vp-card-subtitle">
                        Official registration credentials and academic affiliation
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#e3d9c7] bg-[#fbf9f4] p-3.5">
                      <div className="text-[0.68rem] font-bold text-[#596a60] uppercase tracking-wider">
                        Full Name
                      </div>
                      <div className="mt-1 font-semibold text-[#1b2d24]">
                        {volunteer.name || "—"}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#e3d9c7] bg-[#fbf9f4] p-3.5">
                      <div className="text-[0.68rem] font-bold text-[#596a60] uppercase tracking-wider">
                        Teacher User ID
                      </div>
                      <div className="mt-1 font-mono font-bold text-[#0f4d33]">
                        {volunteer.user_id || "—"}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#e3d9c7] bg-[#fbf9f4] p-3.5">
                      <div className="text-[0.68rem] font-bold text-[#596a60] uppercase tracking-wider">
                        Teaching Subject
                      </div>
                      <div className="mt-1 font-semibold text-[#1b2d24]">
                        {volunteer.subject || "General Faculty"}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#e3d9c7] bg-[#fbf9f4] p-3.5">
                      <div className="text-[0.68rem] font-bold text-[#596a60] uppercase tracking-wider">
                        Academic Contact Email
                      </div>
                      <div className="mt-1 text-xs font-semibold text-[#1b2d24]">
                        {volunteer.email || "—"}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#e3d9c7] bg-[#fbf9f4] p-3.5">
                      <div className="text-[0.68rem] font-bold text-[#596a60] uppercase tracking-wider">
                        WhatsApp Contact
                      </div>
                      <div className="mt-1 text-xs font-semibold text-[#1b2d24]">
                        {volunteer.whatsapp_number || "—"}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#e3d9c7] bg-[#fbf9f4] p-3.5">
                      <div className="text-[0.68rem] font-bold text-[#596a60] uppercase tracking-wider">
                        Portal Account Status
                      </div>
                      <div className="mt-1 text-xs font-bold text-[#0f4d33]">
                        {removed ? "Deactivated" : "Active Faculty Member"}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Availability Section */}
                <div className="vp-card">
                  <div className="vp-card-header">
                    <div>
                      <h3 className="vp-card-title">
                        <Calendar className="h-5 w-5 text-[#c89b3c]" />
                        Weekly Teaching Availability
                      </h3>
                      <p className="vp-card-subtitle">
                        Days you indicated availability for classroom duties during registration
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-[#596a60]">
                    Admin 2 schedules teaching assignments based on your registered free days:
                  </p>

                  <div className="vp-free-days-grid">
                    {allDays.map((day) => {
                      const isFree = userFreeDays.includes(day);
                      return (
                        <span
                          key={day}
                          className={`vp-free-day-pill ${isFree ? "active" : ""}`}
                        >
                          {isFree && <Check className="h-3 w-3 text-[#0f4d33]" />}
                          {day}
                        </span>
                      );
                    })}
                  </div>
                  {userFreeDays.length === 0 && (
                    <p className="mt-2 text-xs italic text-[#596a60]">
                      Standard availability schedule registered with centre administration.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: XP & ACTIVITY GUIDE */}
            {activeTab === "xp" && (
              <div className="vp-card">
                <div className="vp-card-header">
                  <div>
                    <h3 className="vp-card-title">
                      <Award className="h-5 w-5 text-[#c89b3c]" />
                      Teaching Recognition & XP Structure
                    </h3>
                    <p className="vp-card-subtitle">
                      Understanding points, classroom credits, and recognition in the Jaago Teaching Portal
                    </p>
                  </div>
                </div>

                <div className="space-y-4 text-xs leading-relaxed text-[#596a60]">
                  <div className="rounded-xl border border-[#e3d9c7] bg-[#fbf9f4] p-4">
                    <h4 className="font-bold text-[#1b2d24]">1. Classroom Homework Checking</h4>
                    <p className="mt-1">
                      Checking volunteers earn <strong className="text-[#0f4d33]">+10 XP</strong> for each student whose homework is verified as completed during today's checking session.
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#e3d9c7] bg-[#fbf9f4] p-4">
                    <h4 className="font-bold text-[#1b2d24]">2. Attendance & Work Sessions</h4>
                    <p className="mt-1">
                      Starting and completing your work session records your verified attendance for today, validating your institutional faculty standing.
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#e3d9c7] bg-[#fbf9f4] p-4">
                    <h4 className="font-bold text-[#1b2d24]">3. Substitution (Special Added) Work</h4>
                    <p className="mt-1">
                      Stepping in to cover classroom cohorts for absent colleagues earns special faculty recognition and additional operational XP recorded by Admin 2.
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#bcf0da] bg-[#edfbf3] p-4 text-[#0f4d33]">
                    <ShieldCheck className="mb-1 h-5 w-5" />
                    <strong>Historical Ledger Notice:</strong> Detailed lifetime faculty XP ledgers and semester transcripts are managed and audited directly by <strong>Admin 2</strong>.
                  </div>
                </div>
              </div>
            )}
            </PageTransition>
          </div>
        )}
      </main>
    </div>
  );
}
