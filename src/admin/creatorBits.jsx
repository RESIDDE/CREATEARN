import { RISK_LEVELS, STANDING } from "../lib/creatorRisk";
import { compact } from "../lib/format";

/** A creator's standing as a small pill: Suspended, Restricted, Flagged, or nothing. */
export function StandingPill({ cr }) {
  const k = cr.suspended ? "suspended" : cr.standing;
  if (!k || !STANDING[k]) return null;
  return <span className={"ad-pill " + STANDING[k].tone}>{STANDING[k].label.toLowerCase()}</span>;
}

/** Risk as a coloured pill with the score. */
export function RiskPill({ risk }) {
  const l = RISK_LEVELS[risk.level];
  if (risk.level === "unknown") return <span className="ad-risk none">–</span>;
  return (
    <span className={"ad-risk " + risk.level} title={l.label}>
      <i aria-hidden="true" />
      {risk.score}
      <span className="sr-only"> out of 100, {l.label}</span>
    </span>
  );
}

const fmt = (n) => (n == null ? "–" : compact(n));
const p1 = (n) => (n == null ? "–" : (n >= 10 ? Math.round(n) : Math.round(n * 10) / 10) + "%");

/** Their TikTok account in numbers, from creatorRisk's stats: [[label, value]] */
export const accountNumbers = (st) => [
  ["Followers", fmt(st.followers)],
  ["Following", fmt(st.following)],
  ["Typical views", fmt(st.median)],
  ["Views ÷ followers", p1(st.viewRate)],
  ["Engagement", p1(st.engagement)],
  ["Total likes", fmt(st.likes)],
];
