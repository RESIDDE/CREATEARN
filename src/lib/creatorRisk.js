/**
 * Account check: signs that a creator bought followers, views or likes.
 *
 * These are warning signs, not proof. Real accounts sometimes trip one of them; bought ones
 * usually trip several. The admin decides what to do. When the TikTok API for Business is
 * approved, follower countries and follower growth make this much stronger.
 */
const DAY = 864e5;
const median = (xs) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const pct = (n) => (n >= 10 ? Math.round(n) : Math.round(n * 10) / 10) + "%";
const num = (n) => Math.round(n).toLocaleString("en-NG");

export const RISK_LEVELS = {
  high: { label: "High risk", tone: "bad" },
  medium: { label: "Medium risk", tone: "warn" },
  low: { label: "Low risk", tone: "ok" },
  unknown: { label: "Not checked", tone: "" },
};

/** `gone`: { video id: since when } for paid videos that aren't on TikTok any more. */
export function creatorRisk(cr, subs = [], now = Date.now(), gone = {}) {
  const why = [];
  let score = 0;
  const add = (points, tone, text) => {
    score += points;
    why.push([tone, text]);
  };
  const tt = cr.tiktok;
  // Videos less than 2 days old are still collecting views, so leave them out.
  const vids = (tt?.videos || []).filter((v) => v.views != null && (!v.postedAt || now - v.postedAt > 2 * DAY));
  const followers = tt?.followers ?? null;
  const following = tt?.following ?? null;
  const views = vids.map((v) => v.views || 0);
  const med = median(views);
  const totViews = views.reduce((a, b) => a + b, 0);
  const totLikes = vids.reduce((a, v) => a + (v.likes || 0), 0);
  const totComments = vids.reduce((a, v) => a + (v.comments || 0), 0);
  const totShares = vids.reduce((a, v) => a + (v.shares || 0), 0);
  const engagement = totViews ? ((totLikes + totComments + totShares) / totViews) * 100 : null;
  const viewRate = followers && vids.length ? (med / followers) * 100 : null;

  if (tt && vids.length >= 3) {
    // 1. Followers who never watch: the clearest sign of bought followers.
    if (followers >= 1000 && viewRate < 1)
      add(35, "bad", `${num(followers)} followers, but a typical video gets only ${num(med)} views (${pct(viewRate)}). Real followers usually give 5% or more.`);
    else if (followers >= 1000 && viewRate < 3) add(15, "warn", `A typical video reaches only ${pct(viewRate)} of their ${num(followers)} followers.`);

    // 2. Engagement that's too low (bought views) or too high (bought likes).
    if (engagement != null && totViews >= 2000) {
      if (engagement < 1) add(20, "bad", `Very low engagement: ${pct(engagement)} of viewers like, comment or share. Bought views don't interact.`);
      else if (engagement > 25) add(15, "warn", `Unusually high engagement (${pct(engagement)}). Likes may have been bought.`);
    }
    // 3. Lots of likes, almost no comments.
    if (totLikes >= 2000 && totComments / totLikes < 0.003)
      add(10, "warn", `${num(totLikes)} likes but only ${num(totComments)} comments. Bought likes rarely come with comments.`);
    // 4. One video wildly bigger than the rest.
    const max = Math.max(...views);
    if (max >= 10000 && med > 0 && max / med >= 20) add(10, "warn", `One video has ${num(max)} views, ${Math.round(max / med)}× their usual. Check it for bought views.`);
  }
  // 5. Follow-for-follow.
  if (following >= 1000 && followers && following / followers > 0.8)
    add(10, "warn", `Follows ${num(following)} accounts against ${num(followers)} followers, a sign of follow-for-follow.`);
  // 6. Few total likes for the follower count.
  if (followers >= 5000 && tt?.likes != null && tt.likes / followers < 0.5)
    add(10, "warn", `Only ${num(tt.likes)} likes in total for ${num(followers)} followers.`);
  // 7. A sudden jump in followers between checks.
  const hist = (cr.tiktokHistory || []).filter((h) => h.followers != null);
  for (let i = 1; i < hist.length; i++) {
    const a = hist[i - 1];
    const b = hist[i];
    const days = Math.max(1, Math.round((b.at - a.at) / DAY));
    if (days <= 14 && b.followers - a.followers >= 5000 && b.followers / Math.max(1, a.followers) >= 1.5) {
      add(25, "bad", `Followers jumped from ${num(a.followers)} to ${num(b.followers)} in ${days} day${days === 1 ? "" : "s"}.`);
      break;
    }
  }
  // 8. Their record on Createarn.
  const bad = subs.filter((s) => s.status === "flagged" || s.status === "rejected").length;
  if (bad >= 2) add(25, "bad", `${bad} of their ${subs.length} Createarn videos were flagged or rejected.`);
  else if (bad === 1) add(10, "warn", `1 of their ${subs.length} Createarn video${subs.length === 1 ? " was" : "s was"} flagged or rejected.`);
  const lost = subs.filter((s) => s.status === "paid" && gone[s.id]).length;
  if (lost >= 2) add(25, "bad", `${lost} videos were deleted or hidden after we paid for them.`);
  else if (lost === 1) add(10, "warn", "1 video was deleted or hidden after we paid for it.");
  const ng = subs.map((s) => s.stats?.ng).filter((x) => x != null);
  if (ng.length && ng.reduce((a, b) => a + b, 0) / ng.length < 50)
    add(15, "warn", `On average only ${Math.round(ng.reduce((a, b) => a + b, 0) / ng.length)}% of their video viewers are in Nigeria.`);

  // Without TikTok's numbers, nothing says the account is fine: "low risk" would be a guess.
  const checked = !!tt && (followers != null || vids.length > 0);
  score = Math.min(100, score);
  const level = score >= 50 ? "high" : score >= 25 ? "medium" : checked ? "low" : "unknown";
  if (!why.length && checked) why.push(["ok", "No warning signs on their account."]);
  if (tt && !checked) why.push(["warn", "TikTok's numbers are missing, so followers and views haven't been checked. They fill in the next time the creator opens Createarn."]);
  if (!tt) why.push(["info", "TikTok isn't connected, so followers and views can't be checked."]);
  return { score, level, why, stats: { followers, following, likes: tt?.likes ?? null, videos: tt?.videoCount ?? null, median: vids.length ? med : null, engagement, viewRate, syncedAt: tt?.syncedAt } };
}

/** Still worth an admin's look: risky, and not already dealt with or cleared at this level. */
export const needsLook = (cr, r) =>
  (r.level === "high" || r.level === "medium") && !cr.suspended && !cr.standing && !(cr.riskClearedAt && r.score <= (cr.riskClearedScore ?? -1));

export const STANDING = {
  flagged: { label: "Flagged", tone: "warn", desc: "On the watchlist. Only the admin sees this." },
  restricted: { label: "Restricted", tone: "bad", desc: "Every new video goes to manual review, and withdrawals are paused." },
  suspended: { label: "Suspended", tone: "bad", desc: "Locked out: no gigs, no withdrawals." },
};

export const MOD_REASONS = [
  "Bought followers",
  "Bought views",
  "Bought likes or comments",
  "Most viewers outside Nigeria",
  "Repeated flagged videos",
  "Deleted videos after being paid",
  "Same video or account used twice",
  "Other",
];
