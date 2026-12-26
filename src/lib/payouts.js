import { countEnds } from "./approvals";
import { onLiveApp } from "./social";

export const DEFAULT_FEE = 20;

export const DEFAULT_CAP = 20;

export const MIN_FUNDING = 1e4;

/** What creators earn per 1,000 verified views on new campaigns, unless an admin changes it. */
export const DEFAULT_RATE = 200; // ₦ paid to creators per 1,000 qualified views

/** Businesses choose what creators earn per 1,000 verified views, within this range. */
export const MIN_RATE = 200;
export const MAX_RATE = 1500; // about $1 per 1,000 views
export const clampRate = (r) => Math.min(MAX_RATE, Math.max(MIN_RATE, Math.round(+r || DEFAULT_RATE)));

/**
 * How much a rate stands out to creators. Higher-paying gigs are listed first and tend to
 * get picked up by more creators, so they get seen more. A guide, not a promise.
 */
export const REACH = [
  { min: 0, key: "std", label: "Standard", note: "Listed with other gigs. Some creators will pick it up." },
  { min: 400, key: "good", label: "Good", note: "Above the usual rate. More creators will notice it." },
  { min: 700, key: "high", label: "High", note: "Near the top of the gig list. Many creators will want it." },
  { min: 1100, key: "top", label: "Top pick", note: "Among the first gigs creators see. The most creators, the most reach." },
];
export const reachFor = (rate) => {
  const r = clampRate(rate);
  const tier = [...REACH].reverse().find((t) => r >= t.min);
  return { ...tier, pct: ((r - MIN_RATE) / (MAX_RATE - MIN_RATE)) * 100 };
};

/** Highest pay first, then newest: the order creators see gigs in. */
export const byPay = (a, b) => (b.rate || 0) - (a.rate || 0) || b.createdAt - a.createdAt;

/**
 * For comparison only: roughly what TikTok's Creator Fund paid per 1,000 views
 * (about $0.02–0.04, so ~₦40). Admins can change it in Settings.
 */
export const DEFAULT_TIKTOK_RATE = 40;

/** Platform defaults for new campaigns. Admins can change them in Settings. */
export const settingsOf = (db) => ({ rate: DEFAULT_RATE, fee: DEFAULT_FEE, capPct: DEFAULT_CAP, tiktokRate: DEFAULT_TIKTOK_RATE, ...(db.settings || {}) });

/** What TikTok would have paid for these views, at the comparison rate. */
export const tiktokPayFor = (views, db) => ((views || 0) / 1e3) * settingsOf(db).tiktokRate;

export function campaignMoney(c, subs) {
  const pool = c.funded * (1 - c.fee / 100);
  // The server keeps `spent` (creators can't see other creators' videos to add them up).
  const spent = typeof c.spent === "number" ? c.spent : subs.filter((s) => s.campaignId === c.id).reduce((a, s) => a + (s.pay || 0), 0);
  const refunded = c.refunded || 0; // sent back to the business when an admin ends the campaign
  const left = Math.max(0, pool - spent - refunded);
  return {
    pool,
    fee: c.funded - pool - (c.refundedFee || 0), // the fee on money refunded goes back too
    spent,
    left,
    estViews: (pool / c.rate) * 1e3,
    viewsLeft: (left / c.rate) * 1e3,
    usedPct: pool ? Math.min(100, (spent / pool) * 100) : 0,
  };
}

/** With less than LOW_PCT of the money left, creators get a warning. Under FULL_PCT, no new videos (the database checks too). */
export const LOW_PCT = 20;
export const FULL_PCT = 5;
/** "low", "full", or null when there's plenty left. Money already sent back isn't counted. */
export function runningOut(c, subs) {
  const m = campaignMoney(c, subs);
  const pct = (m.left / (m.pool - (c.refunded || 0) || 1)) * 100;
  return !(c.funded > 0) || pct >= LOW_PCT ? null : pct < FULL_PCT ? "full" : "low";
}

/**
 * A campaign's money as the business sees it. Everything is in terms of the budget they put in,
 * so what's left and spent add up to what they paid: spending ₦1 of a creator pool uses up ₦1/(1-fee) of the budget.
 */
export function budgetMoney(c, subs) {
  const m = campaignMoney(c, subs);
  const k = 1 - (c.fee || 0) / 100 || 1;
  return { ...m, pool: c.funded, spent: m.spent / k, left: m.left / k, fee: 0 };
}

/** How a budget splits: Createarn's fee, and what's left to pay creators. Shown before anyone pays. */
export const splitBudget = (amount, fee) => ({ fee: ((amount || 0) * (fee || 0)) / 100, creators: (amount || 0) * (1 - (fee || 0) / 100) });

