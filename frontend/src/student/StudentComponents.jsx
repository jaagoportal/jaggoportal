import { Link } from "@tanstack/react-router";
import {
  Award,
  BookOpen,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  GraduationCap,
  HelpCircle,
  Home,
  Info,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
  XCircle,
} from "lucide-react";
import { AnimatedCard, AnimatedNumber } from "./MotionPrimitives";

/**
 * Reusable StatusBadge component
 */
export function StatusBadge({ status, type = "attendance" }) {
  if (type === "attendance") {
    switch (status) {
      case "PRESENT":
        return (
          <span className="sp-badge sp-badge-present transition-all duration-200">
            <Check className="h-3 w-3" aria-hidden="true" /> Present
          </span>
        );
      case "ABSENT":
        return (
          <span className="sp-badge sp-badge-absent transition-all duration-200">
            <XCircle className="h-3 w-3" aria-hidden="true" /> Absent
          </span>
        );
      case "HOLIDAY":
        return (
          <span className="sp-badge sp-badge-holiday transition-all duration-200">
            <Sparkles className="h-3 w-3" aria-hidden="true" /> Holiday
          </span>
        );
      default:
        return (
          <span className="sp-badge border border-[#e3d9c7] bg-[#fbf9f4] text-[#596a60] transition-all duration-200">
            No Session
          </span>
        );
    }
  }

  if (type === "homework") {
    if (status === "COMPLETED") {
      return (
        <span className="sp-badge sp-badge-completed transition-all duration-200">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Completed (+10 XP)
        </span>
      );
    }
    return (
      <span className="sp-badge sp-badge-pending transition-all duration-200">
        <Clock className="h-3 w-3" aria-hidden="true" /> Pending Review
      </span>
    );
  }

  return (
    <span className="sp-badge border border-[#e3d9c7] bg-[#fbf9f4] text-[#596a60] transition-all duration-200">
      {status}
    </span>
  );
}

/**
 * Reusable StudentPageHeader component
 */
