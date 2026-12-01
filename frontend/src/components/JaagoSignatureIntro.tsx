import { useEffect, useState } from "react";
import "./JaagoSignatureIntro.css";

const INTRO_SESSION_KEY = "jaago_intro_completed";

type IntroPhase = "idle" | "playing" | "exiting" | "done";

function markIntroCompleted(): void {
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.setItem(INTRO_SESSION_KEY, "1");
    }
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

function hasIntroCompleted(): boolean {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) return true;
    return window.sessionStorage.getItem(INTRO_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * JaagoSignatureIntro
 *
 * First-session cinematic Jaago signature intro:
 * 1. Warm Ivory canvas (#FAF7F2)
 * 2. Circular SVG letter O stroke reveal (#0F4D33 + #C89B3C)
 * 3. Reverse-order letter reveal (O -> G -> A -> A -> J) forming "JAAGO"
 * 4. Center-expanding Muted Gold underline
 * 5. Tagline "LEARN. GROW. SHINE." (#1B2D24)
 * 6. Smooth fade-out revealing the application
 *
 * Strictly governed by browser sessionStorage so internal navigation and
 * same-session refreshes never replay it.
 */
export default function JaagoSignatureIntro() {
  // Start in "idle" (renders null) on SSR & initial hydration pass to avoid hydration mismatch
  const [phase, setPhase] = useState<IntroPhase>("idle");

  useEffect(() => {
    if (typeof window === "undefined") {
      setPhase("done");
      return;
    }

    if (hasIntroCompleted()) {
      setPhase("done");
      return;
    }

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    setPhase("playing");

    const exitDelayMs = reducedMotion ? 650 : 3050;
    const unmountDelayMs = reducedMotion ? 1050 : 3620;

    const exitTimer = window.setTimeout(() => {
      markIntroCompleted();
      setPhase("exiting");
    }, exitDelayMs);

    const unmountTimer = window.setTimeout(() => {
      markIntroCompleted();
      setPhase("done");
    }, unmountDelayMs);

    // Failsafe guarantee so overlay can never block the website
    const failsafeTimer = window.setTimeout(() => {
      markIntroCompleted();
      setPhase("done");
    }, 4500);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        markIntroCompleted();
        setPhase("exiting");
        window.setTimeout(() => setPhase("done"), 250);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(unmountTimer);
      window.clearTimeout(failsafeTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const handleSkip = () => {
    markIntroCompleted();
    setPhase("exiting");
    window.setTimeout(() => setPhase("done"), 250);
  };

  if (phase === "idle" || phase === "done") {
    return null;
  }

  return (
    <div
      className={`jaago-intro-overlay ${phase === "exiting" ? "is-exiting" : ""}`}
      role="status"
      aria-live="polite"
      aria-label="Welcome to Jaago Teaching Portal. Learn. Grow. Shine."
      data-testid="jaago-signature-intro"
    >
      <div className="jaago-intro-stage">
        {/* Horizontal JAAGO wordmark reading left-to-right, revealed O -> G -> A -> A -> J */}
        <div className="jaago-intro-wordmark" aria-hidden="true">
          <span className="jaago-intro-letter jaago-intro-letter--j">J</span>
          <span className="jaago-intro-letter jaago-intro-letter--a1">A</span>
          <span className="jaago-intro-letter jaago-intro-letter--a2">A</span>
          <span className="jaago-intro-letter jaago-intro-letter--g">G</span>
          <span className="jaago-intro-o-wrap">
            <svg className="jaago-intro-o-svg" viewBox="0 0 100 100" aria-hidden="true">
              <circle className="jaago-intro-o-primary" cx="50" cy="50" r="40" />
              <circle className="jaago-intro-o-gold" cx="50" cy="50" r="31" />
            </svg>
          </span>
        </div>

        {/* Scene 4: Golden Underline */}
        <div className="jaago-intro-underline" aria-hidden="true" />

        {/* Scene 5: Tagline */}
        <p className="jaago-intro-tagline">LEARN. GROW. SHINE.</p>
      </div>

      <button
        type="button"
        onClick={handleSkip}
        className="jaago-intro-skip"
        aria-label="Skip intro"
      >
        Skip
      </button>
    </div>
  );
}
