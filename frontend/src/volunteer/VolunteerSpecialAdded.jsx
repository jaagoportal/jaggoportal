import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  GraduationCap,
  Info,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import JaagoBg from "../admin2/JaagoBg";
import VolunteerNav from "./VolunteerNav";
import { JaagoSkeleton } from "../student/MotionPrimitives";
import "./volunteer.css";
import API from "../services/api";

export default function VolunteerSpecialAdded() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selecting, setSelecting] = useState(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await API.get("/teachers/special-added/available-work/");
      setData(response.data);
    } catch (err) {
      setError(err?.response?.data?.error || "Unable to load available substitution work.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const select = async (assignmentId) => {
    setSelecting(assignmentId);
    setError("");
    try {
      await API.post("/teachers/special-added/select-work/", { assignment: assignmentId });
      navigate({ to: "/volunteer/dashboard" });
    } catch (err) {
      setError(err?.response?.data?.error || "Unable to select this work.");
    } finally {
      setSelecting(null);
    }
  };

  return (
    <div className="vp-page">
      <JaagoBg />

      {/* Top Navigation */}
      <VolunteerNav
        activeRoute="special-added"
        crumbs={[
          { to: "/volunteer/dashboard", label: "Dashboard" },
          { label: "Substitution Work" },
        ]}
      />

      <main className="vp-container jg-page-enter">
        {/* Page Top Heading Card */}
        <div className="my-6 border-b border-[#e3d9c7] pb-5">
          <div className="flex items-center gap-2">
            <Link
              to="/volunteer/dashboard"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f4d33] transition-colors hover:text-[#0a3523]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
            </Link>
            <span className="text-xs text-[#ded3c1]">|</span>
            <span className="rounded-full bg-[#fef9ed] px-2.5 py-0.5 text-xs font-bold text-[#8f6515] border border-[#fde68a]">
              Substitution Coverage
            </span>
          </div>

          <h1 className="mt-2 font-serif text-2xl font-bold text-[#1b2d24]">
            Special Added Substitution Duty
          </h1>
          <p className="mt-0.5 text-xs text-[#596a60]">
            Step in to cover classroom teaching cohorts for absent faculty members and earn recognized teaching XP.
          </p>
        </div>

        {/* Global Loading */}
        {loading && (
          <div className="my-8">
            <JaagoSkeleton
              variant="cards"
              message="Checking today's available substitution duties across cohorts…"
            />
          </div>
        )}

        {/* Error or Notice */}
        {error && (
          <div className="jg-feedback-in my-4 rounded-xl border border-[#f8b4b4] bg-[#fdf2f2] p-4 text-xs font-medium text-[#9b1c1c]">
            {error}
          </div>
        )}

        {!loading && data?.message && (
          <div className="my-4 rounded-xl border border-[#e3d9c7] bg-[#fbf9f4] p-4 text-xs text-[#596a60]">
            {data.message}
          </div>
        )}

        {/* Currently Covering Duty Card */}
        {!loading && data?.selected && (
          <div className="my-6 rounded-2xl border border-[#bcf0da] bg-[#edfbf3] p-6 text-left shadow-xs">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0f4d33]">
              <CheckCircle2 className="h-5 w-5" /> Currently Covering Classroom Duty
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-xl border border-[#bcf0da] bg-white p-3">
                <span className="text-[0.68rem] font-bold text-[#596a60] uppercase">Assigned Class</span>
                <div className="mt-1 font-bold text-base text-[#1b2d24]">{data.work?.class}</div>
              </div>

              <div className="rounded-xl border border-[#bcf0da] bg-white p-3">
                <span className="text-[0.68rem] font-bold text-[#596a60] uppercase">Task Type</span>
                <div className="mt-1 font-bold text-base text-[#0f4d33]">{data.work?.task}</div>
              </div>

              <div className="rounded-xl border border-[#bcf0da] bg-white p-3">
                <span className="text-[0.68rem] font-bold text-[#596a60] uppercase">Covering For</span>
                <div className="mt-1 font-semibold text-xs text-[#1b2d24]">
                  {data.work?.original_volunteer?.name} ({data.work?.original_volunteer?.user_id})
                </div>
              </div>
            </div>

            {data.work?.instruction && (
              <p className="mt-3 rounded-xl bg-white p-3.5 text-xs text-[#596a60] border border-[#bcf0da]">
                <strong className="text-[#1b2d24]">Admin Instruction:</strong>{" "}
                {data.work.instruction}
              </p>
            )}

            <div className="mt-5">
              <Link
                to="/volunteer/dashboard"
                className="jaago-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold shadow-xs"
              >
                Go to Dashboard & Open Work Session <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        )}

        {/* Available Duties List */}
        {!loading && data?.eligible && !data?.selected && (
          <div className="space-y-4">
            <div className="text-xs font-bold text-[#596a60] uppercase tracking-wider">
              Open Duties Awaiting Coverage ({data.available_work?.length || 0})
            </div>

            {(data.available_work || []).map((item) => (
              <div
                key={item.id}
                className="vp-card"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e3d9c7] pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="vp-duty-badge vp-duty-checking">
                        {item.task}
                      </span>
                      <span className="text-xs font-bold text-[#0f4d33]">Class {item.class}</span>
                    </div>

                    <h3 className="mt-2 font-serif text-xl font-bold text-[#1b2d24]">
                      {item.class} — {item.task}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#596a60]">
                      Originally assigned to faculty colleague:{" "}
                      <strong className="text-[#1b2d24]">{item.original_volunteer?.name}</strong>{" "}
                      <span className="font-mono text-[#0f4d33]">({item.original_volunteer?.user_id})</span>
                    </p>
                  </div>

                  <span className="rounded-full bg-[#fef9ed] px-3 py-1 text-xs font-bold text-[#8f6515] border border-[#fde68a]">
                    Open For Coverage
                  </span>
                </div>

                {item.instruction && (
                  <div className="my-4 rounded-xl border border-[#ded3c1] bg-[#fbf9f4] p-3.5 text-xs text-[#596a60]">
                    <strong className="text-[#1b2d24]">Admin Instruction:</strong> {item.instruction}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="text-xs text-[#596a60]">
                    Earn recognized substitution XP and log present faculty service for today.
                  </div>

                  <button
                    className="jaago-btn-primary rounded-xl px-5 py-2.5 text-xs font-bold shadow-xs"
                    type="button"
                    disabled={selecting === item.id}
                    onClick={() => select(item.id)}
                  >
                    {selecting === item.id ? "Confirming Duty…" : "Confirm & Take This Duty"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading &&
          (!data?.available_work || data.available_work.length === 0) &&
          !data?.selected && (
            <div className="my-8 rounded-2xl border border-[#e3d9c7] bg-white p-12 text-center text-xs text-[#596a60] shadow-xs">
              <Sparkles className="mx-auto mb-3 h-10 w-10 text-[#c89b3c]" />
              <h3 className="font-serif text-lg font-bold text-[#1b2d24]">
                No Substitution Duties Open
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#596a60]">
                All scheduled faculty volunteers are present or all cohorts have already been covered for today's session.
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
