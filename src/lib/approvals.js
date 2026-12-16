import { DAY } from "./format";

/**
 * A submitted video's journey (the database enforces it: migration fair_approval):
 *   awaiting   the business has 24 hours. After that, or when the creator asks for a review of a
 *              decline, Createarn's team decides instead ("Admin review")
 *   declined   turned down for not following the brief (says nothing about fake views)
 *   approved   its views are being counted, until 7 days after it was sent in. `pay` is what it has
 *              earned so far, set aside in the campaign
 *   then the view check decides: paid, review (the team looks at the views) or flagged
 */
const HOUR = DAY / 24;
export const APPROVAL_HOURS = 24;
/** How long the team aims to take. */
export const REVIEW_HOURS = 24;
export const COUNT_DAYS = 7;

const approvalDeadline = (s) => s.submittedAt + APPROVAL_HOURS * HOUR;
/** When counting stops and the video is paid. */
export const countEnds = (s) => s.submittedAt + COUNT_DAYS * DAY;

/** The team decides on the brief: the business ran out of time, or the creator asked us to look again. */
export const withAdmin = (s, now = Date.now()) => s.status === "awaiting" && (!!s.appealedAt || approvalDeadline(s) <= now);

/** Videos only the Createarn team can move on: those, and borderline view checks. */
export const needsTeam = (s, now = Date.now()) => s.status === "review" || withAdmin(s, now);

/** Since when the team has had it, and whether that's too long. */
export const teamSince = (s) => (s.status === "review" ? Math.max(countEnds(s), s.decidedAt || 0) : s.appealedAt || approvalDeadline(s));
export const teamLate = (s, now = Date.now()) => needsTeam(s, now) && now - teamSince(s) > REVIEW_HOURS * HOUR;

/** Videos waiting on a business, oldest first. Pass a campaign id to narrow it down. */
export function awaitingApproval(db, businessId, campaignId, now = Date.now()) {
  const ids = new Set(db.campaigns.filter((c) => c.businessId === businessId && (!campaignId || c.id === campaignId)).map((c) => c.id));
  return db.subs.filter((s) => s.status === "awaiting" && !withAdmin(s, now) && ids.has(s.campaignId)).sort((a, b) => a.submittedAt - b.submittedAt);
}

/** "5 hours left to decide" for the business. */
export function timeLeft(s, now = Date.now()) {
  const hours = Math.floor((approvalDeadline(s) - now) / HOUR);
  return hours < 1 ? "Less than an hour left to decide" : `${hours} hour${hours === 1 ? "" : "s"} left to decide`;
}

/** The creator can ask the team, once and within 7 days, to look at a video the business declined. */
export const canAskReview = (s, now = Date.now()) => s.status === "declined" && s.decidedBy === "business" && !s.appealedAt && now - (s.decidedAt || now) < 7 * DAY;

/** Why a business can turn a video down. Not liking the view count isn't a reason. */
export const DECLINE_REASONS = [
  "Doesn't follow the brief",
  "Missing something it must say or show",
  "Didn't tag our account",
  "Wrong details about our business",
  "Poor video or sound quality",
  "Not suitable for our brand",
];
