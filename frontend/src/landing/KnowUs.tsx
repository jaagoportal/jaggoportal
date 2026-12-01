import { useEffect, useState } from "react";
import { CalendarDays, ClipboardCheck, GraduationCap, ListChecks, ShieldCheck } from "lucide-react";

import BrainIllustration from "./BrainIllustration";
import { useInView } from "./useInView";

/* Moments from Jaago. Captions describe what each photo shows; edit them here. */
const MOMENTS = [
  {
    src: "/know/classroom.webp",
    width: 720,
    height: 480,
    tag: "Classroom",
    title: "Our learning centre",
    text: "Volunteers and students at the Jaago learning centre, with the day's maths lesson still on the board.",
  },
  {
    src: "/know/best-out-of-waste.webp",
    width: 720,
    height: 720,
    tag: "Activity",
    title: "Best out of waste",
    text: "Students turned plastic bottles and old tyres into planters, and took home a sapling each.",
  },
  {
    src: "/know/plastic-free.webp",
    width: 720,
    height: 720,
    tag: "Awareness",
    title: "Say no to single-use plastic",
    text: "Team Jaago's youngest learners joined an awareness drive for a cleaner, greener city.",
  },
  {
    src: "/know/kala-bhoomi.webp",
    width: 720,
    height: 720,
    tag: "Field trip, 2019",
    title: "Visit to Kala Bhoomi",
    text: "An educational trip to Kala Bhoomi, the Odisha crafts museum, to see traditional art up close.",
  },
  {
    src: "/know/on-stage.webp",
    width: 720,
    height: 720,
    tag: "Culture, 2019",
    title: "On stage",
    text: "Students performed a dance in front of an audience at a cultural programme.",
  },
];

const PORTAL_FACTS = [
  {
    icon: GraduationCap,
    title: "Class A (LKG) to Class 10",
    text: "Every class is its own group, so each volunteer teaches exactly the right students.",
  },
  {
    icon: ClipboardCheck,
    title: "Daily attendance",
    text: "Admin 1 marks students and volunteers present in one short, timed session.",
  },
  {
    icon: CalendarDays,
    title: "Duty planned a day ahead",
    text: "Admin 2 assigns tomorrow's classes and emails each volunteer their task and lesson file.",
  },
  {
    icon: ListChecks,
    title: "Homework that counts",
    text: "The checking team reviews homework, and completed work earns students XP.",
  },
  {
    icon: ShieldCheck,
    title: "Fair and accountable",
    text: "Repeated absences raise a caution, and removed volunteers can ask for access again.",
  },
];

const SLIDE_MS = 5000;

export default function KnowUs() {
  const [sectionRef, inView] = useInView<HTMLElement>({ rootMargin: "120px", initial: true });
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const running = inView && !hovered;

  // Advance every five seconds while the carousel is on screen and not hovered.
  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(
      () => setIndex((current) => (current + 1) % MOMENTS.length),
      SLIDE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [index, running]);

  const moment = MOMENTS[index] ?? MOMENTS[0]!;

  return (
    <section
      id="know"
      ref={sectionRef}
      className={`kn ${inView ? "" : "lp-paused"}`}
      aria-labelledby="kn-title"
    >
      <div className="kn-head">
        <p className="lp-kicker">Know us</p>
        <h2 id="kn-title">Learning that lights up young minds</h2>
      </div>

      <div className="kn-grid">
        <div className="kn-art-card">
          <BrainIllustration />
        </div>

        <div className="kn-side">
          <article
            className="kn-card kn-moments"
            aria-roledescription="carousel"
            aria-label="Jaago moments"
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            onFocus={() => setHovered(true)}
            onBlur={() => setHovered(false)}
          >
            <div className="kn-photo">
              {MOMENTS.map((item, i) => (
                <img
                  key={item.src}
                  src={item.src}
                  width={item.width}
                  height={item.height}
                  alt={item.title}
                  loading="lazy"
                  decoding="async"
                  className={i === index ? "is-active" : ""}
                  aria-hidden={i === index ? undefined : true}
                />
              ))}
            </div>
            <div className="kn-moment-text" aria-live={running ? "off" : "polite"}>
              <span className="kn-tag">{moment.tag}</span>
              <h3 key={moment.title} className="kn-fade">
                {moment.title}
              </h3>
              <p key={moment.text} className="kn-fade">
                {moment.text}
              </p>
              <div className="kn-dots" role="tablist" aria-label="Choose a moment">
                {MOMENTS.map((item, i) => (
                  <button
                    key={item.src}
                    type="button"
                    role="tab"
                    aria-selected={i === index}
                    aria-label={item.title}
                    className={i === index ? "is-active" : ""}
                    onClick={() => setIndex(i)}
                  >
                    {i === index && (
                      <span key={index} className={`kn-progress ${running ? "" : "is-paused"}`} />
                    )}
                  </button>
                ))}
              </div>
            </div>
          </article>

          <article className="kn-card kn-facts">
            <h3>Inside the teaching portal</h3>
            <ul>
              {PORTAL_FACTS.map(({ icon: Icon, title, text }) => (
                <li key={title}>
                  <span className="kn-fact-icon" aria-hidden="true">
                    <Icon size={18} strokeWidth={2.1} />
                  </span>
                  <span>
                    <strong>{title}</strong>
                    <span>{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </article>
        </div>
      </div>
    </section>
  );
}
