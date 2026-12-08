import { useEffect, useState } from "react";
import { TIKTOK_PATH } from "./Blobs";

const INTRO_MS = 2200;
const PALETTE = ["#9fc3d4", "#f7a823", "#7d45e0", "#f2421b", "#ee93bd"];

/**
 * First-visit loader, after the reference: four bubbles fan out of the middle of a cream
 * screen (here each carries a TikTok or Instagram logo), then the front one, in the page's
 * colour, swells until it fills the screen and hands over to the page's hero.
 * Plays on every page load or reload; moving between pages does not replay it.
 */
// Decided once per page load. (React's StrictMode runs state initialisers twice in
// development; deciding inside one would mark the intro as seen and then skip it.)
let decision = null;
function shouldPlay() {
  if (decision !== null) return decision;
  // like the reference: every time the page is loaded or reloaded (not when moving between pages)
  decision = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (decision) window.__mkIntroUntil = Date.now() + INTRO_MS;
  return decision;
}

export function Intro({ color = "#f2421b" }) {
  const [show] = useState(shouldPlay);
  const [done, setDone] = useState(!show);
  // the front bubble must grow past the far corners of the screen
  const [cover] = useState(() => (Math.hypot(innerWidth, innerHeight) * 2.2) / 62);

  useEffect(() => {
    if (!show) return;
    document.documentElement.dataset.intro = "playing";
    const t1 = setTimeout(() => delete document.documentElement.dataset.intro, INTRO_MS - 350);
    const t2 = setTimeout(() => {
      decision = false; // played; don't replay when the layout remounts
      setDone(true);
    }, INTRO_MS + 50);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      delete document.documentElement.dataset.intro;
    };
  }, [show]);
  if (done) return null;

  // back to front; the front bubble is the page colour
  const others = PALETTE.filter((c) => c.toLowerCase() !== color.toLowerCase()).slice(0, 3);
  const bubbles = [...others, color];
  const logos = ["instagram", "tiktok", "instagram", "tiktok"];
  return (
    <div className="mk-loader" aria-hidden="true" style={{ "--cover": cover }}>
      {bubbles.map((c, i) => (
        <span
          key={i}
          className={"mk-lb" + (i === 3 ? " is-front" : "")}
          style={{ "--c": c, "--i": i, "--o": i - 1.5, zIndex: i }}
        >
          <i />
          {logos[i] === "tiktok" ? <TikTokLogo /> : <InstagramLogo id={`ig${i}`} />}
        </span>
      ))}
    </div>
  );
}

function TikTokLogo() {
  return (
    <svg viewBox="0 0 24 24">
      <path d={TIKTOK_PATH} fill="#25f4ee" transform="translate(-1.1 -1.1)" />
      <path d={TIKTOK_PATH} fill="#fe2c55" transform="translate(1.1 1.1)" />
      <path d={TIKTOK_PATH} fill="#fff" />
    </svg>
  );
}

function InstagramLogo({ id }) {
  return (
    <svg viewBox="0 0 24 24">
      <defs>
        <radialGradient id={id} cx="0.3" cy="1.07" r="1.25">
          <stop offset="0" stopColor="#feda75" />
          <stop offset="0.25" stopColor="#fa7e1e" />
          <stop offset="0.5" stopColor="#d62976" />
          <stop offset="0.75" stopColor="#962fbf" />
          <stop offset="1" stopColor="#4f5bd5" />
        </radialGradient>
      </defs>
      <rect x="0.5" y="0.5" width="23" height="23" rx="6.5" fill={`url(#${id})`} />
      <rect x="5.4" y="5.4" width="13.2" height="13.2" rx="4" fill="none" stroke="#fff" strokeWidth="1.7" />
      <circle cx="12" cy="12" r="3.2" fill="none" stroke="#fff" strokeWidth="1.7" />
      <circle cx="16.1" cy="7.9" r="0.95" fill="#fff" />
    </svg>
  );
}
