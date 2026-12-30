/* Micro-interactions shared by every page, wired with a few delegated
   listeners on the document (no per-element handlers, no React re-renders).

   1. Wind-up on main action buttons: pressing (pointer, Enter or Space) pulls
      the button back to ~0.97; releasing overshoots to ~1.03 and settles.
      Purely visual: the click and navigation happen at the normal time.
   2. Card follow-through on touch screens: a tap marks the card with
      `fx-touched` for a moment so it gets the same effect as hover/focus.

   Styling lives in styles.css (.fx-winding, .fx-releasing, .fx-card ...).
   Nothing runs when the visitor prefers reduced motion or paused motion. */

const WINDUP_SELECTOR = ".lp-btn-solid, .lp-card-cta, .signup-button, [data-windup]";
const CARD_SELECTOR = ".fx-card";
const RELEASE_FALLBACK_MS = 400;
const TOUCH_HOLD_MS = 450;

function motionAllowed() {
  return (
    !document.documentElement.classList.contains("motion-off") &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function windupTarget(event: Event) {
  const target = event.target as Element | null;
  const el = target?.closest?.(WINDUP_SELECTOR) as HTMLElement | null;
  if (!el || el.matches(":disabled, [aria-disabled='true']")) return null;
  return el;
}

function windUp(el: HTMLElement) {
  el.classList.remove("fx-releasing");
  el.classList.add("fx-winding");
}

function release(el: HTMLElement) {
  if (!el.classList.contains("fx-winding")) return;
  el.classList.remove("fx-winding");
  // Restart the release animation even if it is still running.
  void el.offsetWidth;
  el.classList.add("fx-releasing");
  const done = () => el.classList.remove("fx-releasing");
  el.addEventListener("animationend", done, { once: true });
  window.setTimeout(done, RELEASE_FALLBACK_MS);
}

export function installMicroInteractions() {
  let pressed: HTMLElement | null = null;
  const touchTimers = new WeakMap<Element, number>();

  const onPointerDown = (event: PointerEvent) => {
    if (!motionAllowed()) return;

    if (event.button === 0) {
      const el = windupTarget(event);
      if (el) {
        pressed = el;
        windUp(el);
      }
    }

    if (event.pointerType === "touch") {
      const card = (event.target as Element | null)?.closest?.(CARD_SELECTOR);
      if (card) {
        window.clearTimeout(touchTimers.get(card));
        card.classList.add("fx-touched");
      }
    }
  };

  const onPointerEnd = (event: PointerEvent) => {
    if (pressed) {
      release(pressed);
      pressed = null;
    }
    if (event.pointerType === "touch") {
      const card = (event.target as Element | null)?.closest?.(CARD_SELECTOR);
      if (card) {
        const delay = event.type === "pointercancel" ? 0 : TOUCH_HOLD_MS;
        touchTimers.set(
          card,
          window.setTimeout(() => card.classList.remove("fx-touched"), delay),
        );
      }
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.repeat || (event.key !== "Enter" && event.key !== " ")) return;
    if (!motionAllowed()) return;
    const el = windupTarget(event);
    if (el) {
      pressed = el;
      windUp(el);
    }
  };

  const onKeyUp = (event: KeyboardEvent) => {
    if ((event.key === "Enter" || event.key === " ") && pressed) {
      release(pressed);
      pressed = null;
    }
  };

  const onBlur = () => {
    if (pressed) {
      pressed.classList.remove("fx-winding");
      pressed = null;
    }
  };

  const options = { passive: true, capture: true } as const;
  document.addEventListener("pointerdown", onPointerDown, options);
  document.addEventListener("pointerup", onPointerEnd, options);
  document.addEventListener("pointercancel", onPointerEnd, options);
  document.addEventListener("keydown", onKeyDown, true);
  document.addEventListener("keyup", onKeyUp, true);
  window.addEventListener("blur", onBlur);

  return () => {
    document.removeEventListener("pointerdown", onPointerDown, options);
    document.removeEventListener("pointerup", onPointerEnd, options);
    document.removeEventListener("pointercancel", onPointerEnd, options);
    document.removeEventListener("keydown", onKeyDown, true);
    document.removeEventListener("keyup", onKeyUp, true);
    window.removeEventListener("blur", onBlur);
  };
}
