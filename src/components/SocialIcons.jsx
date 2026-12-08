import { TIKTOK_PATH } from "../landing/motion/Blobs";

/** TikTok note with its cyan and red offset shadows. */
export function TikTokIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={TIKTOK_PATH} fill="#25f4ee" transform="translate(-0.9 -0.6)" />
      <path d={TIKTOK_PATH} fill="#fe2c55" transform="translate(0.9 0.6)" />
      <path d={TIKTOK_PATH} fill="#fff" />
    </svg>
  );
}

/** Instagram camera on its warm gradient. */
export function InstagramIcon({ size = 20 }) {
  const id = "ig-grad";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <radialGradient id={id} cx="0.3" cy="1.07" r="1.3">
          <stop offset="0" stopColor="#fdf497" />
          <stop offset="0.1" stopColor="#fdf497" />
          <stop offset="0.5" stopColor="#fd5949" />
          <stop offset="0.7" stopColor="#d6249f" />
          <stop offset="1" stopColor="#285aeb" />
        </radialGradient>
      </defs>
      <rect x="1" y="1" width="22" height="22" rx="6.5" fill={`url(#${id})`} />
      <rect x="5.5" y="5.5" width="13" height="13" rx="4" fill="none" stroke="#fff" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="3.1" fill="none" stroke="#fff" strokeWidth="1.8" />
      <circle cx="16.4" cy="7.6" r="1" fill="#fff" />
    </svg>
  );
}

const ICONS = { TikTok: TikTokIcon, Instagram: InstagramIcon };

/** The logos (and, for a single platform, its name) of where a gig wants videos posted. */
export function PlatformMark({ platforms, size = 18, named = true, stack = false, className = "" }) {
  // stack: one line per platform (logo + name), so two names fit on a narrow card
  if (stack && platforms.length > 1)
    return (
      <span className={"plat-mark plat-stack " + className} title={`Post on ${platforms.join(" or ")}`}>
        {platforms.map((p) => {
          const Icon = ICONS[p];
          return (
            <span key={p} className="plat-mark">
              {Icon && <Icon size={size} />}
              <span>{p}</span>
            </span>
          );
        })}
      </span>
    );
  return (
    <span className={"plat-mark " + className} title={`Post on ${platforms.join(" or ")}`}>
      <span className="plat-icons" aria-hidden="true">
        {platforms.map((p) => {
          const Icon = ICONS[p];
          return Icon ? <Icon key={p} size={size} /> : null;
        })}
      </span>
      {named ? <span>{platforms.join(" & ")}</span> : <span className="plat-sr">{platforms.join(" or ")}</span>}
    </span>
  );
}