/** What a budget buys, with the fee already taken out. */
export const viewsFor = (amount, { rate, fee }) => ((amount * (1 - fee / 100)) / Math.max(rate, 1)) * 1e3;

/** The business chose "No limit": one creator can earn all the money, not just the usual share. */
export const isNoLimit = (c) => c.capPct >= 100;

/**
 * The most one video can earn on this campaign, in naira, or 0 for no limit. Only
 * older campaigns have one, or those an admin set: a share (videoPct) that grows when the budget is
 * topped up, or a fixed amount (maxPerVideo). With both, the smaller wins. `pool` defaults to the campaign's money for creators.
 */
export function videoLimit(c, pool = c.funded * (1 - c.fee / 100)) {
  const limits = [c.videoPct > 0 && (pool * c.videoPct) / 100, c.maxPerVideo > 0 && c.maxPerVideo].filter((x) => x > 0);
  return limits.length ? Math.min(...limits) : 0;
}

export function payFor(c, subs, creatorId, payableViews, excludeSubId) {
  const others = subs.filter((s) => s.id !== excludeSubId);
  const { pool, left } = campaignMoney(c, others);
  const earnedByCreator = others
    .filter((s) => s.campaignId === c.id && s.creatorId === creatorId)
    .reduce((a, s) => a + (s.pay || 0), 0);
  const capLeft = Math.max(0, (pool * c.capPct) / 100 - earnedByCreator);
  const due = (payableViews / 1e3) * c.rate;
  return Math.max(0, Math.min(due, left, capLeft, videoLimit(c, pool) || Infinity));
}

export function walletFor(creatorId, subs, withdrawals, now = Date.now()) {
  const mine = subs.filter((s) => s.creatorId === creatorId);
  const earned = mine.filter((s) => s.status === "paid");
  // Approved videos whose views are still being counted, with what they've earned so far. It isn't
  // the creator's yet: the last day's view check decides.
  const counting = mine.filter((s) => s.status === "approved" || s.status === "review" || (s.status === "paid" && s.releaseAt > now));
  const held = counting.reduce((a, s) => a + (s.pay || 0), 0);
  const released = earned.filter((s) => s.releaseAt <= now).reduce((a, s) => a + s.pay, 0);
  // A failed bank transfer puts the money back in the creator's wallet.
  const withdrawn = withdrawals.filter((w) => w.creatorId === creatorId && w.status !== "failed").reduce((a, w) => a + w.amount, 0);
  return {
    held,
    available: Math.max(0, released - withdrawn),
    withdrawn,
    lifetime: released,
    counting,
    nextRelease: counting.map((s) => (s.status === "paid" ? s.releaseAt : countEnds(s))).filter((t) => t > now).sort((a, b) => a - b)[0],
  };
}

/**
 * A business's wallet: money paid in with Paystack, less what it has moved into campaigns.
 * Also sums its campaigns, so the wallet page can show where the money went.
 */
export function bizWallet(businessId, db) {
  const topups = (db.topups || []).filter((t) => t.businessId === businessId);
  const camps = db.campaigns.filter((c) => c.businessId === businessId);
  const ids = new Set(camps.map((c) => c.id));
  const fromWallet = db.fundings.filter((f) => ids.has(f.campaignId) && f.source === "wallet");
  const paidIn = topups.filter((t) => !t.kind).reduce((a, t) => a + t.amount, 0); // Paystack top-ups
  const credits = topups.filter((t) => t.kind).reduce((a, t) => a + t.amount, 0); // refunds and admin adjustments
  const moved = fromWallet.reduce((a, f) => a + f.amount, 0);
  const money = camps.map((c) => campaignMoney(c, db.subs));
  return {
    balance: Math.max(0, paidIn + credits - moved),
    paidIn,
    credits,
    moved,
    funded: camps.reduce((a, c) => a + c.funded, 0),
    inCampaigns: money.reduce((a, m) => a + m.left, 0),
    // the same, in budget terms, for the business's own screens (no fee shown)
    budgetLeft: camps.reduce((a, c) => a + budgetMoney(c, db.subs).left, 0),
    budgetUsed: camps.reduce((a, c) => a + budgetMoney(c, db.subs).spent, 0),
    spent: money.reduce((a, m) => a + m.spent, 0),
    fees: money.reduce((a, m) => a + m.fee, 0),
    topups,
    camps,
  };
}

/** A campaign creators can see and post for: live, with enough money left, on an app we have, from a business that isn't suspended. */
export const isOpenGig = (c, db) => c.status === "active" && runningOut(c, db.subs || []) !== "full" && onLiveApp(c) && !db.businesses.find((b) => b.id === c.businessId)?.suspended;
