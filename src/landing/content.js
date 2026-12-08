// Copy, colours and page list for the marketing site. Numbers come from the app's own rules,
// so changing the fee or hold in lib/payouts.js updates every page.
import { DEFAULT_CAP, DEFAULT_FEE, HOLD_DAYS, MIN_FUNDING } from "../lib/payouts";
import { RULES } from "../lib/fraudCheck";
import { naira } from "../lib/format";

export const C = {
  red: "#f2421b",
  ink: "#17181c",
  cream: "#efede6",
  paper: "#ffffff",
  amber: "#f7a823",
  violet: "#7d45e0",
  sky: "#9fc3d4",
  pink: "#ee93bd",
  green: "#33b06f",
  brown: "#a8622f",
};

/** Pages reachable from the top-left menu. `color` is the splat that covers the screen on the way in. */
export const PAGES = [
  { name: "home", short: "Home", label: "Home", color: C.red },
  { name: "for-businesses", short: "Businesses", label: "For businesses", color: C.amber },
  { name: "for-creators", short: "Creators", label: "For creators", color: C.violet },
  { name: "how-it-works", short: "How it works", label: "How it works", color: C.sky },
  { name: "pricing", short: "Pricing", label: "Pricing & FAQ", color: C.pink },
];
export const pageOf = (name) => PAGES.find((p) => p.name === name) || PAGES[0];

export const EXAMPLE_BUDGET = 100000;
export const EXAMPLE_RATE = 100;
export { DEFAULT_CAP, DEFAULT_FEE, HOLD_DAYS, MIN_FUNDING, RULES };

export const FACTS = [
  [naira(EXAMPLE_RATE), "typical pay per 1,000 verified views"],
  ["4 checks", "on every video before money moves"],
  [`${HOLD_DAYS} days`, "hold before earnings can be withdrawn"],
  [`${DEFAULT_FEE}%`, "platform fee, nothing hidden"],
];

export const STEPS = [
  ["Business funds a campaign", "Write a short brief, say what creators must show and tag, then fund it from your wallet with Paystack."],
  ["Creators post videos", "Creators film the product, add the campaign hashtag and submit the post from their connected TikTok or Instagram."],
  ["Every view gets checked", "We look at engagement, audience country, watch time and view spikes. Fake views get flagged."],
  ["Creators get paid", `Verified earnings land in the creator's wallet, wait ${HOLD_DAYS} days, then go straight to their bank.`],
];

export const CHECKS = [
  ["Engagement", `Likes, comments and shares should be ${RULES.engagement.low}% of views or more. Bought views barely get any.`],
  ["Audience in Nigeria", `At least ${RULES.nigeria.low}% of viewers should be in Nigeria. Only views from Nigeria count toward pay.`],
  ["Watch time", `Real viewers watch at least ${RULES.retention.low}% of the video. Bots usually scroll away.`],
  ["Steady growth", `If more than ${RULES.spike.high}% of views land in a single hour, the video gets a closer look.`],
];

export const BUSINESS_POINTS = [
  ["Your brief, your rules", "Say what to film, how long, which hashtags, and that every video tags you."],
  ["Fund in minutes", "Fund your wallet with Paystack, then move money into any campaign."],
  ["One dashboard", "Every creator, video, view and like for the campaign in one place."],
  ["Only real views", "Videos that fail our checks are never paid from your budget."],
  ["Stay in control", "Pause the campaign at any time. Money left in the pool stays yours to use."],
];

export const CREATOR_POINTS = [
  ["Your account, your style", "Post on your own TikTok or Instagram. No need to hand over your login."],
  ["Pick real gigs", "Browse live campaigns from businesses, read the brief and choose what suits you."],
  ["Instant score", "Submit your post and see how it scored in seconds, with the reasons why."],
  ["Clear earnings", "Your wallet shows what's on hold, what's ready and what you've withdrawn."],
  ["Paid to your bank", "Withdraw to any Nigerian bank account once the hold has passed."],
];

export const FAQ = [
  ["Who pays the creators?", "The campaign wallet does. The business funds it upfront, and verified views are paid from it automatically until the money runs out."],
  ["What happens to a suspicious video?", `Each video gets a score out of 100. ${RULES.passScore} or more is paid automatically. ${RULES.reviewScore}–${RULES.passScore - 1} goes to a person for review. Anything lower is flagged and not paid.`],
  ["Can one creator use up the whole budget?", `No. Each creator can earn at most ${DEFAULT_CAP}% of a campaign's pool, so the budget is shared between many voices.`],
  ["Why is there a hold before withdrawal?", `Earnings wait ${HOLD_DAYS} days so we can catch late signs of fake views before any money leaves the platform.`],
  ["What does it cost a business?", `The platform keeps ${DEFAULT_FEE}% of what you fund. The rest goes to creators. The minimum funding is ${naira(MIN_FUNDING)}.`],
];
