import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  FileCheck2,
  GraduationCap,
  Layers,
  RotateCcw,
  Search,
  Sparkles,
  Trophy,
  User,
  UserCheck,
} from "lucide-react";
import API from "../services/api";
import JaagoBg from "../admin2/JaagoBg";
import {
  AnimatedCard,
  AnimatedCharacterSequence,
  AnimatedNumber,
  FloatingBackground,
  PageTransition,
} from "../student/MotionPrimitives";
import {
  AssignmentCard,
  AttendanceCalendar,
  EmptyState,
  LearningResourceCard,
  LoadingState,
  ProgressSummary,
  StatusBadge,
  StudentPageHeader,
  StudentProfileCard,
  XPMilestonesCard,
} from "../student/StudentComponents";
import StudentAttendanceHistory from "../student/StudentAttendanceHistory";
import "../student/animations.css";
import "../student/student.css";
import "./signup.css";

export const CLASS_GROUPS = [
  {
    groupLabel: "Group A",
    options: [
      { value: "LKG", label: "LKG (Kindergarten A)" },
      { value: "UKG", label: "UKG (Kindergarten B)" },
    ],
  },
  {
    groupLabel: "Group B",
    options: [
      { value: "1", label: "Class 1" },
      { value: "2", label: "Class 2" },
      { value: "3", label: "Class 3" },
    ],
  },
  {
    groupLabel: "Group C",
    options: [
      { value: "4", label: "Class 4" },
      { value: "5", label: "Class 5" },
      { value: "6", label: "Class 6" },
    ],
  },
  {
    groupLabel: "Group D",
    options: [
      { value: "7", label: "Class 7" },
      { value: "8", label: "Class 8" },
    ],
  },
  {
    groupLabel: "Group E",
    options: [
      { value: "9", label: "Class 9" },
      { value: "10", label: "Class 10" },
    ],
  },
];

export const RAW_GROUP_TO_LABEL = {
  ClassA: "Group A",
  ClassB: "Group B",
  ClassC: "Group C",
  ClassD: "Group D",
  ClassE: "Group E",
};

export const CLASS_TO_GROUP_LABEL = {
  LKG: "Group A",
  UKG: "Group A",
  "1": "Group B",
  "2": "Group B",
  "3": "Group B",
  "4": "Group C",
  "5": "Group C",
  "6": "Group C",
  "7": "Group D",
  "8": "Group D",
  "9": "Group E",
  "10": "Group E",
};

export function formatStudentGroup(rawGroup, studentClass) {
  if (rawGroup && RAW_GROUP_TO_LABEL[rawGroup]) {
    return RAW_GROUP_TO_LABEL[rawGroup];
  }
  if (rawGroup && typeof rawGroup === "string" && rawGroup.startsWith("Group ")) {
    return rawGroup;
  }
  const normalizedClass = String(studentClass || "").replace(/^Class\s*/i, "").trim();
  if (CLASS_TO_GROUP_LABEL[normalizedClass]) {
    return CLASS_TO_GROUP_LABEL[normalizedClass];
  }
  return rawGroup || "—";
}

// Educational Curriculum Guide by Group
const CURRICULUM_RESOURCES = [
  {
    group: "Group A",
    title: "Foundational Literacy & Phonics",
    subject: "Early Language",
    description: "Picture associations, alphabet phonetics, and interactive vocabulary stories.",
    topics: ["Alphabet Tracing", "Phonic Sounds", "Rhymes & Numbers 1-20"],
  },
  {
    group: "Group A",
    title: "Early Numeracy & Patterns",
    subject: "Mathematics",
    description: "Hands-on counting exercises, basic shapes, color matching, and size comparisons.",
    topics: ["Counting Objects", "Shape Identification", "Color Recognition"],
  },
  {
    group: "Group B",
    title: "Elementary Mathematics",
    subject: "Mathematics",
    description: "Foundational arithmetic operations: addition, subtraction, simple word problems, and tables.",
    topics: ["Multiplication Tables 1-10", "2-Digit Addition & Subtraction", "Mental Math"],
  },
  {
    group: "Group B",
    title: "Language & Reading Comprehension",
    subject: "Language & Vernacular",
    description: "Sentence construction, short story reading, sight words, and basic grammar.",
    topics: ["Short Story Reading", "Parts of Speech Basics", "Sentence Building"],
  },
  {
    group: "Group C",
    title: "Applied Arithmetic & Fractions",
    subject: "Mathematics",
    description: "Fractions, decimals, unitary method, perimeter, and basic area calculations.",
    topics: ["Fractions & Decimals", "Unitary Method", "Perimeter & Area"],
  },
  {
    group: "Group C",
    title: "General Science & Environment",
    subject: "Science",
    description: "Living and non-living things, plant biology, human body basics, and water cycle.",
    topics: ["Plant Systems", "Human Digestive System", "Water Cycle & Environment"],
  },
  {
    group: "Group D",
    title: "Pre-Algebra & Geometry",
    subject: "Mathematics",
    description: "Linear equations, angles, triangles, percentage, and ratio-proportions.",
    topics: ["Linear Equations", "Triangles & Angles", "Ratios & Proportions"],
  },
  {
    group: "Group D",
    title: "Physical & Life Sciences",
    subject: "Science",
    description: "Light, sound, forces, cells, respiration, and basic chemical substances.",
    topics: ["Cell Structure", "Laws of Motion Basics", "Acids, Bases & Salts"],
  },
  {
    group: "Group E",
    title: "Secondary Mathematics & Trigonometry",
    subject: "Mathematics",
    description: "Quadratic equations, polynomials, trigonometry basics, statistics, and coordinate geometry.",
    topics: ["Quadratic Equations", "Introduction to Trigonometry", "Statistics & Probability"],
  },
  {
    group: "Group E",
    title: "Secondary Physics & Chemistry",
    subject: "Science",
    description: "Electricity, optics, periodic table, chemical reactions, heredity, and ecology.",
    topics: ["Electric Current & Circuits", "Chemical Equations", "Heredity & Evolution"],
  },
];

