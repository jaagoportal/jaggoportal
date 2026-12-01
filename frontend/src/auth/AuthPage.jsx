import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Home, KeyRound, Lock, ShieldCheck, Sparkles, User } from "lucide-react";
import API, { loginDemo } from "../services/api";
import JaagoBg from "../admin2/JaagoBg";
import "../signup/signup.css";
import "./auth.css";

/**
 * Shared sign-in / forgot-password / reset-password screen.
 * Styled in the premium Jaago Forest Green, Warm Ivory, and Soft Gold identity.
 */
export default function AuthPage({
  title,
  subtitle,
  fields,
  submitLabel,
  onSubmit,
  successMessage,
  links = [],
  redirectTo,
  disabled = false,
  demoRole,
}) {
  const navigate = useNavigate();
  const [values, setValues] = useState(() =>
    Object.fromEntries(fields.map((field) => [field.name, ""])),
  );
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const [showRequestAccess, setShowRequestAccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setStatus(null);
    if ("confirm_password" in values) {
      if ((values.new_password || "").length < 8) {
        setError("New password must be at least 8 characters.");
        return;
      }
      if (values.new_password !== values.confirm_password) {
        setError("Passwords do not match.");
        return;
      }
    }
    setSubmitting(true);
    setShowRequestAccess(false);
    try {
      await onSubmit(values);
      if (redirectTo) {
        navigate({ to: redirectTo });
        return;
      }
      setStatus(successMessage);
    } catch (err) {
      const serverDetail =
        err?.response?.data?.message ||
        err?.response?.data?.detail ||
        err?.response?.data?.error ||
        err?.message;
      if (serverDetail) {
        setError(serverDetail);
      } else {
        setError("Unable to reach the server. Please check your connection and try again.");
      }
      if (err?.response?.data?.access_request_allowed) {
        setShowRequestAccess(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async () => {
    setError("");
    setStatus(null);
    setSubmitting(true);
    try {
      await loginDemo(demoRole);
      navigate({ to: redirectTo });
    } catch (err) {
      setError(
        err?.response?.status === 404
          ? "Demo mode is not enabled on this server."
          : err?.response?.data?.detail || "Unable to start demo mode. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="signup-page jaago-page auth-page">
      <JaagoBg />

      <div className="signup-card auth-card jg-page-enter" style={{ maxWidth: 480 }}>
        {/* Back to Home Header */}
        <div className="mb-5 flex items-center justify-between border-b border-[#e3d9c7] pb-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f4d33] transition-colors hover:text-[#176846]"
          >
            <Home className="h-3.5 w-3.5" /> Back to Home
          </Link>
          <div className="flex items-center gap-1 rounded-full bg-[#fbf9f4] px-2.5 py-0.5 text-xs font-bold text-[#596a60] border border-[#e3d9c7]">
            <Lock className="h-3 w-3 text-[#d4a338]" /> Secure Access
          </div>
        </div>

        {/* Title & Subtitle */}
        <div className="signup-header text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#edfbf3] text-[#0f4d33] border border-[#bcf0da]">
            <KeyRound className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-[#1b2d24]">{title}</h1>
          <p className="mt-1 text-xs text-[#596a60]">{subtitle}</p>
        </div>

        <form className="signup-form" onSubmit={handleSubmit}>
          {fields.map((field) => (
            <div className="auth-field" key={field.name}>
              <label htmlFor={`auth-${field.name}`}>{field.label}</label>
              <input
                id={`auth-${field.name}`}
                name={field.name}
                type={field.type || "text"}
                value={values[field.name]}
                onChange={handleChange}
                placeholder={field.placeholder || ""}
                autoComplete={field.autoComplete || "off"}
                required
                disabled={disabled}
              />
            </div>
          ))}

          {error && <p className="auth-message auth-error jg-feedback-in">{error}</p>}
          {showRequestAccess && (
            <p className="auth-message jg-feedback-in text-center">
              <Link to="/volunteer/request-access" className="font-bold text-[#0f4d33] underline">
                Request access from Admin 2 →
              </Link>
            </p>
          )}
          {status && <p className="auth-message auth-success jg-feedback-in">{status}</p>}

          <button
            className="signup-button text-sm font-bold shadow-xs"
            type="submit"
            disabled={submitting || disabled}
          >
            {submitting ? "Please wait…" : submitLabel}
          </button>

          {demoRole && redirectTo && (
            <button
              className="auth-test-button flex items-center justify-center gap-2"
              type="button"
              onClick={handleDemo}
              disabled={submitting}
            >
              <Sparkles className="h-4 w-4 text-[#d4a338]" />
              TRY ONE-CLICK DEMO ({demoRole})
            </button>
          )}
        </form>

        <div className="auth-links mt-6 border-t border-[#e3d9c7] pt-4">
          {links.map((link) => (
            <Link key={link.to} to={link.to} className="text-xs font-semibold">
              {link.label}
            </Link>
          ))}
          <Link to="/" className="text-xs font-semibold text-[#596a60]">
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
