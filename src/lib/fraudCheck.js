import { round1 } from "./format.js"; // the server uses this file too, and Node needs the ".js"

export const RULES = {
  passScore: 75,
  // 75+ is paid
  reviewScore: 50,
  // 50–74 goes to manual review, below 50 is flagged
  engagement: {
    bad: 1,
    low: 2,
    tooHigh: 25,
  },
  nigeria: {
    bad: 50,
    low: 70,
  },
  retention: {
    bad: 15,
    low: 30,
  },
  spike: {
    bad: 60,
    high: 35,
  },
  // Share of views from places TikTok can't explain ("Others", outside TikTok), when the video has
  // enough views for the split to mean something.
  sources: {
    minViews: 500,
    bad: 70,
    warn: 45,
  },
  surge: {
    minViews: 5000,
    // "Normal" for a creator is the most of: their best recent video, 5× their usual video, half
    // their followers, or this floor. Going past that many times over is unusual.
    floor: 1000,
    times: 5,
    cost: 20,
  },
};

/** Where TikTok says real views come from. Everything else ("Others", outside links) is unexplained. */
const ORGANIC = /^(for you|follow|following|search|personal profile|profile|sound|hashtag|direct message)$/i;

function scoreSources(sources, views) {
  if (!sources?.length || views < RULES.sources.minViews) return null;
  const total = sources.reduce((n, x) => n + (x.pct || 0), 0) || 100;
  const organic = sources.filter((x) => ORGANIC.test(x.source)).reduce((n, x) => n + x.pct, 0);
  const unclear = Math.round(100 - (organic / total) * 100);
  const top = [...sources].sort((a, b) => b.pct - a.pct).slice(0, 3).map((x) => `${x.source} ${Math.round(x.pct)}%`).join(", ");
  if (unclear >= RULES.sources.bad)
    return { cost: 20, line: ["bad", `${unclear}% of views didn't come from For You, Following, Search or the profile (${top}), so we can't tell where they came from`] };
  if (unclear >= RULES.sources.warn) return { cost: 10, line: ["warn", `${unclear}% of views came from unclear places (${top})`] };
  return { cost: 0, line: ["ok", `Views came the normal way: ${top}`] };
}

const compactN = (n) => (n >= 1e6 ? `${round1(n / 1e6)}M` : n >= 1e3 ? `${round1(n / 1e3)}k` : String(Math.round(n)));

/**
 * Far more views than this creator normally gets, or more in one hour than they normally get in total.
 * Uses the creator's recent videos and followers, and the readings the server took over time.
 */
export function unusualSurge(s) {
  const u = s.usual;
  if (!u || s.views < RULES.surge.minViews) return null;
  const normal = Math.max(u.bestViews || 0, (u.medianViews || 0) * 5, (u.followers || 0) / 2, RULES.surge.floor);
  if (s.views >= normal * RULES.surge.times)
    return { text: `${compactN(s.views)} views is far above this creator's usual (best recent video ${compactN(u.bestViews || 0)}, ${compactN(u.followers || 0)} followers)` };
  // Fastest hour between readings (counting from the moment it was posted, at 0 views).
  const pts = [...(s.postedAt ? [{ at: s.postedAt, views: 0 }] : []), ...(s.history || [])].sort((a, b) => a.at - b.at);
  let fastest = 0;
  for (let k = 1; k < pts.length; k++) {
    const hours = (pts[k].at - pts[k - 1].at) / 3600e3;
    if (hours >= 0.5) fastest = Math.max(fastest, (pts[k].views - pts[k - 1].views) / hours);
  }
  if (fastest >= normal && fastest >= RULES.surge.minViews)
    return { text: `About ${compactN(fastest)} views an hour – more than this creator usually gets on a whole video` };
  return null;
}

