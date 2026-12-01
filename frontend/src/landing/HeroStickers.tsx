/* Small hand-drawn style doodles that float around the hero headline. */

// Rounded so server and browser render identical numbers (no hydration warning).
const round2 = (n: number) => Math.round(n * 100) / 100;

export default function HeroStickers() {
  return (
    <div className="lp-stickers" aria-hidden="true">
      <svg className="lp-sticker lp-sticker-apple" viewBox="0 0 64 64">
        <path
          d="M32 18c-4-6-14-7-19 0-6 8-3 26 7 33 4 3 8 2 12 0 4 2 8 3 12 0 10-7 13-25 7-33-5-7-15-6-19 0z"
          fill="#E4574B"
        />
        <path
          d="M24 22c-4 1-7 5-7 10"
          stroke="#FFFDF8"
          strokeOpacity=".55"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M32 19c0-5 2-9 6-11"
          stroke="#8A5A35"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
        <path d="M36 12c4-5 11-5 14-2-4 5-10 6-14 2z" fill="#4E9A2F" />
      </svg>

      <svg className="lp-sticker lp-sticker-book" viewBox="0 0 80 56">
        <path
          d="M40 12C30 6 16 5 6 8v38c10-3 24-2 34 4z"
          fill="#FFFDF8"
          stroke="#2B2118"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M40 12c10-6 24-7 34-4v38c-10-3-24-2-34 4z"
          fill="#FFFDF8"
          stroke="#2B2118"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M14 18c7-1 14 0 20 3M14 26c7-1 14 0 20 3M46 21c6-3 13-4 20-3M46 29c6-3 13-4 20-3"
          stroke="#5FA8D3"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path d="M40 12v38" stroke="#2B2118" strokeWidth="2.5" />
      </svg>

      <svg className="lp-sticker lp-sticker-pencil" viewBox="0 0 80 24">
        <rect x="14" y="4" width="50" height="16" rx="2" fill="#F6C343" />
        <rect x="14" y="4" width="50" height="5" fill="#EFAE2B" />
        <rect x="64" y="4" width="10" height="16" rx="3" fill="#E4574B" />
        <rect x="60" y="4" width="5" height="16" fill="#C9C2B5" />
        <path d="M14 4L2 12l12 8z" fill="#F3D9B1" />
        <path d="M6 9.5L2 12l4 2.5z" fill="#2B2118" />
      </svg>

      <svg className="lp-sticker lp-sticker-block" viewBox="0 0 60 60">
        <rect x="6" y="10" width="44" height="44" rx="8" fill="#5E2350" />
        <rect x="10" y="6" width="44" height="44" rx="8" fill="#8E5BA8" />
        <text
          x="32"
          y="39"
          textAnchor="middle"
          fontSize="26"
          fontWeight="700"
          fill="#FFF6E2"
          fontFamily="Fraunces, Georgia, serif"
        >
          A
        </text>
      </svg>

      {/* vintage pocket watch with slowly turning hands */}
      <svg className="lp-sticker lp-sticker-clock" viewBox="0 0 80 96">
        <path
          d="M33 10a7 7 0 0 1 14 0"
          stroke="#B88A2E"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
        />
        <rect x="35" y="11" width="10" height="9" rx="2.5" fill="#D6A743" />
        <circle cx="40" cy="58" r="36" fill="#C8962F" />
        <circle cx="40" cy="58" r="32" fill="#E9C46A" />
        <circle cx="40" cy="58" r="27" fill="#FFF9EC" stroke="#B88A2E" strokeWidth="1.5" />
        <g stroke="#3B2E1E" strokeLinecap="round">
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i * Math.PI) / 6;
            const long = i % 3 === 0;
            return (
              <line
                key={i}
                x1={round2(40 + Math.sin(a) * (long ? 19 : 21))}
                y1={round2(58 - Math.cos(a) * (long ? 19 : 21))}
                x2={round2(40 + Math.sin(a) * 24)}
                y2={round2(58 - Math.cos(a) * 24)}
                strokeWidth={long ? 2.4 : 1.3}
              />
            );
          })}
        </g>
        <circle cx="40" cy="68" r="6" fill="none" stroke="#C8962F" strokeWidth="1" opacity="0.6" />
        <g className="lp-hand lp-hand-hour">
          <circle cx="40" cy="58" r="20" fill="none" />
          <line
            x1="40"
            y1="58"
            x2="40"
            y2="45"
            stroke="#3B2E1E"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
        <g className="lp-hand lp-hand-minute">
          <circle cx="40" cy="58" r="22" fill="none" />
          <line
            x1="40"
            y1="58"
            x2="40"
            y2="38"
            stroke="#3B2E1E"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
        <circle cx="40" cy="58" r="2.6" fill="#B88A2E" />
        <path
          d="M22 38a26 26 0 0 1 14 -7"
          stroke="#fff"
          strokeOpacity=".7"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
      </svg>

      {/* desk globe: the land drifts across the sphere so it seems to spin */}
      <svg className="lp-sticker lp-sticker-globe" viewBox="0 0 84 100">
        <defs>
          <clipPath id="lp-globe-clip">
            <circle cx="42" cy="40" r="28" />
          </clipPath>
        </defs>
        <path
          d="M14 40a28 28 0 0 0 46 22"
          stroke="#8A5A35"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
        />
        <circle cx="42" cy="40" r="28" fill="#8FD0F2" />
        <g clipPath="url(#lp-globe-clip)">
          <g className="lp-globe-land" fill="#7DBF45">
            {[0, 84].map((offset) => (
              <g key={offset} transform={`translate(${offset} 0)`}>
                <path d="M8 26c6-6 16-5 18 2 2 6-4 9-2 15 2 5-4 10-10 7-5-3-4-9-8-12-4-4-3-9 2-12z" />
                <path d="M38 18c5-3 12-2 14 3 1 4-4 5-3 9 1 3 6 3 6 7 0 5-8 6-11 2-3-3-1-7-5-9-4-3-5-9-1-12z" />
                <path d="M60 46c5-2 11 1 11 6s-6 8-10 6-6-9-1-12z" />
                <path d="M30 56c3-2 8-1 8 3s-4 6-7 4-3-5-1-7z" />
              </g>
            ))}
          </g>
        </g>
        <ellipse
          cx="42"
          cy="40"
          rx="28"
          ry="10"
          fill="none"
          stroke="#fff"
          strokeOpacity=".45"
          strokeWidth="1.2"
        />
        <path
          d="M24 26a24 24 0 0 1 12 -9"
          stroke="#fff"
          strokeOpacity=".75"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
        <rect x="39" y="68" width="6" height="14" rx="2" fill="#8A5A35" />
        <ellipse cx="42" cy="86" rx="18" ry="5" fill="#B5793F" />
      </svg>

      <svg className="lp-sticker lp-sticker-star" viewBox="0 0 40 40">
        <path
          d="M20 3l4.6 10.2L36 14.6l-8.4 7.7L30 34 20 28.3 10 34l2.4-11.7L4 14.6l11.4-1.4z"
          fill="#F6C343"
          stroke="#2B2118"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>

      <svg className="lp-sticker lp-sticker-numbers" viewBox="0 0 90 40">
        <text
          x="4"
          y="30"
          fontSize="28"
          fontWeight="700"
          fill="#4E9A2F"
          fontFamily="Fraunces, Georgia, serif"
        >
          1
        </text>
        <text
          x="30"
          y="30"
          fontSize="28"
          fontWeight="700"
          fill="#E4574B"
          fontFamily="Fraunces, Georgia, serif"
        >
          2
        </text>
        <text
          x="58"
          y="30"
          fontSize="28"
          fontWeight="700"
          fill="#5FA8D3"
          fontFamily="Fraunces, Georgia, serif"
        >
          3
        </text>
      </svg>
    </div>
  );
}
