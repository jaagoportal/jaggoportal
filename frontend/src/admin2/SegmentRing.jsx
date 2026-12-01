import "./SegmentRing.css";

const SEGMENTS = 12;
const GAP_DEG = 7;

function arcPath(cx, cy, rOuter, rInner, startDeg, endDeg) {
  const rad = (deg) => ((deg - 90) * Math.PI) / 180;
  const p = (r, deg) => `${(cx + r * Math.cos(rad(deg))).toFixed(2)} ${(cy + r * Math.sin(rad(deg))).toFixed(2)}`;
  return `M ${p(rOuter, startDeg)} A ${rOuter} ${rOuter} 0 0 1 ${p(rOuter, endDeg)} L ${p(rInner, endDeg)} A ${rInner} ${rInner} 0 0 0 ${p(rInner, startDeg)} Z`;
}

const PATHS = Array.from({ length: SEGMENTS }, (_, i) => {
  const span = 360 / SEGMENTS;
  return arcPath(70, 70, 62, 42, i * span + GAP_DEG / 2, (i + 1) * span - GAP_DEG / 2);
});

/**
 * Segmented progress ring: 12 blocks around a percentage.
 * Blocks fill clockwise one after another when the value changes.
 */
export default function SegmentRing({ value = 0, total = 0, label = "present", size = 150, tone = "orange" }) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  const filled = Math.round((pct / 100) * SEGMENTS);
  return (
    <svg
      className={`sr sr-${tone}`}
      width={size}
      height={size}
      viewBox="0 0 140 140"
      role="img"
      aria-label={`${pct}% ${label}`}
    >
      {PATHS.map((d, i) => (
        <path key={i} d={d} className={i < filled ? "sr-on" : "sr-off"} style={{ transitionDelay: `${i * 45}ms` }} />
      ))}
      <text x="70" y="76" textAnchor="middle" className="sr-pct">
        {pct}%
      </text>
      <text x="70" y="94" textAnchor="middle" className="sr-label">
        {label}
      </text>
    </svg>
  );
}
