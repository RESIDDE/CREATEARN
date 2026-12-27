import { DAY } from "./format";

/**
 * A submitted video's journey (the database enforces it: migration fair_approval):
 *   awaiting   the business has 24 hours. After that, or when the creator asks for a review of a
 *              decline, Createarn's team decides instead ("Admin review")
 *              A decline just after the business changed the brief goes to the team too (referredAt)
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

/** The team decides on the brief: the business ran out of time, passed it on after changing the brief, or the creator asked us to look again. */
export const withAdmin = (s, now = Date.now()) => s.status === "awaiting" && (!!s.appealedAt || !!s.referredAt || approvalDeadline(s) <= now);

/**
 * Paid less than it earned because the money ran out. Money came back, but it's a big payout on a gig
 * with no limit, so the team checks the views before the rest is paid. `short` is what it's still owed.
 */
export const extraWaiting = (s) => s.status === "paid" && !!s.extraAskedAt && !s.extraDecidedAt;

/** Videos only the Createarn team can move on: those, and borderline view checks. */
export const needsTeam = (s, now = Date.now()) => s.status === "review" || extraWaiting(s) || withAdmin(s, now);

/** Since when the team has had it, and whether that's too long. */
export const teamSince = (s) => (extraWaiting(s) ? s.extraAskedAt : s.status === "review" ? Math.max(countEnds(s), s.decidedAt || 0) : s.appealedAt || s.referredAt || approvalDeadline(s));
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

const TOO_SHORT = "Shows the product for less time than the brief asks";
const TOO_LATE = "Shows the product later than the brief asks";
const WRONG_LENGTH = "Longer or shorter than the brief asks"; // older gigs, which ask for a video length

/**
 * Why a business can turn a video down, grouped. Each one names something the creator can see and
 * fix, so there's no vague "not for us". Not liking the view count isn't a reason. Anything else
 * goes under "Something else", which needs a written note.
 */
const DECLINE_REASONS = [
  [
    "The brief",
    [
      "Doesn't show the product clearly",
      "Leaves out a point the brief says to mention",
      "Leaves out something the brief says to show",
      "Shows the wrong product or version",
      TOO_SHORT,
      TOO_LATE,
      WRONG_LENGTH,
    ],
  ],
  [
    "Tags and caption",
    ["Missing the campaign hashtag", "Doesn't tag our account", "Caption leaves out words the brief asks for"],
  ],
  [
    "Facts and safety",
    [
      "Gets our price, address or other details wrong",
      "Makes claims about the product we can't make",
      "Shows or names a competitor",
      "Has swearing, nudity or unsafe content",
    ],
  ],
  [
    "Quality",
    ["Product is hard to see (too dark or blurry)", "Speech is hard to hear over noise or music", "Reposted or copied from someone else"],
  ],
];
/** The reasons that make sense for this gig: only what it asks for can be missing. */
export function declineReasons(c) {
  const skip = new Set([!c.advert && TOO_SHORT, c.advertStart !== "start" && TOO_LATE, (c.advert || !c.length) && WRONG_LENGTH]);
  return DECLINE_REASONS.map(([group, reasons]) => [group, reasons.filter((r) => !skip.has(r))]);
}
/** Picked when none of the reasons fit. It needs a written note. */
export const OTHER_REASON = "Something else";
export const NOTE_MIN = 15;

/**
 * Why our team won't pay for a video. The creator reads it, with the note, in their email and beside the
 * video (saved as declineReason, like a business's reasons). `TEAM_BRIEF_REASONS` is for videos whose
 * views haven't been counted yet: there it's only about the video itself.
 */
export const TEAM_REASONS = [
  "The video was deleted or made private",
  "The views don't look real",
  "It doesn't follow the brief",
  "The video was changed after it was approved",
  "It was copied or reposted from someone else",
  "It has unsafe or offensive content",
  OTHER_REASON,
];
export const TEAM_BRIEF_REASONS = ["It doesn't follow the brief", "The video was deleted or made private", "It was copied or reposted from someone else", "It has unsafe or offensive content", OTHER_REASON];

/** The reason the creator sees: the picked reasons, then the business's own words. */
export function declineText(picked, note) {
  const n = note.trim().replace(/[.\s]+$/, "");
  const list = picked.filter((r) => r !== OTHER_REASON);
  return [list.join("; "), n].filter(Boolean).join(". ");
}

/** What's still missing before a decline can be sent, or "" when it's ready. */
export function declineProblem(picked, note) {
  if (!picked.length) return "Pick at least one reason.";
  if (picked.includes(OTHER_REASON) && note.trim().length < NOTE_MIN) return `Tell the creator what's wrong in at least ${NOTE_MIN} characters.`;
  return "";
}

/** What creators are told about leaving a video up. No end date: that would say when it's safe to delete it. */
export const KEEP_UP = "Leave your video up on TikTok. If you delete it or make it private, you could lose the pay for it.";

/** TikTok doesn't list this video any more, and it matters: it hasn't been paid or turned down yet. */
export const isMissing = (s) => !!s.missingAt && ["awaiting", "approved", "review", "flagged"].includes(s.status);

/** What the creator can do about it. After the last day there are no more views to count, only our team to show it to. */
export const missingNote = (s) =>
  `We can't find this video on TikTok. If you deleted it or made it private, put it back so ${["awaiting", "approved"].includes(s.status) ? "its views can keep counting" : "our team can see it"}.`;
