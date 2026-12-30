import { useEffect, useRef, useState } from "react";

/**
 * Tracks whether an element is on screen. Used to pause CSS animations and
 * timers when they cannot be seen, and to reveal sections once.
 */
export function useInView<T extends Element>({
  rootMargin = "0px",
  once = false,
  initial = false,
}: { rootMargin?: string; once?: boolean; initial?: boolean } = {}) {
  const ref = useRef<T>(null);
  // `initial: true` keeps animations running until the observer says otherwise.
  const [inView, setInView] = useState(initial);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (!("IntersectionObserver" in window)) {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        if (visible) {
          setInView(true);
          if (once) observer.disconnect();
        } else if (!once) {
          setInView(false);
        }
      },
      { rootMargin },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [rootMargin, once]);

  return [ref, inView] as const;
}
