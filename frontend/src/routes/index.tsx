import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type CSSProperties } from "react";
import "../student/animations.css";
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  GraduationCap,
  HeartHandshake,
  Linkedin,
  Menu,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";

type PortalLink = { label: string; to: string };

type Developer = {
  name: string;
  role: string;
  bio: string;
  linkedin: string;
  initials: string;
  badge: string;
};

const developers: Developer[] = [
  {
    name: "Dibyaranjan Sahu",
    role: "Backend Architect & API Developer",
    badge: "Django & REST Framework",
    bio: "Passionate about creating scalable architectures that deliver meaningful social impact. Built the high-performance Django REST engine, JWT role security, and real-time operations API powering the Jaago platform.",
    linkedin:
      "https://www.linkedin.com/in/dibyaranjan-sahu-843534339?utm_source=share_via&utm_content=profile&utm_medium=member_android",
    initials: "DS",
  },
  {
    name: "Hitesh Kumar Satpathy",
    role: "Frontend Engineer & UI Architect",
    badge: "React & TanStack",
    bio: "Dedicated to designing accessible, high-performance web experiences. Crafted the interactive frontend flows, dynamic student workflows, and responsive component library across the portal.",
    linkedin:
      "https://www.linkedin.com/in/hitesh-kumar-satpathy-46922a35b?utm_source=share_via&utm_content=profile&utm_medium=member_android",
    initials: "HS",
  },
  {
    name: "Omm Prasad Sahoo",
    role: "Deployment Engineer & Systems",
    badge: "Cloud & DevOps",
    bio: "Focused on bridging robust software with reliable, production-ready cloud deployment. Ensured seamless performance, continuous integration, and secure portal infrastructure for learners and teachers.",
    linkedin:
      "https://www.linkedin.com/in/omm-prasad-sahoo-934a45336?utm_source=share_via&utm_content=profile&utm_medium=member_android",
    initials: "OS",
  },
];

type RoleTheme = "amber" | "violet" | "emerald" | "blue";

type PortalChoice = {
  id: string;
  title: string;
  description: string;
  action: string;
  shortAction?: string;
  to: string;
  secondaryAction?: {
    label: string;
    shortLabel?: string;
    to: string;
  };
  icon: typeof GraduationCap;
  theme: RoleTheme;
  highlights: string[];
  links: PortalLink[];
};

const themeStyles: Record<
  RoleTheme,
  {
    border: string;
    borderHover: string;
    topBar: string;
    iconWrap: string;
    checkColor: string;
    primaryBtn: string;
    secondaryBtn?: string;
    linkColor: string;
  }
> = {
  amber: {
    border: "border-slate-200/90",
    borderHover: "hover:border-amber-400",
    topBar: "bg-amber-600",
    iconWrap: "bg-amber-50 text-amber-700 border border-amber-200/80",
    checkColor: "text-amber-600",
    primaryBtn:
      "bg-amber-600 hover:bg-amber-700 text-white shadow-xs focus-visible:ring-amber-500",
    linkColor: "text-slate-500 hover:text-amber-800",
  },
  violet: {
    border: "border-slate-200/90",
    borderHover: "hover:border-purple-400",
    topBar: "bg-purple-600",
    iconWrap: "bg-purple-50 text-purple-700 border border-purple-200/80",
    checkColor: "text-purple-600",
    primaryBtn:
      "bg-purple-700 hover:bg-purple-800 text-white shadow-xs focus-visible:ring-purple-500",
    linkColor: "text-slate-500 hover:text-purple-800",
  },
  emerald: {
    border: "border-slate-200/90",
    borderHover: "hover:border-emerald-400",
    topBar: "bg-[#0F4D33]",
    iconWrap: "bg-emerald-50 text-[#0F4D33] border border-emerald-200/80",
    checkColor: "text-emerald-700",
    primaryBtn:
      "bg-[#0F4D33] hover:bg-[#0a3825] text-white shadow-xs focus-visible:ring-emerald-500",
    linkColor: "text-slate-500 hover:text-[#0F4D33]",
  },
  blue: {
    border: "border-slate-200/90",
    borderHover: "hover:border-blue-400",
    topBar: "bg-blue-600",
    iconWrap: "bg-blue-50 text-blue-700 border border-blue-200/80",
    checkColor: "text-blue-600",
    primaryBtn:
      "bg-blue-600 hover:bg-blue-700 text-white shadow-xs focus-visible:ring-blue-500",
    secondaryBtn:
      "border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 hover:border-blue-300 shadow-xs focus-visible:ring-blue-500",
    linkColor: "text-slate-500 hover:text-blue-800",
  },
};

