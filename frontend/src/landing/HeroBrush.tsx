/* A dry-brush paint stroke that sits behind the hero title. Static SVG:
   the rough edges come from one displacement filter, painted once. */

export default function HeroBrush() {
  return (
    <svg className="lp-brush" viewBox="0 0 900 240" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <filter id="lp-brush-rough" x="-5%" y="-20%" width="110%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035 0.22" numOctaves="3" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="22" />
        </filter>
      </defs>
      <g filter="url(#lp-brush-rough)">
        <path
          d="M34 132 C 120 70, 300 46, 470 58 S 790 62, 872 112 C 858 166, 704 196, 482 190 S 126 196, 46 166 Z"
          fill="#FBDDB0"
          opacity="0.85"
        />
        <path
          d="M90 150 C 220 112, 420 104, 600 112 S 820 128, 850 150 C 790 182, 600 200, 420 196 S 150 190, 90 150 Z"
          fill="#F9CF95"
          opacity="0.55"
        />
        <path
          d="M60 110 C 200 84, 420 76, 640 84 S 840 96, 860 104"
          stroke="#F6C27E"
          strokeWidth="5"
          strokeLinecap="round"
          fill="none"
          opacity="0.6"
        />
        <path
          d="M70 176 C 240 184, 460 186, 700 178 S 830 168, 848 160"
          stroke="#F6C27E"
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
          opacity="0.5"
        />
      </g>
      <g fill="#F6C27E" opacity="0.55">
        <circle cx="880" cy="88" r="6" />
        <circle cx="868" cy="70" r="3" />
        <circle cx="24" cy="176" r="5" />
        <circle cx="12" cy="160" r="2.5" />
      </g>
    </svg>
  );
}
