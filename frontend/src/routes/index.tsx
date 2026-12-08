import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import {
  ArrowDown,
  ArrowRight,
  ClipboardCheck,
  GraduationCap,
  House,
  Info,
  Linkedin,
  MousePointerClick,
  ShieldCheck,
  Sparkles,
  UsersRound,
} from "lucide-react";

import ClassroomScene from "../landing/ClassroomScene";
import HeroBrush from "../landing/HeroBrush";
import HeroStickers from "../landing/HeroStickers";
import KnowUs from "../landing/KnowUs";
import { studentCardAccess } from "../landing/studentCardAccess";
import { useHeroShrink } from "../landing/useHeroShrink";
import { useInView } from "../landing/useInView";
import { tokenStorage } from "../services/tokenStorage";
import "../landing/landing.css";

type PortalLink = { label: string; to: string };

type Developer = { name: string; role: string; bio: string; linkedin: string; initials: string };

const developers: Developer[] = [
  {
    name: "Dibyaranjan Sahu",
    role: "Backend Developer",
    bio: "This is Dibyaranjan Sahu, Backend Developer. It has been an aim at core of my heart to build something which would add value to the society along with tech. It has been great experience building this website, hope this bring a great change in people's life.",
    linkedin:
      "https://www.linkedin.com/in/dibyaranjan-sahu-843534339?utm_source=share_via&utm_content=profile&utm_medium=member_android",
    initials: "DS",
  },
  {
    name: "Hitesh Kumar Satpathy",
    role: "Frontend Developer",
    bio: "This is Hitesh Kumar Satpathy, Frontend Developer. It has been an aim at core of my heart to build something which would add value to the society along with tech. It has been great experience building this website, hope this bring a great change in people's life.",
    linkedin:
      "https://www.linkedin.com/in/hitesh-kumar-satpathy-46922a35b?utm_source=share_via&utm_content=profile&utm_medium=member_android",
    initials: "HS",
  },
  {
    name: "Omm Prasad Sahoo",
    role: "Deployment Engineer",
    bio: "This is Omm Prasad Sahoo, Deployment Engineer. It has been an aim at core of my heart to build something which would add value to the society along with tech. It has been great experience building this website, hope this bring a great change in people's life.",
    linkedin:
      "https://www.linkedin.com/in/omm-prasad-sahoo-934a45336?utm_source=share_via&utm_content=profile&utm_medium=member_android",
    initials: "OS",
  },
];