const portalChoices: PortalChoice[] = [
  {
    id: "admin1",
    title: "Admin 1",
    description: "Manage attendance and daily class operations.",
    highlights: [
      "10-Minute Attendance",
      "Volunteer Presence",
    ],
    action: "Sign In as Admin 1",
    to: "/admin1/signin",
    icon: ClipboardList,
    theme: "amber",
    links: [{ label: "Forgot password?", to: "/admin1/forgot-password" }],
  },
  {
    id: "admin2",
    title: "Admin 2",
    description: "Manage school operations and volunteers.",
    highlights: [
      "Calendar & Holidays",
      "Volunteer Allocation",
    ],
    action: "Sign In as Admin 2",
    to: "/admin2/signin",
    icon: ShieldCheck,
    theme: "violet",
    links: [{ label: "Forgot password?", to: "/admin2/forgot-password" }],
  },
  {
    id: "student",
    title: "Student",
    description: "Register and track your learning progress.",
    highlights: [
      "Verified Registration",
      "Attendance & XP",
    ],
    action: "Register Student",
    to: "/student/signup",
    icon: GraduationCap,
    theme: "emerald",
    links: [{ label: "Learner Registration Info", to: "/student/signup" }],
  },
  {
    id: "volunteer",
    title: "Volunteer",
    description: "Teach students and support classroom activities.",
    highlights: [
      "Teaching & Homework",
      "Substitute Duties",
    ],
    action: "Volunteer Sign In",
    shortAction: "Sign In",
    to: "/teacher/signin",
    secondaryAction: {
      label: "Join as Volunteer",
      shortLabel: "Join",
      to: "/teacher/signup",
    },
    icon: Users,
    theme: "blue",
    links: [{ label: "Forgot password?", to: "/teacher/forgot-password" }],
  },
];

