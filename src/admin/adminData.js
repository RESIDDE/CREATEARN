import { bizWallet, campaignMoney, walletFor } from "../lib/payouts";
import { needsTeam, teamLate } from "../lib/approvals";
import { creatorRisk, needsLook } from "../lib/creatorRisk";

/** Totals for the whole platform. */
export function platformTotals(db, now = Date.now()) {
  const money = db.campaigns.map((c) => campaignMoney(c, db.subs));
  const paid = db.subs.filter((s) => s.status === "paid");
  const sum = (list, f) => list.reduce((a, x) => a + (f(x) || 0), 0);
  const okWithdrawals = db.withdrawals.filter((w) => w.status !== "failed");
  return {
    funded: sum(db.fundings, (f) => f.amount),
    fees: sum(money, (m) => m.fee),
    pools: sum(money, (m) => m.pool),
    inPools: sum(money, (m) => m.left),
    paidOut: sum(paid, (s) => s.pay),
    held: sum(db.subs.filter((s) => ["approved", "review"].includes(s.status) || (s.status === "paid" && s.releaseAt > now)), (s) => s.pay), // set aside while views are counted
    withdrawn: sum(okWithdrawals, (w) => w.amount),
    transfers: okWithdrawals.length,
    wallets: sum(db.businesses, (b) => bizWallet(b.id, db).balance),
    refunds: sum((db.topups || []).filter((t) => t.kind === "refund"), (t) => t.amount),
    verifiedViews: sum(paid, (s) => s.check?.payableViews),
    checkingViews: sum(db.subs.filter((s) => ["review", "awaiting", "approved"].includes(s.status)), (s) => s.stats?.views),
    flaggedViews: sum(db.subs.filter((s) => s.status === "flagged" || s.status === "rejected"), (s) => s.stats?.views),
    review: db.subs.filter((s) => needsTeam(s, now)).length,
    reviewLate: db.subs.filter((s) => teamLate(s, now)).length,
    live: db.campaigns.filter((c) => c.status === "active").length,
    drafts: db.campaigns.filter((c) => c.status === "draft").length,
    suspended: db.businesses.filter((b) => b.suspended).length + db.creators.filter((c) => c.suspended).length,
  };
}

/** Every money movement on the platform, newest first. */
export function ledger(db) {
  const biz = (id) => db.businesses.find((b) => b.id === id)?.name || "Business";
  const camp = (id) => db.campaigns.find((c) => c.id === id);
  const cr = (id) => db.creators.find((c) => c.id === id)?.name || "Creator";
  return [
    ...(db.topups || []).map((t) => ({
      id: t.id,
      at: t.at,
      type: t.kind === "refund" ? "refund" : t.kind === "adjust" ? "adjust" : "topup",
      who: biz(t.businessId),
      what: t.kind ? t.note : "Wallet top-up with Paystack",
      ref: t.reference,
      amount: t.amount,
    })),
    ...db.fundings.map((f) => ({
      id: f.id,
      at: f.at,
      type: "funding",
      who: biz(camp(f.campaignId)?.businessId),
      what: `${f.source === "wallet" ? "Moved from wallet into" : "Paid with Paystack into"} “${camp(f.campaignId)?.title || "campaign"}”`,
      ref: f.reference,
      source: f.source,
      amount: f.amount,
    })),
    ...db.withdrawals.map((w) => ({
      id: w.id,
      at: w.at,
      type: w.status === "failed" ? "failed" : "withdrawal",
      who: cr(w.creatorId),
      what: w.status === "failed" ? "Bank transfer failed – back in their wallet" : "Withdrawal to bank",
      ref: w.reference,
      amount: -w.amount,
      withdrawal: w,
    })),
  ].sort((a, b) => b.at - a.at);
}