const portalChoices: {
  key: string;
  tag: string;
  title: string;
  points: string[];
  description: string;
  action: string;
  to: string;
  icon: typeof GraduationCap;
  tone: "leaf" | "saffron" | "sky" | "plum";
  links: PortalLink[];
}[] = [
  {
    key: "student",
    tag: "Students",
    title: "Student registration",
    points: ["Class A (LKG) to 10", "Instant roll number"],
    // Destination, wording and links depend on whether the visitor is signed in
    // (JAAGO-029); this is the signed-out default that is rendered on the server.
    ...studentCardAccess(),
    icon: GraduationCap,
    tone: "leaf",
  },
  {
    key: "volunteer",
    tag: "Volunteers",
    title: "Volunteer teachers",
    points: ["Your class for the day", "Teach or check homework"],
    description:
      "See the class you are assigned to, record each student's progress, and check homework so effort turns into XP.",
    action: "Join or sign in",
    to: "/teacher/signup",
    icon: UsersRound,
    tone: "saffron",
    links: [
      { label: "Already a volunteer? Sign in", to: "/teacher/signin" },
      { label: "Forgot password?", to: "/teacher/forgot-password" },
    ],
  },
  {
    key: "admin1",
    tag: "Admin 1",
    title: "Attendance desk",
    points: ["Daily session", "Attendance history"],
    description:
      "Open today's attendance session, mark students and volunteers present, and look back at every past session.",
    action: "Sign in",
    to: "/admin1/signin",
    icon: ClipboardCheck,
    tone: "sky",
    links: [{ label: "Forgot password?", to: "/admin1/forgot-password" }],
  },
  {
    key: "admin2",
    tag: "Admin 2",
    title: "Management",
    points: ["Assign classes", "Calendar and alerts"],
    description:
      "Set the day's status and holidays, assign tomorrow's duty, and handle cautions and access requests.",
    action: "Sign in",
    to: "/admin2/signin",
    icon: ShieldCheck,
    tone: "plum",
    links: [{ label: "Forgot password?", to: "/admin2/forgot-password" }],
  },
];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Jaago Teaching Portal" },
      {
        name: "description",
        content:
          "Jaago Teaching Portal: classes, attendance and homework for learners from Class A (LKG) to Class 10, run by volunteer teachers.",
      },
      { property: "og:title", content: "Jaago Teaching Portal" },
      {
        property: "og:description",
        content: "Learning, attendance, and volunteer management for the Jaago community.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

type Section = "home" | "about" | "know" | "portals";

function HomePage() {
  const [active, setActive] = useState<"home" | "about">("home");
  const [scrolled, setScrolled] = useState(false);
  const aboutRef = useRef<HTMLElement>(null);
  const [heroRef, heroInView] = useInView<HTMLElement>({ rootMargin: "80px", initial: true });
  const [portalsRef, portalsSeen] = useInView<HTMLElement>({ rootMargin: "-60px", once: true });
  useHeroShrink(heroRef);
  // Decided after mount: the page is server-rendered and has no localStorage there.
  const [studentAccess, setStudentAccess] = useState(() => studentCardAccess());

  useEffect(() => {
    setStudentAccess(
      studentCardAccess({
        signedIn: Boolean(tokenStorage.getAccess()),
        role: tokenStorage.getRole(),
      }),
    );
  }, []);
  const portalCards = portalChoices.map((choice) =>
    choice.key === "student" ? { ...choice, ...studentAccess } : choice,
  );

  // Underline the nav item for the section in view and tint the header once scrolled.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setScrolled(window.scrollY > 8);
      const about = aboutRef.current;
      if (!about) return;
      setActive(about.getBoundingClientRect().top < window.innerHeight * 0.45 ? "about" : "home");
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const goTo = (target: Section) => (event: MouseEvent) => {
    event.preventDefault();
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";
    if (target === "home") {
      window.scrollTo({ top: 0, behavior });
      return;
    }
    document.getElementById(target)?.scrollIntoView({ behavior, block: "start" });
  };

  return (
    <div className="lp-page">
      <noscript
        dangerouslySetInnerHTML={{
          __html: "<style>.lp-card{opacity:1!important;translate:none!important}</style>",
        }}
      />
      <header className={`lp-header ${scrolled ? "is-scrolled" : ""}`}>
        <a
          className="lp-brand"
          href="#top"
          onClick={goTo("home")}
          aria-label="Jaago Teaching Portal, home"
        >
          <img src="/brand/jaago-mark-sm.webp" alt="" width={52} height={43} />
          <span className="lp-brand-text">
            <strong>Jaago</strong>
            <span>Teaching Portal</span>
          </span>
        </a>
        <nav className="lp-nav" aria-label="Main">
          <a
            href="#top"
            onClick={goTo("home")}
            aria-current={active === "home" ? "page" : undefined}
          >
            <House size={17} aria-hidden="true" />
            Home
          </a>
          <a
            href="#about"
            onClick={goTo("about")}
            aria-current={active === "about" ? "page" : undefined}
          >
            <Info size={17} aria-hidden="true" />
            About us
          </a>
        </nav>
      </header>

      <main id="top">
        <div className="lp-band">
          <section
            ref={heroRef}
            className={`lp-hero ${heroInView ? "" : "lp-paused"}`}
            aria-labelledby="lp-title"
          >
            <div className="lp-hero-copy">
              <HeroStickers />
              <img
                className="lp-tagline"
                src="/brand/jaago-tagline.webp"
                fetchPriority="high"
                alt="Uddhare Daatmanatmanam"
                width={900}
                height={80}
              />
              <div className="lp-title-wrap">
                <HeroBrush />
                <h1 id="lp-title" className="lp-title">
                  Jaago <em>Teaching</em> Portal
                </h1>
              </div>
              <p className="lp-lead">
                Classes, attendance and homework for every Jaago learner, from Class A (LKG) to
                Class 10, run by our volunteer teachers.
              </p>
              <div className="lp-hero-actions">
                <a className="lp-btn lp-btn-solid" href="#portals" onClick={goTo("portals")}>
                  Choose your portal <ArrowDown size={17} aria-hidden="true" />
                </a>
                <a className="lp-btn lp-btn-ghost" href="#know" onClick={goTo("know")}>
                  <Sparkles size={16} aria-hidden="true" /> Know us
                </a>
              </div>
            </div>

            <div className="lp-scene">
              <ClassroomScene />
            </div>
            <p className="lp-hint" aria-hidden="true">
              <MousePointerClick size={16} /> Scroll down to choose your portal
            </p>
          </section>

          <section
            id="portals"
            ref={portalsRef}
            className={`lp-portals ${portalsSeen ? "is-revealed" : ""}`}
            aria-labelledby="lp-portals-title"
          >
            <div className="lp-section-head">
              <p className="lp-kicker">Sign in or sign up</p>
              <h2 id="lp-portals-title">Choose your portal</h2>
            </div>
            <div className="lp-card-grid">
              {portalCards.map(
                ({ key, tag, title, points, description, action, to, icon: Icon, tone, links }) => (
                  <article className={`lp-card fx-card lp-tone-${tone}`} key={key}>
                    <div className="lp-card-head">
                      <span className="lp-card-icon fx-media" aria-hidden="true">
                        <Icon size={22} strokeWidth={2.1} />
                      </span>
                      <span className="lp-card-tag fx-meta">{tag}</span>
                    </div>
                    <h3 className="fx-title">{title}</h3>
                    <div className="lp-card-swap">
                      <div className="lp-card-face">
                        <ul className="lp-card-points fx-meta">
                          {points.map((point) => (
                            <li key={point}>{point}</li>
                          ))}
                        </ul>
                        <span className="lp-card-peek" aria-hidden="true">
                          Hover for details
                        </span>
                      </div>
                      <div className="lp-card-detail">
                        <p>{description}</p>
                        {links.length > 0 && (
                          <div className="lp-card-links">
                            {links.map((link) => (
                              <Link key={link.to} to={link.to}>
                                {link.label}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <Link className="lp-card-cta" to={to}>
                      <span>{action}</span>
                      <ArrowRight size={17} aria-hidden="true" />
                    </Link>
                  </article>
                ),
              )}
            </div>
          </section>
        </div>

        <KnowUs />

        <section id="about" ref={aboutRef} className="lp-about" aria-labelledby="lp-about-title">
          <div className="lp-about-grid">
            <div className="lp-about-art">
              <div className="lp-about-blob" />
              <img
                src="/brand/jaago-mark.webp"
                alt="Jaago logo: a hand holding a family beneath a lamp"
                width={320}
                height={265}
                loading="lazy"
                decoding="async"
              />
            </div>
            <div className="lp-about-copy">
              <p className="lp-kicker">About us</p>
              <h2 id="lp-about-title">Every child deserves a teacher who shows up.</h2>
              <p>
                Jaago is a community-driven initiative bringing volunteer teachers and students
                together to make quality education accessible for every child. From classroom
                lessons to attendance tracking, the Jaago Teaching Portal is built to support
                students, volunteers and administrators every step of the way.
              </p>
              <ul className="lp-pillars">
                <li>
                  <strong>11 classes</strong>
                  <span>Class A (LKG) and Classes 1 to 10</span>
                </li>
                <li>
                  <strong>Volunteer-led</strong>
                  <span>Teaching and homework checking, every class day</span>
                </li>
                <li>
                  <strong>One portal</strong>
                  <span>Attendance, assignments, homework and XP</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="lp-devs" aria-labelledby="lp-devs-title">
            <div className="lp-devs-head">
              <p className="lp-kicker">The team behind the portal</p>
              <h2 id="lp-devs-title">Meet the developers</h2>
            </div>
            <div className="lp-dev-grid">
              {developers.map(({ name, role, bio, linkedin, initials }) => (
                <article className="lp-dev fx-card" key={name}>
                  <div className="lp-dev-top">
                    <span className="lp-dev-avatar fx-media" aria-hidden="true">
                      {initials}
                    </span>
                    <div>
                      <h3 className="fx-title">{name}</h3>
                      <p className="lp-dev-role fx-meta">{role}</p>
                    </div>
                  </div>
                  <p className="lp-dev-bio">{bio}</p>
                  <a
                    className="lp-dev-link"
                    href={linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Linkedin size={15} aria-hidden="true" /> LinkedIn
                  </a>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-footer-brand">
          <img src="/brand/jaago-mark-sm.webp" alt="" width={34} height={28} />
          <span>
            <strong>Jaago Teaching Portal</strong>
            <em>Uddhare Daatmanatmanam</em>
          </span>
        </div>
        <nav aria-label="Footer">
          <a href="#top" onClick={goTo("home")}>
            Home
          </a>
          <a href="#about" onClick={goTo("about")}>
            About us
          </a>
        </nav>
        <p>&copy; {new Date().getFullYear()} Jaago</p>
      </footer>
    </div>
  );
}
