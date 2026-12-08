import { useEffect, type RefObject } from "react";

/* Shrinking hero: over the first ~half screen of scrolling the hero scales
   down (to 93% on larger screens, 97% on phones) and its corners round, so the
   blue band behind it shows around the edges and the hand-off to the next
   section reads as one motion.

   - Only transform and border-radius change, so there is no layout shift.
   - GSAP + ScrollTrigger are loaded lazily, after the page is idle, so they
     never block the first paint or the other pages' bundles.
   - Off for prefers-reduced-motion and when the visitor paused motion
     (MotionToggle adds `motion-off` to <html>). */

const SCRUB_SECONDS = 0.5;
const SCROLL_RANGE = 0.5; // fraction of the viewport height

function whenIdle(callback: () => void) {
  if ("requestIdleCallback" in window) {
    const id = window.requestIdleCallback(callback, { timeout: 1500 });
    return () => window.cancelIdleCallback(id);
  }
  const id = globalThis.setTimeout(callback, 200);
  return () => globalThis.clearTimeout(id);
}

export function useHeroShrink(heroRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;

    let disposed = false;
    let teardown = () => {};

    const cancelIdle = whenIdle(async () => {
      // Reduced motion never gets the effect, so do not download GSAP at all.
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (disposed) return;
      gsap.registerPlugin(ScrollTrigger);

      const root = document.documentElement;
      const mm = gsap.matchMedia();

      mm.add(
        {
          phone: "(max-width: 640px) and (prefers-reduced-motion: no-preference)",
          wide: "(min-width: 641px) and (prefers-reduced-motion: no-preference)",
        },
        (context) => {
          const phone = Boolean(context.conditions?.["phone"]);
          const tween = gsap.fromTo(
            hero,
            { scale: 1, borderRadius: 0 },
            {
              scale: phone ? 0.97 : 0.93,
              borderRadius: phone ? 18 : 24,
              ease: "none",
              transformOrigin: "50% 0%",
              scrollTrigger: {
                start: 0,
                end: () => window.innerHeight * SCROLL_RANGE,
                scrub: SCRUB_SECONDS,
                invalidateOnRefresh: true,
                onToggle: (self) => {
                  hero.style.willChange = self.isActive ? "transform" : "";
                },
              },
            },
          );

          // Respect the motion toggle while the page is open.
          let off = false;
          const sync = () => {
            const trigger = tween.scrollTrigger;
            const wantOff = root.classList.contains("motion-off");
            if (!trigger || wantOff === off) return;
            off = wantOff;
            if (off) {
              trigger.disable(true);
              gsap.set(hero, { clearProps: "transform,borderRadius,willChange" });
            } else {
              trigger.enable();
            }
          };
          const observer = new MutationObserver(sync);
          observer.observe(root, { attributes: true, attributeFilter: ["class"] });
          sync();

          return () => observer.disconnect();
        },
      );

      teardown = () => mm.revert();
    });

    return () => {
      disposed = true;
      cancelIdle();
      teardown();
    };
  }, [heroRef]);
}
