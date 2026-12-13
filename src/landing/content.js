// Copy, colours and page list for the marketing site. Numbers come from the app's own rules,
// so changing the fee or hold in lib/payouts.js updates every page.
import { DEFAULT_CAP, DEFAULT_FEE, DEFAULT_RATE, HOLD_DAYS, MAX_RATE, MIN_FUNDING, MIN_RATE, splitBudget, viewsFor } from "../lib/payouts";
import { APPROVAL_DAYS } from "../lib/approvals";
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
export const EXAMPLE_RATE = DEFAULT_RATE;
export { DEFAULT_CAP, DEFAULT_FEE, HOLD_DAYS, MIN_FUNDING, RULES };

export const FACTS = [
  [`${naira(MIN_RATE)}–${naira(MAX_RATE)}`, "pay per 1,000 verified views"],
  ["4 checks", "on every video before money moves"],
  [`${HOLD_DAYS} days`, "hold before earnings can be withdrawn"],
  ["Free", "bonus views past each creator's limit"],
];

export const STEPS = [
  ["Business funds a campaign", "Write a short brief, say what creators must show and tag, then fund it from your wallet with Paystack."],
  ["Creators post videos", "Creators film the product, add the campaign hashtag and submit the post from their connected TikTok or Instagram."],
  ["The business approves, we check", "The business approves each video first. Then we look at engagement, audience country, watch time and view spikes. Fake views get flagged."],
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
  ["You approve first", "No video earns from your budget until you approve it. Pause the campaign at any time."],
];

export const CREATOR_POINTS = [
  ["Your account, your style", "Post on your own TikTok or Instagram. No need to hand over your login."],
  ["Pick real gigs", "Browse live campaigns from businesses, read the brief and choose what suits you."],
  ["Fair checks", "Once the business approves your video, you see its score and the reasons behind it."],
  ["Keep 100% of your rate", "We never take a cut of your earnings. Our fee comes from the business."],
  ["Paid to your bank", "Withdraw to any Nigerian bank account once the hold has passed."],
];

// ---- FAQ ----
// One running example so every answer uses the same numbers. All of it follows the real rules in
// lib/payouts.js, so changing the rate or the 20% limit there updates every answer.
const EX_POOL = 500000; // what one example gig has to pay creators
const EX_CAP = (EX_POOL * DEFAULT_CAP) / 100; // the most one creator can earn on it
const views = (amount) => Math.round((amount / EXAMPLE_RATE) * 1000).toLocaleString("en-NG");
const pay = (v) => naira((v / 1000) * EXAMPLE_RATE);

/**
 * Questions, grouped. An answer is a list of paragraphs; a nested array is shown as bullet points.
 */
