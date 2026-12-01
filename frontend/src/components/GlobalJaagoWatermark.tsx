import "./GlobalJaagoWatermark.css";

/**
 * GlobalJaagoWatermark
 *
 * Mounted once at root layout level (__root.tsx) so the official Jaago logo
 * renders reliably in Forest Green (#0F4D33) behind page content across every
 * route without nested layout duplication or obstructing interactive UI.
 */
export default function GlobalJaagoWatermark() {
  return (
    <div className="global-jaago-watermark" aria-hidden="true">
      <img
        src="/jaago-bg-watermark.png"
        alt=""
        className="global-jaago-watermark-img"
        aria-hidden="true"
        draggable={false}
        decoding="async"
      />
    </div>
  );
}
