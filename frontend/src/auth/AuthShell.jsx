import { Link, useRouterState } from "@tanstack/react-router";
import {
  ClipboardCheck,
  GraduationCap,
  HeartHandshake,
  House,
  KeyRound,
  LogIn,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import "./backdrop.css";

/*
 * Shared frame for every sign-in, sign-up and password page.
 * The theme follows the URL: students are sky blue, volunteers light orange
 * and both admin desks light green. Three tags float beside the card, each
 * with an emoji tinted to the theme; the letters ripple in a slow wave.
 * Only transform is animated, so the page stays smooth.
 */

const THEMES = {
  student: {
    label: "Students",
    icon: GraduationCap,
    tags: [
      { emoji: "📚", text: "Interactive classes" },
      { emoji: "🎒", text: "Class A (LKG) to Class 10" },
      { emoji: "⭐", text: "Earn XP for homework" },
    ],
    links: [
      { to: "/student/signup", label: "Register", icon: UserPlus },
      { to: "/", label: "Portal home", icon: House },
    ],
  },
  volunteer: {
    label: "Volunteers",
    icon: HeartHandshake,
    tags: [
      { emoji: "🤝", text: "Community mentor" },
      { emoji: "📖", text: "Teach a class" },
      { emoji: "✅", text: "Check homework" },
    ],
    links: [
      { to: "/teacher/signup", label: "Register", icon: UserPlus },
      { to: "/teacher/signin", label: "Sign in", icon: LogIn },
      { to: "/", label: "Portal home", icon: House },
    ],
  },
  admin1: {
    label: "Admin 1",
    icon: ClipboardCheck,
    tags: [
      { emoji: "📋", text: "Daily attendance" },
      { emoji: "⏱️", text: "Quick timed sessions" },
      { emoji: "🗂️", text: "Every session on record" },
    ],
    links: [
      { to: "/admin1/signin", label: "Sign in", icon: LogIn },
      { to: "/", label: "Portal home", icon: House },
    ],
  },
  admin2: {
    label: "Admin 2",
    icon: ShieldCheck,
    tags: [
      { emoji: "📅", text: "Day status and holidays" },
      { emoji: "🧑‍🏫", text: "Assign tomorrow's classes" },
      { emoji: "🔔", text: "Cautions and requests" },
    ],
    links: [
      { to: "/admin2/signin", label: "Sign in", icon: LogIn },
      { to: "/", label: "Portal home", icon: House },
    ],
  },
  account: {
    label: "Account",
    icon: KeyRound,
    tags: [
      { emoji: "🔑", text: "Reset your password" },
      { emoji: "🛡️", text: "Secure and private" },
    ],
    links: [{ to: "/", label: "Portal home", icon: House }],
  },
};

const COLOR_OF = { student: "sky", volunteer: "orange", admin1: "green", admin2: "green", account: "sky" };

export function themeForPath(pathname) {
  if (pathname.startsWith("/student")) return "student";
  if (pathname.startsWith("/teacher") || pathname.startsWith("/volunteer")) return "volunteer";
  if (pathname.startsWith("/admin1")) return "admin1";
  if (pathname.startsWith("/admin2")) return "admin2";
  return "account";
}

function usePortalTheme() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const key = themeForPath(pathname);
  return { key, pathname, theme: THEMES[key], color: COLOR_OF[key] };
}

/** Rounded icon shown above each card's title. */
export function AuthBadge() {
  const { theme } = usePortalTheme();
  const Icon = theme.icon;
  return (
    <span className="ab-badge" aria-hidden="true">
      <Icon size={26} strokeWidth={2} />
    </span>
  );
}

export default function AuthShell({ children }) {
  const { key, pathname, theme, color } = usePortalTheme();

  return (
    <div className={`ab-page ab-${color}`} data-portal={key}>
      <div className="ab-layer" aria-hidden="true">
        <span className="ab-glow ab-g1" />
        <span className="ab-glow ab-g2" />
        <span className="ab-glow ab-g3" />
        <span className="ab-glow ab-g4" />
        <span className="ab-solid ab-s1" />
        <span className="ab-solid ab-s2" />
        <span className="ab-solid ab-s3" />
        {theme.tags.map((tag, index) => (
          <span className={`ab-wave ab-w${index + 1} ${index === 1 ? "ab-emoji-below" : ""}`} key={tag.text}>
            <span className="ab-wave-emoji">{tag.emoji}</span>
            <span className="ab-wave-pill">
              {Array.from(tag.text).map((ch, i) => (
                <span key={i} style={{ animationDelay: `${(i * 0.07).toFixed(2)}s` }}>
                  {ch === " " ? " " : ch}
                </span>
              ))}
            </span>
          </span>
        ))}
      </div>

      <nav className="ab-nav" aria-label={`${theme.label} pages`}>
        <Link to="/" className="ab-nav-brand">
          <img src="/brand/jaago-mark-sm.webp" alt="" width={34} height={28} />
          <span>{theme.label}</span>
        </Link>
        {theme.links.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className={`ab-nav-link ${pathname === to ? "is-active" : ""}`}
            aria-current={pathname === to ? "page" : undefined}
          >
            <Icon size={17} aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>

      <main className="ab-main">{children}</main>
    </div>
  );
}
