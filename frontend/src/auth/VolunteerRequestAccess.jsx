import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, Home, KeyRound, ShieldAlert, Sparkles, User } from "lucide-react";
import JaagoBg from "../admin2/JaagoBg";
import "../signup/signup.css";
import "./auth.css";
import API from "../services/api";

/**
 * Public page for a REMOVED volunteer to ask Admin 2 for their
 * account to be reinstated.
 *
 * Backend: POST /api/admin2/volunteer/request-access/ (AllowAny)
 *   body: { user_id, message }
 */
export default function VolunteerRequestAccess() {
  const [userId, setUserId] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setStatus(null);
    if (!userId.trim()) {
      setError("Your Teacher User ID is required.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await API.post("/admin2/volunteer/request-access/", {
        user_id: userId.trim(),
        message: message.trim(),
      });
      setStatus(response.data.message || "Access request submitted successfully.");
    } catch (err) {
      setError(err?.response?.data?.detail || err?.response?.data?.error || "Unable to submit your request right now.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="signup-page jaago-page auth-page">
      <JaagoBg />

      <div className="signup-card auth-card jg-page-enter" style={{ maxWidth: 520 }}>
        {/* Navigation Bar */}
        <div className="mb-6 flex items-center justify-between border-b border-[#e3d9c7] pb-4">
          <Link
            to="/teacher/signin"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f4d33] transition-colors hover:text-[#0a3523]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
          </Link>
          <div className="flex items-center gap-1.5 rounded-full bg-[#fdf2f2] px-2.5 py-0.5 text-xs font-bold text-[#9b1c1c] border border-[#f8b4b4]">
            <ShieldAlert className="h-3.5 w-3.5" /> Account Reinstatement
          </div>
        </div>

        {/* Header */}
        <div className="signup-header text-left">
          <h1 className="font-serif text-2xl font-bold text-[#1b2d24]">Request Faculty Access</h1>
          <p className="text-xs text-[#596a60]">
            If your volunteer account was deactivated by Admin 2, submit an official reinstatement request below.
          </p>
        </div>

        {status ? (
          <div className="my-6 rounded-2xl border border-[#bcf0da] bg-[#edfbf3] p-6 text-center text-xs">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#0f4d33] text-white">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h3 className="font-serif text-base font-bold text-[#0f4d33]">
              Request Forwarded to Admin 2
            </h3>
            <p className="mt-1.5 text-[#596a60] leading-relaxed">{status}</p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                to="/teacher/signin"
                className="jaago-btn-primary rounded-xl px-5 py-2.5 text-xs font-bold"
              >
                Back to Volunteer Sign In
              </Link>
            </div>
          </div>
        ) : (
          <form className="signup-form mt-4 space-y-4 text-left" onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="text-xs font-bold text-[#1b2d24]">Teacher User ID</label>
              <input
                id="access-user-id"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="e.g. SAHM001"
                className="jaago-input"
                required
              />
              <span className="mt-1 block text-[0.7rem] text-[#596a60]">
                Enter the official User ID issued during your registration.
              </span>
            </div>

            <div className="form-group">
              <label className="text-xs font-bold text-[#1b2d24]">Statement / Message (Optional)</label>
              <textarea
                id="access-message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Briefly explain your availability or request for account reactivation…"
                rows={3}
                className="jaago-input resize-none"
              />
            </div>

            {error ? (
              <div className="rounded-xl border border-[#f8b4b4] bg-[#fdf2f2] p-3 text-xs font-medium text-[#9b1c1c]">
                {error}
              </div>
            ) : null}

            <button
              className="jaago-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold shadow-xs"
              type="submit"
              disabled={submitting}
            >
              {submitting ? "Submitting Request…" : "Submit Access Request to Admin 2"}
            </button>
          </form>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-[#e3d9c7] pt-4 text-xs">
          <Link to="/teacher/signin" className="font-semibold text-[#0f4d33] hover:underline">
            ← Volunteer Sign In
          </Link>
          <Link to="/" className="font-medium text-[#596a60] hover:text-[#1b2d24]">
            Public Home
          </Link>
        </div>
      </div>
    </div>
  );
}
