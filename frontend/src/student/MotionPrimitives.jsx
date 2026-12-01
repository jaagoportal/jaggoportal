import { useEffect, useMemo, useRef, useState } from "react";
import { Award, BookOpen, CheckCircle2, GraduationCap, Sparkles } from "lucide-react";
import "./animations.css";

const CHARSET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomCharFor(targetChar, step) {
  if (targetChar === "-" || targetChar === "_" || targetChar === " ") {
    return targetChar;
  }
  const idx = (Math.floor(Math.random() * CHARSET.length) + step) % CHARSET.length;
  return CHARSET[idx];
}

function getPrefersReducedMotion() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * AnimatedCharacterSequence
 *
 * Reveals a backend-generated identification string (e.g., Volunteer User ID or
 * Student Roll Number) character-by-character over ~5-8 seconds:
 * - Position i cycles through random alphanumeric characters before settling on value[i].
 * - Next character starts sequentially after the prior character settles.
 * - Finishes with a subtle forest-green / gold confirmation highlight.
 * - Preserves the exact backend ID immediately for screen readers and actions.
 * - Does not replay unnecessarily if the same ID remains displayed across re-renders.
 */
export function AnimatedCharacterSequence({
  value = "",
  label = "Generated Identification Number",
  durationMs = 6200,
  variant = "forest",
  actions = null,
  onComplete,
  className = "",
}) {
  const safeValue = String(value || "").trim();
  const chars = useMemo(() => safeValue.split(""), [safeValue]);
  const totalTargetMs = Math.min(8000, Math.max(5000, durationMs));

  const animatedForRef = useRef("");
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [settledCount, setSettledCount] = useState(() => chars.length);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [cyclingChar, setCyclingChar] = useState("");
  const [isComplete, setIsComplete] = useState(true);

  useEffect(() => {
    if (!safeValue) {
      animatedForRef.current = "";
      setSettledCount(0);
      setActiveIndex(-1);
      setIsComplete(false);
      return;
    }

    // Do not replay if this exact generated ID has already finished animating here
    if (animatedForRef.current === safeValue) {
      setSettledCount(safeValue.length);
      setActiveIndex(-1);
      setIsComplete(true);
      return;
    }

    if (getPrefersReducedMotion()) {
      animatedForRef.current = safeValue;
      setSettledCount(safeValue.length);
      setActiveIndex(-1);
      setIsComplete(true);
      onCompleteRef.current?.(safeValue);
      return;
    }

    let cancelled = false;
    const timers = [];

    // Compute natural varied timings per character compensating for initial + inter-slot delays
    const length = safeValue.length;
    const overheadMs = 160 + length * 115;
    const cyclingBudget = Math.max(3800, totalTargetMs - overheadMs);
    const weights = safeValue.split("").map((_, idx) => {
      const pattern = [0.86, 1.08, 0.92, 1.15, 0.96, 1.04, 1.18];
      return pattern[idx % pattern.length];
    });
    const weightSum = weights.reduce((a, b) => a + b, 0) || 1;
    const slotDurations = weights.map((w) =>
      Math.max(380, Math.round((w / weightSum) * cyclingBudget)),
    );

    setSettledCount(0);
    setActiveIndex(0);
    setIsComplete(false);

    const runSlot = (index) => {
      if (cancelled) return;
      if (index >= length) {
        animatedForRef.current = safeValue;
        setActiveIndex(-1);
        setCyclingChar("");
        setIsComplete(true);
        onCompleteRef.current?.(safeValue);
        return;
      }

      const target = safeValue[index];
      const slotMs = slotDurations[index];

      // Non-alphanumeric separator locks immediately after tiny pause
      if (target === "-" || target === "_" || target === " ") {
        setActiveIndex(index);
        setCyclingChar(target);
        const t = window.setTimeout(() => {
          if (cancelled) return;
          setSettledCount(index + 1);
          runSlot(index + 1);
        }, 120);
        timers.push(t);
        return;
      }

      setActiveIndex(index);
      const startTime = performance.now();
      let step = 0;

      const tick = () => {
        if (cancelled) return;
        const elapsed = performance.now() - startTime;
        const progress = Math.min(1, elapsed / slotMs);

        if (progress >= 1) {
          setSettledCount(index + 1);
          setCyclingChar("");
          const nextDelay = window.setTimeout(() => runSlot(index + 1), 65);
          timers.push(nextDelay);
          return;
        }

        step += 1;
        setCyclingChar(randomCharFor(target, step));
        // Decelerate naturally from ~52ms to ~135ms before settling
        const interval = Math.round(52 + progress * progress * 85);
        const nextTick = window.setTimeout(tick, interval);
        timers.push(nextTick);
      };

      tick();
    };

    const initialDelay = window.setTimeout(() => runSlot(0), 160);
    timers.push(initialDelay);

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [safeValue, totalTargetMs]);

  if (!safeValue) return null;

  const isGold = variant === "gold";

  return (
    <div
      className={`jg-id-stage ${
        isComplete ? (isGold ? "is-complete-gold" : "is-complete") : ""
      } ${className}`}
    >
      {isComplete && <div className="jg-id-shimmer" aria-hidden="true" />}

      <div className="relative z-10 flex flex-col items-center gap-3">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="text-[0.7rem] font-bold tracking-widest text-[#596a60] uppercase">
            {label}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.66rem] font-bold transition-all duration-300 ${
              isComplete
                ? "border border-[#bcf0da] bg-[#edfbf3] text-[#0f4d33]"
                : "border border-[#fde68a] bg-[#fef9ed] text-[#8f6515]"
            }`}
          >
            {isComplete ? (
              <>
                <CheckCircle2 className="h-3 w-3 text-[#0f4d33]" aria-hidden="true" />
                Verified ID Issued
              </>
            ) : (
              <>
                <Sparkles className="h-3 w-3 animate-pulse text-[#c89b3c]" aria-hidden="true" />
                Generating Sequence…
              </>
            )}
          </span>
        </div>

        {/* Immediate accessible value for screen readers */}
        <span className="sr-only">{safeValue}</span>

        <div
          className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5"
          aria-hidden="true"
        >
          {chars.map((char, idx) => {
            const isSettled = idx < settledCount;
            const isCycling = idx === activeIndex && !isSettled;

            let slotClass = "is-waiting";
            let displayed = "•";

            if (isSettled) {
              slotClass = isGold ? "is-settled-gold" : "is-settled";
              displayed = char;
            } else if (isCycling) {
              slotClass = "is-cycling";
              displayed = cyclingChar || "•";
            }

            return (
              <span key={idx} className={`jg-char-slot ${slotClass}`}>
                {displayed}
              </span>
            );
          })}

          {actions && <div className="ml-1 flex items-center">{actions}</div>}
        </div>
      </div>
    </div>
  );
}

/**
 * AnimatedNumber — SSR-safe smooth count-up for genuine numeric metrics
 */
export function AnimatedNumber({
  value = 0,
  duration = 650,
  prefix = "",
  suffix = "",
  className = "",
}) {
  const numericValue = Number(value) || 0;
  const [displayValue, setDisplayValue] = useState(numericValue);
  const prevRef = useRef(numericValue);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (getPrefersReducedMotion()) {
      setDisplayValue(numericValue);
      prevRef.current = numericValue;
      return;
    }

    const startVal = hasMountedRef.current ? prevRef.current : 0;
    hasMountedRef.current = true;

    if (startVal === numericValue) {
      setDisplayValue(numericValue);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(startVal + (numericValue - startVal) * eased);
      setDisplayValue(current);

      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        prevRef.current = numericValue;
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [numericValue, duration]);

  return (
    <span className={className}>
      {prefix}
      {displayValue}
      {suffix}
    </span>
  );
}

/**
 * FloatingBackground — Subtle ivory, forest-green, and muted-gold ambient motion
 */
export function FloatingBackground({ showSymbols = true }) {
  return (
    <div className="jg-ambient-layer" aria-hidden="true">
      <div className="jg-orb jg-orb-green" />
      <div className="jg-orb jg-orb-gold" />
      <div className="jg-orb jg-orb-ivory" />

      {/* Soft gold particles */}
      <span
        className="jg-particle h-2 w-2"
        style={{ top: "18%", left: "14%", "--jg-dur": "7.5s", "--jg-delay": "0.2s" }}
      />
      <span
        className="jg-particle h-2.5 w-2.5"
        style={{ top: "28%", right: "18%", "--jg-dur": "9s", "--jg-delay": "1.1s" }}
      />
      <span
        className="jg-particle h-1.5 w-1.5"
        style={{ bottom: "24%", left: "26%", "--jg-dur": "8.2s", "--jg-delay": "2s" }}
      />
      <span
        className="jg-particle h-2 w-2"
        style={{ bottom: "16%", right: "22%", "--jg-dur": "6.8s", "--jg-delay": "0.7s" }}
      />

      {showSymbols && (
        <>
          <BookOpen
            className="jg-edu-symbol hidden sm:block h-14 w-14"
            style={{ top: "16%", left: "6%", "--jg-dur": "17s", "--jg-delay": "0s" }}
          />
          <GraduationCap
            className="jg-edu-symbol hidden md:block h-16 w-16"
            style={{ top: "22%", right: "7%", "--jg-dur": "19s", "--jg-delay": "1.4s" }}
          />
          <Award
            className="jg-edu-symbol hidden lg:block h-12 w-12"
            style={{ bottom: "14%", left: "9%", "--jg-dur": "21s", "--jg-delay": "2.6s" }}
          />
          <Sparkles
            className="jg-edu-symbol hidden sm:block h-10 w-10"
            style={{ bottom: "18%", right: "8%", "--jg-dur": "15s", "--jg-delay": "0.9s" }}
          />
        </>
      )}
    </div>
  );
}

/**
 * AnimatedCard — Progressive staggered card entrance with refined desktop hover
 */
export function AnimatedCard({
  children,
  index = 0,
  interactive = true,
  className = "",
  as: Component = "div",
  ...rest
}) {
  return (
    <Component
      className={`jg-card-enter ${interactive ? "jg-interactive-card" : ""} ${className}`}
      style={{ "--jg-stagger": index }}
      {...rest}
    >
      {children}
    </Component>
  );
}

/**
 * PageTransition — Smooth view/tab content entrance
 */
export function PageTransition({ transitionKey, children, className = "" }) {
  return (
    <div key={transitionKey} className={`jg-page-enter ${className}`}>
      {children}
    </div>
  );
}

/**
 * RevealSection — Graceful scroll reveal using IntersectionObserver for below-the-fold content.
 * Content already within/above the initial viewport stays immediately visible to avoid hydration flashes.
 */
export function RevealSection({ children, className = "", as: Component = "section", ...rest }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (getPrefersReducedMotion() || typeof window === "undefined") {
      setVisible(true);
      return;
    }

    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }

    const rect = node.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.96) {
      setVisible(true);
      return;
    }

    setVisible(false);
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.05, rootMargin: "0px 0px 30px 0px" },
    );
    observer.observe(node);

    return () => observer.disconnect();
  }, []);

  return (
    <Component
      ref={ref}
      className={`jg-reveal ${visible ? "is-visible" : ""} ${className}`}
      {...rest}
    >
      {children}
    </Component>
  );
}

/**
 * CircularProgressRing — Reusable SVG circular progress indicator with Forest Green / Muted Gold identity
 */
export function CircularProgressRing({
  percentage = 0,
  size = 86,
  strokeWidth = 7.5,
  trackColor = "#efe8d8",
  fillColor = "#0f4d33",
  label = "",
  className = "",
}) {
  const clamped = Math.max(0, Math.min(100, Number(percentage) || 0));
  const [animatedPct, setAnimatedPct] = useState(() =>
    getPrefersReducedMotion() ? clamped : 0,
  );

  useEffect(() => {
    if (getPrefersReducedMotion()) {
      setAnimatedPct(clamped);
      return;
    }
    const frame = window.requestAnimationFrame(() => setAnimatedPct(clamped));
    return () => window.cancelAnimationFrame(frame);
  }, [clamped]);

  const radius = 50 - strokeWidth;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (animatedPct / 100) * circumference;

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={fillColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="jg-ring-progress"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        <span className="font-serif text-base font-extrabold text-[#0f4d33]">
          <AnimatedNumber value={clamped} suffix="%" />
        </span>
        {label && (
          <span className="mt-0.5 text-[0.55rem] font-bold tracking-wider text-[#596a60] uppercase">
            {label}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * JaagoSkeleton — Warm Ivory branded shimmer skeletons avoiding spinner-heavy loading states
 */
export function JaagoSkeleton({
  variant = "dashboard",
  message = "Loading institutional workspace…",
  className = "",
}) {
  return (
    <div
      className={`jg-fade-up rounded-2xl border border-[#e3d9c7] bg-white p-6 shadow-xs ${className}`}
      role="status"
      aria-live="polite"
    >
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs font-semibold tracking-wide text-[#0f4d33]">
          <span className="h-2.5 w-2.5 rounded-full bg-[#c89b3c]/80" aria-hidden="true" />
          <span>{message}</span>
        </div>
        <div className="jg-skeleton-shimmer h-3 w-24 rounded-full" aria-hidden="true" />
      </div>

      {variant === "table" && (
        <div className="space-y-3" aria-hidden="true">
          <div className="grid grid-cols-4 gap-3 pb-2 border-b border-[#f1ebe0]">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="jg-skeleton-shimmer h-3.5 rounded-md" />
            ))}
          </div>
          {[0, 1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="flex items-center justify-between gap-4 rounded-xl border border-[#f1ebe0] bg-[#faf7f2]/55 px-4 py-3"
            >
              <div className="jg-skeleton-shimmer h-4 w-20 rounded-md" />
              <div className="jg-skeleton-shimmer h-4 flex-1 max-w-[220px] rounded-md" />
              <div className="jg-skeleton-shimmer h-4 w-24 rounded-full hidden sm:block" />
              <div className="jg-skeleton-shimmer h-7 w-20 rounded-lg" />
            </div>
          ))}
        </div>
      )}

      {variant === "cards" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-hidden="true">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="space-y-3 rounded-xl border border-[#e3d9c7]/75 bg-[#faf7f2]/65 p-4"
            >
              <div className="jg-skeleton-shimmer h-8 w-8 rounded-lg" />
              <div className="jg-skeleton-shimmer h-6 w-20 rounded-md" />
              <div className="jg-skeleton-shimmer h-3 w-28 rounded-md" />
              <div className="jg-skeleton-shimmer h-1.5 w-full rounded-full" />
            </div>
          ))}
        </div>
      )}

      {variant === "dashboard" && (
        <div className="space-y-5" aria-hidden="true">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className="space-y-2.5 rounded-xl border border-[#e3d9c7]/75 bg-[#faf7f2]/65 p-4"
              >
                <div className="jg-skeleton-shimmer h-7 w-7 rounded-lg" />
                <div className="jg-skeleton-shimmer h-3 w-16 rounded-md" />
                <div className="jg-skeleton-shimmer h-6 w-12 rounded-md" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-3 rounded-xl border border-[#e3d9c7]/70 bg-[#faf7f2]/45 p-5">
              <div className="jg-skeleton-shimmer h-4 w-44 rounded-md" />
              <div className="jg-skeleton-shimmer h-40 w-full rounded-xl" />
            </div>
            <div className="space-y-3 rounded-xl border border-[#e3d9c7]/70 bg-[#faf7f2]/45 p-5">
              <div className="jg-skeleton-shimmer h-4 w-40 rounded-md" />
              <div className="jg-skeleton-shimmer h-40 w-full rounded-xl" />
            </div>
          </div>
        </div>
      )}

      {variant === "detail" && (
        <div className="space-y-4" aria-hidden="true">
          <div className="flex items-center gap-4 rounded-xl border border-[#e3d9c7]/75 bg-[#faf7f2]/65 p-5">
            <div className="jg-skeleton-shimmer h-14 w-14 rounded-2xl shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="jg-skeleton-shimmer h-5 w-48 rounded-md" />
              <div className="jg-skeleton-shimmer h-3 w-32 rounded-md" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="jg-skeleton-shimmer h-24 rounded-xl" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