export function StudentPageHeader({
  student,
  onResetStudent,
  onOpenProfile,
}) {
  return (
    <header className="sp-navbar">
      <div className="sp-nav-inner">
        <div className="flex min-w-0 items-center gap-3">
          <Link to="/" className="sp-brand group shrink-0">
            <div className="sp-brand-emblem shrink-0 transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3">
              <GraduationCap className="h-5 w-5 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="sp-brand-title whitespace-nowrap">Jaago Portal</div>
              <div className="sp-brand-subtitle whitespace-nowrap">Student Learning Gateway</div>
            </div>
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {student && (
            <div className="hidden items-center gap-2 rounded-full border border-[#e3d9c7] bg-[#fbf9f4] px-3 py-1 text-xs shadow-2xs transition-colors hover:border-[#0f4d33]/35 sm:flex">
              {onOpenProfile ? (
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="flex items-center gap-1.5 font-bold text-[#1b2d24] transition-colors hover:text-[#0f4d33]"
                  title="View Student Profile"
                >
                  <span className="max-w-[110px] truncate sm:max-w-[180px]">{student.name}</span>
                  <span className="font-mono font-bold text-[#0f4d33]">({student.roll_no})</span>
                </button>
              ) : (
                <>
                  <span className="max-w-[110px] truncate font-bold text-[#1b2d24] sm:max-w-[180px]">
                    {student.name}
                  </span>
                  <span className="font-mono font-bold text-[#0f4d33]">({student.roll_no})</span>
                </>
              )}
              {onResetStudent && (
                <button
                  type="button"
                  onClick={onResetStudent}
                  className="ml-1 text-[0.7rem] font-semibold text-[#8e2818] transition-colors hover:underline"
                  title="Switch student profile"
                >
                  Change
                </button>
              )}
            </div>
          )}

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e3d9c7] bg-white px-3 py-1.5 text-xs font-semibold text-[#596a60] shadow-2xs transition-all duration-200 hover:border-[#0f4d33] hover:text-[#0f4d33] active:scale-95"
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Home</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

/**
 * Reusable ProgressSummary KPI Strip with AnimatedNumber & genuine progress bars
 */
export function ProgressSummary({
  presentCount = 0,
  totalDays = 14,
  homeworkCompleted = 0,
  homeworkTotal = 0,
  totalXp = 0,
  xpTransactionsCount = null,
  groupLabel = "Group C",
  classLevel = "Class 5",
}) {
  const attendanceRate = totalDays > 0 ? Math.round((presentCount / totalDays) * 100) : 0;
  const homeworkRate = homeworkTotal > 0 ? Math.round((homeworkCompleted / homeworkTotal) * 100) : 0;

  return (
    <div className="sp-stats-strip">
      <AnimatedCard index={0} className="sp-stat-card">
        <div className="flex items-center gap-3.5">
          <div className="sp-stat-icon border border-[#bcf0da] bg-[#edfbf3] text-[#0f4d33]">
            <Calendar className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="sp-stat-val">
              <AnimatedNumber value={presentCount} />{" "}
              <span className="text-xs font-normal text-[#596a60]">/ {totalDays} Days</span>
            </div>
            <div className="sp-stat-lbl">14-Day Attendance ({attendanceRate}%)</div>
          </div>
        </div>
        <div className="jg-progress-track" aria-hidden="true">
          <div
            className="jg-progress-fill bg-gradient-to-r from-[#0f4d33] to-[#2e8555]"
            style={{ width: `${Math.min(100, attendanceRate)}%` }}
          />
        </div>
      </AnimatedCard>

      <AnimatedCard index={1} className="sp-stat-card">
        <div className="flex items-center gap-3.5">
          <div className="sp-stat-icon border border-[#fde68a] bg-[#fef9ed] text-[#8f6515]">
            <FileCheck2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="sp-stat-val">
              <AnimatedNumber value={homeworkCompleted} />{" "}
              <span className="text-xs font-normal text-[#596a60]">/ {homeworkTotal} Verified</span>
            </div>
            <div className="sp-stat-lbl">
              {homeworkTotal > 0
                ? `Homework Completed (${homeworkRate}%)`
                : "No Homework Logged"}
            </div>
          </div>
        </div>
        <div className="jg-progress-track" aria-hidden="true">
          <div
            className="jg-progress-fill bg-gradient-to-r from-[#c89b3c] to-[#e0b85e]"
            style={{ width: `${homeworkTotal > 0 ? Math.min(100, homeworkRate) : 0}%` }}
          />
        </div>
      </AnimatedCard>

      <AnimatedCard index={2} className="sp-stat-card">
        <div className="flex items-center gap-3.5">
          <div className="sp-stat-icon border border-[#fde68a] bg-[#fef9ed] text-[#c89b3c]">
            <Trophy className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="sp-stat-val text-[#0f4d33]">
              <AnimatedNumber value={totalXp} suffix=" XP" />
            </div>
            <div className="sp-stat-lbl">
              {xpTransactionsCount !== null
                ? `${xpTransactionsCount} Reward Entries`
                : "Accumulated Learning XP"}
            </div>
          </div>
        </div>
        <div className="text-[0.68rem] font-medium text-[#596a60]">
          Earned from verified homework tasks
        </div>
      </AnimatedCard>

      <AnimatedCard index={3} className="sp-stat-card">
        <div className="flex items-center gap-3.5">
          <div className="sp-stat-icon border border-[#e3d9c7] bg-[#fbf9f4] text-[#0f4d33]">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="sp-stat-val text-base font-bold text-[#1b2d24]">{groupLabel}</div>
            <div className="sp-stat-lbl">Cohort · {classLevel}</div>
          </div>
        </div>
        <div className="text-[0.68rem] font-medium text-[#596a60]">
          Active curriculum assignment
        </div>
      </AnimatedCard>
    </div>
  );
}

/**
 * Reusable AttendanceCalendar component (14-day rolling window or month slice)
 */
export function AttendanceCalendar({
  records = [],
  selectedDate = null,
  onSelectDate = null,
}) {
  if (!records || records.length === 0) {
    return (
      <div className="py-6 text-center text-xs text-[#596a60]">
        No attendance calendar records available for this window.
      </div>
    );
  }

  return (
    <div>
      <div className="sp-calendar-grid">
        {records.map((rec, idx) => {
          const dateObj = new Date(rec.date);
          const dayNum = dateObj.getDate();
          const monthShort = dateObj.toLocaleDateString("en-US", { month: "short" });
          const isSelected = selectedDate === rec.date;

          let statusClass = "";
          if (rec.attendance_status === "PRESENT") statusClass = "present";
          else if (rec.attendance_status === "ABSENT") statusClass = "absent";
          else if (rec.attendance_status === "HOLIDAY") statusClass = "holiday";

          const cellTag = onSelectDate ? "button" : "div";
          const CellTag = cellTag;

          return (
            <CellTag
              key={rec.date}
              {...(onSelectDate
                ? {
                    type: "button",
                    onClick: () => onSelectDate(isSelected ? null : rec.date),
                    "aria-pressed": isSelected,
                  }
                : {})}
              style={{ "--jg-stagger": idx }}
              className={`jg-calendar-cell-enter sp-calendar-day ${statusClass} ${
                rec.is_today ? "today" : ""
              } ${onSelectDate ? "cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0f4d33]" : ""} ${
                isSelected ? "ring-2 ring-[#c89b3c] ring-offset-1" : ""
              }`}
              title={`${rec.date} (${rec.day}): ${rec.attendance_status}${
                rec.holiday_name ? ` — ${rec.holiday_name}` : ""
              }`}
            >
              <div className="flex items-center justify-center gap-1">
                <span className="sp-cal-dow">{rec.day?.slice(0, 3)}</span>
                {rec.is_today && (
                  <span className="rounded bg-[#0f4d33] px-1 py-0.2 text-[0.52rem] font-bold text-white uppercase">
                    Today
                  </span>
                )}
              </div>
              <div className="sp-cal-num">{dayNum}</div>
              <div className="text-[0.62rem] text-[#596a60]">{monthShort}</div>

              <div className="mt-1">
                {rec.attendance_status === "PRESENT" && (
                  <span className="sp-cal-status text-[#0f4d33]">Present</span>
                )}
                {rec.attendance_status === "ABSENT" && (
                  <span className="sp-cal-status text-[#9b1c1c]">Absent</span>
                )}
                {rec.attendance_status === "HOLIDAY" && (
                  <span className="sp-cal-status text-[#8f6515]">
                    {rec.holiday_name ? rec.holiday_name.slice(0, 10) : "Holiday"}
                  </span>
                )}
                {rec.attendance_status === "NO_RECORD" && (
                  <span className="sp-cal-status text-[#8a9890]">—</span>
                )}
              </div>

              {rec.total_xp_earned > 0 && (
                <span className="mt-1 inline-block rounded-md border border-[#bcf0da] bg-white px-1.5 py-0.5 text-[0.65rem] font-bold text-[#0f4d33]">
                  +{rec.total_xp_earned} XP
                </span>
              )}
            </CellTag>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#e3d9c7]/70 pt-3 text-xs text-[#596a60]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0f4d33]" aria-hidden="true" /> Present
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#9b1c1c]" aria-hidden="true" /> Absent
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#c89b3c]" aria-hidden="true" /> Holiday
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-[#c4b69f] bg-[#faf7f2]" aria-hidden="true" /> No Session
          </span>
        </div>
        <div className="text-[0.72rem] italic">
          *Attendance records center presence and participation, not academic grades.
        </div>
      </div>
    </div>
  );
}

/**
 * Reusable AssignmentCard component with animated entrance & completion progress
 */
export function AssignmentCard({
  date,
  day,
  homeworkTotal = 0,
  homeworkCompleted = 0,
  xpEarned = 0,
  subject = "Classroom Exercise",
  index = 0,
}) {
  const isDone = homeworkTotal > 0 && homeworkCompleted >= homeworkTotal;
  const isPending = homeworkTotal > 0 && homeworkCompleted < homeworkTotal;
  const pct = homeworkTotal > 0 ? Math.round((homeworkCompleted / homeworkTotal) * 100) : 0;

  return (
    <AnimatedCard index={index} className="sp-homework-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e3d9c7]/70 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="rounded-lg border border-[#e3d9c7] bg-[#fbf9f4] px-2.5 py-1 font-mono text-xs font-bold text-[#0f4d33]">
            {date}
          </span>
          <span className="text-xs font-medium text-[#596a60]">{day}</span>
        </div>

        <div>
          {isDone && (
            <span className="sp-badge sp-badge-completed">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Completed (+{xpEarned} XP)
            </span>
          )}
          {isPending && (
            <span className="sp-badge sp-badge-pending">
              <Clock className="h-3 w-3" aria-hidden="true" /> Pending Verification
            </span>
          )}
          {homeworkTotal === 0 && (
            <span className="text-xs text-[#596a60]">No homework recorded</span>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h4 className="text-sm font-bold text-[#1b2d24]">{subject}</h4>
          <p className="mt-0.5 text-xs text-[#596a60]">
            Verified Tasks:{" "}
            <strong>
              {homeworkCompleted} / {homeworkTotal} completed
            </strong>{" "}
            · Checked in person by volunteer mentor
          </p>
          {homeworkTotal > 0 && (
            <div className="jg-progress-track mt-2.5 max-w-xs" aria-hidden="true">
              <div
                className={`jg-progress-fill ${
                  isDone
                    ? "bg-gradient-to-r from-[#0f4d33] to-[#2e8555]"
                    : "bg-gradient-to-r from-[#c89b3c] to-[#e0b85e]"
                }`}
                style={{ width: `${Math.min(100, pct)}%` }}
              />
            </div>
          )}
        </div>

        {xpEarned > 0 && (
          <span className="rounded-xl border border-[#bcf0da] bg-[#edfbf3] px-3 py-1 font-mono text-xs font-bold text-[#0f4d33]">
            +{xpEarned} XP
          </span>
        )}
      </div>
    </AnimatedCard>
  );
}

/**
 * Reusable LearningResourceCard component
 */
export function LearningResourceCard({
  title,
  subject,
  groupLabel,
  description,
  topics = [],
  index = 0,
}) {
  return (
    <AnimatedCard index={index} className="sp-resource-card">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#e3d9c7]/70 pb-2.5">
          <span className="text-xs font-bold tracking-wider text-[#c89b3c] uppercase">
            {groupLabel}
          </span>
          <span className="rounded-full border border-[#bcf0da] bg-[#edfbf3] px-2.5 py-0.5 text-[0.7rem] font-bold text-[#0f4d33]">
            {subject}
          </span>
        </div>

        <h4 className="font-serif text-base font-bold text-[#1b2d24]">{title}</h4>
        <p className="mt-1.5 text-xs leading-relaxed text-[#596a60]">{description}</p>

        {topics.length > 0 && (
          <div className="mt-3.5 space-y-1.5">
            <span className="text-[0.68rem] font-bold tracking-wider text-[#1b2d24] uppercase">
              Core Modules:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {topics.map((t, idx) => (
                <span
                  key={idx}
                  className="rounded-lg border border-[#e3d9c7] bg-[#faf7f2] px-2.5 py-1 text-[0.7rem] font-semibold text-[#42554a]"
                >
                  {t}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-[#e3d9c7]/70 pt-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0f4d33]">
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> Classroom Textbook Curriculum
        </span>
        <span className="text-[0.68rem] font-semibold text-[#596a60]">Guided In-Class</span>
      </div>
    </AnimatedCard>
  );
}

/**
 * Reusable FeedbackCard component
 */
export function FeedbackCard({ author = "Teaching Faculty", date, content }) {
  return (
    <AnimatedCard className="rounded-xl border border-[#e3d9c7] bg-[#fbf9f4] p-4 text-xs">
      <div className="mb-2 flex items-center justify-between border-b border-[#e3d9c7]/70 pb-2">
        <span className="font-bold text-[#0f4d33]">{author}</span>
        {date && <span className="text-[0.7rem] text-[#596a60]">{date}</span>}
      </div>
      <p className="leading-relaxed text-[#1b2d24] italic">"{content}"</p>
    </AnimatedCard>
  );
}

/**
 * StudentProfileCard — Genuine student identity & institutional placement details
 */
export function StudentProfileCard({ student, groupLabel }) {
  if (!student) return null;
  const isRemoved = student.status === "REMOVED";

  return (
    <AnimatedCard index={0} interactive={false} className="sp-card">
      <div className="sp-card-header">
        <div>
          <h3 className="sp-card-title">
            <User className="h-5 w-5 text-[#0f4d33]" aria-hidden="true" />
            Student Identity & Enrollment Profile
          </h3>
          <p className="sp-card-subtitle">
            Official classroom registration details verified by Jaago administration
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
            isRemoved
              ? "border-[#f8b4b4] bg-[#fdf2f2] text-[#9b1c1c]"
              : "border-[#bcf0da] bg-[#edfbf3] text-[#0f4d33]"
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          {isRemoved ? "Removed" : "Active Learner"}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-[#e3d9c7] bg-[#faf7f2] p-4">
          <span className="text-[0.68rem] font-bold tracking-wider text-[#596a60] uppercase">
            Full Name
          </span>
          <div className="mt-1 font-serif text-base font-bold text-[#1b2d24]">{student.name}</div>
        </div>

        <div className="rounded-xl border border-[#bcf0da] bg-[#edfbf3]/60 p-4">
          <span className="text-[0.68rem] font-bold tracking-wider text-[#0f4d33] uppercase">
            Official Roll Number
          </span>
          <div className="mt-1 font-mono text-base font-extrabold text-[#0f4d33]">
            {student.roll_no}
          </div>
        </div>

        <div className="rounded-xl border border-[#e3d9c7] bg-[#faf7f2] p-4">
          <span className="text-[0.68rem] font-bold tracking-wider text-[#596a60] uppercase">
            Class & Learning Cohort
          </span>
          <div className="mt-1 text-base font-bold text-[#1b2d24]">
            Class {student.student_class} · <span className="text-[#0f4d33]">{groupLabel}</span>
          </div>
        </div>

        <div className="rounded-xl border border-[#e3d9c7] bg-[#faf7f2] p-4 sm:col-span-2 lg:col-span-3">
          <div className="flex items-start gap-2.5">
            <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#c89b3c]" aria-hidden="true" />
            <div>
              <span className="text-[0.68rem] font-bold tracking-wider text-[#596a60] uppercase">
                School / Institution
              </span>
              <div className="mt-0.5 text-sm font-bold text-[#1b2d24]">
                {student.school_name || "—"}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#e3d9c7] bg-[#fbf9f4] p-3.5 text-xs text-[#596a60]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#c89b3c]" aria-hidden="true" />
        <span>
          Enrollment records and cohort assignments are managed by Jaago coordinators (Admin 2).
          Contact your classroom mentor if any detail requires correction.
        </span>
      </div>
    </AnimatedCard>
  );
}

/**
 * XPMilestonesCard — Displays genuine XP transaction history from /students/<id>/xp/
 */
export function XPMilestonesCard({ xpData, loading = false }) {
  const transactions = xpData?.transactions || [];
  const totalXp = xpData?.total_xp ?? 0;

  return (
    <AnimatedCard index={1} interactive={false} className="sp-card">
      <div className="sp-card-header">
        <div>
          <h3 className="sp-card-title">
            <Trophy className="h-5 w-5 text-[#c89b3c]" aria-hidden="true" />
            Learning XP Milestones & History
          </h3>
          <p className="sp-card-subtitle">
            Official XP transactions recorded from verified homework and diligence rewards
          </p>
        </div>

        <div className="rounded-full border border-[#fde68a] bg-[#fef9ed] px-3.5 py-1 text-xs font-extrabold text-[#8f6515]">
          <AnimatedNumber value={totalXp} suffix=" Total XP" />
        </div>
      </div>

      {loading ? (
        <div className="py-6 text-center text-xs text-[#596a60]">
          Loading verified XP milestone history…
        </div>
      ) : transactions.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No XP Milestones Recorded Yet"
          description="XP awards appear automatically as checking volunteers verify completed homework tasks (+10 XP each). Academic marks and report grades are not tracked here."
        />
      ) : (
        <div className="space-y-2.5">
          {transactions.slice(0, 12).map((tx, idx) => (
            <div
              key={tx.id || idx}
              className="jg-card-enter flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e3d9c7] bg-[#faf7f2]/70 px-4 py-3 text-xs transition-colors hover:bg-white"
              style={{ "--jg-stagger": idx }}
            >
              <div>
                <div className="font-bold text-[#1b2d24]">
                  {tx.reason || (tx.source === "HOMEWORK_COMPLETED" ? "Homework Verified" : tx.source)}
                </div>
                <div className="mt-0.5 text-[0.7rem] text-[#596a60]">
                  {tx.created_at
                    ? new Date(tx.created_at).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })
                    : "Verified entry"}
                </div>
              </div>
              <span className="rounded-lg border border-[#bcf0da] bg-[#edfbf3] px-2.5 py-1 font-mono font-bold text-[#0f4d33]">
                {tx.points >= 0 ? `+${tx.points}` : tx.points} XP
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 rounded-xl border border-[#bcf0da] bg-[#edfbf3]/70 p-3.5 text-xs text-[#0f4d33]">
        <strong>Educational Note:</strong> XP rewards celebrate consistent homework effort and
        persistence. They do not represent exam percentages or formal school report grades.
      </div>
    </AnimatedCard>
  );
}

/**
 * Reusable EmptyState component
 */
export function EmptyState({
  icon: Icon = HelpCircle,
  title = "No Records Found",
  description,
  actionLabel,
  onAction,
}) {
  return (
    <div className="jg-fade-up my-6 rounded-2xl border border-[#e3d9c7] bg-white p-10 text-center text-xs text-[#596a60] shadow-xs sm:p-12">
      <div className="jg-empty-icon mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#e3d9c7] bg-[#fbf9f4] text-[#c89b3c]">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="font-serif text-lg font-bold text-[#1b2d24]">{title}</h3>
      {description && (
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#596a60]">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <div className="mt-5">
          <button type="button" onClick={onAction} className="sp-btn-primary text-xs">
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Reusable LoadingState component with warm branded shimmer skeletons
 */
export function LoadingState({ message = "Loading student learning records…" }) {
  return (
    <div
      className="jg-fade-up my-8 rounded-2xl border border-[#e3d9c7] bg-white p-6 shadow-xs sm:p-8"
      role="status"
      aria-live="polite"
    >
      <div className="mb-5 flex items-center justify-center gap-2.5 text-sm font-semibold text-[#0f4d33]">
        <span className="h-2.5 w-2.5 rounded-full bg-[#c89b3c]/85" aria-hidden="true" />
        <span>{message}</span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4" aria-hidden="true">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-xl border border-[#e3d9c7]/70 bg-[#faf7f2]/60 p-4 space-y-2.5"
          >
            <div className="jg-skeleton-shimmer h-3 w-20 rounded-md" />
            <div className="jg-skeleton-shimmer h-6 w-24 rounded-md" />
            <div className="jg-skeleton-shimmer h-2 w-full rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
