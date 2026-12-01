import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import "./Admin2.css";
import JaagoBg from "./JaagoBg";
import { JaagoSkeleton } from "../student/MotionPrimitives";
import { logout, tokenStorage } from "../services/api";

const navGroups = [
  {
    title: "Operations",
    items: [
      { to: "/admin2/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/admin2/overview", label: "Overview", icon: ClipboardList },
    ],
  },
  {
    title: "Academic Schedule",
    items: [
      { to: "/admin2/school-day-status", label: "Day Status", icon: Calendar },
      { to: "/admin2/holidays", label: "Holidays", icon: CalendarOff },
      { to: "/admin2/daily-png", label: "Daily PNG", icon: FileText },
    ],
  },
  {
    title: "Students",
    items: [
      { to: "/admin2/students", label: "Students", icon: GraduationCap },
    ],
  },
  {
    title: "Faculty & Rosters",
    items: [
      { to: "/admin2/volunteers", label: "Volunteers", icon: Users },
      { to: "/admin2/roster", label: "Registered Volunteers", icon: UserCheck },
      { to: "/admin2/modules", label: "Module Library", icon: BookOpen },
      { to: "/admin2/assignments", label: "Assignments", icon: FileSpreadsheet },
      { to: "/admin2/caution", label: "Caution", icon: AlertTriangle },
      { to: "/admin2/access-requests", label: "Requests", icon: Shield },
    ],
  },
];

