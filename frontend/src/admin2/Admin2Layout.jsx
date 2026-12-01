import { useEffect, useState } from "react";
import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  ClipboardList,
  GraduationCap,
  History,
  House,
  ImageDown,
  KeyRound,
  LayoutDashboard,
  LogOut,
  PieChart,
  SunMedium,
  TriangleAlert,
  UsersRound,
} from "lucide-react";
import AdminHero from "./AdminHero";
import "./Admin2.css";
import "./pages.css";
import AdminBackdrop from "./AdminBackdrop";
import API, { logout } from "../services/api";

/* Admin 2 navigation: five groups, each with its own sub-pages.
   Clicking a group opens its first page; the active group's pages
   show as sub-tabs underneath. `badge` names a key in the counts state. */
const NAV_GROUPS = [
  {
    label: "Home",
    icon: LayoutDashboard,
    items: [
      { to: "/admin2/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/admin2/overview", label: "Overview", icon: PieChart },
    ],
  },
  {
    label: "Calendar",
    icon: CalendarDays,
    items: [
      { to: "/admin2/school-day-status", label: "Day status", icon: SunMedium },
      { to: "/admin2/holidays", label: "Holidays", icon: CalendarRange },
    ],
  },
  {
    label: "People",
    icon: UsersRound,
    items: [
      { to: "/admin2/students", label: "Students", icon: GraduationCap },
      { to: "/admin2/volunteers", label: "Volunteers", icon: UsersRound },
    ],
  },
  {
    label: "Duty",
    icon: ClipboardCheck,
    items: [
      { to: "/admin2/roster", label: "Roster and assign", icon: ClipboardList },
      { to: "/admin2/assignments", label: "Assignment history", icon: History },
      { to: "/admin2/daily-png", label: "Duty sheet", icon: ImageDown },
    ],
  },
  {
    label: "Alerts",
    icon: Bell,
    badge: "alerts",
    items: [
      { to: "/admin2/caution", label: "Caution", badge: "cautions", icon: TriangleAlert },
      { to: "/admin2/access-requests", label: "Access requests", badge: "requests", icon: KeyRound },
    ],
  },
];

const isWithin = (pathname, to) => pathname === to || pathname.startsWith(`${to}/`);

function CountBadge({ value, label }) {
  if (!value) return null;
  return (
    <span className="a2-nav-count" aria-label={`${value} ${label}`}>
      {value > 99 ? "99+" : value}
    </span>
  );
}

export default function Admin2Layout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const navigate = useNavigate();
  const [counts, setCounts] = useState({ cautions: 0, requests: 0, alerts: 0 });

  const isAccountPage =
    pathname === "/admin2/signin" ||
    pathname === "/admin2/forgot-password" ||
    pathname === "/admin2/reset-password";

  // Refresh the alert counts whenever Admin 2 moves between pages,
  // so deciding a request or resolving a caution updates the badge.
  useEffect(() => {
    if (isAccountPage) return undefined;
    let cancelled = false;
    Promise.allSettled([API.get("/admin2/cautions/"), API.get("/admin2/access-requests/")]).then(
      ([cautions, requests]) => {
        if (cancelled) return;
        const cautionCount = cautions.status === "fulfilled" ? Number(cautions.value.data?.count) || 0 : 0;
        const requestCount = requests.status === "fulfilled" ? Number(requests.value.data?.count) || 0 : 0;
        setCounts({ cautions: cautionCount, requests: requestCount, alerts: cautionCount + requestCount });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [pathname, isAccountPage]);

  if (isAccountPage) return <Outlet />;

  const activeGroup =
    NAV_GROUPS.find((group) => group.items.some((item) => isWithin(pathname, item.to))) ?? NAV_GROUPS[0];

  const handleSignOut = () => {
    logout();
    navigate({ to: "/admin2/signin" });
  };

  return (
    <div className="admin2-page">
      <AdminBackdrop />
      <div className="admin2-shell">
        <AdminHero role="Admin 2" title="Management dashboard" subtitle="School operations, people and performance">
          <Link to="/" className="a2-header-btn">
            <House size={15} aria-hidden="true" /> Home
          </Link>
          <button type="button" className="a2-header-btn" onClick={handleSignOut}>
            <LogOut size={15} aria-hidden="true" /> Sign out
          </button>
        </AdminHero>

        <nav className="admin2-nav" aria-label="Admin 2 navigation">
          <div className="a2-nav-groups">
            {NAV_GROUPS.map((group) => {
              const Icon = group.icon;
              const isActive = group === activeGroup;
              return (
                <Link
                  key={group.label}
                  to={group.items[0].to}
                  className={`a2-nav-group${isActive ? " active" : ""}`}
                  aria-current={isActive ? "true" : undefined}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{group.label}</span>
                  {group.badge && <CountBadge value={counts[group.badge]} label="open alerts" />}
                </Link>
              );
            })}
          </div>
          <div className="a2-nav-sub" aria-label={`${activeGroup.label} pages`}>
            {activeGroup.items.map((item) => {
              const SubIcon = item.icon;
              return (
              <Link
                key={item.to}
                to={item.to}
                className={`a2-nav-subtab${isWithin(pathname, item.to) ? " active" : ""}`}
                aria-current={isWithin(pathname, item.to) ? "page" : undefined}
              >
                <SubIcon size={16} aria-hidden="true" />
                {item.label}
                {item.badge && <CountBadge value={counts[item.badge]} label={item.label.toLowerCase()} />}
              </Link>
              );
            })}
          </div>
        </nav>

        <main className="admin2-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function PageHead({ title, subtitle, children }) {
  return <div className="a2-page-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{children && <div className="a2-actions">{children}</div>}</div>;
}

export function Badge({ children, tone="" }) { return <span className={`a2-badge ${tone}`}>{children}</span>; }
