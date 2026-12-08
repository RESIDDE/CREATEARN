// Small tilted halftone "photo" that sits on top of a block title.
const ICONS = {
  car: (
    <g fill="currentColor">
      <path d="M14 62 L22 44 Q25 38 32 38 L68 38 Q75 38 79 44 L88 58 L94 60 Q98 61 98 66 L98 74 L6 74 L6 66 Q6 62 14 62 Z" />
      <path d="M30 44 L28 56 L48 56 L48 44 Z M54 44 L54 56 L78 56 L71 46 Q70 44 67 44 Z" fill="#fff" />
      <circle cx="28" cy="76" r="10" />
      <circle cx="76" cy="76" r="10" />
      <circle cx="28" cy="76" r="4" fill="#fff" />
      <circle cx="76" cy="76" r="4" fill="#fff" />
    </g>
  ),
  shop: (
    <g fill="currentColor">
      <path d="M14 22 L86 22 L92 42 Q92 50 84 50 Q76 50 74 42 Q72 50 62 50 Q52 50 50 42 Q48 50 38 50 Q28 50 26 42 Q24 50 16 50 Q8 50 8 42 Z" />
      <path d="M16 54 L84 54 L84 86 L16 86 Z" />
      <path d="M26 62 L46 62 L46 86 L26 86 Z M54 62 L76 62 L76 76 L54 76 Z" fill="#fff" />
    </g>
  ),
  phone: (
    <g fill="currentColor">
      <rect x="30" y="12" width="40" height="76" rx="8" />
      <rect x="35" y="20" width="30" height="58" rx="3" fill="#fff" />
      <path d="M45 39 L59 49 L45 59 Z" />
    </g>
  ),
  shield: (
    <g fill="currentColor">
      <path d="M50 10 L82 22 L82 48 Q82 74 50 90 Q18 74 18 48 L18 22 Z" />
      <path d="M36 50 L46 60 L66 38" stroke="#fff" strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  naira: (
    <g fill="currentColor">
      <circle cx="50" cy="50" r="38" />
      <path d="M38 32 L38 68 M62 32 L62 68 M38 32 L62 68 M30 46 L70 46 M30 55 L70 55" stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" />
    </g>
  ),
};

export function Sticker({ icon = "shop", tilt = -2 }) {
  return (
    <span className="mk-sticker" style={{ "--tilt": tilt + "deg" }} aria-hidden="true">
      <svg viewBox="0 0 100 100">{ICONS[icon]}</svg>
      <em className="mk-sticker-play">
        <svg viewBox="0 0 24 24">
          <path d="M9 6.5v11l9-5.5z" />
        </svg>
      </em>
    </span>
  );
}
