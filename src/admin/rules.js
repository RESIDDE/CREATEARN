import { APPROVAL_HOURS, COUNT_DAYS, TEAM_BRIEF_REASONS, TEAM_REASONS } from "../lib/approvals";
import { DEFAULT_CAP } from "../lib/payouts";

/**
 * What the team reads before an action goes through (see Guard.jsx). Change it whenever a rule or a
 * button changes, together with guide.js.
 *   title  the question
 *   means  what happens straight away
 *   check  the rules to follow first
 *   undo   whether it can be taken back
 *   go     the button that does it (a caller can put the amount in it instead)
 *   tick   true when it moves money, stops someone's pay, or locks someone out: they tick that they've read it
 *   bad    true for a red button
 *   why    reasons to pick from: one is needed before it goes through, and the creator sees it (optional)
 *   guide  the page of the guide that says more (optional)
 */
export const ACTIONS = {
  /* ---------------------------------------------------------------- videos */
  "video-count": {
    title: "Approve this video?",
    means: [`We count its views until ${COUNT_DAYS} days after it was sent. Then it's checked, and paid if the views look real.`, "The creator gets an email."],
    check: ["Watch the whole video.", "It follows the brief the creator saw when they filmed it.", "Don't judge it by its views. The business only pays for the views it gets."],
    undo: "Yes, until it's paid. You can still press “Stop and don't pay”.",
    go: "Approve, count its views",
    guide: "business-silent",
  },
  "video-decline": {
    title: "Decline this video?",
    means: ["The creator isn't paid for it.", "They get an email with your reason, saying our decision is final."],
    check: ["You watched the whole video and compared it with the brief.", `If the brief changed in the ${APPROVAL_HOURS} hours before it was sent, or after, judge it by the old brief.`, "Low views are not a reason to decline."],
    undo: "Yes, you can approve it later from the Declined tab. But the email will already have gone out.",
    go: "Decline it",
    tick: true,
    why: TEAM_BRIEF_REASONS,
    bad: true,
    guide: "declined-unfairly",
  },
  "video-stop": {
    title: "Stop this video and don't pay?",
    means: [
      "We stop counting its views, and the creator gets nothing for it.",
      "The money set aside for it goes back to the campaign.",
      "The creator gets an email with your reason.",
    ],
    check: [
      "Only do this if the views are clearly fake, the video clearly breaks the brief, or it was changed after it was approved.",
      `If you're not sure about the views, leave it. It's checked by itself when its ${COUNT_DAYS} days end.`,
      "Never stop a video because it's earning a lot, or because the business changed its mind.",
    ],
    undo: "Only partly. You can approve it again, but it's only paid if the campaign still has money.",
    go: "Stop and don't pay",
    tick: true,
    why: TEAM_REASONS,
    bad: true,
    guide: "business-suspects",
  },
  "video-pay": {
    title: "Approve this video and pay the creator?",
    means: ["The money goes into the creator's wallet now, and they can withdraw it straight away.", "The creator gets an email."],
    check: ["Read the reasons beside the score.", "Read a few comments on TikTok. Do they talk about the video?", "Compare it with the creator's other videos."],
    undo: "No. There's no button to take the money back.",
    go: "Approve and pay",
    tick: true,
    guide: "borderline",
  },
  "video-reject": {
    title: "Reject this video?",
    means: ["The creator isn't paid for it. They get an email with your reason.", "The money stays with the campaign."],
    check: ["You read the reasons beside the score and looked at the video on TikTok.", "A big number isn't proof of fake views. A good video can do far better than usual."],
    undo: "Only partly. You can approve it later, but it's only paid if the campaign still has money.",
    go: "Reject, no pay",
    tick: true,
    why: TEAM_REASONS,
    bad: true,
    guide: "borderline",
  },
  "video-extra": {
    title: "Pay the rest?",
    means: ["The money goes into the creator's wallet now, and they can withdraw it straight away.", "Anything left after that can go back to the business."],
    check: ["Check the views again, even though the first part was paid.", `It's more than ${DEFAULT_CAP}% of the creators' money for one creator, so be sure the views are real.`],
    undo: "No. There's no button to take the money back.",
    go: "Pay the rest",
    tick: true,
    guide: "extra-pay",
  },
  "video-no-extra": {
    title: "No extra pay for this video?",
    means: ["The creator keeps what was already paid, and gets nothing more for this video.", "The money that came back can go to the business."],
    check: ["Only say no if the views don't look real.", "If they're real, the creator earned this money."],
    undo: "No. This decision is final.",
    go: "No extra pay",
    tick: true,
    bad: true,
    guide: "extra-pay",
  },
  "video-release": {
    title: "End the hold now?",
    means: ["The creator can withdraw this money straight away."],
    check: ["You're happy that the views are real."],
    undo: "No. Once the hold ends, the payment can't be reversed.",
    go: "End the hold",
    tick: true,
  },
  "video-reverse": {
    title: "Take this payment back?",
    means: ["The money leaves the creator's wallet and goes back to the campaign.", "The creator gets an email with your reason."],
    check: ["You have clear signs that the views are fake.", "Low views, or a business that changed its mind, are not reasons."],
    undo: "Only partly. You can approve it again, but it's only paid if the campaign still has money.",
    go: "Take it back",
    tick: true,
    why: TEAM_REASONS,
    bad: true,
  },

  /* ---------------------------------------------------------------- campaigns */
  "campaign-pause": {
    title: "Pause this campaign?",
    means: ["Creators stop seeing it, and can't send new videos.", "Videos already approved keep counting and earning.", "Nobody gets an email."],
    check: ["Tell the business why, because the app doesn't.", "The business can resume it by itself. If it must stay stopped, end it or suspend the business."],
    undo: "Yes. Press “Resume” at any time.",
    go: "Pause it",
    guide: "stop-with-videos",
  },
  "campaign-resume": {
    title: "Make this campaign live again?",
    means: ["Creators can see it and send videos again."],
    check: ["Find out why it was paused. If the business paused it, ask them first.", "The brief is still right."],
    undo: "Yes. You can pause it again.",
    go: "Resume it",
  },
  "campaign-end": {
    title: "End this campaign and refund the business?",
    means: ["It closes for good. No new videos.", "The money nobody has earned goes back to the business's wallet, with our fee on it. They get an email.", "Videos still counting keep what's set aside so far, but new views aren't paid."],
    check: ["The business asked for it, or there's a serious problem.", "You asked them if a pause would be enough.", "Decide on every waiting video first.", `If you can, wait for approved videos to finish their ${COUNT_DAYS} days.`],
    undo: "No. An ended campaign can't be opened again.",
    go: "End and refund",
    tick: true,
    bad: true,
    guide: "stop-with-videos",
  },
  "campaign-terms": {
    title: "Change this campaign?",
    means: ["It applies to new videos and to videos still being counted.", "Payments already made stay the same."],
    check: ["The business agreed to it.", "Don't lower the pay or the limits while creators are earning. They filmed for the old terms."],
    undo: "Yes, you can change it back. But a video paid in between keeps the pay it got.",
    go: "Save changes",
    tick: true,
  },

  /* ---------------------------------------------------------------- creators and businesses */
  "creator-flag": {
    title: "Put this creator on the watchlist?",
    means: ["Only our team sees it.", "Nothing changes for the creator. They can still post and withdraw."],
    check: ["Write a note, so the next person knows what you saw."],
    undo: "Yes. Press “Remove flag”.",
    go: "Flag them",
    guide: "buying-views",
  },
  "creator-restrict": {
    title: "Restrict this creator?",
    means: ["Their withdrawals stop.", "Their videos come to us for a check before they're paid.", "The app doesn't email them."],
    check: ["Look at their TikTok first. The warning signs are not proof.", "Write a note, so the next person understands.", "Write to them yourself if they should know."],
    undo: "Yes. Press “Lift restriction”.",
    go: "Restrict them",
    bad: true,
    guide: "buying-views",
  },
  "creator-suspend": {
    title: "Suspend this creator?",
    means: ["They're locked out: no gigs and no withdrawals.", "Videos still being counted are not stopped. You have to decide on those yourself.", "The app doesn't email them, but they'll see that the account is on hold."],
    check: ["You're sure. If you only have doubts, restrict them instead.", "Look at their TikTok first. The warning signs are not proof."],
    undo: "Yes. Press “Lift suspension”.",
    go: "Suspend them",
    tick: true,
    bad: true,
    guide: "buying-views",
  },
  "business-suspend": {
    title: "Suspend this business?",
    means: ["Creators stop seeing its campaigns.", "It can't start or fund campaigns, but its money stays safe.", "The app doesn't email them, but they'll see that the account is on hold."],
    check: ["Look for videos waiting on its campaigns. Those creators still need an answer.", "If only one campaign is the problem, pause that campaign instead."],
    undo: "Yes. Press “Restore account”.",
    go: "Suspend them",
    tick: true,
    bad: true,
    guide: "problem-business",
  },
  "account-restore": {
    title: "Put this account back to normal?",
    means: ["They can use Createarn as usual again. For a creator, that includes withdrawals."],
    check: ["Read why it was done.", "The problem is solved, or it was a mistake."],
    undo: "Yes. You can do it again if the problem comes back.",
    go: "Put it back",
    guide: "suspended",
  },
  "creator-clear": {
    title: "Mark this creator as checked?",
    means: ["The warning goes away. It only comes back if their risk score goes up."],
    check: ["You looked at their TikTok, and the followers and views look real."],
    undo: "Yes. You can still flag them later.",
    go: "Looks fine",
  },

  /* ---------------------------------------------------------------- money */
  "wallet-add": {
    title: "Add money to this wallet?",
    means: ["The business can spend it on campaigns straight away.", "It comes from Createarn. No payment is taken from anyone.", "Your note shows on their statement."],
    check: ["If they say a payment is missing, find it in Paystack first. It must say successful.", "If Paystack's message arrives later, they get the money twice. Check the wallet again a few days after.", "For goodwill, ask the main admin first."],
    undo: "Only while it's still in the wallet. After they spend it, you can't take it out.",
    go: "Add the money",
    tick: true,
    guide: "wallet-adjust",
  },
  "wallet-take": {
    title: "Take money out of this wallet?",
    means: ["The money leaves their wallet straight away.", "It isn't sent to their bank. That's done by hand.", "Your note shows on their statement."],
    check: ["You have a clear reason, like a refund sent to their bank or a mistake to fix.", "The note says that reason."],
    undo: "Yes. You can add the same amount back.",
    go: "Take it out",
    tick: true,
    bad: true,
    guide: "wallet-adjust",
  },
  "withdrawal-failed": {
    title: "Mark this withdrawal as failed?",
    means: ["The money goes back into the creator's Createarn wallet, and they can withdraw it again.", "The creator gets an email."],
    check: ["Look up the reference in Paystack. It must say failed.", "If it says pending, wait. If it says successful, stop here.", "If the money did reach their bank, they could get it twice."],
    undo: "No.",
    go: "Mark failed",
    tick: true,
    bad: true,
    guide: "withdrawal-late",
  },

  /* ---------------------------------------------------------------- complaints and day view */
  "complaint-resolve": {
    title: "Mark this complaint as resolved?",
    means: ["It leaves the list of complaints waiting for us.", "If you typed a reply, it's sent too."],
    check: ["The problem is really solved, not only answered.", "If you promised something, it's done."],
    undo: "Yes. It opens again if you reply or they write again.",
    go: "Mark as resolved",
  },
  "issue-done": {
    title: "Mark this as done?",
    means: ["It leaves the list of things to do.", "It only clears the reminder. It doesn't pay, reject or change anything."],
    check: ["You dealt with it, or it doesn't need anything.", "If it's about a video, you decided on the video too."],
    undo: "No, but it stays in the list as done, and in the Audit log.",
    go: "Mark as done",
  },

  /* ---------------------------------------------------------------- settings and team */
  settings: {
    title: "Change the settings for new campaigns?",
    means: ["Every campaign made from now on uses these.", "Campaigns that already exist don't change."],
    check: ["Compare the new numbers below with the old ones.", "A change to the fee changes what Createarn earns, and what the website says must match it."],
    undo: "Yes, but campaigns made in between keep these numbers.",
    go: "Save defaults",
    tick: true,
  },
  "team-add": {
    title: "Add this person to the admin team?",
    means: ["They can sign in to admin with this email and use the pages you ticked.", "We don't email them. You tell them yourself."],
    check: ["The email is spelt right. Whoever owns it gets in.", "Only tick the pages they need. Money, Creators and Businesses show private details."],
    undo: "Yes. You can change their pages or remove them.",
    go: "Add them",
    tick: true,
    guide: "team-login",
  },
  "team-pages": {
    title: "Change what this person can use?",
    means: ["They can only see and use the pages you ticked."],
    check: ["Only tick the pages they need. Money, Creators and Businesses show private details."],
    undo: "Yes. You can change it again.",
    go: "Save pages",
    guide: "team-access",
  },
  "team-remove": {
    title: "Remove this person from the team?",
    means: ["They can't use admin any more.", "What they did stays in the Audit log."],
    check: ["Someone else can take over what they were working on."],
    undo: "Yes, but you have to add them and tick their pages again.",
    go: "Remove them",
    tick: true,
    bad: true,
  },
};
