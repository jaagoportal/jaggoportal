import { Link, useNavigate } from "@tanstack/react-router";
import {
  BookOpen,
  ChevronRight,
  GraduationCap,
  Home,
  LogOut,
  Sparkles,
  User,
} from "lucide-react";
import { getCurrentUser, logout } from "../services/api";

export default function VolunteerNav({
  volunteer,
  activeRoute = "dashboard",
  crumbs = [],
}) {
  const navigate = useNavigate();
  const cachedUser = getCurrentUser();
  const user = volunteer || cachedUser || {};

  const handleSignOut = () => {
    logout();
    navigate({ to: "/teacher/signin" });
  };

  const displayName = user.name || "Volunteer Faculty";
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join("") || "VF";

  return (
    <header className="vp-navbar">
      <div className="vp-nav-inner">
        {/* Brand identity */}
        <div className="flex items-center gap-4">
          <Link to="/volunteer/dashboard" className="vp-brand">
            <div className="vp-brand-emblem">
              <GraduationCap className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="vp-brand-title">Jaago Portal</div>
              <div className="vp-brand-subtitle">Teaching Faculty</div>
            </div>
          </Link>

          {/* Breadcrumbs if provided */}
          {crumbs.length > 0 && (
            <div className="hidden items-center gap-1.5 text-xs text-[#596a60] md:flex">
              <ChevronRight className="h-3.5 w-3.5 text-[#e3d9c7]" />
              {crumbs.map((crumb, idx) => (
                <span key={idx} className="flex items-center gap-1.5">
                  {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-[#e3d9c7]" />}
                  {crumb.to ? (
                    <Link
                      to={crumb.to}
                      className="font-medium text-[#596a60] transition-colors hover:text-[#0f4d33]"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="font-bold text-[#1b2d24]">{crumb.label}</span>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Center / Navigation links */}
        <nav className="vp-nav-links">
          <Link
            to="/volunteer/dashboard"
            className={`vp-nav-link ${activeRoute === "dashboard" ? "active" : ""}`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Today's Duty</span>
          </Link>

          <Link
            to="/volunteer/special-added"
            className={`vp-nav-link ${activeRoute === "special-added" ? "active" : ""}`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#c89b3c]" />
            <span>Substitution Work</span>
          </Link>
        </nav>

        {/* Right User info and sign out */}
        <div className="vp-nav-user">
          <div className="vp-user-badge">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0f4d33] text-[0.65rem] font-bold text-white">
              {initials}
            </span>
            <span className="hidden font-bold sm:inline">{displayName}</span>
            {user.user_id && <span className="vp-user-id">{user.user_id}</span>}
          </div>

          <Link
            to="/"
            title="Public Home"
            className="hidden items-center gap-1 rounded-lg border border-[#e3d9c7] bg-white px-2.5 py-1 text-xs font-semibold text-[#596a60] transition-colors hover:text-[#0f4d33] md:inline-flex"
          >
            <Home className="h-3 w-3" /> Home
          </Link>

          <button
            type="button"
            onClick={handleSignOut}
            className="vp-btn-signout"
            title="Sign out of volunteer portal"
          >
            <LogOut className="h-3 w-3" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
