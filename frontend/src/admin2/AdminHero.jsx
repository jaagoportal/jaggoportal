import { C, Person, SKIN } from "../landing/ClassroomScene";
import "./AdminHero.css";

/* Small classroom vignette for the admin banners: a teacher at the board,
   two students and a stack of books. Figures sway slowly (CSS only). */
function HeaderScene() {
  return (
    <svg className="ah-scene" viewBox="0 0 360 150" aria-hidden="true">
      <circle cx="318" cy="36" r="30" fill="#FBE7A6" opacity="0.55" />
      <circle cx="318" cy="36" r="18" fill="#F8D27A" />
      <path d="M0 140 C 90 128, 220 132, 360 126 L360 150 L0 150 Z" fill="#CFE8B9" />

      {/* chalkboard */}
      <line x1="58" y1="140" x2="70" y2="96" stroke={C.wood} strokeWidth="4" strokeLinecap="round" />
      <line x1="128" y1="140" x2="116" y2="96" stroke={C.wood} strokeWidth="4" strokeLinecap="round" />
      <rect x="34" y="34" width="118" height="70" rx="5" fill={C.board} stroke={C.wood} strokeWidth="5" />
      <text x="93" y="62" textAnchor="middle" fontSize="18" fontStyle="italic" fill={C.chalk} fontFamily="Fraunces, Georgia, serif">
        A B C
      </text>
      <text x="93" y="90" textAnchor="middle" fontSize="18" fontStyle="italic" fill={C.chalk} fontFamily="Fraunces, Georgia, serif">
        1 2 3
      </text>

      <Person x={182} y={140} s={0.86} skin={SKIN[0]} hair="bun" top={C.blue} bottom={C.yellow} bottomType="skirt" pose="point" prop="stick" flip motion="ah-sway" />
      <Person x={226} y={140} s={0.6} kid skin={SKIN[1]} hair="puff" top={C.red} bottom={C.blueDark} bottomType="shorts" pose="wave" motion="ah-bob ah-d1" />
      <Person x={262} y={140} s={0.56} kid skin={SKIN[3]} hair="long" top={C.yellow} bottom={C.plum} bottomType="skirt" pose="book" prop="book" motion="ah-bob ah-d2" />

      {/* books with an apple */}
      <rect x="290" y="126" width="56" height="12" rx="3" fill={C.red} />
      <rect x="294" y="114" width="50" height="12" rx="3" fill={C.leaf} />
      <rect x="291" y="102" width="54" height="12" rx="3" fill={C.yellow} />
      <rect x="333" y="104" width="8" height="8" rx="1.5" fill={C.paper} />
      <g className="ah-bob ah-d3">
        <circle cx="318" cy="92" r="9" fill={C.red} />
        <path d="M318 84 q2 -5 6 -6" stroke={C.wood} strokeWidth="2" fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/**
 * Banner at the top of the Admin 1 and Admin 2 portals.
 * `children` render on the right, under the date (buttons, timers).
 */
export default function AdminHero({ role, title, subtitle, children }) {
  const today = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <header className="ah">
      <div className="ah-brand">
        <span className="ah-logo">
          <img src="/brand/jaago-mark-sm.webp" alt="Jaago" width={60} height={50} />
        </span>
        <div className="ah-text">
          <p className="ah-kicker">{role}</p>
          <h1>{title}</h1>
          {subtitle && <p className="ah-sub">{subtitle}</p>}
        </div>
      </div>
      <HeaderScene />
      <div className="ah-side">
        <span className="ah-date">{today}</span>
        {children && <div className="ah-actions">{children}</div>}
      </div>
    </header>
  );
}
