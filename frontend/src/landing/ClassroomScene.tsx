/*
 * Flat, hand-built illustration for the bottom of the landing hero.
 * Story: students climb a staircase of books from Class A (LKG) to
 * Class 10, guided by a teacher and a volunteer, towards Jaago's lamp.
 * Everything is plain SVG so it stays crisp, themeable and light.
 */

import "./figures.css";
import "./schoolboy.css";

export const C = {
  ink: "#2B2118",
  inkSoft: "#5C4C3A",
  cream: "#FFF6E2",
  paper: "#FFFDF8",
  yellow: "#F6C343",
  gold: "#EFAE2B",
  red: "#E4574B",
  redDark: "#C4433A",
  sky: "#8FD0F2",
  blue: "#5FA8D3",
  blueDark: "#3F86B5",
  leaf: "#4E9A2F",
  leafLight: "#7DBF45",
  leafPale: "#A6D56E",
  leafDark: "#3B7A22",
  plum: "#5E2350",
  orange: "#F28C38",
  wood: "#8A5A35",
  board: "#2F5D46",
  chalk: "#F4F1E6",
  hair: "#1E1611",
};

export const SKIN = ["#8D5A3B", "#C68B59", "#6B4226", "#A86E46"] as const;

const GROUND = 330;
const BOOK_H = 17;
const COL_W = 48;
const COL_GAP = 4;
const LADDER_X = 604;
const BOOK_COLORS = [C.red, C.yellow, C.blue, C.leaf, C.orange, C.plum];
const CLASS_LABELS = ["A", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];

const colX = (i: number) => LADDER_X + i * (COL_W + COL_GAP);
const colTop = (i: number) => GROUND - BOOK_H * (i + 1);

type Pose = "stand" | "point" | "wave" | "reach" | "holdUp" | "book" | "namaste" | "pick";
type Arm = [number, number, number, number, number, number];

/* Idle arm motions (CSS classes in figures.css), used only when a figure has `motion`. */
const ARM_MOTION: Partial<Record<Pose, string>> = {
  point: "fg-arm-tap",
  wave: "fg-arm-wave",
  reach: "fg-arm-cheer",
};
type Prop = "stick" | "lamp" | "book" | "balloon";

type PersonProps = {
  x: number;
  y: number;
  s?: number;
  kid?: boolean;
  skin: string;
  hair?: "short" | "bun" | "puff" | "long";
  top: string;
  bottom: string;
  bottomType?: "skirt" | "pants" | "shorts";
  pose?: Pose;
  prop?: Prop;
  flip?: boolean;
  /** Optional CSS class for a gentle idle animation. */
  motion?: string;
  /** Swing the legs and arms as if walking (keyframes in figures.css). */
  walk?: boolean;
};