/** What happened lately, for the overview feed. */
export function activity(db, n = 10) {
  const cr = (id) => db.creators.find((c) => c.id === id)?.name || "A creator";
  const camp = (id) => db.campaigns.find((c) => c.id === id)?.title || "a campaign";
  const subs = db.subs.map((s) => ({
    id: s.id,
    at: s.submittedAt,
    tone: s.status === "paid" ? "ok" : ["review", "awaiting", "approved"].includes(s.status) ? "wait" : "bad",
    text: `${cr(s.creatorId)} posted for “${camp(s.campaignId)}”`,
    tail: s.status === "paid" && !needsTeam(s) ? "verified" : needsTeam(s) ? "needs review" : s.status === "awaiting" ? "with the business" : s.status === "approved" ? "counting views" : s.status,
  }));
  const money = ledger(db).map((l) => ({ id: l.id, at: l.at, tone: l.amount < 0 ? "out" : "in", text: `${l.who}: ${l.what}`, tail: (l.amount < 0 ? "−₦" : "₦") + Math.abs(Math.round(l.amount)).toLocaleString("en-NG") }));
  return [...subs, ...money].sort((a, b) => b.at - a.at).slice(0, n);
}

export function creatorRow(db, cr, now = Date.now()) {
  const subs = db.subs.filter((s) => s.creatorId === cr.id);
  const w = walletFor(cr.id, db.subs, db.withdrawals, now);
  const risk = creatorRisk(cr, subs, now, db.gone);
  return {
    cr,
    subs,
    risk,
    look: needsLook(cr, risk),
    videos: subs.length,
    flagged: subs.filter((s) => s.status === "flagged" || s.status === "rejected").length,
    views: subs.filter((s) => s.status === "paid").reduce((a, s) => a + (s.check?.payableViews || 0), 0),
    ...w,
  };
}

export function businessRow(db, b) {
  const camps = db.campaigns.filter((c) => c.businessId === b.id);
  const w = bizWallet(b.id, db);
  return { b, camps, live: camps.filter((c) => c.status === "active").length, ...w };
}

/**
 * What Createarn has earned: the service fee kept from each campaign's funding,
 * less the fee given back when a campaign is ended early. Before Paystack charges and VAT.
 */
export function revenue(db, now = Date.now()) {
  const camp = (id) => db.campaigns.find((c) => c.id === id);
  // Fee earned on each funding, on the day it was paid.
  const ins = db.fundings
    .map((f) => {
      const c = camp(f.campaignId);
      return c ? { at: f.at, amount: (f.amount * (c.fee || 0)) / 100, campaignId: c.id, businessId: c.businessId } : null;
    })
    .filter(Boolean);
  // Fee given back on refunds, on the day of the refund (older refunds: spread from the campaign).
  const dated = new Set();
  const outs = (db.topups || [])
    .filter((t) => t.kind === "refund" && t.campaignId && t.fee)
    .map((t) => {
      dated.add(t.campaignId);
      return { at: t.at, amount: -t.fee, campaignId: t.campaignId, businessId: t.businessId };
    });
  db.campaigns
    .filter((c) => c.refundedFee && !dated.has(c.id))
    .forEach((c) => {
      const r = (db.topups || []).find((t) => t.kind === "refund" && t.businessId === c.businessId && (t.note || "").includes(c.title));
      outs.push({ at: r?.at || c.createdAt || now, amount: -c.refundedFee, campaignId: c.id, businessId: c.businessId });
    });
  const all = [...ins, ...outs];
  const sum = (list) => list.reduce((a, x) => a + x.amount, 0);
  const month = new Date(now);
  month.setDate(1);
  month.setHours(0, 0, 0, 0);
  const lastMonth = new Date(month);
  lastMonth.setMonth(lastMonth.getMonth() - 1);
  const byBusiness = db.businesses
    .map((b) => ({ b, amount: sum(all.filter((x) => x.businessId === b.id)), campaigns: db.campaigns.filter((c) => c.businessId === b.id && c.funded > 0).length }))
    .filter((r) => r.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const funded = db.fundings.reduce((a, f) => a + f.amount, 0);
  return {
    events: all,
    gross: sum(ins),
    refundedFees: -sum(outs),
    net: sum(all),
    thisMonth: sum(all.filter((x) => x.at >= month.getTime())),
    lastMonth: sum(all.filter((x) => x.at >= lastMonth.getTime() && x.at < month.getTime())),
    last30: sum(all.filter((x) => x.at >= now - 30 * 864e5)),
    takeRate: funded ? (sum(all) / funded) * 100 : 0,
    byBusiness,
  };
}

/** Creators who look like they bought followers or engagement and haven't been dealt with yet. */
export const riskyCreators = (db) => db.creators.map((cr) => creatorRow(db, cr)).filter((r) => r.look);
