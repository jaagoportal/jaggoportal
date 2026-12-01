import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Copy,
  GraduationCap,
  Home,
  Lock,
  Mail,
  Phone,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import API from "../services/api";
import JaagoBg from "../admin2/JaagoBg";
import { AnimatedCharacterSequence } from "../student/MotionPrimitives";
import "./signup.css";

function TeacherSignup() {
  const [courses, setCourses] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [formData, setFormData] = useState({
    name: "",
    course: "",
    joining_year: new Date().getFullYear(),
    subject: "",
    email: "",
    whatsapp_number: "",
    free_days: [],
    password: "",
    confirm_password: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);
  const [copied, setCopied] = useState(false);

  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  // Load courses and subjects from Django
  useEffect(() => {
    const loadData = async () => {
      try {
        const [courseResponse, subjectResponse] = await Promise.all([
          API.get("/courses/"),
          API.get("/subjects/"),
        ]);

        setCourses(courseResponse.data || []);
        setSubjects(subjectResponse.data || []);
      } catch (err) {
        console.error(err);
        setError("Unable to load courses and subjects. Make sure Django server is running.");
      }
    };

    loadData();
  }, []);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleFreeDayChange = (day) => {
    setFormData((previous) => {
      const alreadySelected = previous.free_days.includes(day);
      if (alreadySelected) {
        return {
          ...previous,
          free_days: previous.free_days.filter((item) => item !== day),
        };
      }
      return {
        ...previous,
        free_days: [...previous.free_days, day],
      };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess(null);

    if (!formData.name.trim()) {
      setError("Please enter your full name.");
      return;
    }
    if (!formData.course) {
      setError("Please select your academic course.");
      return;
    }
    if (!formData.subject) {
      setError("Please select your primary teaching subject.");
      return;
    }

    const joiningYear = Number(formData.joining_year);
    if (joiningYear < 1900 || joiningYear > 2100) {
      setError("Please enter a valid joining year.");
      return;
    }

    if (!formData.email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    if (!/^\d{10}$/.test(formData.whatsapp_number)) {
      setError("WhatsApp number must contain exactly 10 digits.");
      return;
    }

    if (formData.free_days.length === 0) {
      setError("Please select at least one available free day for duty allocation.");
      return;
    }

    if (formData.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (formData.password !== formData.confirm_password) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const response = await API.post("/teachers/register/", {
        ...formData,
        joining_year: joiningYear,
      });

      setSuccess(response.data);
      setFormData({
        name: "",
        course: "",
        joining_year: new Date().getFullYear(),
        subject: "",
        email: "",
        whatsapp_number: "",
        free_days: [],
        password: "",
        confirm_password: "",
      });
    } catch (err) {
      console.error(err);
      const responseData = err.response?.data;
      if (responseData) {
        const messages = [];
        Object.entries(responseData).forEach(([field, value]) => {
          if (Array.isArray(value)) {
            messages.push(`${field}: ${value.join(", ")}`);
          } else if (typeof value === "string") {
            messages.push(`${field}: ${value}`);
          }
        });
        setError(messages.length > 0 ? messages.join(" | ") : "Registration failed.");
      } else {
        setError("Unable to connect to the Jaago server.");
      }
    } finally {
      setLoading(false);
    }
  };

  const copyUserId = async () => {
    if (!success?.user_id || typeof window === "undefined") return;
    let copiedOk = false;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(success.user_id);
        copiedOk = true;
      }
    } catch {}
    if (!copiedOk && typeof document !== "undefined") {
      try {
        const el = document.createElement("textarea");
        el.value = success.user_id;
        el.setAttribute("readonly", "");
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        copiedOk = document.execCommand("copy");
        document.body.removeChild(el);
      } catch {}
    }
    if (copiedOk) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="signup-page jaago-page">
      <JaagoBg />

      <div className="signup-card jg-page-enter" style={{ maxWidth: 760 }}>
        {/* Top Header Bar */}
        <div className="mb-6 flex items-center justify-between border-b border-[#e3d9c7] pb-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f4d33] transition-colors hover:text-[#176846]"
          >
            <Home className="h-3.5 w-3.5" /> Back to Home
          </Link>
          <div className="flex items-center gap-1.5 rounded-full bg-[#edfbf3] px-3 py-1 text-xs font-bold text-[#0f4d33]">
            <Sparkles className="h-3.5 w-3.5 text-[#d4a338]" /> Volunteer Onboarding
          </div>
        </div>

        <div className="signup-header">
          <h1>Volunteer Registration</h1>
          <p>Join the Jaago teaching initiative to empower eager young learners</p>
        </div>

        {error && <div className="error-message text-left">{error}</div>}

        {success ? (
          <div className="student-success">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#edfbf3] text-[#0f4d33]">
              <CheckCircle2 className="h-8 w-8" />
            </div>

            <h2>Registration Successful!</h2>
            <p className="text-sm text-[#596a60]">
              Welcome to the Jaago community,{" "}
              <strong className="text-[#1b2d24]">{success.name}</strong>.
            </p>

            <div className="my-6">
              <AnimatedCharacterSequence
                value={success.user_id}
                label="Your Official Volunteer User ID"
                durationMs={6400}
                variant="forest"
                actions={
                  <button
                    type="button"
                    onClick={copyUserId}
                    className="rounded-lg border border-[#bcf0da] bg-white p-2 text-[#0f4d33] shadow-2xs transition-all duration-200 hover:bg-[#edfbf3] active:scale-95"
                    title="Copy User ID"
                    aria-label="Copy User ID"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                }
              />
              {copied && (
                <span className="mt-2 block text-center text-xs font-bold text-[#0f4d33]">
                  Copied to clipboard!
                </span>
              )}
            </div>

            <p className="text-xs leading-relaxed text-[#596a60]">
              Please save this <strong>User ID</strong>. You will use it along with your password to
              sign in and view your assigned teaching/checking duties.
            </p>

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                to="/teacher/signin"
                className="jaago-btn-primary rounded-xl px-6 py-2.5 text-sm font-bold shadow-xs"
              >
                Proceed to Sign In <ArrowRight className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={() => setSuccess(null)}
                className="jaago-btn-secondary rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                Register Another Volunteer
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="signup-form text-left">
            {/* Section 1: Personal Details */}
            <div className="space-y-4">
              <div className="border-b border-[#e3d9c7] pb-2 text-xs font-bold tracking-wider text-[#0f4d33] uppercase">
                1. Personal Information
              </div>

              <div className="form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="e.g. Subham Dash"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="form-group">
                  <label>Email Address</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="e.g. volunteer@university.edu"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>WhatsApp Number (10 Digits)</label>
                  <input
                    type="tel"
                    name="whatsapp_number"
                    value={formData.whatsapp_number}
                    onChange={handleChange}
                    placeholder="e.g. 9876543210"
                    maxLength="10"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Academic Profile */}
            <div className="mt-2 space-y-4">
              <div className="border-b border-[#e3d9c7] pb-2 text-xs font-bold tracking-wider text-[#0f4d33] uppercase">
                2. Academic & Teaching Profile
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="form-group">
                  <label>Course / Program</label>
                  <select name="course" value={formData.course} onChange={handleChange} required>
                    <option value="">Select Course</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Teaching Subject</label>
                  <select name="subject" value={formData.subject} onChange={handleChange} required>
                    <option value="">Select Subject</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Joining Year</label>
                  <input
                    type="number"
                    name="joining_year"
                    value={formData.joining_year}
                    onChange={handleChange}
                    min="1900"
                    max="2100"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Availability */}
            <div className="mt-2 space-y-3">
              <div className="border-b border-[#e3d9c7] pb-2 text-xs font-bold tracking-wider text-[#0f4d33] uppercase">
                3. Available Free Days
              </div>
              <p className="text-xs text-[#596a60]">
                Select the days of the week when you can take classroom duty or checking sessions:
              </p>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {days.map((day) => {
                  const selected = formData.free_days.includes(day);
                  return (
                    <label
                      key={day}
                      className={`flex cursor-pointer items-center gap-2 rounded-xl border p-2.5 text-xs font-semibold transition-all ${
                        selected
                          ? "border-[#0f4d33] bg-[#edfbf3] text-[#0f4d33] shadow-2xs"
                          : "border-[#e3d9c7] bg-[#fbf9f4] text-[#596a60] hover:bg-[#f3ece0]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => handleFreeDayChange(day)}
                        className="h-4 w-4 rounded accent-[#0f4d33]"
                      />
                      <span>{day}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Section 4: Security */}
            <div className="mt-2 space-y-4">
              <div className="border-b border-[#e3d9c7] pb-2 text-xs font-bold tracking-wider text-[#0f4d33] uppercase">
                4. Account Password
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="form-group">
                  <label>Password (Min 8 Characters)</label>
                  <input
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="Create password"
                    minLength="8"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Confirm Password</label>
                  <input
                    type="password"
                    name="confirm_password"
                    value={formData.confirm_password}
                    onChange={handleChange}
                    placeholder="Confirm password"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <div className="mt-6">
              <button
                type="submit"
                className="signup-button text-base font-bold shadow-md"
                disabled={loading}
              >
                {loading ? "Creating Volunteer Account..." : "Complete Volunteer Registration"}
              </button>
            </div>

            <div className="mt-4 text-center text-xs text-[#596a60]">
              Already registered?{" "}
              <Link
                to="/teacher/signin"
                className="font-bold text-[#0f4d33] underline underline-offset-4"
              >
                Sign In to Volunteer Portal
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default TeacherSignup;
