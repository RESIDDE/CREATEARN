import { DAY } from "./format";

/**
 * A submitted video's journey:
 *   awaiting   the business hasn't decided yet
 *   declined   turned down for not following the brief (says nothing about fake views)
 *   then, once approved, the view check decides: paid, review or flagged
 */
export const APPROVAL_DAYS = 7;

export const approvalDeadline = (s) => s.submittedAt + APPROVAL_DAYS * DAY;

/** The business took too long, so Createarn's team decides and the creator isn't left waiting. */
export const isOverdue = (s, now = Date.now()) => s.status === "awaiting" && approvalDeadline(s) <= now;

/** Videos only the Createarn team can move on: borderline scores, and approvals that ran out of time. */
export const needsTeam = (s, now = Date.now()) => s.status === "review" || isOverdue(s, now);

/** Videos waiting on a business, oldest first. Pass a campaign id to narrow it down. */
export function awaitingApproval(db, businessId, campaignId) {
  const ids = new Set(db.campaigns.filter((c) => c.businessId === businessId && (!campaignId || c.id === campaignId)).map((c) => c.id));
  return db.subs.filter((s) => s.status === "awaiting" && ids.has(s.campaignId)).sort((a, b) => a.submittedAt - b.submittedAt);
}

/** "3 days left to decide" for the business. */
export function timeLeft(s, now = Date.now()) {
  const days = Math.ceil((approvalDeadline(s) - now) / DAY);
  if (days <= 0) return "Time is up. Our team may decide now";
  return days === 1 ? "Less than a day left to decide" : `${days} days left to decide`;
}

/** Why a business can turn a video down. Not liking the view count isn't a reason. */
export const DECLINE_REASONS = [
  "Doesn't follow the brief",
  "Missing something it must say or show",
  "Didn't tag our account",
  "Wrong details about our business",
  "Poor video or sound quality",
  "Not suitable for our brand",
];