export const FAQ = [
  {
    title: "For creators: getting paid",
    items: [
      ["How much do I earn?", [`Each business sets its own rate, from ${naira(MIN_RATE)} to ${naira(MAX_RATE)} for every 1,000 verified views. You see the rate on the gig before you film.`, `At ${naira(EXAMPLE_RATE)}, 10,000 views earns ${pay(10000)}, 100,000 views earns ${pay(100000)} and 1,000,000 views earns ${pay(1000000)}. At ${naira(MAX_RATE)}, 100,000 views earns ${naira(100 * MAX_RATE)}.`]],
      ["Does Createarn take a cut of my earnings?", ["No. You keep 100% of the rate shown on the gig. Our fee comes out of the business's budget before the gig opens, never out of your pay."]],
      [
        "Who approves my video?",
        [
          `The business does, to make sure it follows the brief. They have ${APPROVAL_DAYS} days. If they don't answer in time, our team decides, so you're never left waiting.`,
          "Once it's approved, we check the views and pay you for the real ones. If the business says no, you see the reason. If you think it's unfair, contact us and our team will look at it.",
        ],
      ],
      ["Can a business use my video in its ads?", ["Only if you say yes. Some gigs ask when you submit, and you can say no without affecting your pay."]],
      ["What is a verified view?", ["A view from a real person in Nigeria that passes our fake-view checks. Views from outside Nigeria and bought views don't count, so they aren't paid."]],
      [
        `Is there a limit to how much I can earn on one gig?`,
        [
          `Yes. On any one gig, you can earn at most ${DEFAULT_CAP}% of the money that gig has for creators. This stops one person taking everything, so more creators get paid.`,
          "Example:",
          [
            `A gig has ${naira(EX_POOL)} for creators.`,
            `${DEFAULT_CAP}% of that is ${naira(EX_CAP)}, so ${naira(EX_CAP)} is the most you can earn on this gig.`,
            `At ${naira(EXAMPLE_RATE)} per 1,000 views, ${naira(EX_CAP)} pays for ${views(EX_CAP)} views.`,
          ],
          "Each gig shows your limit in naira before you film.",
        ],
      ],
      [
        `What happens if my views go past my ${DEFAULT_CAP}% limit?`,
        [
          `You're paid up to your limit, and the views after that aren't paid. Your ${DEFAULT_CAP}% limit is the most that gig can ever pay you.`,
          "Example, on the same gig:",
          [
            `Your limit is ${naira(EX_CAP)}, which pays for ${views(EX_CAP)} views.`,
            `Your video gets 700,000 verified views.`,
            `You're paid ${naira(EX_CAP)} for the first ${views(EX_CAP)} views.`,
            `The other ${(700000 - (EX_CAP / EXAMPLE_RATE) * 1000).toLocaleString("en-NG")} views aren't paid.`,
          ],
          "Those extra views still help your account grow, and you can keep earning on other gigs.",
        ],
      ],
      [
        `What if the gig's money runs out before I reach my ${DEFAULT_CAP}%?`,
        [
          "Then you're paid whatever money is left, and the gig closes. You can never be paid more than the gig has.",
          "Example:",
          [
            `Your limit is ${naira(EX_CAP)}, but only ${naira(30000)} is left in the gig when your video is checked.`,
            `Your video has 300,000 verified views, which would normally earn ${pay(300000)}.`,
            `You're paid the ${naira(30000)} that's left. The rest of the views aren't paid, and the gig closes.`,
          ],
          "In short, you're paid for your views until one of two things runs out first: your " + DEFAULT_CAP + "% limit, or the gig's money.",
        ],
      ],
      [
        "Can I post more than one video for the same gig?",
        [
          `Yes, as many as you like. But all your videos for that gig share the same ${DEFAULT_CAP}% limit.`,
          "Example:",
          [
            `Your first video gets 300,000 verified views and earns ${pay(300000)}.`,
            `Your second video gets 400,000 verified views. That would be ${pay(400000)}, but you only have ${naira(EX_CAP - (300000 / 1000) * EXAMPLE_RATE)} of your ${naira(EX_CAP)} limit left.`,
            `So the second video earns ${naira(EX_CAP - (300000 / 1000) * EXAMPLE_RATE)}, and you've reached your limit on this gig.`,
          ],
        ],
      ],
      ["I've reached my limit on a gig. Can I still earn?", [`Yes. The ${DEFAULT_CAP}% limit is for each gig on its own. Pick another live gig and you start again with a new limit there.`]],
      [
        "How do I know how much I can still earn on a gig?",
        ["Open the gig. It shows how much you've earned there, your limit, and how much you can still earn right now in naira and in views. That figure already counts both your limit and the money left in the gig."],
      ],
      [
        "Do views that come in after I submit count?",
        [
          "Right now we count the views your video has at the moment you submit it. Views that come after that aren't added.",
          "So it can pay to give your video some time before you submit it, as long as the gig still has money. The gig page shows how much is left.",
        ],
      ],
      [
        "If 100 creators join the same gig, how is the money shared?",
        [
          "It isn't split evenly. Each creator is paid for the verified views on their own videos, so the most-watched videos earn the most.",
          [
            "Videos are paid once they are approved and pass the checks, in the order they are approved.",
            `No one can take more than ${DEFAULT_CAP}% of the gig's money, so it always reaches at least ${Math.ceil(100 / DEFAULT_CAP)} creators, and usually many more.`,
            "When the money runs out, the gig closes so nobody films for nothing.",
          ],
        ],
      ],
      ["When can I withdraw my money?", [`Your earnings wait ${HOLD_DAYS} days in your wallet. That gives us time to catch fake views that show up late. After that, you can withdraw to any Nigerian bank account.`]],
    ],
  },
  {
    title: "Fake views: how we catch them",
    tagline: "We watch every view closely. Fake ones get caught, and never get paid.",
    items: [
      [
        "How do you catch fake views?",
        [
          "Creators connect their TikTok or Instagram account to Createarn, and we read each video's numbers straight from TikTok and Instagram through their official APIs. Nobody can type in or edit those numbers, and screenshots aren't accepted as proof.",
          "Our system then checks every video for the patterns bought views leave behind, such as lots of views with almost no likes or comments, or a sudden jump in views. Where the platform shares it, we also check where viewers are and how long they watch. Each video gets a trust score, and only videos that pass are paid.",
        ],
      ],
      [
        "How does the score work?",
        [`${RULES.passScore} or more out of 100 is paid. ${RULES.reviewScore} to ${RULES.passScore - 1} is checked by a person from our team first. Under ${RULES.reviewScore} is flagged and not paid.`],
      ],
      ["What happens to a flagged video?", ["It isn't paid, and the money stays in the campaign for creators with real views. The creator sees the score and the exact reasons, so nothing is hidden."]],
      ["What if fake views are found after a video is paid?", [`Every payment waits ${HOLD_DAYS} days before the creator can withdraw it. If we find fake views in that time, we take the payment back and the money returns to the campaign.`]],
      ["What happens to creators who buy views?", ["We can suspend their account. A suspended creator can't take gigs or withdraw money. Repeat cheaters are removed."]],
      ["Can a real video be flagged by mistake?", ["It can happen, which is why borderline videos go to a person instead of being rejected automatically. If you think your video was flagged unfairly, contact us and our team will look at it again. We can approve it if the views are real."]],
      ["Do businesses ever pay for fake views?", ["No. Flagged videos are never paid from your budget, and any payment taken back during the hold goes back into your campaign."]],
    ],
  },
  {
    title: "For businesses",
    items: [
      ["What does it cost?", [`You choose your budget, from ${naira(MIN_FUNDING)}. Our fee is ${DEFAULT_FEE}% of it, and the rest pays creators. From ${naira(EXAMPLE_BUDGET)}, ${naira(splitBudget(EXAMPLE_BUDGET, DEFAULT_FEE).fee)} is our fee and ${naira(splitBudget(EXAMPLE_BUDGET, DEFAULT_FEE).creators)} goes to creators. There's no subscription.`, `The creators' share is spent only on views that pass our checks, about ${Math.round(viewsFor(EXAMPLE_BUDGET, { rate: EXAMPLE_RATE, fee: DEFAULT_FEE }) / 1000)}K verified views for every ${naira(EXAMPLE_BUDGET)}. You see the fee and the estimate before you pay.`]],
      ["Do I approve videos before they earn?", [`Yes. You get ${APPROVAL_DAYS} days to watch each video and approve or decline it. Nothing is paid from your budget until you approve it and its views pass our checks. If you don't decide in time, our team does.`]],
      ["Can I use creators' videos in my own ads?", ["Yes, when the creator agrees. Turn on the ad option when you create a campaign, and you'll see who said yes beside each video."]],
      ["Do I get views I don't pay for?", ["Yes. Each creator can earn at most a set share of your budget. Once they reach it, their video keeps getting views, and those views still count for your brand at no extra cost. You see them as bonus views on your campaign page."]],
      ["Can one creator use up my whole budget?", [`No. No creator can earn more than ${DEFAULT_CAP}% of your campaign, so your budget reaches many different audiences. You can also set the most any single video can earn.`]],
      ["Can I pause or stop a campaign?", ["Yes. Pause it at any time and the money stays in the campaign until you resume. To close a campaign for good and get the unspent budget back in your wallet, contact us."]],
    ],
  },
];
