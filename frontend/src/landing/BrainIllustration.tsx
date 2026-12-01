/*
 * "Learning mind" illustration for the Know us section: a head in profile
 * holding a brain, turning gears, a stack of books and an idea bulb, resting
 * on an open book and a ribbon of colours.
 *
 * It is drawn flat but lit like an object: gradients give the head, brain and
 * gears volume, gears have an extruded edge and a fixed specular highlight,
 * books show three faces, and the bulb fades from fully dark to fully lit.
 * Every animation is CSS transform/opacity only (see landing.css, .kn-*).
 */

type Tone = "teal" | "blue" | "peach";

const GEAR_TONES: Record<Tone, { light: string; mid: string; rim: string; side: string }> = {
  teal: { light: "#E4FAF5", mid: "#9FDCCD", rim: "#64B9A6", side: "#4E9C8B" },
  blue: { light: "#EEF2FF", mid: "#B6C7F5", rim: "#8299E0", side: "#6479C2" },
  peach: { light: "#FFF1E3", mid: "#F8C99E", rim: "#E9A06A", side: "#CC8350" },
};

function gearPath(r: number, teeth: number) {
  const depth = r * 0.24;
  const step = (Math.PI * 2) / teeth;
  const point = (radius: number, angle: number) =>
    `${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius).toFixed(2)}`;
  const parts: string[] = [];
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    parts.push(
      `${i === 0 ? "M" : "L"} ${point(r, a)}`,
      `L ${point(r + depth, a + step * 0.16)}`,
      `L ${point(r + depth, a + step * 0.46)}`,
      `L ${point(r, a + step * 0.62)}`,
    );
  }
  return `${parts.join(" ")} Z`;
}

function Gear({
  x,
  y,
  r,
  teeth,
  tone,
  spin,
}: {
  x: number;
  y: number;
  r: number;
  teeth: number;
  tone: Tone;
  spin: "kn-cw" | "kn-ccw" | "kn-cw-slow";
}) {
  const d = gearPath(r, teeth);
  const t = GEAR_TONES[tone];
  const holes = teeth > 8 ? 5 : 4;
  return (
    <g>
      {/* soft shadow cast down-right (static) */}
      <circle cx={x + 4} cy={y + 6} r={r * 1.18} fill="url(#kn-gear-shadow)" />
      {/* extruded edge: same gear, offset, turning in sync */}
      <g transform={`translate(${x + 1.8} ${y + 2.8})`}>
        <g className={`kn-gear ${spin}`}>
          <path d={d} fill={t.side} />
        </g>
      </g>
      {/* gear face */}
      <g transform={`translate(${x} ${y})`}>
        <g className={`kn-gear ${spin}`}>
          <path d={d} fill={`url(#kn-gear-${tone})`} />
          <circle r={r * 0.66} fill="none" stroke={t.side} strokeOpacity="0.28" strokeWidth="1.2" />
          {Array.from({ length: holes }, (_, i) => {
            const a = (i * Math.PI * 2) / holes;
            return (
              <circle
                key={i}
                cx={(Math.cos(a) * r * 0.44).toFixed(2)}
                cy={(Math.sin(a) * r * 0.44).toFixed(2)}
                r={(r * 0.1).toFixed(2)}
                fill={t.side}
                opacity="0.55"
              />
            );
          })}
          <circle r={r * 0.26} fill="url(#kn-hub)" />
          <circle r={r * 0.09} fill="#4B3F63" opacity="0.5" />
        </g>
      </g>
      {/* fixed light: the shine stays put while the gear turns */}
      <circle cx={x} cy={y} r={r} fill="url(#kn-spec)" />
    </g>
  );
}