export function Person({
  x,
  y,
  s = 1,
  kid = false,
  skin,
  hair = "short",
  top,
  bottom,
  bottomType = "pants",
  pose = "stand",
  prop,
  flip = false,
  motion,
  walk = false,
}: PersonProps) {
  const legH = kid ? 26 : 42;
  const torsoH = kid ? 22 : 28;
  const headR = kid ? 10.5 : 10;
  const torsoW = kid ? 18 : 22;
  const arm = kid ? 20 : 26;
  const legW = kid ? 5 : 6;

  const hip = -legH;
  const sh = hip - torsoH;
  const neck = sh - 3;
  const headC = neck - headR + 1;
  const sx = torsoW / 2 - 2;
  const sy = sh + 5;

  // Each arm: shoulder x/y, curve control x/y, hand x/y.
  const down = (side: -1 | 1): Arm => [
    side * sx,
    sy,
    side * (sx + 5),
    sy + arm * 0.5,
    side * (sx + 3),
    sy + arm,
  ];
  const arms: Record<Pose, [Arm, Arm]> = {
    stand: [down(-1), down(1)],
    point: [down(-1), [sx, sy, sx + arm * 0.6, sy + 2, sx + arm, sy - arm * 0.25]],
    wave: [down(-1), [sx, sy, sx + arm * 0.55, sy - arm * 0.2, sx + arm * 0.45, sy - arm * 0.95]],
    reach: [
      [-sx, sy, 0, sy - 4, arm * 0.7, sy - arm * 0.75],
      [sx, sy, sx + arm * 0.5, sy, sx + arm * 0.8, sy - arm * 0.8],
    ],
    holdUp: [
      [-sx, sy, -sx - 6, sy - arm * 0.5, -4, sy - arm * 1.05],
      [sx, sy, sx + 6, sy - arm * 0.5, 4, sy - arm * 1.05],
    ],
    book: [
      [-sx, sy, -sx, sy + arm * 0.6, sx * 0.6, sy + arm * 0.55],
      [sx, sy, sx + 6, sy + arm * 0.5, sx + 5, sy + arm * 0.5],
    ],
    // palms together in front of the chest
    namaste: [
      [-sx, sy, -sx - 3, sy + arm * 0.55, -1.2, sy + arm * 0.3],
      [sx, sy, sx + 3, sy + arm * 0.55, 1.2, sy + arm * 0.28],
    ],
    // reaching forward and down to pick something up
    pick: [down(-1), [sx, sy, sx + arm * 0.55, sy + arm * 0.45, sx + arm * 0.75, sy + arm * 1.05]],
  };

  const hairCap = `M ${-headR - 0.6} ${headC} A ${headR + 0.6} ${headR + 0.6} 0 0 1 ${headR + 0.6} ${headC} Q 0 ${headC - headR * 0.3} ${-headR - 0.6} ${headC} Z`;
  const legColor = bottomType === "pants" ? bottom : skin;
  const handR = kid ? 2.8 : 3.2;
  const rightHand = arms[pose][1];

  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <g className={motion}>
        {/* legs and shoes */}
        <g className={walk ? "fg-leg-a" : undefined}>
          {/* invisible circle centred on the hip, so the leg swings from it */}
          {walk && <circle cx={-legW / 2 - 1.5} cy={hip} r={legH + 4} fill="none" />}
          <rect x={-legW - 1.5} y={hip} width={legW} height={legH - 2} rx={2} fill={legColor} />
          <ellipse cx={-legW / 2 + 1} cy={-1.5} rx={legW * 0.95} ry={2.8} fill={C.ink} />
        </g>
        <g className={walk ? "fg-leg-b" : undefined}>
          {walk && <circle cx={1.5 + legW / 2} cy={hip} r={legH + 4} fill="none" />}
          <rect x={1.5} y={hip} width={legW} height={legH - 2} rx={2} fill={legColor} />
          <ellipse cx={legW / 2 + 4} cy={-1.5} rx={legW * 0.95} ry={2.8} fill={C.ink} />
        </g>

        {/* back hair sits behind the head */}
        {hair === "puff" && <circle cx={-1} cy={headC - 2} r={headR * 1.28} fill={C.hair} />}
        {hair === "long" && (
          <rect
            x={-headR - 0.6}
            y={headC - 2}
            width={headR * 0.95}
            height={headR * 1.9}
            rx={3}
            fill={C.hair}
          />
        )}

        {/* torso */}
        <rect
          x={-torsoW / 2}
          y={sh}
          width={torsoW}
          height={torsoH + 5}
          rx={torsoW * 0.36}
          fill={top}
        />
        {bottomType === "skirt" && (
          <>
            <path
              d={`M ${-torsoW / 2 + 1} ${hip - 6} L ${torsoW / 2 - 1} ${hip - 6} L ${torsoW / 2 + 7} ${hip + legH * 0.6} L ${-torsoW / 2 - 7} ${hip + legH * 0.6} Z`}
              fill={bottom}
            />
            <path
              d={`M -3 ${hip - 2} L -5 ${hip + legH * 0.58} M 3 ${hip - 2} L 5 ${hip + legH * 0.58}`}
              stroke={C.ink}
              strokeOpacity={0.14}
              strokeWidth={1.4}
            />
          </>
        )}
        {bottomType === "shorts" && (
          <rect
            x={-torsoW / 2 + 1}
            y={hip - 4}
            width={torsoW - 2}
            height={legH * 0.38}
            rx={3}
            fill={bottom}
          />
        )}

        {/* neck, head, hair */}
        <rect x={-3} y={neck - 2} width={6} height={6} fill={skin} />
        <circle cx={0} cy={headC} r={headR} fill={skin} />
        <path d={hairCap} fill={C.hair} />
        {hair === "bun" && (
          <circle cx={-headR * 0.62} cy={headC - headR * 0.92} r={headR * 0.55} fill={C.hair} />
        )}
        <circle cx={headR * 0.55} cy={headC + 1} r={1.3} fill={C.ink} opacity={0.75} />

        {/* arms: the right arm (and anything it holds) can move on its own */}
        {arms[pose].map(([x1, y1, cx, cy, x2, y2], i) => (
          <g
            key={i}
            className={
              walk
                ? i === 0
                  ? "fg-leg-b"
                  : "fg-leg-a"
                : i === 1 && motion
                  ? ARM_MOTION[pose]
                  : undefined
            }
          >
            {walk && <circle cx={x1} cy={y1} r={arm * 1.15} fill="none" />}
            {i === 1 && motion && ARM_MOTION[pose] && (
              /* invisible circle centred on the shoulder, so the arm rotates around it */
              <circle cx={x1} cy={y1} r={arm * 2.3} fill="none" />
            )}
            <path
              d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`}
              stroke={top}
              strokeWidth={kid ? 5 : 6}
              strokeLinecap="round"
              fill="none"
            />
            <circle cx={x2} cy={y2} r={handR} fill={skin} />
            {i === 1 && prop === "stick" && (
              <line
                x1={x2}
                y1={y2}
                x2={x2 + arm * 0.95}
                y2={y2 - arm * 0.45}
                stroke={C.wood}
                strokeWidth={2.2}
                strokeLinecap="round"
              />
            )}
          </g>
        ))}

        {/* props held with both hands */}
        {prop === "book" && (
          <g transform={`translate(${sx * 0.6 - 3} ${sy + arm * 0.55 - 10})`}>
            <rect width={15} height={12} rx={1.6} fill={C.red} />
            <rect x={11} y={1.5} width={2.5} height={9} fill={C.paper} />
          </g>
        )}
        {prop === "lamp" && (
          <g transform={`translate(0 ${sy - arm * 1.05 - 3})`}>
            <circle cx={0} cy={-10} r={20} fill={C.yellow} opacity={0.28} className="lp-glow" />
            <path d="M -10 0 Q 0 10 10 0 Z" fill={C.plum} />
            <rect x={-10} y={-1.5} width={20} height={2.5} rx={1.2} fill={C.redDark} />
            <g className="lp-flame">
              <path d="M 0 -19 C 7 -11 7 -4 0 -1 C -7 -4 -7 -11 0 -19 Z" fill={C.gold} />
              <path d="M 0 -12 C 3 -8 3 -4 0 -2.5 C -3 -4 -3 -8 0 -12 Z" fill={C.red} />
            </g>
          </g>
        )}
        {prop === "balloon" && (
          <g className="lp-balloon">
            <path
              d={`M ${rightHand[4]} ${rightHand[5]} Q ${rightHand[4] + 10} ${rightHand[5] - 24} ${rightHand[4] + 6} ${rightHand[5] - 46}`}
              stroke={C.inkSoft}
              strokeWidth={1}
              fill="none"
            />
            <ellipse cx={rightHand[4] + 6} cy={rightHand[5] - 57} rx={9} ry={11} fill={C.red} />
            <ellipse
              cx={rightHand[4] + 3}
              cy={rightHand[5] - 61}
              rx={2.4}
              ry={3.4}
              fill={C.paper}
              opacity={0.5}
            />
          </g>
        )}
      </g>
    </g>
  );
}

function Cloud({ x, y, s = 1, delay = 0 }: { x: number; y: number; s?: number; delay?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className="lp-cloud" style={{ animationDelay: `${delay}s` }} fill={C.paper} opacity={0.95}>
        <ellipse cx={0} cy={0} rx={36} ry={13} />
        <circle cx={-12} cy={-8} r={13} />
        <circle cx={9} cy={-12} r={17} />
      </g>
    </g>
  );
}

function Bush({
  x,
  y = GROUND,
  s = 1,
  tone = C.leafLight,
}: {
  x: number;
  y?: number;
  s?: number;
  tone?: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle cx={-16} cy={-9} r={13} fill={C.leaf} />
      <circle cx={2} cy={-16} r={18} fill={tone} />
      <circle cx={20} cy={-8} r={12} fill={C.leaf} />
      <rect x={-30} y={-9} width={62} height={9} fill={tone} />
    </g>
  );
}

function School() {
  return (
    <g>
      {/* left classroom block */}
      <rect x={70} y={212} width={180} height={118} fill={C.cream} />
      <polygon points="58,216 112,160 262,160 262,216" fill={C.red} />
      {Array.from({ length: 12 }, (_, i) => (
        <line
          key={i}
          x1={124 + i * 12}
          y1={163}
          x2={118 + i * 12}
          y2={214}
          stroke={C.redDark}
          strokeWidth={3}
        />
      ))}
      {/* sun drawing */}
      <g transform="translate(102 248)">
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4;
          return (
            <line
              key={i}
              x1={Math.round(Math.cos(a) * 16 * 100) / 100}
              y1={Math.round(Math.sin(a) * 16 * 100) / 100}
              x2={Math.round(Math.cos(a) * 21 * 100) / 100}
              y2={Math.round(Math.sin(a) * 21 * 100) / 100}
              stroke={C.gold}
              strokeWidth={2.4}
              strokeLinecap="round"
            />
          );
        })}
        <circle r={12} fill={C.yellow} />
        <path
          d="M -5 2 Q 0 7 5 2"
          stroke={C.wood}
          strokeWidth={1.6}
          fill="none"
          strokeLinecap="round"
        />
        <circle cx={-4} cy={-3} r={1.3} fill={C.wood} />
        <circle cx={4} cy={-3} r={1.3} fill={C.wood} />
      </g>
      <rect x={140} y={234} width={84} height={40} rx={3} fill={C.sky} />
      <line x1={182} y1={234} x2={182} y2={274} stroke={C.paper} strokeWidth={3} />
      <line x1={140} y1={254} x2={224} y2={254} stroke={C.paper} strokeWidth={3} />

      {/* entrance block with gable */}
      <rect x={250} y={196} width={86} height={134} fill={C.yellow} />
      <polygon points="244,200 293,150 342,200" fill={C.gold} />
      <polyline
        points="238,204 293,144 348,204"
        fill="none"
        stroke={C.red}
        strokeWidth={9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x={262} y={214} width={62} height={19} rx={5} fill={C.plum} />
      <text
        x={293}
        y={228}
        textAnchor="middle"
        fontSize={11}
        fontWeight={700}
        letterSpacing={1.5}
        fill="#FFE7B0"
      >
        JAAGO
      </text>
      {/* doorway, with a door that swings open when the student goes in */}
      <rect x={274} y={250} width={38} height={80} rx={2} fill="#6B2C24" />
      <rect x={276} y={252} width={34} height={20} fill="#F6C343" opacity={0.35} />
      <g className="sb-door">
        <rect x={274} y={250} width={38} height={80} rx={2} fill={C.red} />
        <rect x={281} y={258} width={24} height={30} rx={2} fill={C.redDark} opacity={0.35} />
        <circle cx={305} cy={292} r={2.3} fill={C.yellow} />
      </g>
      {/* lamp on the gable */}
      <g transform="translate(293 138)">
        <path d="M -7 0 Q 0 7 7 0 Z" fill={C.plum} />
        <g className="lp-flame">
          <path d="M 0 -13 C 5 -8 5 -3 0 -1 C -5 -3 -5 -8 0 -13 Z" fill={C.gold} />
          <path d="M 0 -8 C 2 -5.5 2 -3 0 -2 C -2 -3 -2 -5.5 0 -8 Z" fill={C.red} />
        </g>
      </g>

      {/* flowers */}
      {Array.from({ length: 6 }, (_, i) => {
        const fx = 84 + i * 26;
        return (
          <g key={i}>
            <line
              x1={fx}
              y1={GROUND}
              x2={fx}
              y2={GROUND - 16}
              stroke={C.leafDark}
              strokeWidth={2}
            />
            <circle cx={fx} cy={GROUND - 20} r={6} fill={i % 2 ? C.red : C.yellow} />
            <circle cx={fx} cy={GROUND - 20} r={2.2} fill={C.plum} />
          </g>
        );
      })}
    </g>
  );
}

function Chalkboard() {
  return (
    <g>
      <line
        x1={404}
        y1={GROUND}
        x2={426}
        y2={222}
        stroke={C.wood}
        strokeWidth={5}
        strokeLinecap="round"
      />
      <line
        x1={490}
        y1={GROUND}
        x2={468}
        y2={222}
        stroke={C.wood}
        strokeWidth={5}
        strokeLinecap="round"
      />
      <rect
        x={378}
        y={202}
        width={140}
        height={84}
        rx={5}
        fill={C.board}
        stroke={C.wood}
        strokeWidth={6}
      />
      <text
        x={448}
        y={236}
        textAnchor="middle"
        fontSize={22}
        fontStyle="italic"
        fill={C.chalk}
        className="lp-chalk"
      >
        A B C
      </text>
      <text
        x={448}
        y={268}
        textAnchor="middle"
        fontSize={22}
        fontStyle="italic"
        fill={C.chalk}
        className="lp-chalk"
      >
        1 2 3
      </text>
      <rect x={392} y={286} width={24} height={4} rx={2} fill={C.paper} />
    </g>
  );
}

function BookLadder() {
  return (
    <g>
      {CLASS_LABELS.map((label, i) => {
        const x = colX(i);
        return (
          <g key={label}>
            {Array.from({ length: i + 1 }, (_, b) => {
              const seed = (i * 7 + b * 3) % 5;
              const bx = x + (seed - 2) * 1.6;
              const bw = COL_W - (seed % 3) * 2;
              const by = GROUND - BOOK_H * (b + 1);
              const color = BOOK_COLORS[(i + b * 2) % BOOK_COLORS.length];
              return (
                <g key={b}>
                  <rect x={bx} y={by + 1} width={bw} height={BOOK_H - 2} rx={4} fill={color} />
                  <rect
                    x={bx + bw - 11}
                    y={by + 3.5}
                    width={8}
                    height={BOOK_H - 7}
                    rx={1.5}
                    fill={C.paper}
                  />
                  <line
                    x1={bx + bw - 10}
                    y1={by + 7}
                    x2={bx + bw - 4}
                    y2={by + 7}
                    stroke={C.inkSoft}
                    strokeOpacity={0.3}
                  />
                  <line
                    x1={bx + bw - 10}
                    y1={by + 10}
                    x2={bx + bw - 4}
                    y2={by + 10}
                    stroke={C.inkSoft}
                    strokeOpacity={0.3}
                  />
                  <rect
                    x={bx + 6}
                    y={by + 1}
                    width={4}
                    height={BOOK_H - 2}
                    fill={C.paper}
                    opacity={0.32}
                  />
                </g>
              );
            })}
            {/* class badge in front of each step */}
            <g transform={`translate(${x + COL_W / 2} ${GROUND + 24})`}>
              <circle r={13} fill={C.paper} stroke={C.ink} strokeWidth={1.6} />
              <text
                y={4.5}
                textAnchor="middle"
                fontSize={label.length > 1 ? 11.5 : 13}
                fontWeight={700}
                fill={C.ink}
              >
                {label}
              </text>
            </g>
          </g>
        );
      })}
      <text
        x={LADDER_X - 14}
        y={GROUND + 29}
        textAnchor="end"
        fontSize={11}
        fontWeight={700}
        letterSpacing={2}
        fill={C.inkSoft}
      >
        CLASS
      </text>
    </g>
  );
}

function Tree({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x={-6} y={236} width={12} height={GROUND - 236} rx={3} fill={C.wood} />
      <path
        d={`M 0 ${GROUND - 40} L 14 ${GROUND - 60}`}
        stroke={C.wood}
        strokeWidth={4}
        strokeLinecap="round"
      />
      <circle cx={-26} cy={232} r={28} fill={C.leaf} />
      <circle cx={24} cy={228} r={30} fill={C.leaf} />
      <circle cx={0} cy={206} r={40} fill={C.leafLight} />
      <circle cx={-14} cy={196} r={14} fill={C.leafPale} opacity={0.7} />
    </g>
  );
}

function Swing() {
  return (
    <g>
      <line
        x1={1318}
        y1={GROUND}
        x2={1322}
        y2={228}
        stroke={C.ink}
        strokeWidth={4}
        strokeLinecap="round"
      />
      <line
        x1={1422}
        y1={GROUND}
        x2={1418}
        y2={228}
        stroke={C.ink}
        strokeWidth={4}
        strokeLinecap="round"
      />
      <line
        x1={1312}
        y1={228}
        x2={1428}
        y2={228}
        stroke={C.ink}
        strokeWidth={5}
        strokeLinecap="round"
      />
      <g className="lp-swing">
        <line x1={1356} y1={230} x2={1356} y2={300} stroke={C.ink} strokeWidth={1.6} />
        <line x1={1384} y1={230} x2={1384} y2={300} stroke={C.ink} strokeWidth={1.6} />
        <rect x={1348} y={299} width={44} height={6} rx={2} fill={C.wood} />
        {/* seated child */}
        <path
          d="M 1366 296 L 1386 297 L 1396 318"
          stroke={C.yellow}
          strokeWidth={6}
          strokeLinecap="round"
          fill="none"
        />
        <ellipse cx={1399} cy={320} rx={5} ry={2.6} fill={C.ink} />
        <rect x={1360} y={272} width={16} height={26} rx={6} fill={C.red} />
        <path
          d="M 1362 278 Q 1358 262 1357 248"
          stroke={C.red}
          strokeWidth={4.5}
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M 1374 278 Q 1381 262 1383 248"
          stroke={C.red}
          strokeWidth={4.5}
          strokeLinecap="round"
          fill="none"
        />
        <circle cx={1357} cy={247} r={2.6} fill={SKIN[1]} />
        <circle cx={1383} cy={247} r={2.6} fill={SKIN[1]} />
        <circle cx={1368} cy={258} r={11.5} fill={C.hair} />
        <circle cx={1369} cy={262} r={9} fill={SKIN[1]} />
        <circle cx={1373} cy={262} r={1.2} fill={C.ink} opacity={0.75} />
      </g>
    </g>
  );
}

function Backpack({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M -3 -15 q 3 -5 6 0" stroke={C.redDark} strokeWidth={1.6} fill="none" />
      <rect x={-6} y={-15} width={12} height={15} rx={3} fill={C.orange} />
      <rect x={-6} y={-15} width={12} height={6} rx={3} fill={C.redDark} />
      <rect x={-3.5} y={-6} width={7} height={4.5} rx={1.2} fill={C.yellow} opacity={0.9} />
    </g>
  );
}

/*
 * The student on step 3 lives a little story on a 46-second loop
 * (keyframes in schoolboy.css): wave, walk down, pick up the backpack from
 * step 2, namaste to the teacher, walk into school, come back out ten seconds
 * later, return the bag and wave again.
 */
function SchoolBoy() {
  const look = {
    s: 0.68,
    kid: true,
    skin: SKIN[2],
    hair: "short" as const,
    top: C.leaf,
    bottom: C.blueDark,
    bottomType: "shorts" as const,
  };
  return (
    <g>
      <g className="sb-bag-step">
        <Backpack x={colX(2) + 14} y={colTop(2)} />
      </g>
      <g className="sb-path">
        <g className="sb-face">
          {/* bag on his back, drawn behind the body */}
          <g className="sb-bag-back" transform="translate(-7.5 -17) scale(0.62)">
            <Backpack x={0} y={0} />
          </g>
          <g className="sb-pose sb-pose-wave">
            <Person x={0} y={0} {...look} pose="wave" motion="sb-on" />
          </g>
          <g className="sb-pose sb-pose-walk">
            <g className="sb-walkbob">
              <Person x={0} y={0} {...look} pose="stand" walk />
            </g>
          </g>
          {/* bending down to pick up / put down the backpack */}
          <g className="sb-pose sb-pose-pick">
            <Person x={0} y={0} {...look} pose="pick" />
            <g className="sb-bag-hand" transform="translate(15 -1) scale(0.62)">
              <Backpack x={0} y={0} />
            </g>
          </g>
          <g className="sb-pose sb-pose-namaste">
            <Person x={0} y={0} {...look} pose="namaste" />
          </g>
        </g>
      </g>
    </g>
  );
}

export default function ClassroomScene() {
  return (
    <svg
      className="lp-scene-svg"
      viewBox="0 0 1440 380"
      preserveAspectRatio="xMidYMax slice"
      role="img"
      aria-labelledby="lp-scene-title"
    >
      <title id="lp-scene-title">
        Students climbing a staircase of books from Class A (LKG) to Class 10, helped by a teacher
        and a volunteer, towards the Jaago lamp
      </title>
      <defs>
        <filter id="lp-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.85"
            numOctaves="2"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncA type="table" tableValues="0 0.16" />
          </feComponentTransfer>
        </filter>
        <clipPath id="lp-ground-clip">
          <path d="M0 296 C 200 256, 380 272, 560 286 S 900 252, 1080 272 S 1340 256, 1440 266 L1440 380 L0 380 Z" />
        </clipPath>
      </defs>

      {/* sky details */}
      <circle cx={1352} cy={86} r={70} fill={C.yellow} opacity={0.18} />
      <circle cx={1352} cy={86} r={44} fill={C.yellow} opacity={0.75} />
      <Cloud x={170} y={86} s={1.1} />
      <Cloud x={760} y={58} s={0.85} delay={-6} />
      <Cloud x={1040} y={104} s={0.7} delay={-11} />
      {/* birds gliding with flapping wings */}
      {[
        { x: 548, y: 96, k: 1 },
        { x: 584, y: 80, k: 0.85 },
        { x: 520, y: 70, k: 0.7 },
      ].map((bird, i) => (
        <g key={i} transform={`translate(${bird.x} ${bird.y}) scale(${bird.k})`}>
          <g className={`lp-bird lp-bird-${i + 1}`}>
            <path
              className="lp-wing"
              d="M 0 0 q 6 -6 12 0 q 6 -6 12 0"
              stroke={C.inkSoft}
              strokeWidth={2}
              fill="none"
              strokeLinecap="round"
            />
          </g>
        </g>
      ))}

      {/* hills and ground */}
      <path
        d="M0 296 C 200 256, 380 272, 560 286 S 900 252, 1080 272 S 1340 256, 1440 266 L1440 380 L0 380 Z"
        fill="#E2EDCB"
      />
      <path
        d="M0 330 C 260 318, 520 326, 720 322 S 1180 316, 1440 326 L1440 380 L0 380 Z"
        fill="#C3DE9C"
      />
      <path
        d="M0 352 C 300 344, 640 350, 900 346 S 1260 344, 1440 350 L1440 380 L0 380 Z"
        fill="#AFD283"
      />
      <rect width="1440" height="380" filter="url(#lp-grain)" clipPath="url(#lp-ground-clip)" />

      <Bush x={44} s={0.9} />
      <School />
      <Bush x={352} s={0.75} tone={C.leafPale} />
      <Chalkboard />

      {/* teacher at the board */}
      <Person
        x={552}
        y={GROUND}
        skin={SKIN[0]}
        hair="bun"
        top={C.blue}
        bottom={C.yellow}
        bottomType="skirt"
        pose="point"
        prop="stick"
        flip
        motion="lp-sway lp-d2"
      />

      <BookLadder />

      {/* students on the staircase */}
      <Person
        x={colX(0) + 24}
        y={colTop(0)}
        s={0.62}
        kid
        skin={SKIN[1]}
        hair="puff"
        top={C.yellow}
        bottom={C.red}
        bottomType="skirt"
        pose="stand"
        prop="balloon"
        motion="lp-kid lp-d1"
      />
      <SchoolBoy />
      <Person
        x={colX(6) + 24}
        y={colTop(6)}
        s={0.74}
        kid
        skin={SKIN[3]}
        hair="long"
        top={C.orange}
        bottom={C.plum}
        bottomType="skirt"
        pose="book"
        prop="book"
        motion="lp-kid lp-d3"
      />
      <Person
        x={colX(10) + 24}
        y={colTop(10)}
        s={0.82}
        kid
        skin={SKIN[0]}
        hair="short"
        top={C.blue}
        bottom={C.ink}
        pose="holdUp"
        prop="lamp"
        motion="fg-lift lp-d4"
      />

      {/* volunteer cheering the student at the top */}
      <Person
        x={1206}
        y={GROUND}
        skin={SKIN[2]}
        hair="short"
        top={C.leafDark}
        bottom={C.ink}
        pose="reach"
        flip
        motion="lp-sway"
      />

      <Tree x={1268} />
      <Swing />
      <Bush x={1440} s={0.8} />
    </svg>
  );
}
