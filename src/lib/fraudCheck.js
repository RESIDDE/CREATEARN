import { round1 } from "./format";

export const RULES = {
  passScore: 75,
  // 75+ is paid (after the hold)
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
};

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
    why.push(["warn", `Engagement ${round1(eng)}% is unusually high – possible bought likes`]);
  } else why.push(["ok", `Healthy engagement: ${round1(eng)}%`]);
  if (s.ng == null) {
    why.push(["info", "Audience country not available from TikTok – other checks carry more weight"]);
  } else if (s.ng < R3.nigeria.bad) {
    score -= 30;
    why.push(["bad", `Only ${s.ng}% of viewers in Nigeria – typical of bought views`]);
  } else if (s.ng < R3.nigeria.low) {
    score -= 10;
    why.push(["warn", `${s.ng}% of viewers in Nigeria`]);
  } else why.push(["ok", `${s.ng}% of viewers in Nigeria`]);
  const ret = (s.watch / Math.max(s.length, 1)) * 100;
  if (s.watch == null) {
    why.push(["info", "Watch time not available from TikTok"]);
  } else if (ret < R3.retention.bad) {
    score -= 25;
    why.push(["bad", `Viewers watch only ${Math.round(ret)}% of the video – bots barely watch`]);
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