function Book({
  x,
  y,
  w,
  h,
  grad,
  top,
  side,
  className,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  grad: string;
  top: string;
  side: string;
  className: string;
}) {
  const k = 5; // depth of the 3D faces
  return (
    <g className={`kn-book ${className}`}>
      <polygon
        points={`${x},${y} ${x + k},${y - k} ${x + w + k},${y - k} ${x + w},${y}`}
        fill={top}
      />
      <polygon
        points={`${x + w},${y} ${x + w + k},${y - k} ${x + w + k},${y + h - k} ${x + w},${y + h}`}
        fill={side}
      />
      <rect x={x} y={y} width={w} height={h} fill={`url(#${grad})`} />
      <rect x={x} y={y + 10} width={w} height="3" fill="#FFFFFF" opacity="0.55" />
      <rect x={x} y={y + h - 16} width={w} height="3" fill="#FFFFFF" opacity="0.45" />
      <rect x={x + 2} y={y + 2} width="2.5" height={h - 4} rx="1" fill="#FFFFFF" opacity="0.35" />
    </g>
  );
}

const HEAD =
  "M262 42 C190 40 128 88 122 160 C120 176 114 186 106 198 L90 224 C86 231 90 236 98 237 L104 238 C102 246 106 250 104 256 C102 262 108 266 108 272 C106 284 112 292 122 296 C136 302 150 300 162 302 C172 304 178 314 178 328 L178 372 L316 372 L316 330 C352 300 372 250 372 190 C372 104 330 46 262 42 Z";

const RIBBON = ["#F7B0C2", "#F9C998", "#FADF8A", "#B5DE98", "#9CC8EE", "#C6B2F2"];

const STARS = [
  { x: 70, y: 340, r: 10, c: "#F6C343", k: "kn-t1" },
  { x: 398, y: 368, r: 8, c: "#B79CF0", k: "kn-t2" },
  { x: 120, y: 58, r: 7, c: "#F7A9BC", k: "kn-t3" },
  { x: 176, y: 26, r: 6, c: "#F6C343", k: "kn-t4" },
  { x: 420, y: 160, r: 7, c: "#F7A9BC", k: "kn-t5" },
  { x: 34, y: 270, r: 6, c: "#B79CF0", k: "kn-t2" },
];

const starPath = (x: number, y: number, r: number) =>
  `M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r} Z`;