export function checkVideo(s) {
  const R3 = RULES;
  let score = 100;
  const why = [];
  const eng = ((s.likes + s.comments + s.shares) / Math.max(s.views, 1)) * 100;
  if (eng < R3.engagement.bad) {
    score -= 35;
    why.push(["bad", `Engagement only ${round1(eng)}% – real views usually get 2–10%`]);
  } else if (eng < R3.engagement.low) {
    score -= 15;
    why.push(["warn", `Engagement a bit low at ${round1(eng)}%`]);
  } else if (eng > R3.engagement.tooHigh) {
    score -= 15;
    why.push(["warn", `Engagement ${round1(eng)}% is unusually high`]);
  } else why.push(["ok", `Healthy engagement: ${round1(eng)}%`]);
  if (s.ng == null) {
    why.push(["info", "TikTok hasn't shared viewer countries yet (it needs at least 100 views) – other checks carry more weight"]);
  } else if (s.ng < R3.nigeria.low) {
    // Costs nothing by itself: see the end of the check.
    why.push(["info", `${s.ng}% of viewers are in Nigeria. Only those views are paid.`]);
  } else why.push(["ok", `${s.ng}% of viewers in Nigeria`]);
  const ret = (s.watch / Math.max(s.length, 1)) * 100;
  if (s.watch == null) {
    why.push(["info", "Watch time not available from TikTok"]);
  } else if (ret < R3.retention.bad) {
    score -= 25;
    why.push(["bad", `Viewers watch only ${Math.round(ret)}% of the video, which is very low`]);
  } else if (ret < R3.retention.low) {
    score -= 10;
    why.push(["warn", `Average watch time is ${Math.round(ret)}% of the video`]);
  } else why.push(["ok", `Average watch time is ${Math.round(ret)}% of the video`]);
  if (s.peak == null) {
    // TikTok doesn't share hourly views, so a sudden spike can't be checked here.
  } else if (s.peak > R3.spike.bad) {
    score -= 25;
    why.push(["bad", `${s.peak}% of all views landed in one hour – sudden spike`]);
  } else if (s.peak > R3.spike.high) {
    score -= 10;
    why.push(["warn", `${s.peak}% of views came in the busiest hour`]);
  } else why.push(["ok", "Views grew steadily"]);
  const i = s.insights;
  const sources = scoreSources(i?.sources, s.views);
  if (sources) {
    score -= sources.cost;
    why.push(sources.line);
  }
  if (i?.fullWatch != null) why.push(["info", `${Math.round(i.fullWatch)}% of viewers watched to the end`]);
  // Fast or unusually big is only suspicious when something else looks off too: a big creator's
  // real hit has healthy engagement, watch time and For You views.
  const surge = unusualSurge(s);
  if (surge) {
    const doubts = why.filter(([k]) => k === "bad" || k === "warn").length;
    if (doubts) {
      score -= R3.surge.cost;
      why.push(["bad", `${surge.text}, and other signs above look unusual too`]);
    } else why.push(["info", `${surge.text}, but engagement, watch time and where views came from all look real – likely a genuine hit`]);
  } else if (s.usual?.videos) why.push(["ok", `Views are in line with this creator's usual videos`]);
  // Real videos travel, and views abroad aren't paid anyway. So few viewers in Nigeria only costs
  // points next to a serious warning sign, never alone.
  if (s.ng != null && s.ng < R3.nigeria.low && why.some(([k]) => k === "bad")) {
    const far = s.ng < R3.nigeria.bad;
    score -= far ? 30 : 10;
    why.push([far ? "bad" : "warn", "Few viewers in Nigeria, together with the warning signs above, lowered the score"]);
  }
  if (s.source === "tiktok_business") why.push(["info", "Numbers read by Createarn straight from TikTok"]);
  // Gigs only take videos. A photo post that got through is never paid.
  if (s.photo) {
    score = 0;
    why.unshift(["bad", "This is a TikTok photo post, not a video – gigs only pay for videos"]);
  }
  score = Math.max(0, score);
  const verdict = score >= R3.passScore ? "verified" : score >= R3.reviewScore ? "review" : "flagged";
  const payableViews = Math.round((s.views * (s.ng ?? 100)) / 100);
  return {
    score,
    verdict,
    why,
    payableViews,
    engagement: eng,
  };
}

/**
 * A video's check for showing on a page. The real one runs once, on day 7. Until then, while there
 * are views to go on, this is how it looks from the latest numbers, marked `soFar`: never used for pay.
 */
export function checkSoFar(s) {
  if (s.check) return s.check;
  if (!(s.stats?.views > 0) || !["awaiting", "approved", "review"].includes(s.status)) return null;
  return { ...checkVideo(s.stats), soFar: true };
}
