import { useMemo, useState } from "react";
import {
  ArrowDownUp,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Info,
  Sparkles,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { AnimatedCard, AnimatedNumber, PageTransition } from "./MotionPrimitives";
import { AttendanceCalendar, EmptyState, StatusBadge } from "./StudentComponents";

function getMonthKey(dateStr) {
  return String(dateStr || "").slice(0, 7); // YYYY-MM
}

function formatMonthLabel(monthKey) {
  if (!monthKey || !monthKey.includes("-")) return monthKey;
  const [y, m] = monthKey.split("-");
  const dateObj = new Date(Number(y), Number(m) - 1, 1);
  return dateObj.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

/**
 * StudentAttendanceHistory
 *
 * Dedicated, mobile-first Student Portal Attendance History view:
 * - A. Attendance Overview (Total Sessions, Present Days, Absent Days, Attendance %)
 * - B. Attendance Calendar (Month filter transitions, interactive day selection, Today/Holiday markers)
 * - C. Attendance Insights (Radial SVG percentage ring, status distribution bar, consistency streak)
 * - D. Session History (Filterable, sortable desktop table + responsive mobile cards)
 *
 * All metrics derive strictly from genuine backend 14-day-history records.
 */
export default function StudentAttendanceHistory({
  student,
  records = [],
  groupLabel = "General",
}) {
  const [selectedMonth, setSelectedMonth] = useState("ALL");
  const [selectedDate, setSelectedDate] = useState(null);
  const [statusFilter, setStatusFilter] = useState("ALL"); // ALL | PRESENT | ABSENT | HOLIDAY | NO_RECORD
  const [sortOrder, setSortOrder] = useState("DESC"); // DESC (newest first) | ASC (oldest first)

  // Unique calendar months present in the 14-day window
  const months = useMemo(() => {
    const keys = [];
    for (const rec of records) {
      const k = getMonthKey(rec.date);
      if (k && !keys.includes(k)) keys.push(k);
    }
    return keys;
  }, [records]);

  const calendarRecords = useMemo(() => {
    if (selectedMonth === "ALL") return records;
    return records.filter((rec) => getMonthKey(rec.date) === selectedMonth);
  }, [records, selectedMonth]);

  // Authentic metrics derived strictly from backend records
  const stats = useMemo(() => {
    const totalDays = records.length;
    const presentDays = records.filter((r) => r.attendance_status === "PRESENT").length;
    const absentDays = records.filter((r) => r.attendance_status === "ABSENT").length;
    const holidayDays = records.filter((r) => r.attendance_status === "HOLIDAY").length;
    const noRecordDays = Math.max(0, totalDays - presentDays - absentDays - holidayDays);

    // Conducted classroom sessions in window
    const conductedSessions = records.filter(
      (r) =>
        r.session_id !== null ||
        r.attendance_status === "PRESENT" ||
        r.attendance_status === "ABSENT",
    ).length;

    const attendedOrAbsent = presentDays + absentDays;
    // Session attendance % (present out of conducted present/absent days); preserves 14-day rate too
    const sessionAttendancePct =
      attendedOrAbsent > 0 ? Math.round((presentDays / attendedOrAbsent) * 100) : 0;
    const windowAttendancePct =
      totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

    // Longest present streak across chronological records
    let longestStreak = 0;
    let runningStreak = 0;
    for (const rec of records) {
      if (rec.attendance_status === "PRESENT") {
        runningStreak += 1;
        if (runningStreak > longestStreak) longestStreak = runningStreak;
      } else if (rec.attendance_status === "ABSENT") {
        runningStreak = 0;
      }
    }

    const presentDayXp = records
      .filter((r) => r.attendance_status === "PRESENT")
      .reduce((sum, r) => sum + (r.total_xp_earned || 0), 0);

    return {
      totalDays,
      presentDays,
      absentDays,
      holidayDays,
      noRecordDays,
      conductedSessions,
      attendedOrAbsent,
      sessionAttendancePct,
      windowAttendancePct,
      longestStreak,
      presentDayXp,
    };
  }, [records]);

  const selectedRecord = useMemo(
    () => records.find((r) => r.date === selectedDate) || null,
    [records, selectedDate],
  );

  const filteredSessions = useMemo(() => {
    const base =
      statusFilter === "ALL"
        ? [...records]
        : records.filter((r) => r.attendance_status === statusFilter);
    base.sort((a, b) =>
      sortOrder === "DESC" ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date),
    );
    return base;
  }, [records, statusFilter, sortOrder]);

  // SVG Ring geometry (radius 42 -> circumference ~263.89)
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringTargetPct =
    stats.attendedOrAbsent > 0 ? stats.sessionAttendancePct : stats.windowAttendancePct;
  const ringOffset = ringCircumference - (ringTargetPct / 100) * ringCircumference;

  return (
    <div className="space-y-6">
      {/* ── A. ATTENDANCE OVERVIEW KPI GRID ───────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AnimatedCard index={0} className="sp-stat-card">
          <div className="flex items-center gap-3.5">
            <div className="sp-stat-icon border border-[#e3d9c7] bg-[#fbf9f4] text-[#0f4d33]">
              <Calendar className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="sp-stat-val">
                <AnimatedNumber value={stats.conductedSessions} />
                <span className="ml-1 text-xs font-normal text-[#596a60]">
                  / {stats.totalDays} Days
                </span>
              </div>
              <div className="sp-stat-lbl">Total Sessions</div>
            </div>
          </div>
          <div className="text-[0.7rem] font-medium text-[#596a60]">
            {stats.holidayDays > 0
              ? `${stats.holidayDays} holiday${stats.holidayDays > 1 ? "s" : ""} excluded`
              : "14-day rolling window"}
          </div>
        </AnimatedCard>

        <AnimatedCard index={1} className="sp-stat-card">
          <div className="flex items-center gap-3.5">
            <div className="sp-stat-icon border border-[#bcf0da] bg-[#edfbf3] text-[#0f4d33]">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="sp-stat-val text-[#0f4d33]">
                <AnimatedNumber value={stats.presentDays} />
              </div>
              <div className="sp-stat-lbl">Present Days</div>
            </div>
          </div>
          <div className="jg-progress-track" aria-hidden="true">
            <div
              className="jg-progress-fill bg-gradient-to-r from-[#0f4d33] to-[#2e8555]"
              style={{
                width: `${stats.totalDays > 0 ? Math.round((stats.presentDays / stats.totalDays) * 100) : 0}%`,
              }}
            />
          </div>
        </AnimatedCard>

        <AnimatedCard index={2} className="sp-stat-card">
          <div className="flex items-center gap-3.5">
            <div className="sp-stat-icon border border-[#f8b4b4] bg-[#fdf2f2] text-[#9b1c1c]">
              <XCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="sp-stat-val text-[#9b1c1c]">
                <AnimatedNumber value={stats.absentDays} />
              </div>
              <div className="sp-stat-lbl">Absent Days</div>
            </div>
          </div>
          <div className="text-[0.7rem] font-medium text-[#596a60]">
            {stats.absentDays === 0 ? "Zero absences in window" : "Recorded missed sessions"}
          </div>
        </AnimatedCard>

        <AnimatedCard index={3} className="sp-stat-card">
          <div className="flex items-center gap-3.5">
            <div className="sp-stat-icon border border-[#fde68a] bg-[#fef9ed] text-[#8f6515]">
              <TrendingUp className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="sp-stat-val text-[#1b2d24]">
                <AnimatedNumber value={ringTargetPct} suffix="%" />
              </div>
              <div className="sp-stat-lbl">Attendance Rate</div>
            </div>
          </div>
          <div className="jg-progress-track" aria-hidden="true">
            <div
              className="jg-progress-fill bg-gradient-to-r from-[#c89b3c] to-[#0f4d33]"
              style={{ width: `${Math.min(100, ringTargetPct)}%` }}
            />
          </div>
        </AnimatedCard>
      </div>

      {/* ── B. ATTENDANCE CALENDAR & MONTH TRANSITIONS ────────────────────── */}
      <AnimatedCard index={1} interactive={false} className="sp-card">
        <div className="sp-card-header">
          <div>
            <h3 className="sp-card-title">
              <Calendar className="h-5 w-5 text-[#0f4d33]" aria-hidden="true" />
              14-Day Attendance Calendar
            </h3>
            <p className="sp-card-subtitle">
              Recorded classroom attendance for {student.name} ({student.roll_no}) in {groupLabel}
            </p>
          </div>

          {months.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#e3d9c7] bg-[#faf7f2] p-1"
              role="group"
              aria-label="Filter calendar by month"
            >
              <button
                type="button"
                onClick={() => {
                  setSelectedMonth("ALL");
                  setSelectedDate(null);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all duration-200 active:scale-95 ${
                  selectedMonth === "ALL"
                    ? "bg-[#0f4d33] text-white shadow-2xs"
                    : "text-[#596a60] hover:text-[#0f4d33]"
                }`}
              >
                All (14 Days)
              </button>
              {months.map((mKey) => (
                <button
                  key={mKey}
                  type="button"
                  onClick={() => {
                    setSelectedMonth(mKey);
                    setSelectedDate(null);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all duration-200 active:scale-95 ${
                    selectedMonth === mKey
                      ? "bg-[#0f4d33] text-white shadow-2xs"
                      : "text-[#596a60] hover:text-[#0f4d33]"
                  }`}
                >
                  {formatMonthLabel(mKey)}
                </button>
              ))}
            </div>
          )}
        </div>

        <PageTransition transitionKey={selectedMonth}>
          <AttendanceCalendar
            records={calendarRecords}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
          />
        </PageTransition>

        {selectedRecord && (
          <div className="jg-fade-up mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#c89b3c]/50 bg-[#fef9ed] p-3.5 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono font-bold text-[#1b2d24]">{selectedRecord.date}</span>
              <span className="font-semibold text-[#596a60]">({selectedRecord.day})</span>
              <StatusBadge status={selectedRecord.attendance_status} type="attendance" />
              {selectedRecord.holiday_name && (
                <span className="font-semibold text-[#8f6515]">
                  Holiday: {selectedRecord.holiday_name}
                </span>
              )}
              {!selectedRecord.holiday_name && selectedRecord.session_id && (
                <span className="text-[#596a60]">Session #{selectedRecord.session_id}</span>
              )}
            </div>
            <div className="flex items-center gap-3 font-semibold text-[#0f4d33]">
              <span>
                Homework: {selectedRecord.homework_completed}/{selectedRecord.homework_total}
              </span>
              {selectedRecord.total_xp_earned > 0 && (
                <span className="rounded-md border border-[#bcf0da] bg-white px-2 py-0.5 font-mono">
                  +{selectedRecord.total_xp_earned} XP
                </span>
              )}
            </div>
          </div>
        )}
      </AnimatedCard>

      {/* ── C. ATTENDANCE INSIGHTS ────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <AnimatedCard index={2} interactive={false} className="sp-card lg:col-span-5">
          <div className="sp-card-header">
            <div>
              <h3 className="sp-card-title">
                <TrendingUp className="h-5 w-5 text-[#c89b3c]" aria-hidden="true" />
                Attendance Insights
              </h3>
              <p className="sp-card-subtitle">Session presence & distribution breakdown</p>
            </div>
          </div>

          <div className="flex flex-col items-center gap-5 sm:flex-row">
            {/* Radial Progress Ring */}
            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
              <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                <circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  fill="none"
                  stroke="#f1ebe0"
                  strokeWidth="9"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  fill="none"
                  stroke="#0f4d33"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="jg-ring-progress"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-serif text-xl font-bold text-[#0f4d33]">
                  <AnimatedNumber value={ringTargetPct} suffix="%" />
                </span>
                <span className="text-[0.62rem] font-bold tracking-wider text-[#596a60] uppercase">
                  Session Rate
                </span>
              </div>
            </div>

            <div className="w-full space-y-3 text-xs">
              <div>
                <div className="mb-1 flex items-center justify-between font-semibold text-[#1b2d24]">
                  <span>14-Day Distribution</span>
                  <span className="text-[#596a60]">{stats.totalDays} days</span>
                </div>
                <div
                  className="flex h-3 w-full overflow-hidden rounded-full bg-[#f1ebe0]"
                  aria-label="Attendance distribution bar"
                >
                  {stats.presentDays > 0 && (
                    <div
                      className="h-full bg-[#0f4d33] transition-all duration-700"
                      style={{ width: `${(stats.presentDays / stats.totalDays) * 100}%` }}
                      title={`Present: ${stats.presentDays}`}
                    />
                  )}
                  {stats.absentDays > 0 && (
                    <div
                      className="h-full bg-[#9b1c1c] transition-all duration-700"
                      style={{ width: `${(stats.absentDays / stats.totalDays) * 100}%` }}
                      title={`Absent: ${stats.absentDays}`}
                    />
                  )}
                  {stats.holidayDays > 0 && (
                    <div
                      className="h-full bg-[#c89b3c] transition-all duration-700"
                      style={{ width: `${(stats.holidayDays / stats.totalDays) * 100}%` }}
                      title={`Holiday: ${stats.holidayDays}`}
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[0.72rem]">
                <div className="rounded-lg border border-[#bcf0da] bg-[#edfbf3]/70 px-2.5 py-1.5 font-semibold text-[#0f4d33]">
                  Present: {stats.presentDays}
                </div>
                <div className="rounded-lg border border-[#f8b4b4] bg-[#fdf2f2]/70 px-2.5 py-1.5 font-semibold text-[#9b1c1c]">
                  Absent: {stats.absentDays}
                </div>
                <div className="rounded-lg border border-[#fde68a] bg-[#fef9ed]/70 px-2.5 py-1.5 font-semibold text-[#8f6515]">
                  Holidays: {stats.holidayDays}
                </div>
                <div className="rounded-lg border border-[#e3d9c7] bg-[#faf7f2] px-2.5 py-1.5 font-semibold text-[#596a60]">
                  No Session: {stats.noRecordDays}
                </div>
              </div>
            </div>
          </div>
        </AnimatedCard>

        <AnimatedCard index={3} interactive={false} className="sp-card lg:col-span-7">
          <div className="sp-card-header">
            <div>
              <h3 className="sp-card-title">
                <Flame className="h-5 w-5 text-[#c89b3c]" aria-hidden="true" />
                Learning Consistency Indicators
              </h3>
              <p className="sp-card-subtitle">
                Derived directly from your recorded classroom sessions
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#bcf0da] bg-[#edfbf3]/60 p-4">
              <span className="text-[0.68rem] font-bold tracking-wider text-[#0f4d33] uppercase">
                Present Streak
              </span>
              <div className="mt-1 font-serif text-2xl font-bold text-[#0f4d33]">
                <AnimatedNumber value={stats.longestStreak} />{" "}
                <span className="text-xs font-semibold">
                  day{stats.longestStreak === 1 ? "" : "s"}
                </span>
              </div>
              <p className="mt-1 text-[0.72rem] text-[#596a60]">
                Consecutive present sessions in window
              </p>
            </div>

            <div className="rounded-xl border border-[#e3d9c7] bg-[#faf7f2] p-4">
              <span className="text-[0.68rem] font-bold tracking-wider text-[#596a60] uppercase">
                Sessions Attended
              </span>
              <div className="mt-1 font-serif text-2xl font-bold text-[#1b2d24]">
                <AnimatedNumber value={stats.presentDays} />{" "}
                <span className="text-xs font-semibold text-[#596a60]">
                  / {stats.attendedOrAbsent}
                </span>
              </div>
              <p className="mt-1 text-[0.72rem] text-[#596a60]">
                14-day window rate: {stats.windowAttendancePct}%
              </p>
            </div>

            <div className="rounded-xl border border-[#fde68a] bg-[#fef9ed]/70 p-4">
              <span className="text-[0.68rem] font-bold tracking-wider text-[#8f6515] uppercase">
                XP On Present Days
              </span>
              <div className="mt-1 font-serif text-2xl font-bold text-[#8f6515]">
                <AnimatedNumber value={stats.presentDayXp} suffix=" XP" />
              </div>
              <p className="mt-1 text-[0.72rem] text-[#596a60]">
                Verified homework XP on attended days
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#e3d9c7] bg-[#fbf9f4] p-3 text-xs text-[#596a60]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#c89b3c]" aria-hidden="true" />
            <span>
              Attendance records reflect daily classroom participation and presence only. They are
              never converted into academic test marks or grades.
            </span>
          </div>
        </AnimatedCard>
      </div>

      {/* ── D. SESSION HISTORY TABLE + MOBILE CARDS ───────────────────────── */}
      <AnimatedCard index={4} interactive={false} className="sp-card">
        <div className="sp-card-header">
          <div>
            <h3 className="sp-card-title">
              <Clock className="h-5 w-5 text-[#0f4d33]" aria-hidden="true" />
              Session History Log
            </h3>
            <p className="sp-card-subtitle">
              Chronological daily record with session status, attendance, and earned XP
            </p>
          </div>

          <button
            type="button"
            onClick={() => setSortOrder((prev) => (prev === "DESC" ? "ASC" : "DESC"))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e3d9c7] bg-[#faf7f2] px-3 py-1.5 text-xs font-bold text-[#1b2d24] transition-all duration-200 hover:border-[#0f4d33] hover:text-[#0f4d33] active:scale-95"
          >
            <ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />
            {sortOrder === "DESC" ? "Newest First" : "Oldest First"}
          </button>
        </div>

        {/* Status Filter Pills */}
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter sessions by status">
          {[
            { key: "ALL", label: "All Days", count: stats.totalDays },
            { key: "PRESENT", label: "Present", count: stats.presentDays },
            { key: "ABSENT", label: "Absent", count: stats.absentDays },
            { key: "HOLIDAY", label: "Holiday", count: stats.holidayDays },
            { key: "NO_RECORD", label: "No Session", count: stats.noRecordDays },
          ].map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setStatusFilter(opt.key)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition-all duration-200 active:scale-95 ${
                statusFilter === opt.key
                  ? "border-[#0f4d33] bg-[#0f4d33] text-white shadow-2xs"
                  : "border-[#e3d9c7] bg-[#faf7f2] text-[#596a60] hover:border-[#0f4d33]/40 hover:text-[#0f4d33]"
              }`}
            >
              <span>{opt.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[0.65rem] ${
                  statusFilter === opt.key
                    ? "bg-white/20 text-white"
                    : "bg-white text-[#1b2d24] border border-[#e3d9c7]"
                }`}
              >
                {opt.count}
              </span>
            </button>
          ))}
        </div>

        {filteredSessions.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="No Matching Attendance Days"
            description="No days in this 14-day window match the selected status filter."
            actionLabel="Show All Days"
            onAction={() => setStatusFilter("ALL")}
          />
        ) : (
          <>
            {/* Desktop & Tablet Table */}
            <div className="hidden overflow-x-auto rounded-xl border border-[#e3d9c7] sm:block">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#faf7f2] text-[#596a60]">
                  <tr>
                    <th className="p-3.5 font-bold uppercase tracking-wider">Date</th>
                    <th className="p-3.5 font-bold uppercase tracking-wider">Day</th>
                    <th className="p-3.5 font-bold uppercase tracking-wider">Session Status</th>
                    <th className="p-3.5 font-bold uppercase tracking-wider">Attendance</th>
                    <th className="p-3.5 text-right font-bold uppercase tracking-wider">Daily XP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e3d9c7]">
                  {filteredSessions.map((rec, idx) => (
                    <tr
                      key={rec.date}
                      style={{ "--jg-stagger": idx }}
                      className={`jg-row-enter transition-colors hover:bg-[#faf7f2]/70 ${
                        rec.is_today ? "bg-[#edfbf3]/35" : ""
                      }`}
                    >
                      <td className="p-3.5 font-mono font-semibold text-[#1b2d24]">
                        {rec.date}{" "}
                        {rec.is_today && (
                          <span className="ml-1.5 rounded bg-[#0f4d33] px-1.5 py-0.5 text-[0.62rem] font-bold text-white uppercase">
                            Today
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 text-[#596a60]">{rec.day}</td>
                      <td className="p-3.5 text-[#596a60]">
                        {rec.holiday_name ? (
                          <span className="font-semibold text-[#8f6515]">
                            Holiday: {rec.holiday_name}
                          </span>
                        ) : rec.session_id ? (
                          <span className="font-medium text-[#1b2d24]">
                            Session #{rec.session_id}
                          </span>
                        ) : (
                          <span>No Session</span>
                        )}
                      </td>
                      <td className="p-3.5">
                        <StatusBadge status={rec.attendance_status} type="attendance" />
                      </td>
                      <td className="p-3.5 text-right font-mono font-bold text-[#0f4d33]">
                        {rec.total_xp_earned > 0 ? `+${rec.total_xp_earned} XP` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Responsive Mobile Card Presentation (< 640px, zero horizontal overflow) */}
            <div className="space-y-2.5 sm:hidden">
              {filteredSessions.map((rec, idx) => (
                <div
                  key={rec.date}
                  style={{ "--jg-stagger": idx }}
                  className={`jg-row-enter rounded-xl border p-3.5 text-xs ${
                    rec.is_today
                      ? "border-[#0f4d33] bg-[#edfbf3]/30"
                      : "border-[#e3d9c7] bg-[#faf7f2]/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-[#1b2d24]">{rec.date}</span>
                      <span className="ml-1.5 text-[#596a60]">{rec.day}</span>
                      {rec.is_today && (
                        <span className="ml-1.5 rounded bg-[#0f4d33] px-1.5 py-0.5 text-[0.6rem] font-bold text-white uppercase">
                          Today
                        </span>
                      )}
                    </div>
                    <StatusBadge status={rec.attendance_status} type="attendance" />
                  </div>

                  <div className="mt-2.5 flex items-center justify-between border-t border-[#e3d9c7]/70 pt-2 text-[0.72rem] text-[#596a60]">
                    <span>
                      {rec.holiday_name
                        ? `Holiday: ${rec.holiday_name}`
                        : rec.session_id
                          ? `Session #${rec.session_id}`
                          : "No Session"}
                    </span>
                    <span className="font-mono font-bold text-[#0f4d33]">
                      {rec.total_xp_earned > 0 ? `+${rec.total_xp_earned} XP` : "0 XP"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </AnimatedCard>
    </div>
  );
}