export const Route = createFileRoute("/")(  {
  head: () => ({
    meta: [
      { title: "Jaago Teaching Portal — Empowering Education" },
      {
        name: "description",
        content:
          "Jaago Teaching Portal: a unified digital platform connecting students, volunteers, and administrators for transformative grassroots learning.",
      },
      { property: "og:title", content: "Jaago Teaching Portal" },
      {
        property: "og:description",
        content:
          "Jaago Teaching Portal — Empowering grassroots education through community mentorship.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeDev, setActiveDev] = useState<number | null>(null);
  const [hoveredDev, setHoveredDev] = useState<number | null>(null);

  return (
    <div className="portal-home jaago-page flex min-h-screen flex-col">
      {/* Ambient background motifs */}
      <img
        className="jaago-ornament jaago-ornament-gold"
        src="/jaago-bg-gold-motif.png"
        alt=""
        aria-hidden="true"
      />
      <img
        className="jaago-ornament jaago-ornament-violet"
        src="/jaago-bg-violet-motif.png"
        alt=""
        aria-hidden="true"
      />

      {/* Navigation Header */}
      <header className="sticky top-0 z-30 border-b border-[oklch(0.89_0.022_85)] bg-[oklch(0.99_0.008_88_/_0.92)] shadow-xs backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:h-20 sm:px-6 lg:px-8">
          <a
            href="#top"
            className="flex items-center gap-3 no-underline transition-opacity hover:opacity-90 sm:gap-3.5"
            aria-label="Jaago Teaching Portal home"
          >
            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-[oklch(0.74_0.14_78_/_0.4)] bg-white p-0.5 shadow-sm sm:h-12 sm:w-12 sm:p-1">
              <img
                src="/jaago-attendance-logo.jpeg"
                alt="Jaago Emblem"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="font-serif text-lg font-bold tracking-tight text-[oklch(0.22_0.04_150)] sm:text-xl">
                  JAAGO
                </span>
                <span className="rounded-full bg-[oklch(0.94_0.05_82)] px-2 py-0.5 text-[0.6rem] font-bold tracking-wider text-[oklch(0.35_0.08_75)] uppercase sm:px-2.5 sm:text-[0.68rem]">
                  Portal
                </span>
              </div>
              <p className="hidden text-xs font-medium text-[oklch(0.48_0.03_130)] sm:block">
                Teaching & Learning Management
              </p>
            </div>
          </a>

          <nav className="hidden items-center gap-8 md:flex" aria-label="Main navigation">
            <a
              href="#top"
              className="text-sm font-semibold text-[oklch(0.25_0.04_150)] transition-colors hover:text-[oklch(0.38_0.11_155)]"
            >
              Home
            </a>
            <a
              href="#about"
              className="text-sm font-semibold text-[oklch(0.25_0.04_150)] transition-colors hover:text-[oklch(0.38_0.11_155)]"
            >
              About Us
            </a>
            <a
              href="#developers"
              className="text-sm font-semibold text-[oklch(0.25_0.04_150)] transition-colors hover:text-[oklch(0.38_0.11_155)]"
            >
              Developers
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/teacher/signin"
              className="hidden text-sm font-semibold text-[oklch(0.38_0.11_155)] transition-colors hover:text-[oklch(0.24_0.06_150)] sm:inline-block"
            >
              Volunteer Sign In
            </Link>
            <Link
              to="/student/signup"
              className="jaago-btn-primary rounded-xl px-3 py-1.5 text-xs shadow-sm sm:px-4 sm:py-2 sm:text-sm"
            >
              Register Student <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </Link>

            {/* Mobile menu button */}
            <button
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[oklch(0.89_0.022_85)] bg-white text-[oklch(0.25_0.04_150)] transition-colors hover:bg-[oklch(0.96_0.015_88)] md:hidden"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[oklch(0.89_0.022_85)] bg-white/98 px-4 py-4 backdrop-blur-md md:hidden">
            <nav className="flex flex-col gap-3" aria-label="Mobile navigation">
              <a
                href="#top"
                className="rounded-lg px-3 py-2 text-sm font-semibold text-[oklch(0.25_0.04_150)] transition-colors hover:bg-[oklch(0.96_0.015_88)]"
                onClick={() => setMobileMenuOpen(false)}
              >
                Home
              </a>
              <a
                href="#about"
                className="rounded-lg px-3 py-2 text-sm font-semibold text-[oklch(0.25_0.04_150)] transition-colors hover:bg-[oklch(0.96_0.015_88)]"
                onClick={() => setMobileMenuOpen(false)}
              >
                About Us
              </a>
              <a
                href="#developers"
                className="rounded-lg px-3 py-2 text-sm font-semibold text-[oklch(0.25_0.04_150)] transition-colors hover:bg-[oklch(0.96_0.015_88)]"
                onClick={() => setMobileMenuOpen(false)}
              >
                Developers
              </a>
              <div className="mt-1 border-t border-[oklch(0.92_0.015_88)] pt-3">
                <Link
                  to="/teacher/signin"
                  className="block rounded-lg px-3 py-2 text-sm font-semibold text-[oklch(0.38_0.11_155)] transition-colors hover:bg-[oklch(0.96_0.015_88)]"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Volunteer Sign In
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main id="top" className="relative z-10 flex-1 jg-page-enter">
        {/* ═══════════════════════════════════════════════════
            PHASE 1: DIRECT ROLE ACCESS PORTALS (NO HERO SECTION)
            Immediately presents the 4 user access cards on 1st screen
            ═══════════════════════════════════════════════════ */}
        <section
          id="roles"
          className="relative scroll-mt-20 overflow-hidden px-4 pt-5 pb-10 sm:px-6 sm:pt-7 sm:pb-12 lg:px-8 lg:pt-8 lg:pb-14"
          aria-label="Jaago Role Access Portals"
        >
          {/* Subtle Ambient Forest-Green & Gold Background Lighting */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden select-none" aria-hidden="true">
            <div
              className="jg-orb -top-24 left-1/4 h-72 w-72 sm:h-96 sm:w-96"
              style={{
                background: "radial-gradient(circle, rgba(15, 77, 51, 0.09) 0%, transparent 70%)",
                animation: "jgFloatOrbSlow 18s ease-in-out infinite",
              }}
            />
            <div
              className="jg-orb -top-16 right-1/5 h-64 w-64 sm:h-80 sm:w-80"
              style={{
                background: "radial-gradient(circle, rgba(200, 155, 60, 0.11) 0%, transparent 72%)",
                animation: "jgFloatOrbReverse 21s ease-in-out infinite",
              }}
            />
            <span
              className="jg-particle hidden sm:block h-2 w-2"
              style={{ top: "14%", left: "16%", "--jg-dur": "7s", "--jg-delay": "0.2s" } as CSSProperties}
            />
            <span
              className="jg-particle hidden sm:block h-2.5 w-2.5"
              style={{ top: "22%", right: "18%", "--jg-dur": "8.5s", "--jg-delay": "1s" } as CSSProperties}
            />
            <BookOpen
              className="jg-edu-symbol hidden lg:block h-12 w-12"
              style={{ top: "10%", left: "7%", "--jg-dur": "16s", "--jg-delay": "0s" } as CSSProperties}
            />
            <GraduationCap
              className="jg-edu-symbol hidden lg:block h-14 w-14"
              style={{ top: "12%", right: "7%", "--jg-dur": "19s", "--jg-delay": "1.2s" } as CSSProperties}
            />
          </div>

          <div className="relative z-10 mx-auto max-w-7xl">
            {/* Polished Jaago Portal Introduction Header */}
            <div className="jg-fade-up mb-6 text-center sm:mb-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#C89B3C]/40 bg-gradient-to-r from-[#FAF7F2] via-white to-[#FEF9ED] px-4 py-1.5 text-xs font-bold tracking-wide text-[#0F4D33] shadow-xs backdrop-blur-md">
                <Sparkles className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
                <span>JAAGO TEACHING PORTAL</span>
                <span className="h-1 w-1 rounded-full bg-[#C89B3C]" aria-hidden="true" />
                <span className="font-semibold text-[#8F6515]">Grassroots Education</span>
              </div>
              <h1 className="jg-heading-gradient mt-3 font-serif text-3xl font-bold tracking-tight sm:text-4xl lg:text-[2.65rem] lg:leading-[1.15]">
                Choose Your Workspace
              </h1>
              <div
                className="mx-auto mt-2.5 h-1 w-20 rounded-full bg-gradient-to-r from-[#0F4D33] via-[#C89B3C] to-[#0F4D33] opacity-85"
                aria-hidden="true"
              />
              <p className="mx-auto mt-2.5 max-w-xl text-xs sm:text-sm text-[oklch(0.45_0.03_130)]">
                Direct role access for administrators, volunteer educators, and grassroots learners.
              </p>
            </div>

            {/* Four Main Access Cards Grid */}
            <div
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4 xl:gap-5 items-stretch"
              aria-label="Portal access choices"
            >
              {portalChoices.map((choice, idx) => {
                const Icon = choice.icon;
                const style = themeStyles[choice.theme];

                return (
                  <article
                    key={choice.id}
                    style={{ "--jg-stagger": idx + 1 } as CSSProperties}
                    className={`jg-card-enter group relative flex flex-col justify-between overflow-hidden rounded-2xl border ${style.border} ${style.borderHover} bg-white/80 p-5 sm:p-5.5 lg:p-5 xl:p-6 shadow-xs backdrop-blur-[3px] transition-all duration-300 ease-out hover:-translate-y-1.5 hover:shadow-xl active:scale-[0.99]`}
                  >
                    {/* Top Accent Strip */}
                    <div
                      className={`absolute top-0 right-0 left-0 h-[3px] transition-all duration-300 group-hover:h-1 ${style.topBar}`}
                    />

                    {/* Top Content Block */}
                    <div className="flex flex-col">
                      {/* Icon */}
                      <div className="flex items-center justify-between">
                        <div
                          className={`flex h-11 w-11 items-center justify-center rounded-xl transition-all duration-300 group-hover:scale-110 group-hover:-rotate-3 group-hover:shadow-xs ${style.iconWrap}`}
                        >
                          <Icon className="h-5 w-5" strokeWidth={2} />
                        </div>
                      </div>

                      {/* Title — Dark Black */}
                      <div className="mt-4">
                        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-950 font-sans transition-colors duration-200 group-hover:text-[#0F4D33]">
                          {choice.title}
                        </h2>
                      </div>

                      {/* Description with Uniform Minimum Height */}
                      <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed min-h-[38px]">
                        {choice.description}
                      </p>

                      {/* Highlights List with Uniform Minimum Height */}
                      <ul className="mt-3.5 space-y-2 border-t border-slate-100 pt-3 text-xs sm:text-sm min-h-[56px]">
                        {choice.highlights.map((item) => (
                          <li key={item} className="flex items-center gap-2 transition-transform duration-200 group-hover:translate-x-0.5">
                            <CheckCircle2
                              className={`h-4 w-4 shrink-0 ${style.checkColor}`}
                              strokeWidth={2.2}
                            />
                            <span className="font-medium text-slate-700">{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Bottom Action Area: Uniformly Aligned Across All 4 Cards */}
                    <div className="mt-5 border-t border-slate-100 pt-4 flex flex-col justify-end">
                      {/* Button Row: Height Exactly 40px Across Every Card */}
                      {choice.secondaryAction ? (
                        <div className="grid grid-cols-2 gap-2 h-10">
                          <Link
                            to={choice.to}
                            className={`flex w-full items-center justify-center gap-1 whitespace-nowrap rounded-xl px-2 py-2 text-xs font-semibold transition-all duration-200 active:scale-98 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${style.primaryBtn}`}
                          >
                            <span className="hidden 2xl:inline">{choice.action}</span>
                            <span className="2xl:hidden">{choice.shortAction || choice.action}</span>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
                          </Link>
                          <Link
                            to={choice.secondaryAction.to}
                            className={`flex w-full items-center justify-center gap-1 whitespace-nowrap rounded-xl px-2 py-2 text-xs font-semibold transition-all duration-200 active:scale-98 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${style.secondaryBtn}`}
                          >
                            <span className="hidden 2xl:inline">{choice.secondaryAction.label}</span>
                            <span className="2xl:hidden">
                              {choice.secondaryAction.shortLabel || choice.secondaryAction.label}
                            </span>
                          </Link>
                        </div>
                      ) : (
                        <div className="h-10 flex">
                          <Link
                            to={choice.to}
                            className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-all duration-200 active:scale-98 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${style.primaryBtn}`}
                          >
                            <span>{choice.action}</span>
                            <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
                          </Link>
                        </div>
                      )}

                      {/* Secondary Links: Height Exactly 20px Across Every Card */}
                      <div className="mt-2.5 flex items-center justify-center gap-3 text-xs h-5">
                        {choice.links.map((link) => (
                          <Link
                            key={link.label}
                            to={link.to}
                            className={`font-medium underline-offset-2 transition-colors hover:underline ${style.linkColor}`}
                          >
                            {link.label}
                          </Link>
                        ))}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Below-the-fold mission cue */}
            <div className="mt-6 text-center sm:mt-7">
              <a
                href="#about"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[oklch(0.48_0.03_130)] transition-colors hover:text-[#0F4D33]"
              >
                <span>Learn more about Jaago mission & developers</span>
                <ChevronDown className="h-3.5 w-3.5 transition-transform duration-300" />
              </a>
            </div>
          </div>
        </section>

        {/* Section divider */}
        <div className="jaago-section-divider" />

        {/* ═══════════════════════════════════════════════════
            ABOUT US SECTION
            ═══════════════════════════════════════════════════ */}
        <section
          id="about"
          className="portal-about scroll-mt-24 py-14 sm:py-20 lg:py-24"
          aria-labelledby="about-heading"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="jaago-section-animate jaago-about-card relative overflow-hidden rounded-3xl border border-[oklch(0.89_0.022_85)] bg-white/82 p-6 shadow-md backdrop-blur-[4px] sm:p-10 lg:p-12">
              {/* Top Accent Gradient Bar */}
              <div className="absolute top-0 right-0 left-0 h-1.5 bg-gradient-to-r from-[#0F4D33] via-[#C89B3C] to-[#0F4D33]" />

              <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
                {/* Emblem / Visual Identity Column */}
                <div className="flex flex-col items-center text-center lg:col-span-4">
                  <div className="jaago-emblem-float relative flex aspect-square w-40 items-center justify-center rounded-3xl border-2 border-[oklch(0.74_0.14_78_/_0.3)] bg-gradient-to-br from-[#fdfbf7] via-white to-[#f7f2ea] p-6 shadow-md sm:w-48 lg:w-52">
                    <img
                      src="/jaago-attendance-logo.jpeg"
                      alt="Jaago Emblem"
                      className="h-full w-full object-contain drop-shadow-xs"
                    />
                  </div>

                  {/* Institutional Badge */}
                  <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[oklch(0.74_0.14_78_/_0.4)] bg-[oklch(0.96_0.04_85)] px-3.5 py-1 text-xs font-bold tracking-wider text-[#8F6515] uppercase">
                    JAAGO
                  </div>
                </div>

                {/* About Content & Educational Purpose */}
                <div className="lg:col-span-8">
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#bcf0da] bg-[#edfbf3] px-3.5 py-1 text-xs font-bold text-[#0F4D33]">
                    <HeartHandshake className="h-3.5 w-3.5 text-[#0F4D33]" /> Our Mission & Purpose
                  </div>
                  <h2
                    id="about-heading"
                    className="mt-3.5 font-serif text-2xl font-bold tracking-tight text-[#0F4D33] sm:text-3xl lg:text-4xl"
                  >
                    Bridging Opportunity Through Education
                  </h2>
                  <p className="mt-4 text-sm leading-relaxed text-[oklch(0.42_0.03_130)] sm:text-base">
                    <strong>Jaago</strong> is a community-driven initiative dedicated to making quality education
                    accessible for every young learner, regardless of socio-economic background. By connecting
                    dedicated volunteer mentors with eager students, Jaago creates an encouraging classroom
                    environment rooted in care, consistency, and academic empowerment.
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-[oklch(0.42_0.03_130)] sm:text-base">
                    From classroom lessons and interactive homework checking to timed attendance monitoring
                    and student XP milestones, the <strong>Jaago Teaching Portal</strong> provides the digital
                    backbone that keeps educators, students, and coordinators aligned every single school day.
                  </p>

                  {/* 3 Strategic Operational Pillars */}
                  <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="group rounded-2xl border border-[oklch(0.89_0.022_85)] bg-[#fdfbf7]/84 p-4.5 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:border-[#0F4D33]/40 hover:bg-white/92 hover:shadow-md">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#edfbf3] text-[#0F4D33] transition-colors group-hover:bg-[#0F4D33] group-hover:text-white">
                        <BookOpen className="h-5 w-5" />
                      </div>
                      <div className="mt-3 text-sm font-bold text-[#0F4D33]">
                        Daily Mentorship
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[oklch(0.48_0.03_130)]">
                        Volunteer-led teaching and structured lesson guidance from kindergarten through Class 10.
                      </p>
                    </div>

                    <div className="group rounded-2xl border border-[oklch(0.89_0.022_85)] bg-[#fdfbf7]/84 p-4.5 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:border-[#C89B3C]/50 hover:bg-white/92 hover:shadow-md">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fef9ed] text-[#8F6515] transition-colors group-hover:bg-[#C89B3C] group-hover:text-white">
                        <Award className="h-5 w-5" />
                      </div>
                      <div className="mt-3 text-sm font-bold text-[#8F6515]">
                        Continuous Growth
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[oklch(0.48_0.03_130)]">
                        Daily homework checking and gamified XP rewards that celebrate persistence and effort.
                      </p>
                    </div>

                    <div className="group rounded-2xl border border-[oklch(0.89_0.022_85)] bg-[#fdfbf7]/84 p-4.5 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:border-[#0F4D33]/40 hover:bg-white/92 hover:shadow-md">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#edfbf3] text-[#0F4D33] transition-colors group-hover:bg-[#0F4D33] group-hover:text-white">
                        <ShieldCheck className="h-5 w-5" />
                      </div>
                      <div className="mt-3 text-sm font-bold text-[#0F4D33]">
                        Accountability
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[oklch(0.48_0.03_130)]">
                        Timed attendance sessions, substitution rosters, and transparent operations tracking.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section divider */}
        <div className="jaago-section-divider" />

        {/* ═══════════════════════════════════════════════════
            MEET OUR DEVELOPERS SECTION
            ═══════════════════════════════════════════════════ */}
        <section
          id="developers"
          className="portal-developers relative scroll-mt-24 border-y border-[#E2D8C6] bg-[#FAF7F2]/45 py-16 sm:py-20 lg:py-28 overflow-hidden"
          aria-labelledby="developers-heading"
        >
          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="jaago-section-animate text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0F4D33]/20 bg-[#0F4D33]/8 px-3 py-1 text-xs font-bold tracking-widest text-[#0F4D33] uppercase">
                <Sparkles className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
                The Engineering Team
              </span>
              <h2
                id="developers-heading"
                className="mt-3 font-serif text-3xl font-bold tracking-tight text-[#0F4D33] sm:text-4xl lg:text-5xl"
              >
                Meet Our Developers
              </h2>
              <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-[#4A5D52] sm:text-base">
                The core developers dedicated to building, refining, and maintaining the Jaago Teaching Portal.
              </p>
            </div>

            {/* Profile Cards Grid with clearance for top-right overlapping avatars */}
            <div className="mt-12 sm:mt-16 pt-6 grid grid-cols-1 gap-8 md:grid-cols-3 items-start">
              {developers.map((dev, index) => {
                const isExpanded = activeDev === index || hoveredDev === index;

                return (
                  <article
                    key={dev.name}
                    tabIndex={0}
                    role="button"
                    aria-expanded={isExpanded}
                    onMouseEnter={() => setHoveredDev(index)}
                    onMouseLeave={() => setHoveredDev(null)}
                    onClick={() => setActiveDev(activeDev === index ? null : index)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setActiveDev(activeDev === index ? null : index);
                      }
                    }}
                    className={`group relative flex flex-col justify-between rounded-2xl border bg-[#FDFBF7]/84 p-6 sm:p-7 shadow-xs backdrop-blur-[3px] cursor-pointer transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-[#0F4D33]/40 ${
                      isExpanded
                        ? "border-[#0F4D33]/50 shadow-lg ring-1 ring-[#0F4D33]/20 bg-white/90"
                        : "border-[#E2D8C6] hover:border-[#0F4D33]/30"
                    }`}
                  >
                    {/* Circular developer profile photo/avatar overlapping top-right corner */}
                    <div
                      className="absolute -top-5 -right-3 sm:-top-6 sm:-right-4 flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-[#0F4D33] via-[#145A38] to-[#0A331E] shadow-md ring-1 ring-[#0F4D33]/20 transition-transform duration-300 group-hover:scale-105 group-hover:shadow-lg z-20"
                      aria-hidden="true"
                    >
                      {/* Inner gold accent ring */}
                      <div className="absolute inset-1 rounded-full border border-[#C89B3C]/40 pointer-events-none" />
                      <span className="relative font-serif text-lg sm:text-2xl font-black tracking-wider text-[#F8EED9] drop-shadow-xs">
                        {dev.initials}
                      </span>
                    </div>

                    <div>
                      {/* Left: Prominent Developer Initials */}
                      <div className="font-serif text-4xl sm:text-5xl font-black tracking-tight text-[#0F4D33]/20 transition-colors duration-300 group-hover:text-[#0F4D33]/35 select-none pr-14 sm:pr-16">
                        {dev.initials}
                      </div>

                      {/* Developer Name below Initials */}
                      <div className="mt-2 pr-12">
                        <h3
                          className={`font-serif text-xl sm:text-2xl font-bold tracking-tight transition-colors duration-300 ${
                            isExpanded ? "text-[#0F4D33]" : "text-[#1C2C22] group-hover:text-[#0F4D33]"
                          }`}
                        >
                          {dev.name}
                        </h3>
                        <p className="mt-1 text-xs sm:text-sm font-semibold tracking-wide text-[#0F4D33]/90">
                          {dev.role}
                        </p>
                      </div>

                      {/* Interaction Indicator Bar */}
                      <div className="mt-5 flex items-center justify-between border-t border-[#E8DEC9]/80 pt-3">
                        <span className="text-[0.72rem] font-semibold tracking-wider text-[#6A7D72] uppercase transition-colors duration-300 group-hover:text-[#0F4D33]">
                          {isExpanded ? "Hide Details" : "View Profile"}
                        </span>
                        <div
                          className={`flex h-7 w-7 items-center justify-center rounded-full border border-[#D8CEBA] bg-white text-[#0F4D33] shadow-2xs transition-all duration-300 group-hover:border-[#0F4D33] group-hover:bg-[#0F4D33] group-hover:text-white ${
                            isExpanded ? "rotate-90 bg-[#0F4D33] text-white border-[#0F4D33]" : "group-hover:translate-x-0.5"
                          }`}
                        >
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </div>
                      </div>

                      {/* Expandable Details Container */}
                      <div
                        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                          isExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                        }`}
                      >
                        <div className="overflow-hidden">
                          <div className="pt-3 border-t border-[#E8DEC9]/60">
                            {/* Tech Badge */}
                            <div className="mb-2.5">
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D5CABB] bg-[#F7F4EC] px-3 py-1 text-xs font-semibold text-[#3D5245] shadow-2xs">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#C89B3C]" />
                                {dev.badge}
                              </span>
                            </div>

                            {/* Bio */}
                            <p className="text-xs sm:text-[0.82rem] leading-relaxed text-[#4A5D52]">
                              {dev.bio}
                            </p>

                            {/* LinkedIn Action */}
                            <div className="mt-4">
                              <a
                                href={dev.linkedin}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                aria-label={`Connect with ${dev.name} on LinkedIn`}
                                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#0F4D33]/25 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F4D33] shadow-xs transition-all duration-200 hover:border-[#0F4D33] hover:bg-[#0F4D33] hover:text-white active:scale-98"
                              >
                                <Linkedin className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Connect on LinkedIn</span>
                              </a>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* ═══════════════════════════════════════════════════
          INSTITUTIONAL FOOTER
          ═══════════════════════════════════════════════════ */}
      <footer className="relative z-10 border-t border-[oklch(0.89_0.022_85)] bg-white/88 py-10 text-[oklch(0.48_0.03_130)] sm:py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 md:grid-cols-4">
            {/* Col 1: Brand Info */}
            <div className="sm:col-span-2">
              <div className="flex items-center gap-3">
                <img
                  src="/jaago-attendance-logo.jpeg"
                  alt="Jaago"
                  className="h-10 w-10 rounded-lg border border-[oklch(0.89_0.022_85)] p-0.5"
                />
                <div>
                  <h4 className="font-serif text-base font-bold text-[#0F4D33] sm:text-lg">
                    JAAGO TEACHING PORTAL
                  </h4>
                  <p className="text-xs text-[oklch(0.48_0.03_130)]">
                    Empowering learners, one classroom at a time.
                  </p>
                </div>
              </div>
              <p className="mt-4 max-w-md text-xs leading-relaxed text-[oklch(0.48_0.03_130)]">
                A non-profit educational operations platform designed to organize, track, and
                celebrate grassroots educational impact through structured volunteer mentoring.
              </p>
            </div>

            {/* Col 2: Fast Portals */}
            <div>
              <h5 className="font-serif text-xs font-bold tracking-wider text-[#0F4D33] uppercase">
                Portals
              </h5>
              <ul className="mt-3 space-y-2 text-xs">
                <li>
                  <Link to="/student/signup" className="transition-colors hover:text-[oklch(0.38_0.11_155)]">
                    Student Registration
                  </Link>
                </li>
                <li>
                  <Link to="/teacher/signup" className="transition-colors hover:text-[oklch(0.38_0.11_155)]">
                    Volunteer Join
                  </Link>
                </li>
                <li>
                  <Link to="/teacher/signin" className="transition-colors hover:text-[oklch(0.38_0.11_155)]">
                    Volunteer Sign In
                  </Link>
                </li>
                <li>
                  <Link to="/admin1/signin" className="transition-colors hover:text-[oklch(0.38_0.11_155)]">
                    Admin 1 Attendance
                  </Link>
                </li>
                <li>
                  <Link to="/admin2/signin" className="transition-colors hover:text-[oklch(0.38_0.11_155)]">
                    Admin 2 Operations
                  </Link>
                </li>
              </ul>
            </div>

            {/* Col 3: Resources */}
            <div>
              <h5 className="font-serif text-xs font-bold tracking-wider text-[#0F4D33] uppercase">
                Help & Access
              </h5>
              <ul className="mt-3 space-y-2 text-xs">
                <li>
                  <Link
                    to="/volunteer/request-access"
                    className="transition-colors hover:text-[oklch(0.38_0.11_155)]"
                  >
                    Re-access Request
                  </Link>
                </li>
                <li>
                  <Link to="/admin1/forgot-password" className="transition-colors hover:text-[oklch(0.38_0.11_155)]">
                    Admin 1 Recovery
                  </Link>
                </li>
                <li>
                  <Link to="/admin2/forgot-password" className="transition-colors hover:text-[oklch(0.38_0.11_155)]">
                    Admin 2 Recovery
                  </Link>
                </li>
                <li>
                  <Link to="/teacher/forgot-password" className="transition-colors hover:text-[oklch(0.38_0.11_155)]">
                    Teacher Recovery
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-between border-t border-[oklch(0.92_0.015_88)] pt-6 sm:flex-row">
            <p className="text-center text-xs text-[oklch(0.48_0.03_130)] sm:text-left">
              © {new Date().getFullYear()} Jaago Teaching Portal. Built by Dibyaranjan Sahu, Hitesh
              Kumar Satpathy & Omm Prasad Sahoo.
            </p>
            <div className="mt-3 flex items-center gap-2 sm:mt-0">
              <span className="inline-block h-2 w-2 rounded-full bg-[oklch(0.38_0.11_155)]" />
              <span className="text-xs font-medium text-[oklch(0.38_0.11_155)]">
                Portal Systems Operational
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