export default function BrainIllustration() {
  return (
    <svg className="kn-art" viewBox="0 0 440 486" role="img" aria-labelledby="kn-art-title">
      <title id="kn-art-title">
        A learning mind: gears, books and a glowing idea bulb inside a head
      </title>
      <defs>
        <clipPath id="kn-head-clip">
          <path d={HEAD} />
        </clipPath>

        {/* backdrop */}
        <radialGradient id="kn-backdrop" cx="50%" cy="45%" r="55%">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.6" stopColor="#F3EEFF" />
          <stop offset="1" stopColor="#E9E1FF" />
        </radialGradient>

        {/* head */}
        <linearGradient id="kn-head" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#EFE9FF" />
          <stop offset="1" stopColor="#C9BBF4" />
        </linearGradient>
        <linearGradient id="kn-head-back" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFE9F0" />
          <stop offset="1" stopColor="#F3B6CB" />
        </linearGradient>
        <radialGradient id="kn-head-shine" cx="28%" cy="22%" r="55%">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.75" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="kn-head-shade" cx="85%" cy="95%" r="60%">
          <stop offset="0" stopColor="#7A63C9" stopOpacity="0.32" />
          <stop offset="1" stopColor="#7A63C9" stopOpacity="0" />
        </radialGradient>
        <filter id="kn-soft-shadow" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#6E58C2" floodOpacity="0.25" />
        </filter>

        {/* brain lobes */}
        <radialGradient id="kn-lobe" cx="36%" cy="30%" r="70%">
          <stop offset="0" stopColor="#FFE7EE" />
          <stop offset="0.6" stopColor="#F7B9CB" />
          <stop offset="1" stopColor="#E98FAB" />
        </radialGradient>

        {/* gears */}
        {(Object.keys(GEAR_TONES) as Tone[]).map((tone) => (
          <radialGradient key={tone} id={`kn-gear-${tone}`} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor={GEAR_TONES[tone].light} />
            <stop offset="0.62" stopColor={GEAR_TONES[tone].mid} />
            <stop offset="1" stopColor={GEAR_TONES[tone].rim} />
          </radialGradient>
        ))}
        <radialGradient id="kn-spec" cx="32%" cy="26%" r="62%">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.7" />
          <stop offset="0.45" stopColor="#FFFFFF" stopOpacity="0.12" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="kn-hub" cx="35%" cy="30%" r="70%">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.6" stopColor="#D5CDE6" />
          <stop offset="1" stopColor="#9C92B6" />
        </radialGradient>
        <radialGradient id="kn-gear-shadow" cx="50%" cy="50%" r="50%">
          <stop offset="0.55" stopColor="#5B4A9E" stopOpacity="0.22" />
          <stop offset="1" stopColor="#5B4A9E" stopOpacity="0" />
        </radialGradient>

        {/* books: front faces lit from the left */}
        {[
          ["kn-book-green", "#D9F0C8", "#A9D98C", "#86C56B"],
          ["kn-book-yellow", "#FFF1BD", "#F8D873", "#EDBE43"],
          ["kn-book-blue", "#D6EAFB", "#99C6EE", "#73ABDE"],
          ["kn-book-teal", "#D3F1EA", "#94D6C8", "#6CBFAE"],
        ].map(([id, a, b, c]) => (
          <linearGradient key={id} id={id} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={a} />
            <stop offset="0.45" stopColor={b} />
            <stop offset="1" stopColor={c} />
          </linearGradient>
        ))}

        {/* bulb */}
        <radialGradient id="kn-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#FFF7C2" stopOpacity="1" />
          <stop offset="0.35" stopColor="#FFE680" stopOpacity="0.75" />
          <stop offset="0.7" stopColor="#FFD54A" stopOpacity="0.22" />
          <stop offset="1" stopColor="#FFD54A" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="kn-glass-lit" cx="38%" cy="32%" r="70%">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.3" stopColor="#FFF6B8" />
          <stop offset="0.78" stopColor="#FFD54F" />
          <stop offset="1" stopColor="#F2AE3A" />
        </radialGradient>
        <radialGradient id="kn-glass-dim" cx="38%" cy="32%" r="70%">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.35" stopColor="#F1EDF8" />
          <stop offset="0.8" stopColor="#D5CEE6" />
          <stop offset="1" stopColor="#B4AACB" />
        </radialGradient>
        <linearGradient id="kn-metal" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#9087A8" />
          <stop offset="0.35" stopColor="#F4F1FA" />
          <stop offset="0.7" stopColor="#C2B9D6" />
          <stop offset="1" stopColor="#8A80A3" />
        </linearGradient>

        {/* open book */}
        <linearGradient id="kn-page-l" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFFDF7" />
          <stop offset="0.8" stopColor="#FBF1DE" />
          <stop offset="1" stopColor="#EAD7B4" />
        </linearGradient>
        <linearGradient id="kn-page-r" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#FFFDF7" />
          <stop offset="0.8" stopColor="#FBF1DE" />
          <stop offset="1" stopColor="#EAD7B4" />
        </linearGradient>
        <linearGradient id="kn-cover" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9B78C4" />
          <stop offset="1" stopColor="#6C4B98" />
        </linearGradient>

        {/* stars */}
        <radialGradient id="kn-star-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.9" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* soft backdrop */}
      <circle cx="236" cy="206" r="198" fill="url(#kn-backdrop)" />
      <circle cx="96" cy="90" r="46" fill="url(#kn-halo)" opacity="0.45" />

      {/* head with soft shadow, lit from the top left */}
      <g filter="url(#kn-soft-shadow)">
        <path d={HEAD} fill="url(#kn-head)" />
      </g>
      <g clipPath="url(#kn-head-clip)">
        <rect x="262" y="0" width="200" height="400" fill="url(#kn-head-back)" />
        <rect x="0" y="0" width="440" height="400" fill="url(#kn-head-shine)" />
        <rect x="0" y="0" width="440" height="400" fill="url(#kn-head-shade)" />
        <ellipse cx="128" cy="252" rx="16" ry="12" fill="#F6C3D6" opacity="0.65" />
        <ellipse cx="282" cy="236" rx="12" ry="17" fill="#F2B3C8" />
        <ellipse cx="280" cy="234" rx="6" ry="10" fill="#E897B2" opacity="0.6" />
      </g>
      <path d={HEAD} fill="none" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2" />

      {/* brain: domed lobes with folds */}
      <g filter="url(#kn-soft-shadow)">
        {[
          [270, 116, 34],
          [308, 110, 36],
          [336, 146, 30],
          [322, 184, 28],
          [286, 184, 28],
          [262, 154, 26],
        ].map(([cx, cy, r]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="url(#kn-lobe)" />
        ))}
      </g>
      <g strokeLinecap="round" fill="none">
        <g stroke="#DE7E9C" strokeWidth="3">
          <path d="M276 100 q10 -12 22 -2 q10 8 22 -2" />
          <path d="M270 140 q14 -10 26 0 q12 10 26 0 q8 -6 18 2" />
          <path d="M280 176 q12 -8 22 2 q10 8 22 -2" />
          <path d="M318 118 q-4 12 6 20" />
        </g>
        <g stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1.4">
          <path d="M277 98 q10 -12 22 -2" />
          <path d="M271 138 q14 -10 26 0" />
          <path d="M281 174 q12 -8 22 2" />
        </g>
      </g>

      {/* gears on the thinking side, meshing in opposite directions */}
      <Gear x={186} y={138} r={30} teeth={10} tone="teal" spin="kn-cw" />
      <Gear x={214} y={196} r={20} teeth={8} tone="blue" spin="kn-ccw" />
      <Gear x={160} y={196} r={13} teeth={7} tone="peach" spin="kn-cw-slow" />

      {/* books rising from the mind, each a little 3D block */}
      <Book
        x={236}
        y={122}
        w={16}
        h={132}
        grad="kn-book-green"
        top="#E9F7DD"
        side="#6FAE57"
        className="kn-b1"
      />
      <Book
        x={256}
        y={98}
        w={16}
        h={156}
        grad="kn-book-yellow"
        top="#FFF6D6"
        side="#D9A62E"
        className="kn-b2"
      />
      <Book
        x={276}
        y={114}
        w={16}
        h={140}
        grad="kn-book-blue"
        top="#E6F2FD"
        side="#5C95CB"
        className="kn-b3"
      />
      <Book
        x={296}
        y={138}
        w={14}
        h={116}
        grad="kn-book-teal"
        top="#E2F6F1"
        side="#55A897"
        className="kn-b4"
      />

      {/* idea bulb: fades from fully dark to fully lit */}
      <g transform="translate(378 74)">
        <circle r="70" fill="url(#kn-halo)" className="kn-glow" />
        <g stroke="#F6B92B" strokeWidth="3.2" strokeLinecap="round" className="kn-rays">
          <line x1="0" y1="-44" x2="0" y2="-58" />
          <line x1="31" y1="-31" x2="41" y2="-41" />
          <line x1="44" y1="0" x2="58" y2="0" />
          <line x1="-31" y1="-31" x2="-41" y2="-41" />
          <line x1="-44" y1="0" x2="-58" y2="0" />
        </g>
        <circle r="27" fill="url(#kn-glass-dim)" />
        <circle r="27" fill="url(#kn-glass-lit)" className="kn-bulb-light" />
        <path
          d="M-7 20 L-5 8 M7 20 L5 8"
          stroke="#A79DBF"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M-8 6 q4 -11 8 0 q4 -11 8 0"
          stroke="#F2A93B"
          strokeWidth="2.6"
          fill="none"
          strokeLinecap="round"
          className="kn-filament"
        />
        <ellipse
          cx="-10"
          cy="-11"
          rx="6"
          ry="9"
          fill="#FFFFFF"
          opacity="0.85"
          transform="rotate(20 -10 -11)"
        />
        <ellipse cx="9" cy="14" rx="3" ry="5" fill="#FFFFFF" opacity="0.35" />
        <rect x="-12" y="22" width="24" height="7" rx="2.5" fill="url(#kn-metal)" />
        <rect x="-11" y="29" width="22" height="6" rx="2.5" fill="url(#kn-metal)" />
        <rect x="-11" y="31.5" width="22" height="1" fill="#7E7497" opacity="0.5" />
        <path d="M-7 35 h14 l-3 6 h-8 z" fill="url(#kn-metal)" />
      </g>

      {/* open book: cover, curved pages, and a page that keeps turning */}
      <path
        d="M220 384 Q176 362 130 374 L130 400 Q176 388 220 410 Q264 388 310 400 L310 374 Q264 362 220 384 Z"
        fill="url(#kn-cover)"
      />
      <path d="M220 378 Q178 356 136 368 L136 392 Q178 380 220 402 Z" fill="url(#kn-page-l)" />
      <path d="M220 378 Q262 356 304 368 L304 392 Q262 380 220 402 Z" fill="url(#kn-page-r)" />
      <g stroke="#E3CDA4" strokeWidth="1.4" fill="none" opacity="0.9">
        <path d="M150 374 q30 -8 60 6" />
        <path d="M152 382 q30 -8 58 6" />
        <path d="M230 380 q30 -14 60 -6" />
        <path d="M230 388 q30 -14 58 -6" />
      </g>
      <line x1="220" y1="378" x2="220" y2="402" stroke="#C9AE83" strokeWidth="1.6" />
      <g className="kn-page">
        <path d="M220 378 Q262 356 304 368 L304 392 Q262 380 220 402 Z" fill="url(#kn-page-r)" />
        <g stroke="#E3CDA4" strokeWidth="1.3" fill="none">
          <path d="M232 382 q28 -12 56 -6" />
          <path d="M232 390 q28 -12 54 -6" />
        </g>
      </g>

      {/* ribbon of colours with a glossy top edge */}
      {RIBBON.map((color, i) => {
        const width = 150 - i * 22;
        const rx = 220 - width / 2;
        const ry = 416 + i * 12;
        return (
          <g key={color}>
            <rect
              x={rx}
              y={ry + 1.5}
              width={width}
              height="8"
              rx="4"
              fill="#5B4A9E"
              opacity="0.12"
            />
            <rect x={rx} y={ry} width={width} height="8" rx="4" fill={color} />
            <rect
              x={rx + 3}
              y={ry + 1}
              width={width - 6}
              height="2.6"
              rx="1.3"
              fill="#FFFFFF"
              opacity="0.5"
            />
          </g>
        );
      })}

      {/* small floating gears */}
      <Gear x={58} y={210} r={12} teeth={7} tone="peach" spin="kn-ccw" />
      <Gear x={408} y={262} r={14} teeth={8} tone="teal" spin="kn-cw-slow" />

      {/* twinkling stars with a soft glow */}
      {STARS.map((s) => (
        <g key={`${s.x}-${s.y}`} className={`kn-twinkle ${s.k}`}>
          <circle cx={s.x} cy={s.y} r={s.r * 1.6} fill="url(#kn-star-glow)" />
          <path d={starPath(s.x, s.y, s.r)} fill={s.c} />
          <circle
            cx={s.x - s.r * 0.15}
            cy={s.y - s.r * 0.15}
            r={s.r * 0.18}
            fill="#FFFFFF"
            opacity="0.9"
          />
        </g>
      ))}
    </svg>
  );
}
