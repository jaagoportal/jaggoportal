import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  Search,
  Sparkles,
  User,
  Users,
  XCircle,
} from "lucide-react";
import JaagoBg from "../admin2/JaagoBg";
import VolunteerNav from "./VolunteerNav";
import { AnimatedNumber, CircularProgressRing, JaagoSkeleton } from "../student/MotionPrimitives";
import "./volunteer.css";
import API from "../services/api";

export default function VolunteerChecking() {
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
      const response = await API.get("/teachers/checking/");
      setData(response.data);
    } catch (err) {
      setError(err?.response?.data?.error || "Unable to load today's checking list.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const draftFor = (studentId, existing) =>
    drafts[studentId] || {
      homework_status: existing?.homework_status || "DONE",
      feedback: existing?.feedback || "",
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
      const response = await API.post(`/teachers/checking/students/${studentId}/save/`, {
        homework_status: draft.homework_status,
        feedback: draft.feedback,
      });
      setData((prev) => ({
        ...prev,
        students: prev.students.map((row) =>
          row.student === studentId
            ? { ...row, checked: true, checking: response.data.checking }
            : row,
        ),
        students_checked: prev.students.some((row) => row.student === studentId && row.checked)
          ? prev.students_checked
          : prev.students_checked + 1,
        students_pending: prev.students.some((row) => row.student === studentId && row.checked)
          ? prev.students_pending
          : Math.max(0, prev.students_pending - 1),
      }));
    } catch (err) {
      setError(err?.response?.data?.error || "Unable to save this student's checking record.");
    } finally {
      setSavingId(null);
    }
  };

  const pctComplete =
    data && data.students_present > 0
      ? Math.round((data.students_checked / data.students_present) * 100)
      : 0;

  const studentsList = data?.students || [];
  const filteredStudents = studentsList.filter((s) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const nameMatch = (s.name || "").toLowerCase().includes(q);
    const rollMatch = (s.roll_no || "").toLowerCase().includes(q);
    return nameMatch || rollMatch;
  });

  return (
    <div className="vp-page">
      <JaagoBg />

      {/* Top Navigation */}
      <VolunteerNav
        activeRoute="dashboard"
        crumbs={[
          { to: "/volunteer/dashboard", label: "Dashboard" },
          { label: "Homework Checking" },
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
              <span className="rounded-full bg-[#fef9ed] px-2.5 py-0.5 text-xs font-bold text-[#8f6515] border border-[#fde68a]">
                Checking Workflow
              </span>
            </div>

            <h1 className="mt-2 font-serif text-2xl font-bold text-[#1b2d24]">
              Homework Checking Team
            </h1>
            <p className="mt-0.5 text-xs text-[#596a60]">
              Review student homework, mark completion (+10 XP per student), and log constructive feedback notes.
            </p>
          </div>

          {data && (
            <div className="flex items-center gap-3 rounded-2xl border border-[#e3d9c7] bg-white px-4 py-2.5 shadow-2xs">
              <CircularProgressRing
                percentage={pctComplete}
                size={56}
                strokeWidth={7}
                fillColor="#c89b3c"
              />
              <div className="text-right">
                <div className="text-[0.68rem] font-bold text-[#596a60] uppercase tracking-wider">
                  Verification Progress
                </div>
                <div className="text-base font-bold text-[#1b2d24]">
                  <span className="text-[#0f4d33]">
                    <AnimatedNumber value={data.students_checked} />
                  </span>{" "}
                  / {data.students_present}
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
              message="Loading assigned cohort checking records…"
            />
          </div>
        )}

        {/* Global Error */}
        {error && (
          <div className="jg-feedback-in my-4 rounded-xl border border-[#f8b4b4] bg-[#fdf2f2] p-4 text-xs font-medium text-[#9b1c1c]">
            {error}
          </div>
        )}

        {/* Progress Visualizer */}
        {!loading && data && (
          <div className="mb-6 rounded-2xl border border-[#e3d9c7] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-[#1b2d24]">
              <span>Homework Verification Completed</span>
              <span className="text-[#0f4d33]">{pctComplete}% Complete</span>
            </div>

            <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-[#f6f2e9] border border-[#e3d9c7]/60">
              <div
                className="jg-bar-animate h-full rounded-full bg-gradient-to-r from-[#0f4d33] to-[#156944] transition-all duration-500"
                style={{ width: `${pctComplete}%` }}
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#596a60]">
              <span className="flex items-center gap-1.5 font-semibold">
                <span className="h-2 w-2 rounded-full bg-[#0f4d33]" />
                <strong className="text-[#0f4d33]">{data.students_checked}</strong> Verified
              </span>
              <span>·</span>
              <span className="flex items-center gap-1.5 font-semibold">
                <span className="h-2 w-2 rounded-full bg-[#c89b3c]" />
                <strong className="text-[#8f6515]">{data.students_pending}</strong> Pending Verification
              </span>
              <span>·</span>
              <span>
                <strong>{data.students_present}</strong> Present Total
              </span>
            </div>
          </div>
        )}

        {/* Search and Student Roster */}
        {!loading && studentsList.length > 0 && (
          <div className="space-y-4">
            {/* Search Bar */}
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
                Showing {filteredStudents.length} of {studentsList.length} students
              </div>
            </div>

            {/* Students List */}
            <div className="space-y-4">
              {filteredStudents.map((row, idx) => {
                const draft = draftFor(row.student, row.checking);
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
                    key={row.student}
                    className="vp-student-row jg-row-enter"
                    style={{ "--jg-stagger": Math.min(idx, 10) }}
                  >
                    {/* Top Row */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e3d9c7] pb-3">
                      <div className="flex items-center gap-3">
                        <div className="vp-student-avatar text-[#c89b3c]">{initials}</div>
                        <div>
                          <strong className="text-base font-bold text-[#1b2d24]">{row.name}</strong>
                          <div className="text-xs text-[#596a60]">
                            Roll No:{" "}
                            <span className="font-mono font-bold text-[#0f4d33]">{row.roll_no}</span>{" "}
                            · Class {row.student_class}
                          </div>
                        </div>
                      </div>

                      {row.checked && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#edfbf3] px-3 py-1 text-xs font-bold text-[#0f4d33] border border-[#bcf0da]">
                          <Check className="h-3.5 w-3.5" /> Verified
                        </span>
                      )}
                    </div>

                    {/* Status & Feedback Form */}
                    <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                      {/* Status Toggle */}
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-[#1b2d24]">
                          Homework Status
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft(row.student, { homework_status: "DONE" }, row.checking)
                            }
                            className={`flex items-center justify-center gap-1.5 rounded-lg border py-2.5 text-xs font-bold transition-all ${
                              draft.homework_status === "DONE"
                                ? "bg-[#edfbf3] text-[#0f4d33] border-[#bcf0da] shadow-xs"
                                : "border-[#ded3c1] bg-[#fdfbf7] text-[#596a60] hover:bg-[#f6f2e9]"
                            }`}
                          >
                            <CheckCircle2 className="h-4 w-4" /> Done (+10 XP)
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              updateDraft(row.student, { homework_status: "NOT_DONE" }, row.checking)
                            }
                            className={`flex items-center justify-center gap-1.5 rounded-lg border py-2.5 text-xs font-bold transition-all ${
                              draft.homework_status === "NOT_DONE"
                                ? "bg-[#fdf2f2] text-[#9b1c1c] border-[#f8b4b4] shadow-xs"
                                : "border-[#ded3c1] bg-[#fdfbf7] text-[#596a60] hover:bg-[#f6f2e9]"
                            }`}
                          >
                            <XCircle className="h-4 w-4" /> Incomplete / Not Done
                          </button>
                        </div>
                      </div>

                      {/* Feedback Note */}
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-[#1b2d24]">
                          Feedback Note (Optional)
                        </label>
                        <input
                          type="text"
                          value={draft.feedback}
                          placeholder="e.g. Completed all math problems neatly"
                          onChange={(e) =>
                            updateDraft(row.student, { feedback: e.target.value }, row.checking)
                          }
                          className="jaago-input text-xs"
                        />
                      </div>
                    </div>

                    {/* Save Footer */}
                    <div className="mt-4 flex justify-end border-t border-[#e3d9c7]/70 pt-3">
                      <button
                        className="jaago-btn-primary rounded-xl px-5 py-2 text-xs font-bold shadow-xs"
                        type="button"
                        disabled={savingId === row.student}
                        onClick={() => save(row.student)}
                      >
                        {savingId === row.student
                          ? "Saving Record…"
                          : row.checked
                            ? "Update Status"
                            : "Save Record"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Empty state when no students */}
        {!loading && studentsList.length === 0 && (
          <div className="my-8 rounded-2xl border border-[#e3d9c7] bg-white p-12 text-center text-xs text-[#596a60] shadow-xs">
            <Users className="mx-auto mb-3 h-10 w-10 text-[#c89b3c]" />
            <h3 className="font-serif text-lg font-bold text-[#1b2d24]">
              No Students in Checking Cohort
            </h3>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#596a60]">
              No present students are currently registered in your assigned cohort today. Please verify with Admin 1.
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
