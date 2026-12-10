import { bizWallet, campaignMoney, walletFor } from "../lib/payouts";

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
    held: sum(paid.filter((s) => s.releaseAt > now), (s) => s.pay),
    withdrawn: sum(okWithdrawals, (w) => w.amount),
    transfers: okWithdrawals.length,
    wallets: sum(db.businesses, (b) => bizWallet(b.id, db).balance),
    refunds: sum((db.topups || []).filter((t) => t.kind === "refund"), (t) => t.amount),
    verifiedViews: sum(paid, (s) => s.check?.payableViews),
    checkingViews: sum(db.subs.filter((s) => s.status === "review"), (s) => s.stats?.views),
    flaggedViews: sum(db.subs.filter((s) => s.status === "flagged" || s.status === "rejected"), (s) => s.stats?.views),
    review: db.subs.filter((s) => s.status === "review").length,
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
    tone: s.status === "paid" ? "ok" : s.status === "review" ? "wait" : "bad",
    text: `${cr(s.creatorId)} posted for “${camp(s.campaignId)}”`,
    tail: s.status === "paid" ? "verified" : s.status === "review" ? "needs review" : s.status,
  }));
  const money = ledger(db).map((l) => ({ id: l.id, at: l.at, tone: l.amount < 0 ? "out" : "in", text: `${l.who}: ${l.what}`, tail: (l.amount < 0 ? "−₦" : "₦") + Math.abs(Math.round(l.amount)).toLocaleString("en-NG") }));
  return [...subs, ...money].sort((a, b) => b.at - a.at).slice(0, n);
}

export function creatorRow(db, cr, now = Date.now()) {
  const subs = db.subs.filter((s) => s.creatorId === cr.id);
  const w = walletFor(cr.id, db.subs, db.withdrawals, now);
  return {
    cr,
    subs,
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
