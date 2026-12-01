import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  BookCheck,
  Check,
  CheckCircle2,
  Clock,
  GraduationCap,
  Search,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import JaagoBg from "../admin2/JaagoBg";
import VolunteerNav from "./VolunteerNav";
import { CircularProgressRing, JaagoSkeleton } from "../student/MotionPrimitives";
import "./volunteer.css";
import API from "../services/api";

const PERFORMANCE_OPTIONS = [
  { value: "GOOD", label: "Good", tone: "bg-[#edfbf3] text-[#0f4d33] border-[#bcf0da]" },
  { value: "AVERAGE", label: "Average", tone: "bg-[#fef9ed] text-[#8f6515] border-[#fde68a]" },
  {
    value: "POOR",
    label: "Needs Improvement",
    tone: "bg-[#fdf2f2] text-[#9b1c1c] border-[#f8b4b4]",
  },
];

export default function VolunteerTeaching() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingId, setSavingId] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [searchQuery, setSearchQuery] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await API.get("/teachers/students/");
      setData(response.data);
    } catch (err) {
      setError(err?.response?.data?.error || "Unable to load today's students.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const draftFor = (studentId, existing) =>
    drafts[studentId] || {
      performance: existing?.performance || "GOOD",
      feedback: existing?.feedback || "",
      homework_given: existing?.homework_given ?? true,
    };

  const updateDraft = (studentId, patch, existing) => {
    setDrafts((prev) => ({
      ...prev,
      [studentId]: { ...draftFor(studentId, existing), ...patch },
    }));
  };

  const save = async (studentId) => {
    const draft = draftFor(studentId, null);
    setSavingId(studentId);
    setError("");
    try {
      const response = await API.post("/teachers/progress/", {
        student: studentId,
        performance: draft.performance,
        feedback: draft.feedback,
        homework_given: draft.homework_given,
      });
      setData((prev) => ({
        ...prev,
        students: prev.students.map((row) =>
          row.student_id === studentId ? { ...row, progress: response.data.progress } : row,
        ),
      }));
    } catch (err) {
      setError(err?.response?.data?.error || "Unable to save this student's progress.");
    } finally {
      setSavingId(null);
    }
  };

  const studentsList = data?.students || [];
  const filteredStudents = studentsList.filter((s) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const nameMatch = (s.name || "").toLowerCase().includes(q);
    const rollMatch = (s.roll_no || "").toLowerCase().includes(q);
    return nameMatch || rollMatch;
  });

  const savedCount = studentsList.filter((s) => Boolean(s.progress)).length;
  const totalCount = studentsList.length;
  const pctComplete = totalCount > 0 ? Math.round((savedCount / totalCount) * 100) : 0;

  return (
    <div className="vp-page">
      <JaagoBg />

      {/* Reusable Volunteer Navigation */}
      <VolunteerNav
        activeRoute="dashboard"
        crumbs={[
          { to: "/volunteer/dashboard", label: "Dashboard" },
          { label: "Classroom Progress Tracking" },
        ]}
      />

      <main className="vp-container jg-page-enter">
        {/* Page Top Heading Card */}
        <div className="my-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#e3d9c7] pb-5">
          <div>
            <div className="flex items-center gap-2">
              <Link
                to="/volunteer/dashboard"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f4d33] transition-colors hover:text-[#0a3523]"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
              </Link>
              <span className="text-xs text-[#ded3c1]">|</span>
              <span className="rounded-full bg-[#edfbf3] px-2.5 py-0.5 text-xs font-bold text-[#0f4d33] border border-[#bcf0da]">
                Teaching Workflow
              </span>
            </div>

            <h1 className="mt-2 font-serif text-2xl font-bold text-[#1b2d24]">
              Classroom Progress Tracking
            </h1>
            <p className="mt-0.5 text-xs text-[#596a60]">
              Evaluate individual performance, share guidance, and record homework assignment for present students.
            </p>
          </div>

          {totalCount > 0 && (
            <div className="flex items-center gap-3 rounded-2xl border border-[#e3d9c7] bg-white px-4 py-2.5 shadow-2xs">
              <CircularProgressRing
                percentage={pctComplete}
                size={56}
                strokeWidth={7}
                fillColor="#0f4d33"
              />
              <div className="text-right">
                <div className="text-[0.68rem] font-bold text-[#596a60] uppercase tracking-wider">
                  Students Evaluated
                </div>
                <div className="text-base font-bold text-[#1b2d24]">
                  <span className="text-[#0f4d33]">{savedCount}</span> / {totalCount}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Global Loading */}
        {loading && (
          <div className="my-8">
            <JaagoSkeleton
              variant="table"
              message="Loading assigned students and attendance records…"
            />
          </div>
        )}

        {/* Error and Info Notices */}
        {error && (
          <div className="my-4 rounded-xl border border-[#f8b4b4] bg-[#fdf2f2] p-4 text-xs font-medium text-[#9b1c1c]">
            {error}
          </div>
        )}

        {!loading && data?.message && (
          <div className="my-4 rounded-xl border border-[#e3d9c7] bg-[#fbf9f4] p-4 text-xs text-[#596a60]">
            {data.message}
          </div>
        )}

        {!loading && totalCount > 0 && (
          <div className="space-y-4">
            {/* Search and Filter Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e3d9c7] bg-white p-3 shadow-2xs">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#596a60]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search students by name or roll number…"
                  className="w-full rounded-lg border border-[#e3d9c7] bg-[#fdfbf7] py-2 pl-9 pr-3 text-xs text-[#1b2d24] outline-none transition-all focus:border-[#0f4d33] focus:bg-white"
                />
              </div>

              <div className="text-xs font-semibold text-[#596a60]">
                Showing {filteredStudents.length} of {totalCount} students
              </div>
            </div>

            {/* Students Roster */}
            <div className="space-y-4">
              {filteredStudents.map((row, idx) => {
                const draft = draftFor(row.student_id, row.progress);
                const saved = Boolean(row.progress);
                const initials = row.name
                  ? row.name
                      .split(" ")
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((w) => w[0].toUpperCase())
                      .join("")
                  : "ST";

                return (
                  <div
                    key={row.student_id}
                    className="vp-student-row jg-row-enter"
                    style={{ "--jg-stagger": Math.min(idx, 10) }}
                  >
                    {/* Student Top Row */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e3d9c7] pb-3">
                      <div className="flex items-center gap-3">
                        <div className="vp-student-avatar">{initials}</div>
                        <div>
                          <strong className="text-base font-bold text-[#1b2d24]">{row.name}</strong>
                          <div className="text-xs text-[#596a60]">
                            Roll No:{" "}
                            <span className="font-mono font-bold text-[#0f4d33]">{row.roll_no}</span>{" "}
                            · Class {row.class}
                          </div>
                        </div>
                      </div>

                      {saved && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#edfbf3] px-3 py-1 text-xs font-bold text-[#0f4d33] border border-[#bcf0da]">
                          <Check className="h-3.5 w-3.5" /> Progress Logged
                        </span>
                      )}
                    </div>

                    {/* Form Controls */}
                    <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                      {/* Performance Choice */}
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-[#1b2d24]">
                          Classroom Performance Today
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          {PERFORMANCE_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() =>
                                updateDraft(row.student_id, { performance: opt.value }, row.progress)
                              }
                              className={`rounded-lg border py-2 text-xs font-bold transition-all ${
                                draft.performance === opt.value
                                  ? `${opt.tone} shadow-xs scale-102`
                                  : "border-[#ded3c1] bg-[#fdfbf7] text-[#596a60] hover:bg-[#f6f2e9]"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Feedback */}
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-[#1b2d24]">
                          Learning Feedback / Observation Note
                        </label>
                        <input
                          type="text"
                          value={draft.feedback}
                          placeholder="e.g. Understood chapter well, practiced math problems"
                          onChange={(e) =>
                            updateDraft(row.student_id, { feedback: e.target.value }, row.progress)
                          }
                          className="jaago-input text-xs"
                        />
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#e3d9c7]/70 pt-3">
                      <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-[#1b2d24]">
                        <input
                          type="checkbox"
                          checked={draft.homework_given}
                          onChange={(e) =>
                            updateDraft(
                              row.student_id,
                              { homework_given: e.target.checked },
                              row.progress,
                            )
                          }
                          className="h-4 w-4 rounded accent-[#0f4d33]"
                        />
                        Homework Assigned Today
                      </label>

                      <button
                        className="jaago-btn-primary rounded-xl px-5 py-2 text-xs font-bold shadow-xs"
                        type="button"
                        disabled={savingId === row.student_id}
                        onClick={() => save(row.student_id)}
                      >
                        {savingId === row.student_id
                          ? "Saving…"
                          : saved
                            ? "Update Progress"
                            : "Save Progress"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Empty state when no students */}
        {!loading && totalCount === 0 && (
          <div className="my-8 rounded-2xl border border-[#e3d9c7] bg-white p-12 text-center text-xs text-[#596a60] shadow-xs">
            <Users className="jg-empty-icon mx-auto mb-3 h-10 w-10 text-[#c89b3c]" />
            <h3 className="font-serif text-lg font-bold text-[#1b2d24]">
              No Present Students Found
            </h3>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#596a60]">
              No students are currently marked present in your assigned cohort today. Please confirm with Admin 1 that attendance has been taken for this class.
            </p>
            <div className="mt-6">
              <Link
                to="/volunteer/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#e3d9c7] bg-white px-4 py-2 text-xs font-bold text-[#0f4d33] transition-colors hover:bg-[#f6f2e9]"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Return to Dashboard
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
