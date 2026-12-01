import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import "./MotionToggle.css";

const KEY = "jaago_motion";

/* Small floating button that pauses or resumes every decorative animation.
   Moving content should always be pausable, and the choice is remembered. */
export default function MotionToggle() {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    try {
      setPaused(localStorage.getItem(KEY) === "off");
    } catch {
      /* storage unavailable */
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("motion-off", paused);
  }, [paused]);

  const toggle = () => {
    setPaused((current) => {
      const next = !current;
      try {
        localStorage.setItem(KEY, next ? "off" : "on");
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  };

  return (
    <button
      type="button"
      className="motion-toggle"
      onClick={toggle}
      aria-pressed={paused}
      aria-label={paused ? "Play animations" : "Pause animations"}
      title={paused ? "Play animations" : "Pause animations"}
    >
      {paused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
      <span>{paused ? "Play motion" : "Pause motion"}</span>
    </button>
  );
}
