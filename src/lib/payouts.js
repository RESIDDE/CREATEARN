import { DAY } from "./format";

export const HOLD_DAYS = 7;

export const DEFAULT_FEE = 20;

export const DEFAULT_CAP = 20;

export const MIN_FUNDING = 1e4;

export function campaignMoney(c, subs) {
  const pool = c.funded * (1 - c.fee / 100);
  const mine = subs.filter((s) => s.campaignId === c.id);
  const spent = mine.reduce((a, s) => a + (s.pay || 0), 0);
  const left = Math.max(0, pool - spent);
  return {
    pool,
    fee: c.funded - pool,
    spent,
    left,
    estViews: (pool / c.rate) * 1e3,
    viewsLeft: (left / c.rate) * 1e3,
    usedPct: pool ? Math.min(100, (spent / pool) * 100) : 0,
  };
}

export function payFor(c, subs, creatorId, payableViews, excludeSubId) {
  const others = subs.filter((s) => s.id !== excludeSubId);
  const { pool, left } = campaignMoney(c, others);
  const earnedByCreator = others
    .filter((s) => s.campaignId === c.id && s.creatorId === creatorId)
    .reduce((a, s) => a + (s.pay || 0), 0);
  const capLeft = Math.max(0, (pool * c.capPct) / 100 - earnedByCreator);
  const due = (payableViews / 1e3) * c.rate;
  return Math.max(0, Math.min(due, left, capLeft));
}

export const releaseDate = (from = Date.now()) => from + HOLD_DAYS * DAY;

export function walletFor(creatorId, subs, withdrawals, now = Date.now()) {
  const mine = subs.filter((s) => s.creatorId === creatorId);
  const earned = mine.filter((s) => s.status === "paid");
  const held = earned.filter((s) => s.releaseAt > now).reduce((a, s) => a + s.pay, 0);
  const released = earned.filter((s) => s.releaseAt <= now).reduce((a, s) => a + s.pay, 0);
  const withdrawn = withdrawals.filter((w) => w.creatorId === creatorId).reduce((a, w) => a + w.amount, 0);
  return {
    held,
    available: Math.max(0, released - withdrawn),
    withdrawn,
    lifetime: released + held,
    nextRelease: earned.filter((s) => s.releaseAt > now).sort((a, b) => a.releaseAt - b.releaseAt)[0]
      ?.releaseAt,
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
  const paidIn = topups.reduce((a, t) => a + t.amount, 0);
  const moved = fromWallet.reduce((a, f) => a + f.amount, 0);
  const money = camps.map((c) => campaignMoney(c, db.subs));
  return {
    balance: Math.max(0, paidIn - moved),
    paidIn,
    moved,
    funded: camps.reduce((a, c) => a + c.funded, 0),
    inCampaigns: money.reduce((a, m) => a + m.left, 0),
    spent: money.reduce((a, m) => a + m.spent, 0),
    fees: money.reduce((a, m) => a + m.fee, 0),
    topups,
    camps,
  };
}