export default function Admin2Layout() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const isAccountPage =
    pathname === "/admin2/signin" ||
    pathname === "/admin2/forgot-password" ||
    pathname === "/admin2/reset-password";

  const [isAuthed, setIsAuthed] = useState(() => {
    if (isAccountPage) return true;
    const token = tokenStorage.getAccess();
    return Boolean(token);
  });

  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem("jaago_a2_sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });

  const [mobileOpen, setMobileOpen] = useState(false);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Enforce authentication on all protected Admin 2 routes
  useEffect(() => {
    if (isAccountPage) return;
    const token = tokenStorage.getAccess();
    if (!token) {
      setIsAuthed(false);
      navigate({ to: "/admin2/signin" });
    } else {
      setIsAuthed(true);
    }
  }, [pathname, isAccountPage, navigate]);

  // Support closing mobile drawer via Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("jaago_a2_sidebar_collapsed", String(next));
      } catch {}
      return next;
    });
  };

  const handleSignOut = () => {
    logout();
    setIsAuthed(false);
    navigate({ to: "/admin2/signin" });
  };

  if (isAccountPage) return <Outlet />;

  if (!isAuthed) {
    return (
      <div className="admin2-page jaago-page flex items-center justify-center min-h-screen px-4">
        <div className="w-full max-w-4xl">
          <JaagoSkeleton variant="dashboard" message="Verifying Admin 2 credentials…" />
        </div>
      </div>
    );
  }

  return (
    <div className="admin2-page jaago-page">
      <JaagoBg />

      {/* Mobile Drawer Overlay Backdrop */}
      {mobileOpen && (
        <div
          className="admin2-drawer-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation drawer"
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") setMobileOpen(false);
          }}
        />
      )}

      <div className={`admin2-shell-layout ${isCollapsed ? "sidebar-collapsed" : ""}`}>
        {/* Collapsible Sidebar on Desktop / Slide-in Drawer on Mobile */}
        <aside
          className={`admin2-sidebar ${isCollapsed ? "is-collapsed" : "is-expanded"} ${mobileOpen ? "mobile-open" : ""}`}
          aria-label="Admin 2 Navigation"
        >
          {/* Sidebar Top Brand Header */}
          <div className="admin2-sidebar-header">
            <div className="admin2-sidebar-brand">
              <img
                className="admin2-sidebar-logo"
                src="/jaago-attendance-logo.jpeg"
                alt="Jaago Portal"
              />
              {!isCollapsed && (
                <div className="admin2-sidebar-title-group">
                  <span className="admin2-sidebar-kicker">Jaago Suite</span>
                  <span className="admin2-sidebar-brand-name">Admin 2</span>
                </div>
              )}
            </div>

            {/* Desktop Collapse / Expand Toggle */}
            <button
              type="button"
              className="admin2-sidebar-collapse-btn hidden lg:flex"
              onClick={toggleCollapse}
              aria-label={isCollapsed ? "Expand navigation sidebar" : "Collapse navigation sidebar"}
              title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>

            {/* Mobile Close Button */}
            <button
              type="button"
              className="admin2-sidebar-close-btn flex lg:hidden"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Grouped Navigation Links */}
          <nav className="admin2-sidebar-nav" aria-label="Admin 2 navigation groups">
            {navGroups.map((group) => (
              <div key={group.title} className="admin2-nav-group">
                {!isCollapsed ? (
                  <div className="admin2-nav-group-title">{group.title}</div>
                ) : (
                  <div className="admin2-nav-group-divider" />
                )}
                <div className="admin2-nav-group-items">
                  {group.items.map(({ to, label, icon: Icon }) => (
                    <Link
                      key={to}
                      to={to}
                      activeProps={{ className: "active" }}
                      className="admin2-sidebar-link group"
                      title={isCollapsed ? label : undefined}
                      onClick={() => setMobileOpen(false)}
                    >
                      <div className="admin2-sidebar-icon-wrap">
                        <Icon className="h-4 w-4 shrink-0" />
                      </div>
                      {!isCollapsed && (
                        <span className="admin2-sidebar-label">{label}</span>
                      )}
                      {/* Floating tooltip for desktop collapsed mode */}
                      {isCollapsed && (
                        <span className="admin2-sidebar-tooltip" role="tooltip">
                          {label}
                        </span>
                      )}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </nav>

          {/* Sidebar Footer */}
          <div className="admin2-sidebar-footer">
            <Link
              to="/"
              className="admin2-sidebar-home-link"
              title="Return to Portal Home"
            >
              <Home className="h-4 w-4 shrink-0" />
              {!isCollapsed && <span>Portal Home</span>}
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="admin2-sidebar-home-link"
              style={{ marginTop: "6px", width: "100%", justifyContent: isCollapsed ? "center" : "flex-start", color: "#991b1b" }}
              title="Sign Out of Admin 2"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {!isCollapsed && <span>Sign Out</span>}
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="admin2-main-area">
          {/* Executive Top Bar */}
          <header className="admin2-topbar">
            <div className="flex items-center gap-3">
              {/* Mobile Menu Toggle Button */}
              <button
                type="button"
                className="admin2-mobile-toggle flex lg:hidden"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="admin2-topbar-heading">
                <p className="admin2-kicker">Admin 2 Executive Suite</p>
                <h1 className="admin2-topbar-title">School Management & Operations</h1>
                <p className="admin2-topbar-subtitle hidden md:block">
                  School calendar, volunteer duty allocations, student records, and performance metrics
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <div className="admin2-date hidden sm:inline-flex">
                {new Date().toLocaleDateString("en-GB", {
                  weekday: "short",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </div>
              <Link
                to="/"
                className="admin2-topbar-home-btn inline-flex items-center gap-1.5 rounded-xl border border-[rgba(15,77,51,0.2)] bg-white px-3 py-1.5 text-xs font-bold text-[#0f4d33] shadow-2xs transition-all hover:bg-[#edfbf3] hover:shadow-xs active:scale-95"
              >
                <Home className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Portal Home</span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="admin2-topbar-home-btn inline-flex items-center gap-1.5 rounded-xl border border-[rgba(153,27,27,0.2)] bg-white px-3 py-1.5 text-xs font-bold text-[#991b1b] shadow-2xs transition-all hover:bg-[#fdf2f2] hover:shadow-xs active:scale-95"
                title="Sign out of Admin 2"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </header>

          {/* Page Content */}
          <main key={pathname} className="admin2-content jg-page-enter">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}

export function PageHead({ title, subtitle, children }) {
  return (
    <div className="a2-page-head jg-fade-up">
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children && <div className="a2-actions">{children}</div>}
    </div>
  );
}

export function Badge({ children, tone = "" }) {
  return <span className={`a2-badge ${tone}`}>{children}</span>;
}