export default function StudentSignup() {
  const [activeTab, setActiveTab] = useState("dashboard"); // 'dashboard' | 'attendance' | 'homework' | 'materials' | 'profile' | 'leaderboard' | 'register'

  // Registration state
  const [formData, setFormData] = useState({
    name: "",
    student_class: "",
    school_name: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);
  const [copiedRoll, setCopiedRoll] = useState(false);

  // Student Lookup & XP Milestones state
  const [lookupQuery, setLookupQuery] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupData, setLookupData] = useState(null);
  const [lookupError, setLookupError] = useState("");
  const [xpData, setXpData] = useState(null);
  const [xpLoading, setXpLoading] = useState(false);

  // Leaderboard state
  const [leaderboard, setLeaderboard] = useState([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardLoaded, setLeaderboardLoaded] = useState(false);

  // Restore saved student from localStorage if available
  useEffect(() => {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        const savedStudentId = localStorage.getItem("jaago_student_id");
        if (savedStudentId && !lookupData) {
          fetchStudentRecords(savedStudentId);
        }
      }
    } catch {}
  }, []);

  const fetchStudentXP = async (studentId) => {
    if (!studentId) return;
    setXpLoading(true);
    try {
      const xpRes = await API.get(`/students/${studentId}/xp/`);
      setXpData(xpRes.data);
    } catch {
      setXpData(null);
    } finally {
      setXpLoading(false);
    }
  };

  const fetchStudentRecords = async (identifier) => {
    setLookupLoading(true);
    setLookupError("");
    try {
      const res = await API.get(`/students/${identifier}/14-day-history/`);
      setLookupData(res.data);
      if (typeof window !== "undefined" && window.localStorage) {
        localStorage.setItem("jaago_student_id", identifier);
      }
      if (res.data?.student?.id) {
        fetchStudentXP(res.data.student.id);
      }
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401 || status === 403) {
        setLookupError(
          "Viewing personal student history requires an active signed-in portal session. Ask your volunteer mentor or sign in through a workspace, or enroll a new learner in Student Registration.",
        );
      } else if (status === 404) {
        setLookupError(
          "Student record not found. Please check the numeric Student ID and try again.",
        );
      } else {
        setLookupError(
          err?.response?.data?.error ||
            "Unable to load student learning history right now. Please try again shortly.",
        );
      }
    } finally {
      setLookupLoading(false);
    }
  };

  const handleLookup = (e) => {
    e.preventDefault();
    if (!lookupQuery.trim()) return;
    fetchStudentRecords(lookupQuery.trim());
  };

  const resetStudent = () => {
    setLookupData(null);
    setXpData(null);
    setLookupQuery("");
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        localStorage.removeItem("jaago_student_id");
      }
    } catch {}
  };

  const copyRollNumber = async () => {
    if (!success?.roll_no || typeof window === "undefined") return;
    let copiedOk = false;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(success.roll_no);
        copiedOk = true;
      }
    } catch {}
    if (!copiedOk && typeof document !== "undefined") {
      try {
        const el = document.createElement("textarea");
        el.value = success.roll_no;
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
      setCopiedRoll(true);
      window.setTimeout(() => setCopiedRoll(false), 2000);
    }
  };

  const loadLeaderboard = async () => {
    if (leaderboardLoaded) return;
    setLeaderboardLoading(true);
    try {
      const res = await API.get("/students/xp/leaderboard/");
      setLeaderboard(res.data.leaderboard || []);
      setLeaderboardLoaded(true);
    } catch {
      setLeaderboard([]);
    } finally {
      setLeaderboardLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess(null);

    if (!formData.name.trim()) {
      setError("Please enter the student's full name.");
      return;
    }
    if (!formData.student_class) {
      setError("Please select the student's class.");
      return;
    }
    if (!formData.school_name.trim()) {
      setError("Please enter the school or institution name.");
      return;
    }

    setLoading(true);
    try {
      const response = await API.post("/students/register/", {
        name: formData.name.trim(),
        student_class: formData.student_class,
        school_name: formData.school_name.trim(),
      });

      setSuccess(response.data);
      setFormData({
        name: "",
        student_class: "",
        school_name: "",
      });
    } catch (err) {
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
        setError(
          messages.length > 0 ? messages.join(" | ") : "Registration could not be completed.",
        );
      } else {
        setError("Unable to connect to the Jaago server. Please check your connection.");
      }
    } finally {
      setLoading(false);
    }
  };

  const student = lookupData?.student;
  const records = lookupData?.records || [];
  const todayRecord = records.find((r) => r.is_today);

  // Summary Metrics (derived strictly from authentic backend data)
  const presentCount = records.filter((r) => r.attendance_status === "PRESENT").length;
  const homeworkTotal = records.reduce((sum, r) => sum + (r.homework_total || 0), 0);
  const homeworkCompleted = records.reduce((sum, r) => sum + (r.homework_completed || 0), 0);
  const windowXp = records.reduce((sum, r) => sum + (r.total_xp_earned || 0), 0);
  const totalXp = xpData?.total_xp ?? windowXp;
  const groupLabel = student
    ? formatStudentGroup(student.group, student.student_class)
    : "General";

  // Filter learning resources for the student's group
  const relevantResources = student
    ? CURRICULUM_RESOURCES.filter((res) => res.group === groupLabel)
    : CURRICULUM_RESOURCES;

  const getInitials = (name) => {
    if (!name) return "ST";
    return name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("");
  };

  return (
    <div className="sp-page">
      <FloatingBackground showSymbols />
      <JaagoBg />

      {/* Top Navigation */}
      <StudentPageHeader
        student={student}
        activeTab={activeTab}
        onResetStudent={student ? resetStudent : null}
        onOpenProfile={student ? () => setActiveTab("profile") : null}
      />

      <main className="sp-container jg-page-enter">
        {/* If student is loaded: Personalized Hero Banner */}
        {student ? (
          <section className="sp-hero jg-fade-up">
            <div className="sp-hero-content">
              <div className="sp-hero-left">
                <div className="sp-avatar-lg transition-transform duration-300 hover:scale-105">
                  {getInitials(student.name)}
                </div>
                <div className="sp-hero-text">
                  <div className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-[#bcf0da] bg-[#edfbf3] px-2.5 py-0.5 text-[0.66rem] font-bold text-[#0f4d33] uppercase">
                    <Sparkles className="h-3 w-3 text-[#c89b3c]" aria-hidden="true" />
                    Learner Workspace
                  </div>
                  <h1 className="jg-heading-gradient">Welcome, {student.name}!</h1>
                  <div className="sp-hero-meta">
                    <span className="font-mono font-bold text-[#0f4d33]">
                      Roll No: {student.roll_no}
                    </span>
                    <span>·</span>
                    <span>Class {student.student_class}</span>
                    <span>·</span>
                    <span className="rounded-md border border-[#bcf0da] bg-[#edfbf3] px-2 py-0.5 text-xs font-bold text-[#0f4d33]">
                      {groupLabel}
                    </span>
                    <span>·</span>
                    <span className="text-[#596a60]">{student.school_name}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fetchStudentRecords(student.id || student.roll_no)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#e3d9c7] bg-white px-3 py-1.5 text-xs font-semibold text-[#596a60] transition-all duration-200 hover:border-[#0f4d33] hover:text-[#0f4d33] active:scale-95"
                  title="Refresh learning records"
                >
                  <RotateCcw className={`h-3.5 w-3.5 ${lookupLoading ? "animate-spin" : ""}`} />
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={resetStudent}
                  className="rounded-xl border border-[#e3d9c7] bg-white px-3 py-1.5 text-xs font-semibold text-[#8e2818] transition-all duration-200 hover:bg-[#fdf2f2] active:scale-95"
                >
                  Switch Student
                </button>
              </div>
            </div>
          </section>
        ) : (
          /* Student Portal Landing Hero (when no student selected) */
          <section className="sp-hero jg-fade-up">
            <div className="sp-hero-content">
              <div className="sp-hero-left">
                <div className="sp-avatar-lg bg-gradient-to-br from-[#0f4d33] via-[#176544] to-[#c89b3c] transition-transform duration-300 hover:scale-105">
                  <GraduationCap className="h-8 w-8 text-white" aria-hidden="true" />
                </div>
                <div className="sp-hero-text">
                  <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#fde68a] bg-[#fef9ed] px-3 py-0.5 text-[0.68rem] font-bold tracking-wider text-[#8f6515] uppercase">
                    <Sparkles className="h-3 w-3 text-[#c89b3c]" aria-hidden="true" />
                    Jaago Student Experience
                  </div>
                  <h1 className="jg-heading-gradient">Jaago Student Learning Gateway</h1>
                  <p className="mt-1 max-w-xl text-xs leading-relaxed text-[#596a60] sm:text-sm">
                    Track your daily attendance, review verified homework, follow learning XP milestones,
                    and explore prescribed curriculum books for your cohort.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveTab("materials")}
                  className="sp-btn-secondary text-xs"
                >
                  <Layers className="h-4 w-4 text-[#0f4d33]" /> Curriculum Guides
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSuccess(null);
                    setActiveTab("register");
                  }}
                  className="sp-btn-primary text-xs"
                >
                  <UserCheck className="h-4 w-4" /> Enroll New Student
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Navigation Tabs Bar */}
        <nav className="sp-tabs-nav" aria-label="Student Portal Sections">
          <button
            type="button"
            onClick={() => setActiveTab("dashboard")}
            className={`sp-tab-btn jg-tab-indicator ${activeTab === "dashboard" ? "active" : ""}`}
          >
            <BookOpen className="h-4 w-4" />
            <span>Learning Dashboard</span>
          </button>

          {student && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab("attendance")}
                className={`sp-tab-btn jg-tab-indicator ${activeTab === "attendance" ? "active" : ""}`}
              >
                <Calendar className="h-4 w-4" />
                <span>14-Day Attendance</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("homework")}
                className={`sp-tab-btn jg-tab-indicator ${activeTab === "homework" ? "active" : ""}`}
              >
                <FileCheck2 className="h-4 w-4" />
                <span>Homework & Tasks</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("profile")}
                className={`sp-tab-btn jg-tab-indicator ${activeTab === "profile" ? "active" : ""}`}
              >
                <User className="h-4 w-4" />
                <span>Profile & XP</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setActiveTab("materials")}
            className={`sp-tab-btn jg-tab-indicator ${activeTab === "materials" ? "active" : ""}`}
          >
            <Layers className="h-4 w-4" />
            <span>Curriculum & Books</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("leaderboard");
              loadLeaderboard();
            }}
            className={`sp-tab-btn jg-tab-indicator ${activeTab === "leaderboard" ? "active" : ""}`}
          >
            <Trophy className="h-4 w-4 text-[#c89b3c]" />
            <span>XP Leaderboard</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("register")}
            className={`sp-tab-btn jg-tab-indicator ${activeTab === "register" ? "active" : ""}`}
          >
            <UserCheck className="h-4 w-4" />
            <span>Student Registration</span>
          </button>
        </nav>

        {/* Global Loading */}
        {lookupLoading && <LoadingState message="Accessing student record and verified history…" />}

        {/* Global Error (never exposes raw technical auth failures) */}
        {lookupError && !lookupLoading && (
          <div className="jg-fade-up my-4 rounded-xl border border-[#f8b4b4] bg-[#fdf2f2] p-4 text-xs font-semibold text-[#9b1c1c]">
            {lookupError}
          </div>
        )}

        <PageTransition transitionKey={activeTab}>
        {/* ========================================================
            TAB 1: LEARNING DASHBOARD
            ======================================================== */}
        {activeTab === "dashboard" && (
          <div className="space-y-6">
            {!student ? (
              /* Student Lookup & Quick Gateway Cards */
              <div className="space-y-6">
                <AnimatedCard index={0} interactive={false} className="sp-card">
                  <div className="sp-card-header">
                    <div>
                      <h3 className="sp-card-title">
                        <Search className="h-5 w-5 text-[#0f4d33]" />
                        Access Your Learning Dashboard
                      </h3>
                      <p className="sp-card-subtitle">
                        Enter your numeric Student ID (e.g. 1, 2) to inspect your 14-day attendance, homework, and XP milestones
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleLookup} className="flex flex-wrap gap-3">
                    <input
                      type="text"
                      value={lookupQuery}
                      onChange={(e) => setLookupQuery(e.target.value)}
                      placeholder="Enter numeric Student ID (e.g. 1, 2, 3)"
                      className="jaago-input jg-input-animated min-w-[220px] flex-1"
                      required
                    />
                    <button
                      type="submit"
                      disabled={lookupLoading}
                      className="sp-btn-primary"
                    >
                      {lookupLoading ? "Looking up…" : "Open Learning Dashboard →"}
                    </button>
                  </form>

                  <div className="mt-4 rounded-xl border border-[#ded3c1] bg-[#fbf9f4] p-4 text-xs text-[#596a60]">
                    <p>
                      <strong>New to Jaago?</strong> Enroll as a student using the{" "}
                      <button
                        type="button"
                        onClick={() => setActiveTab("register")}
                        className="font-bold text-[#0f4d33] underline"
                      >
                        Student Registration tab
                      </button>{" "}
                      to receive your animated institutional roll number.
                    </p>
                  </div>
                </AnimatedCard>

                {/* Animated Quick Portal Navigation Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <AnimatedCard
                    index={1}
                    as="button"
                    type="button"
                    onClick={() => setActiveTab("register")}
                    className="sp-card text-left"
                  >
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[#bcf0da] bg-[#edfbf3] text-[#0f4d33]">
                      <UserCheck className="h-5 w-5" />
                    </div>
                    <h4 className="font-serif text-base font-bold text-[#1b2d24]">
                      New Enrollment
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-[#596a60]">
                      Register a student and watch their official institutional Roll Number generate live.
                    </p>
                  </AnimatedCard>

                  <AnimatedCard
                    index={2}
                    as="button"
                    type="button"
                    onClick={() => setActiveTab("materials")}
                    className="sp-card text-left"
                  >
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[#fde68a] bg-[#fef9ed] text-[#8f6515]">
                      <Layers className="h-5 w-5" />
                    </div>
                    <h4 className="font-serif text-base font-bold text-[#1b2d24]">
                      Curriculum & Books
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-[#596a60]">
                      Browse textbook topics and learning focus areas across Groups A through E.
                    </p>
                  </AnimatedCard>

                  <AnimatedCard
                    index={3}
                    as="button"
                    type="button"
                    onClick={() => {
                      setActiveTab("leaderboard");
                      loadLeaderboard();
                    }}
                    className="sp-card text-left"
                  >
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[#e3d9c7] bg-[#fbf9f4] text-[#c89b3c]">
                      <Trophy className="h-5 w-5" />
                    </div>
                    <h4 className="font-serif text-base font-bold text-[#1b2d24]">
                      XP Leaderboard
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-[#596a60]">
                      Celebrate consistent homework diligence across all Jaago learning cohorts.
                    </p>
                  </AnimatedCard>
                </div>
              </div>
            ) : (
              /* Personalized Student Learning Dashboard */
              <>
                {/* KPI Progress Summary */}
                <ProgressSummary
                  presentCount={presentCount}
                  totalDays={records.length}
                  homeworkCompleted={homeworkCompleted}
                  homeworkTotal={homeworkTotal}
                  totalXp={totalXp}
                  xpTransactionsCount={xpData?.transaction_count ?? null}
                  groupLabel={groupLabel}
                  classLevel={`Class ${student.student_class}`}
                />

                {/* Today's School Status Highlight (strictly from real backend data) */}
                {todayRecord && (
                  <AnimatedCard index={0} interactive={false} className="sp-card">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="text-[0.68rem] font-bold tracking-wider text-[#0f4d33] uppercase">
                          Today's School Status · {todayRecord.date} ({todayRecord.day})
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                          <StatusBadge status={todayRecord.attendance_status} type="attendance" />
                          {todayRecord.holiday_name && (
                            <span className="text-xs font-semibold text-[#8f6515]">
                              Holiday: {todayRecord.holiday_name}
                            </span>
                          )}
                          {!todayRecord.holiday_name && todayRecord.session_id && (
                            <span className="text-xs text-[#596a60]">
                              Session #{todayRecord.session_id}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs">
                        <div className="rounded-xl border border-[#e3d9c7] bg-[#faf7f2] px-3.5 py-2">
                          <span className="text-[#596a60]">Today Homework: </span>
                          <strong className="text-[#1b2d24]">
                            {todayRecord.homework_completed} / {todayRecord.homework_total}
                          </strong>
                        </div>
                        <div className="rounded-xl border border-[#bcf0da] bg-[#edfbf3] px-3.5 py-2 font-mono font-bold text-[#0f4d33]">
                          <AnimatedNumber value={todayRecord.total_xp_earned} suffix=" XP Today" />
                        </div>
                      </div>
                    </div>
                  </AnimatedCard>
                )}

                {/* 14-Day Attendance Snapshot */}
                <AnimatedCard index={1} interactive={false} className="sp-card">
                  <div className="sp-card-header">
                    <div>
                      <h3 className="sp-card-title">
                        <Calendar className="h-5 w-5 text-[#0f4d33]" />
                        Recent Attendance Activity
                      </h3>
                      <p className="sp-card-subtitle">
                        Daily classroom attendance recorded by Admin 1 across the rolling 14-day window
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveTab("attendance")}
                      className="text-xs font-bold text-[#0f4d33] hover:underline"
                    >
                      View Full Calendar →
                    </button>
                  </div>

                  <AttendanceCalendar records={records} />
                </AnimatedCard>

                {/* Recent Homework & Learning XP */}
                <AnimatedCard index={2} interactive={false} className="sp-card">
                  <div className="sp-card-header">
                    <div>
                      <h3 className="sp-card-title">
                        <FileCheck2 className="h-5 w-5 text-[#c89b3c]" />
                        Recent Homework & Learning Tasks
                      </h3>
                      <p className="sp-card-subtitle">
                        Verified student homework assignments and earned learning XP points (+10 XP per task)
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveTab("homework")}
                      className="text-xs font-bold text-[#0f4d33] hover:underline"
                    >
                      View All Homework →
                    </button>
                  </div>

                  {records.filter((r) => r.homework_total > 0).length > 0 ? (
                    <div className="space-y-3">
                      {records
                        .filter((r) => r.homework_total > 0)
                        .slice(0, 5)
                        .map((rec, idx) => (
                          <AssignmentCard
                            key={rec.date}
                            index={idx}
                            date={rec.date}
                            day={rec.day}
                            homeworkTotal={rec.homework_total}
                            homeworkCompleted={rec.homework_completed}
                            xpEarned={rec.total_xp_earned}
                            subject={`Daily Classroom Task — Class ${student.student_class}`}
                          />
                        ))}
                    </div>
                  ) : (
                    <div className="py-6 text-center text-xs text-[#596a60]">
                      No homework tasks assigned during this period. Follow classroom teacher instructions.
                    </div>
                  )}
                </AnimatedCard>
              </>
            )}
          </div>
        )}

        {/* ========================================================
            TAB 2: ATTENDANCE CALENDAR & HISTORY (when student loaded)
            ======================================================== */}
        {activeTab === "attendance" && student && (
          <StudentAttendanceHistory
            student={student}
            records={records}
            groupLabel={groupLabel}
          />
        )}

        {/* ========================================================
            TAB 3: HOMEWORK & ASSIGNMENTS
            ======================================================== */}
        {activeTab === "homework" && student && (
          <div className="space-y-6">
            <div className="sp-card">
              <div className="sp-card-header">
                <div>
                  <h3 className="sp-card-title">
                    <FileCheck2 className="h-5 w-5 text-[#c89b3c]" />
                    Homework Verification & Learning Tasks
                  </h3>
                  <p className="sp-card-subtitle">
                    Homework verified by checking volunteers for {student.name} ({student.roll_no})
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#fef9ed] px-3 py-1 text-xs font-bold text-[#8f6515] border border-[#fde68a]">
                    {homeworkCompleted} of {homeworkTotal} Completed
                  </span>
                </div>
              </div>

              {records.filter((r) => r.homework_total > 0).length > 0 ? (
                <div className="space-y-3">
                  {records
                    .filter((r) => r.homework_total > 0)
                    .map((rec, idx) => (
                      <AssignmentCard
                        key={rec.date}
                        index={idx}
                        date={rec.date}
                        day={rec.day}
                        homeworkTotal={rec.homework_total}
                        homeworkCompleted={rec.homework_completed}
                        xpEarned={rec.total_xp_earned}
                        subject={`Classroom Lesson Exercise — Class ${student.student_class}`}
                      />
                    ))}
                </div>
              ) : (
                <EmptyState
                  icon={FileCheck2}
                  title="No Homework Records In Window"
                  description="No homework submissions were logged during the last 14 days. Daily tasks are verified in person by checking faculty."
                />
              )}
            </div>
          </div>
        )}

        {/* ========================================================
            TAB 3B: STUDENT PROFILE & LEARNING XP MILESTONES
            ======================================================== */}
        {activeTab === "profile" && student && (
          <div className="space-y-6">
            <StudentProfileCard student={student} groupLabel={groupLabel} />
            <XPMilestonesCard xpData={xpData} loading={xpLoading} />
          </div>
        )}

        {/* ========================================================
            TAB 4: CURRICULUM & LEARNING MATERIALS
            ======================================================== */}
        {activeTab === "materials" && (
          <div className="space-y-6">
            <div className="sp-card">
              <div className="sp-card-header">
                <div>
                  <h3 className="sp-card-title">
                    <BookOpen className="h-5 w-5 text-[#0f4d33]" />
                    Curriculum & Learning Resources
                  </h3>
                  <p className="sp-card-subtitle">
                    Prescribed educational focus areas and textbook modules for your cohort
                  </p>
                </div>

                {student && (
                  <span className="rounded-full bg-[#edfbf3] px-3 py-1 text-xs font-bold text-[#0f4d33] border border-[#bcf0da]">
                    Assigned: {groupLabel}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {relevantResources.map((res, idx) => (
                  <LearningResourceCard
                    key={idx}
                    index={idx}
                    title={res.title}
                    subject={res.subject}
                    groupLabel={res.group}
                    description={res.description}
                    topics={res.topics}
                  />
                ))}
              </div>

              {/* General Note */}
              <div className="mt-6 rounded-xl border border-[#ded3c1] bg-[#fbf9f4] p-4 text-xs text-[#596a60]">
                <strong className="text-[#1b2d24]">Learning Note:</strong> All curriculum modules are taught using standard state textbook guidelines. Digital study packets are distributed in class by faculty coordinators.
              </div>
            </div>
          </div>
        )}

        {/* ========================================================
            TAB 5: XP LEADERBOARD
            ======================================================== */}
        {activeTab === "leaderboard" && (
          <div className="sp-card">
            <div className="sp-card-header">
              <div>
                <h3 className="sp-card-title">
                  <Trophy className="h-5 w-5 text-[#c89b3c]" />
                  Student XP Leaderboard
                </h3>
                <p className="sp-card-subtitle">
                  Recognizing diligence and verified homework completion across all cohorts
                </p>
              </div>

              <button
                type="button"
                onClick={loadLeaderboard}
                className="inline-flex items-center gap-1 rounded-lg border border-[#e3d9c7] bg-white px-2.5 py-1 text-xs font-semibold text-[#596a60] transition-colors hover:text-[#0f4d33]"
              >
                <RotateCcw className={`h-3 w-3 ${leaderboardLoading ? "animate-spin" : ""}`} /> Refresh
              </button>
            </div>

            {leaderboardLoading ? (
              <LoadingState message="Loading student rankings and XP totals…" />
            ) : leaderboard.length === 0 ? (
              <EmptyState
                icon={Award}
                title="Leaderboard Populating"
                description="Leaderboard rankings populate dynamically as students complete verified homework tasks and earn +10 XP awards."
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#e3d9c7]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#fbf9f4] text-[#596a60]">
                    <tr>
                      <th className="p-3">Rank</th>
                      <th className="p-3">Student Name</th>
                      <th className="p-3">Roll Number</th>
                      <th className="p-3">Class & Group</th>
                      <th className="p-3">School Name</th>
                      <th className="p-3 text-right">Total XP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e3d9c7]">
                    {leaderboard.map((item, idx) => (
                      <tr
                        key={item.student_id}
                        style={{ "--jg-stagger": Math.min(idx, 10) }}
                        className={`jg-row-enter hover:bg-[#fbf9f4]/60 transition-colors ${
                          student && student.roll_no === item.roll_no ? "bg-[#edfbf3]" : ""
                        }`}
                      >
                        <td className="p-3 font-bold">
                          {item.rank === 1 && <span className="text-[#c89b3c]">🥇 #1</span>}
                          {item.rank === 2 && <span className="text-[#718096]">🥈 #2</span>}
                          {item.rank === 3 && <span className="text-[#b7791f]">🥉 #3</span>}
                          {item.rank > 3 && <span className="text-[#0f4d33]">#{item.rank}</span>}
                        </td>
                        <td className="p-3 font-semibold text-[#1b2d24]">
                          {item.name}{" "}
                          {student && student.roll_no === item.roll_no && (
                            <span className="ml-1 rounded-md bg-[#0f4d33] px-1.5 py-0.5 text-[0.65rem] font-bold text-white">
                              You
                            </span>
                          )}
                        </td>
                        <td className="p-3 font-mono text-[#596a60]">{item.roll_no}</td>
                        <td className="p-3">
                          Class {item.student_class} ({formatStudentGroup(item.group, item.student_class)})
                        </td>
                        <td className="p-3 text-[#596a60]">{item.school_name || "—"}</td>
                        <td className="p-3 text-right font-bold text-[#c89b3c]">
                          {item.total_xp} XP
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-4 rounded-xl border border-[#bcf0da] bg-[#edfbf3] p-4 text-xs text-[#0f4d33]">
              <Sparkles className="mb-1 h-4 w-4" />
              <strong>Pedagogical Note:</strong> XP points reflect verified homework completion and consistent diligence. Attendance does not grant XP, and XP does not represent academic test grades.
            </div>
          </div>
        )}

        {/* ========================================================
            TAB 6: REGISTRATION & ENROLLMENT (100% Preserved)
            ======================================================== */}
        {activeTab === "register" && (
          <div className="sp-card">
            <div className="sp-card-header">
              <div>
                <h3 className="sp-card-title">
                  <UserCheck className="h-5 w-5 text-[#0f4d33]" />
                  Student Enrollment & Registration
                </h3>
                <p className="sp-card-subtitle">
                  Register a new learner into the Jaago classroom operations system
                </p>
              </div>
            </div>

            {error && (
              <div className="jg-feedback-in my-4 rounded-xl border border-[#f8b4b4] bg-[#fdf2f2] p-4 text-xs font-semibold text-[#9b1c1c]">
                {error}
              </div>
            )}

            {success ? (
              success.status === "PENDING_REVIEW" ? (
                /* Pending Review Alert */
                <div className="my-6 rounded-2xl border border-[#fde68a] bg-[#fef9ed] p-6 text-center text-xs">
                  <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fef9c3] text-[#854d0e]">
                    <Clock className="h-8 w-8" />
                  </div>
                  <h3 className="font-serif text-lg font-bold text-[#854d0e]">
                    Registration Pending Administrative Review
                  </h3>
                  <p className="mt-1 text-sm font-semibold text-[#713f12]">
                    Your registration has been received and is pending administrative verification.
                  </p>
                  <div className="my-4 space-y-1 text-sm text-[#596a60]">
                    <p>
                      Full Name: <strong className="text-[#1b2d24]">{success.name}</strong>
                    </p>
                    <p>
                      School: <strong className="text-[#1b2d24]">{success.school_name}</strong>
                    </p>
                    <p>
                      Class: <strong className="text-[#1b2d24]">{success.student_class}</strong>
                    </p>
                  </div>
                  <p className="text-xs text-[#596a60]">
                    An administrator will review this submission before issuing an official roll number.
                  </p>
                  <div className="mt-6 flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSuccess(null)}
                      className="sp-btn-primary text-xs"
                    >
                      Register Another Student
                    </button>
                  </div>
                </div>
              ) : (
                /* Registration Successful */
                <div className="my-6 rounded-2xl border border-[#bcf0da] bg-[#edfbf3] p-6 text-center text-xs">
                  <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0f4d33] text-white">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>
                  <h3 className="font-serif text-xl font-bold text-[#0f4d33]">
                    Student Enrolled Successfully!
                  </h3>
                  <div className="my-3 space-y-1 text-sm text-[#596a60]">
                    <p>
                      Full Name: <strong className="text-[#1b2d24]">{success.name}</strong>
                    </p>
                    <p>
                      School: <strong className="text-[#1b2d24]">{success.school_name}</strong>
                    </p>
                    <p>
                      Class: <strong className="text-[#1b2d24]">{success.student_class}</strong>
                    </p>
                    {(success.group || success.student_class) && (
                      <p>
                        Assigned Cohort:{" "}
                        <strong className="text-[#0f4d33]">
                          {formatStudentGroup(success.group, success.student_class)}
                        </strong>
                      </p>
                    )}
                  </div>

                  <div className="my-5">
                    <AnimatedCharacterSequence
                      value={success.roll_no}
                      label="Official Student Roll Number"
                      durationMs={6000}
                      variant="gold"
                      actions={
                        <button
                          type="button"
                          onClick={copyRollNumber}
                          className="rounded-lg border border-[#e3d9c7] bg-white p-2 text-[#0f4d33] shadow-2xs transition-all duration-200 hover:bg-[#edfbf3] active:scale-95"
                          title="Copy Roll Number"
                          aria-label="Copy Roll Number"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                      }
                    />
                    {copiedRoll && (
                      <span className="mt-2 block text-center text-xs font-bold text-[#0f4d33]">
                        Roll number copied to clipboard!
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#596a60]">
                    Please save this roll number. It is permanently assigned for daily attendance, teacher progress tracking, and XP awards.
                  </p>

                  <div className="mt-6 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSuccess(null)}
                      className="sp-btn-primary text-xs"
                    >
                      Register Another Student
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSuccess(null);
                        if (success.roll_no) {
                          fetchStudentRecords(success.roll_no);
                          setActiveTab("dashboard");
                        }
                      }}
                      className="sp-btn-secondary text-xs"
                    >
                      Open Student Dashboard →
                    </button>
                  </div>
                </div>
              )
            ) : (
              /* Registration Form */
              <form onSubmit={handleSubmit} className="space-y-4 text-left">
                <div className="form-group">
                  <label htmlFor="student-name" className="text-xs font-bold text-[#1b2d24]">
                    Student Full Name
                  </label>
                  <input
                    id="student-name"
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="e.g. Priyanshu Mohanty"
                    className="jaago-input jg-input-animated"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="school-name" className="text-xs font-bold text-[#1b2d24]">
                    School / Institution Name
                  </label>
                  <input
                    id="school-name"
                    type="text"
                    name="school_name"
                    value={formData.school_name}
                    onChange={handleChange}
                    placeholder="e.g. Saraswati Shishu Mandir"
                    className="jaago-input jg-input-animated"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="student-class" className="text-xs font-bold text-[#1b2d24]">
                    Class Level
                  </label>
                  <select
                    id="student-class"
                    name="student_class"
                    value={formData.student_class}
                    onChange={handleChange}
                    className="jaago-input jg-input-animated"
                    required
                  >
                    <option value="">-- Choose Class --</option>
                    {CLASS_GROUPS.map((group) => (
                      <optgroup key={group.groupLabel} label={group.groupLabel}>
                        {group.options.map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-3 rounded-xl border border-[#ded3c1] bg-[#fbf9f4] p-4 text-xs text-[#596a60]">
                  <GraduationCap className="h-6 w-6 flex-shrink-0 text-[#c89b3c]" />
                  <div>
                    <strong className="text-[#1b2d24]">Automated Roll Number Generation:</strong>
                    <span className="mt-0.5 block">
                      A unique institutional roll number (e.g. JAA0501) will be generated and issued upon submission.
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="sp-btn-primary w-full py-3 text-sm font-bold shadow-md"
                  disabled={loading}
                >
                  {loading ? "Registering Student…" : "Complete Student Enrollment"}
                </button>
              </form>
            )}
          </div>
        )}
        </PageTransition>
      </main>
    </div>
  );
}
