// Copy, colours and page list for the marketing site. Numbers come from the app's own rules,
// so changing the fee in lib/payouts.js or the times in lib/approvals.js updates every page.
import { DEFAULT_CAP, DEFAULT_FEE, DEFAULT_RATE, MAX_RATE, MIN_FUNDING, MIN_RATE, splitBudget, viewsFor } from "../lib/payouts";
import { APPROVAL_HOURS, COUNT_DAYS } from "../lib/approvals";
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
export { COUNT_DAYS, DEFAULT_CAP, DEFAULT_FEE, MIN_FUNDING, RULES };

export const STEPS = [
  ["Business funds a campaign", "Write a short brief, say what creators must show and tag, then fund it from your wallet with Paystack."],
  ["Creators post videos", "Creators film the product, add the campaign hashtag and submit the post from their connected TikTok."],
  ["The business approves, we check", "The business approves each video first. Then we look at engagement, audience country, watch time and view spikes. Fake views get flagged."],
  ["Creators get paid", `We count each video's views for ${COUNT_DAYS} days, remove fake ones, then pay the creator. They can withdraw straight away.`],
];

export const CHECKS = [
  ["Engagement", `Likes, comments and shares should be ${RULES.engagement.low}% of views or more. Bought views barely get any.`],
  ["Audience in Nigeria", "Only views from Nigeria are paid. Viewers in other countries don't lower the score unless something else looks wrong too."],
  ["Watch time", `Real viewers watch at least ${RULES.retention.low}% of the video. Bots usually scroll away.`],
  ["Steady growth", `If more than ${RULES.spike.high}% of views land in a single hour, the video gets a closer look.`],
];

export const BUSINESS_POINTS = [
  ["Your brief, your rules", "Say what to film, how long your product should show, which hashtags to use, and that every video tags you."],
  ["Fund in minutes", "Fund your wallet with Paystack, then move money into any campaign."],
  ["One dashboard", "Every creator, video, view and like for the campaign in one place."],
  ["Only real views", "Videos that fail our checks are never paid from your budget."],
  ["You approve first", "You have 24 hours to check each video follows your brief. No answer, and our team decides. Pause the campaign at any time."],
];

export const CREATOR_POINTS = [
  ["Your account, your style", "Post on your own TikTok. No need to hand over your login."],
  ["Pick real gigs", "Browse live campaigns from businesses, read the brief and choose what suits you."],
  ["Fair checks", "Once your views are counted, you see your score and the reasons behind it. Declined unfairly? Our team takes a second look."],
  ["Keep 100% of your rate", "We never take a cut of your earnings. Our fee comes from the business."],
  ["Paid to your bank", "Withdraw to any Nigerian bank account as soon as your views are counted."],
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
          `The business does, to make sure it follows the brief. They have ${APPROVAL_HOURS} hours. If they don't answer in time, our team decides, so you're never left waiting.`,
          `Once it's approved, we count its views until ${COUNT_DAYS} days after you sent it, then pay you for the real ones. If the business says no, you see the reason. If you think it's unfair, tap "Ask for a review" and our team will watch the video. If it follows the brief, you get paid.`,
        ],
      ],
      [
        "How long should my video be?",
        [
          "Any length you like. What the gig sets is the advert length: how long the product must be in your video, such as at least 10 seconds. Some gigs also want it to appear in the first 10 seconds, and a few want the whole video to be about the product.",
          "You'll find it under \"What to film\" on the gig.",
        ],
      ],
      [
        "What if the business changes the brief after I've filmed?",
        [
          `You're protected. If the brief changed after you sent your video, or in the ${APPROVAL_HOURS} hours before, the business can still approve it but can't decline it on its own. Our team decides instead, and can see what the brief said before.`,
          "For 7 days after a change, the gig shows a note saying what's different. Check it before you film and again before you submit.",
        ],
      ],
      ["Can a business use my video in its ads?", ["Only if you say yes. If a business wants this, the gig says so under \"What to film\", and you choose when you submit. There's no extra pay for saying yes, and saying no doesn't affect your earnings."]],
      ["What is a verified view?", ["A view from a real person in Nigeria that passes our fake-view checks. Views from outside Nigeria and bought views aren't paid."]],
      ["What if some of my viewers are outside Nigeria?", ["That's fine. You see the countries your viewers are in, biggest first, once TikTok shares them. Only the views from Nigeria are paid. Having viewers elsewhere doesn't lower your score unless something else looks wrong too."]],
      [
        `Is there a limit to how much I can earn on one gig?`,
        [
          `On most gigs, yes. You can earn at most ${DEFAULT_CAP}% of the money that gig has for creators, so more creators get paid. Some businesses choose "No limit", where one great video can earn everything. The gig says which one it is.`,
          "Example:",
          [
            `A gig has ${naira(EX_POOL)} for creators.`,
            `${DEFAULT_CAP}% of that is ${naira(EX_CAP)}, so ${naira(EX_CAP)} is the most you can earn on this gig.`,
            `At ${naira(EXAMPLE_RATE)} per 1,000 views, ${naira(EX_CAP)} pays for ${views(EX_CAP)} views.`,
          ],
          "Each gig shows the most you can earn in naira before you film.",
        ],
      ],
      [
        `What happens if my views go past my ${DEFAULT_CAP}% limit?`,
        [
          `You're paid up to your limit, and the views after that aren't paid. Your ${DEFAULT_CAP}% limit is the most that gig can pay you. Gigs with no limit keep paying until their money runs out.`,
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
          "Then you're paid whatever money is left. You can never be paid more than the gig has.",
          "To make this rare, the gig warns you when less than 20% of its money is left, and stops taking new videos when less than 5% is left.",
          "Example:",
          [
            `Your limit is ${naira(EX_CAP)}, but only ${naira(30000)} is left in the gig when your video is checked.`,
            `Your video has 300,000 verified views, which would normally earn ${pay(300000)}.`,
            `You're paid the ${naira(30000)} that's left. The rest of the views aren't paid, and the gig closes.`,
          ],
          "If money comes back to the gig, for example because another video had fake views, creators who were cut short are paid from it first. On a \"No limit\" gig, our team checks big payments before they're sent. If the business tops up while your views are still being counted, you can earn from that too.",
          "In short, you're paid for your views until one of two things runs out first: your " + DEFAULT_CAP + "% limit, or the gig's money.",
        ],
      ],
      [
        "Can I post more than one video for the same gig?",
        [
          `Yes, as many as you like, unless the gig sets a limit, such as 3 videos each. Declined videos count towards that limit. If the gig has the ${DEFAULT_CAP}% limit, all your videos for it share that limit.`,
          "Example:",
          [
            `Your first video gets 300,000 verified views and earns ${pay(300000)}.`,
            `Your second video gets 400,000 verified views. That would be ${pay(400000)}, but you only have ${naira(EX_CAP - (300000 / 1000) * EXAMPLE_RATE)} of your ${naira(EX_CAP)} limit left.`,
            `So the second video earns ${naira(EX_CAP - (300000 / 1000) * EXAMPLE_RATE)}, and you've reached your limit on this gig.`,
          ],
        ],
      ],
      ["Why can't I join some gigs?", ["Some businesses only want creators in certain states, or with a minimum number of TikTok followers, such as 10,000. The gig shows what it needs. We read your followers from TikTok when you send a video, so keep your TikTok connected."]],
      ["Which apps can I post on?", ["TikTok, for now. We're working on Instagram and X, and they're coming soon."]],
      ["I've reached my limit on a gig. Can I still earn?", [`Yes. The ${DEFAULT_CAP}% limit is for each gig on its own. Pick another live gig and you start again with a new limit there.`]],
      [
        "How do I know how much I can still earn on a gig?",
        ["Open the gig. It shows how much you've earned there, your limit, and how much you can still earn right now in naira and in views. That figure already counts both your limit and the money left in the gig."],
      ],
      [
        "Do views that come in after I submit count?",
        [
          `Yes. We count your video's views for ${COUNT_DAYS} days after you submit it, then pay you for the real ones.`,
          "So submit your video as soon as you've posted it. The gig page shows how much money is left.",
        ],
      ],
      [
        "If 100 creators join the same gig, how is the money shared?",
        [
          "It isn't split evenly. Each creator is paid for the verified views on their own videos, so the most-watched videos earn the most.",
          [
            "Once your video is approved, we set aside what it has earned so far and add to it as your views grow.",
            `On most gigs, no one can take more than ${DEFAULT_CAP}% of the money. On a "No limit" gig, one creator can earn all of it.`,
            "When less than 5% of the money is left, the gig stops taking new videos, so nobody films for nothing.",
          ],
        ],
      ],
      ["When can I withdraw my money?", [`${COUNT_DAYS} days after you submit your video. We count its views for the whole ${COUNT_DAYS} days, remove fake ones and pay you for the rest. You can withdraw to any Nigerian bank account straight away. If our checks need a person to look, or you've earned a lot on a "No limit" gig, our team checks it first, so it can take a little longer.`]],
    ],
  },
  {
    title: "Fake views: how we catch them",
    tagline: "We watch every view closely. Fake ones get caught, and never get paid.",
    items: [
      [
        "How do you catch fake views?",
        [
          "Creators connect their TikTok account to Createarn, and we read each video's numbers straight from TikTok through its official API. Nobody can type in or edit those numbers, and screenshots aren't accepted as proof.",
          "Our system then checks every video for the patterns bought views leave behind, such as lots of views with almost no likes or comments, or a sudden jump in views. Where the platform shares it, we also check where viewers are and how long they watch. Each video gets a trust score, and only videos that pass are paid.",
        ],
      ],
      [
        "How does the score work?",
        [`${RULES.passScore} or more out of 100 is paid. ${RULES.reviewScore} to ${RULES.passScore - 1} is checked by a person from our team first. Under ${RULES.reviewScore} is flagged and not paid.`],
      ],
      ["What happens to a flagged video?", ["It isn't paid, and the money stays in the campaign for creators with real views. The creator sees the score and the exact reasons, so nothing is hidden."]],
      ["What if fake views show up later?", [`That's why we count for ${COUNT_DAYS} days before paying anything. Views are checked at the end, so fake ones that arrive late are caught before any money leaves the campaign.`]],
      ["What happens to creators who buy views?", ["We can suspend their account. A suspended creator can't take gigs or withdraw money. Repeat cheaters are removed."]],
      ["Can a real video be flagged by mistake?", ["It can happen, which is why borderline videos go to a person instead of being rejected automatically. If you think your video was flagged unfairly, contact us and our team will look at it again. We can approve it if the views are real."]],
      ["Do businesses ever pay for fake views?", ["No. Flagged videos are never paid from your budget. Any money set aside for one goes back into your campaign."]],
    ],
  },
  {
    title: "For businesses",
    items: [
      ["What does it cost?", [`You choose your budget, from ${naira(MIN_FUNDING)}. Our fee is ${DEFAULT_FEE}% of it, and the rest pays creators. From ${naira(EXAMPLE_BUDGET)}, ${naira(splitBudget(EXAMPLE_BUDGET, DEFAULT_FEE).fee)} is our fee and ${naira(splitBudget(EXAMPLE_BUDGET, DEFAULT_FEE).creators)} goes to creators. There's no subscription.`, `The creators' share is spent only on views that pass our checks, about ${Math.round(viewsFor(EXAMPLE_BUDGET, { rate: EXAMPLE_RATE, fee: DEFAULT_FEE }) / 1000)}K verified views for every ${naira(EXAMPLE_BUDGET)}. You see the fee and the estimate before you pay.`]],
      ["Do I approve videos before they earn?", [`Yes. You get ${APPROVAL_HOURS} hours to watch each video and approve or decline it, and we remind you before time runs out. If you don't decide in time, our team does. A creator can also ask our team to look again at a video you declined. Nothing is paid until the video is approved and its views pass our checks.`]],
      [
        "What is advert length, and which should I pick?",
        [
          "It's how long your product must be in the video. The video itself can be any length, so creators can fit your product into what their followers already enjoy.",
          [
            "At least 5 seconds: a quick mention that feels natural. There's only time for one message.",
            "At least 10 seconds: enough to show your product and say why it's good. We recommend this one.",
            "At least 20 seconds: time for a proper demo or review, but it has to stay interesting.",
            "The whole video: your product gets all the attention, but it may not gain traction. People often scroll past a video that's all advert, and some creators may skip the gig.",
          ],
          "You can also ask for your product to appear in the first 10 seconds, before people scroll away. You check both when you watch the video, before you approve it.",
        ],
      ],
      [
        "Can I edit a campaign after it's live?",
        [
          "Yes. You can change the brief, advert length, hashtags and files at any time. Some things are limited, because creators may already be filming:",
          [
            "You can raise the pay rate, but not lower it.",
            "You can switch to \"No limit\", but not back again.",
            "You can lower the followers creators need, but not raise it.",
            "You can allow more videos from each creator, but not fewer.",
            "The apps creators post on can't change.",
          ],
          `If a video was sent before you changed the brief, or within ${APPROVAL_HOURS} hours after, you can still approve it. If you want to decline it, our team decides.`,
          "We keep a history of your edits, which only you and our team can see. For 7 days after you change the brief, creators see a short note of what's different.",
        ],
      ],
      ["Can I choose who joins my campaign?", ["Yes. You can set a minimum number of TikTok followers, from 1,000 to 50,000, and choose which states can join. You can also limit how many videos each creator sends, so you have fewer to check.", "A higher minimum means fewer creators can join, so we suggest starting with anyone. Followers don't prove views are real, so every video still goes through our checks."]],
      ["Can I delete a campaign?", ["Only if you haven't funded it. Once a campaign has had money in it, we keep it as a record, so you can always look back at the payments, videos and views. You'll find finished and closed ones under Past campaigns."]],
      ["Can I decline a video?", ["Yes, if it doesn't follow your brief or has a real problem, such as wrong details about your product. You pick a reason and the creator sees it. A low view count isn't a reason to decline, because you only pay for the views a video gets."]],
      ["Can I use creators' videos in my own ads?", ["Yes, when the creator agrees. Turn on the ad option when you create a campaign. Creators see it on the gig and choose when they submit, and you'll see who said yes beside each video."]],
      ["Do I get views I don't pay for?", ["Yes, when you share the budget out. Each creator can earn at most a set share of it. Once they reach it, their video keeps getting views, and those views still count for your brand at no extra cost. You see them as bonus views on your campaign page."]],
      [
        "Should I share the money out or choose no limit?",
        [
          "You choose when you create the campaign:",
          [
            `Share it out: each creator can earn up to ${DEFAULT_CAP}% of the money for creators. More creators get paid, so you get more videos and reach different audiences. Bigger creators may skip it, because their pay stops at the limit. We recommend this one.`,
            "No limit: one great video can earn everything. It's more attractive to bigger creators, but the money can run out quickly and may go to just one or two videos.",
          ],
        ],
      ],
      [
        "What happens when my budget runs out?",
        [
          [
            "At 20% left, we email you so you can top up, and creators see a warning before they join.",
            "At 5% left, creators can't send new videos. The rest is for the videos already in.",
            "When it's finished, the campaign stops and moves to Past. Top up to open it again.",
          ],
          "Videos you approved are still being counted for up to 7 days. If you top up in that time, they keep earning.",
        ],
      ],
      ["What if a video turns out to have fake views?", ["You don't pay for it. If the campaign is still running, the money stays in it for other creators. If the campaign has finished, we wait until every video is counted and checked, pay any creators whose pay was cut short, then send the rest to your wallet, including our fee on it."]],
      ["Can I pause or stop a campaign?", [`Yes, you can pause at any time. Creators can't send new videos until you resume. Videos you've already approved keep earning until ${COUNT_DAYS} days after they were sent in, so your budget can still go down. Videos waiting for you still need an answer.`, "The rest of your money stays in the campaign. If no creator has sent a video yet, you can close the campaign yourself and get all of it back in your wallet, including our fee. After that, contact us to close it and get back what's unspent."]],
    ],
  },
];
