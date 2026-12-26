import { countEnds, extraWaiting, needsTeam, APPROVAL_HOURS, teamSince } from "../lib/approvals";
import { COMPLAINTS, stateOf } from "../lib/complaints";
import { DAY, naira } from "../lib/format";

/*
 * What the team has to deal with, for the day-by-day view on each page. Every issue is
 *   { id, kind, at, doneAt, title, text, who, sub, video?, info?, mark? }
 * `at` is when it came up. `doneAt` is null while someone still has to deal with it. `info` needs
 * nothing done. `mark` issues have no decision of their own, so the team marks them as done by hand
 * (kept in `db.done`, by issue id: the same id on two pages is the same issue).
 */

/** A moment's day on this device's clock, as YYYY-MM-DD (sorts and compares as text). */
export const dayKey = (t) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
/** The day `n` days after `key` (or before, when negative). Noon avoids clock changes. */
export const addDays = (key, n) => dayKey(new Date(key + "T12:00:00").getTime() + n * DAY);

/** Days a business or campaign gets before we ask what's holding it up. */
const WAIT = 3;
/** A pool this used up (%) is worth telling the business about. */
const NEARLY = 90;

export const KINDS = {
  videos: [
    ["decide", "Videos to decide"],
    ["flag", "Flagged videos"],
    ["new", "New videos"],
  ],
  creators: [
    ["decide", "Videos to decide"],
    ["flag", "Flagged videos"],
    ["risk", "Account checks"],
    ["transfer", "Failed transfers"],
    ["new", "New creators"],
  ],
  campaigns: [
    ["unpaid", "Not paid for"],
    ["quiet", "No videos yet"],
    ["low", "Money running out"],
    ["over", "Past their end date"],
    ["paused", "Paused too long"],
    ["ended", "Ended by the team"],
    ["new", "New campaigns"],
  ],
  businesses: [
    ["late", "Didn't answer in time"],
    ["start", "Haven't started"],
    ["idle", "Money sitting in wallets"],
    ["new", "New businesses"],
  ],
  money: [
    ["transfer", "Failed transfers"],
    ["risky", "Withdrawals to check"],
    ["withdrawal", "Withdrawals"],
    ["topup", "Top-ups"],
    ["funding", "Campaign funding"],
    ["refund", "Refunds"],
    ["adjust", "Adjustments"],
  ],
};

const ACTION = { flag: "flagged", restrict: "restricted", suspend: "suspended", clear: "looks fine", restore: "restored" };
const list = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;
const first = (...times) => {
  const t = times.filter(Boolean);
  return t.length ? Math.min(...t) : null;
};
/** When someone marked this issue as done. */
const marked = (db, id) => first(...(db.done || []).filter((x) => x.issue === id).map((x) => x.at));
const creatorOf = (db, id) => db.creators.find((c) => c.id === id);
const campaignOf = (db, id) => db.campaigns.find((c) => c.id === id);
const handles = (cr) => Object.values(cr?.accounts || {}).filter(Boolean).join(" · ") || "No accounts linked";

/** One video: is it waiting for our decision (or did we decide it), and was it flagged? */
function videoWork(db, s, now) {
  const out = [];
  const camp = campaignOf(db, s.campaignId)?.title || "Campaign";
  if (s.extraAskedAt)
    out.push({ id: "x" + s.id, kind: "decide", at: s.extraAskedAt, doneAt: s.extraDecidedAt || null, title: extraWaiting(s) ? "Check before paying the rest" : "Big extra payment checked", text: `${camp}: the money ran out before this video was paid in full${extraWaiting(s) ? `. Still owed ${naira(s.short)}` : ""}`, video: s });
  if (needsTeam(s, now) && !extraWaiting(s)) {
    const why = s.status === "review" ? `views look borderline, score ${s.check?.score ?? "–"}` : s.appealedAt ? "the creator asked us to look again" : s.referredAt ? "the business wants to decline it, but changed the brief around the same time" : `the business didn't answer in ${APPROVAL_HOURS} hours`;
    out.push({ id: "d" + s.id, kind: "decide", at: teamSince(s), doneAt: null, title: "Decide on a video", text: `${camp}: ${why}`, video: s });
  } else if (s.decidedBy === "admin" && s.decidedAt) {
    const came = s.check && s.status !== "approved" ? countEnds(s) : s.appealedAt || s.referredAt || s.submittedAt + APPROVAL_HOURS * (DAY / 24);
    out.push({ id: "d" + s.id, kind: "decide", at: Math.min(came, s.decidedAt), doneAt: s.decidedAt, title: "Decide on a video", text: camp, video: s });
  }
  if (s.status === "flagged") {
    const at = Math.min(s.releaseAt || countEnds(s), now);
    // Deciding about the creator's account deals with it too.
    const decided = (creatorOf(db, s.creatorId)?.moderation || []).filter((e) => e.at >= at).map((e) => e.at);
    const id = "f" + s.id;
    out.push({ id, kind: "flag", at, doneAt: first(marked(db, id), ...decided), mark: true, title: "Video flagged for fake views", text: `${camp}: score ${s.check?.score ?? "–"}. Check their account.`, video: s });
  }
  return out;
}

/** A bank transfer that failed: done once they've withdrawn again, or someone marks it. */
function failedTransfer(db, w) {
  const again = db.withdrawals.filter((x) => x.creatorId === w.creatorId && x.status !== "failed" && x.at > w.at).map((x) => x.at);
  const id = "w" + w.id;
  return { id, kind: "transfer", at: w.at, doneAt: first(marked(db, id), ...again), mark: true, title: "Bank transfer failed", text: `${naira(w.amount)} went back to their wallet. Ask them to check their bank details.` };
}

export function videoIssues(db, now = Date.now()) {
  return db.subs.flatMap((s) => {
    const cr = creatorOf(db, s.creatorId);
    const about = { who: cr?.name || "Creator", sub: handles(cr) };
    const camp = campaignOf(db, s.campaignId)?.title || "Campaign";
    return [...videoWork(db, s, now), { id: "v" + s.id, kind: "new", at: s.submittedAt, info: true, title: "New video", text: `${camp} · ${s.platform}`, video: s }].map((x) => ({ ...x, ...about }));
  });
}

/** `row` is a creatorRow. */
export function creatorIssues(db, row, now = Date.now()) {
  const { cr, subs, risk, look } = row;
  const out = subs.flatMap((s) => videoWork(db, s, now));
  const add = (x) => out.push({ doneAt: null, ...x });
  if (look) {
    const read = cr.tiktok?.syncedAt || Math.max(cr.createdAt, ...subs.filter((s) => s.status === "flagged").map((s) => s.releaseAt || countEnds(s)));
    add({ id: "r" + cr.id, kind: "risk", at: Math.min(read, now), title: `Account looks risky (${risk.score})`, text: risk.why.find(([t]) => t === "bad" || t === "warn")?.[1] || "" });
  }
  (cr.moderation || []).forEach((e) => add({ id: `a${cr.id}-${e.at}`, kind: "risk", at: e.at, doneAt: e.at, title: `Account ${ACTION[e.action] || "checked"}`, text: [e.reason, e.note, e.by && `by ${e.by}`].filter(Boolean).join(" · ") }));
  db.withdrawals.filter((w) => w.creatorId === cr.id && w.status === "failed").forEach((w) => add(failedTransfer(db, w)));
  add({ id: "n" + cr.id, kind: "new", at: cr.createdAt, info: true, title: "New creator", text: cr.state ? `Joined from ${cr.state}` : "Joined" });
  return out.map((x) => ({ ...x, row, who: cr.name, sub: handles(cr), find: [cr.email, cr.state] }));
}

/** `row` is { c, b, m, subs }: a campaign, its business, its campaignMoney and its videos. */
export function campaignIssues(db, row, now = Date.now()) {
  const { c, b, m, subs } = row;
  const out = [];
  /** Came up at `at` (nothing to say before then), and finished by itself at `ended` if it was. */
  const add = (x, ended) => x.at <= now && out.push({ ...x, id: x.kind + c.id + (x.key || ""), mark: true, doneAt: first(marked(db, x.kind + c.id + (x.key || "")), ended) });
  const funded = first(...db.fundings.filter((f) => f.campaignId === c.id).map((f) => f.at));
  const refund = (db.topups || []).find((t) => t.kind === "refund" && t.campaignId === c.id)?.at;
  const open = c.status === "active" || c.status === "paused";

  const unpaid = c.createdAt + DAY;
  if (c.status === "draft" || funded > unpaid) add({ kind: "unpaid", at: unpaid, title: "Created but not paid for", text: funded ? "They've paid for it now" : `Ask ${b?.name || "the business"} if they need help paying.` }, funded);

  if (funded && !b?.suspended) {
    const posted = first(...subs.map((s) => s.submittedAt));
    const quiet = funded + WAIT * DAY;
    if (posted ? posted > quiet : c.status === "active") add({ kind: "quiet", at: quiet, title: `No videos after ${WAIT} days`, text: posted ? "The first video came after that" : `Nobody has posted for ₦${c.rate} per 1,000 views. The pay or the brief may need a change.` }, posted);
  }
  if (c.status === "active" && m.usedPct >= NEARLY) {
    const at = Math.max(c.createdAt, ...subs.filter((s) => s.pay > 0).map((s) => s.decidedAt || s.submittedAt));
    add({ kind: "low", at, title: "Money is running out", text: `${naira(m.left)} left, ${Math.floor(m.usedPct)}% used. Ask ${b?.name || "the business"} if they want to add more.` });
  }
  if (c.endDate) {
    const at = new Date(addDays(String(c.endDate).slice(0, 10), 1) + "T00:00:00").getTime();
    if (open || refund > at) add({ kind: "over", at, title: "Past its end date", text: open ? `It's still ${c.status === "active" ? "live" : "paused"}, with ${naira(m.left)} left. End it and refund the rest, or agree a new date with them.` : "Ended" }, refund);
  }
  if (c.status === "paused" && c.pausedAt) add({ kind: "paused", key: "-" + c.pausedAt, at: c.pausedAt + WAIT * DAY, title: `Paused for ${WAIT} days`, text: `${naira(m.left)} is waiting in it. Resume it, or end it and refund the rest.` });
  if (c.endedBy && refund) out.push({ id: "e" + c.id, kind: "ended", at: refund, doneAt: refund, title: c.endedBy === "admin" ? "Campaign ended" : "Closed by the business", text: "What was left went back to their wallet." });
  out.push({ id: "n" + c.id, kind: "new", at: c.createdAt, info: true, title: "New campaign", text: `₦${c.rate} per 1,000 views` });
  return out.map((x) => ({ ...x, row, who: c.title, sub: b?.name || "", find: [c.hashtag] }));
}

/** `row` is a businessRow. */
export function businessIssues(db, row, now = Date.now()) {
  const { b, camps } = row;
  const out = [];
  const add = (x, ended) => x.at <= now && out.push({ ...x, mark: true, doneAt: first(marked(db, x.id), ended) });

  // Videos they let run past 24 hours, one line for each day it happened.
  const ids = new Set(camps.map((c) => c.id));
  const late = {};
  for (const s of db.subs) {
    const at = s.submittedAt + APPROVAL_HOURS * (DAY / 24);
    const left = s.status === "awaiting" ? at <= now : s.decidedBy === "admin" && !s.check && s.decidedAt >= at;
    if (ids.has(s.campaignId) && !s.appealedAt && left) (late[dayKey(at)] ||= []).push(at);
  }
  for (const [day, times] of Object.entries(late))
    add({ id: `l${b.id}-${day}`, kind: "late", at: Math.min(...times), title: `Didn't answer on ${list(times.length, "video")} in ${APPROVAL_HOURS} hours`, text: "We have to decide for them. Remind them to check their videos every day." });

  const made = first(...camps.map((c) => c.createdAt));
  const start = b.createdAt + WAIT * DAY;
  if (made ? made > start : !b.suspended) add({ id: "s" + b.id, kind: "start", at: start, title: "Hasn't made a campaign", text: made ? "They've made one now" : `They joined ${WAIT} days before this. Ask if they need help.` }, made);

  const last = (db.topups || []).filter((t) => t.businessId === b.id && t.amount > 0).sort((x, y) => y.at - x.at)[0];
  if (last && row.balance >= 1 && !row.live) add({ id: "i" + last.id, kind: "idle", at: last.at + WAIT * DAY, title: `${naira(row.balance)} sitting in their wallet`, text: "They have no live campaign. Ask if they need help putting it to use." });

  out.push({ id: "n" + b.id, kind: "new", at: b.createdAt, info: true, title: "New business", text: b.area ? `Joined from ${b.area}` : "Joined" });
  return out.map((x) => ({ ...x, row, who: b.name, sub: [b.area, b.email].filter(Boolean).join(" · "), find: [b.phone] }));
}

const MOVED = {
  topup: (n) => `${n} topped up`,
  funding: (n) => `${n} put into a campaign`,
  withdrawal: (n) => `${n} withdrawn`,
  refund: (n) => `${n} refunded`,
  adjust: (n, l) => `${n} ${l.amount < 0 ? "taken out" : "added"} by the team`,
};

/** Every money movement. `entries` is the ledger; `risky` the ids of creators whose account needs care. */
export function moneyIssues(db, entries, risky) {
  return entries.map((l) => {
    const w = l.withdrawal;
    const about = { row: l, at: l.at, who: l.who, sub: l.ref || "", find: [l.what], amount: l.amount };
    if (l.type === "failed") return { ...about, ...failedTransfer(db, w) };
    if (w && risky.has(w.creatorId)) {
      const id = "c" + w.id;
      return { ...about, id, kind: "risky", mark: true, doneAt: marked(db, id), title: `${naira(w.amount)} withdrawn from a risky account`, text: "We have doubts about this creator's account. Check it before they take out more." };
    }
    return { ...about, id: l.type + l.id, kind: l.type, info: true, title: MOVED[l.type](naira(Math.abs(l.amount)), l), text: l.what };
  });
}

export const complaintKinds = (side) => COMPLAINTS[side].map(([k, label]) => [k, label]);

/** Complaints from one side ("creator" or "business"): to do while they're waiting for our answer. */
export function complaintIssues(db, side) {
  return db.complaints
    .filter((c) => (side === "creator" ? c.creatorId : c.businessId))
    .map((c) => {
      const x = side === "creator" ? creatorOf(db, c.creatorId) : db.businesses.find((b) => b.id === c.businessId);
      const said = c.messages.filter((m) => !m.fromTeam);
      const last = said[said.length - 1]?.text || "";
      return {
        id: c.id,
        kind: c.kind,
        at: c.askedAt,
        doneAt: c.closedAt || c.answeredAt,
        done: stateOf(c) === "resolved" ? "Resolved" : "Replied",
        title: c.topic,
        text: last === c.topic ? campaignOf(db, c.campaignId)?.title || "" : last.length > 140 ? last.slice(0, 140) + "…" : last,
        who: x?.name || "Account",
        sub: side === "creator" ? x?.state || "" : x?.area || "",
        find: c.messages.map((m) => m.text),
        row: c,
      };
    });
}

/** To do first (oldest first), then done, then just-for-information. */
export const byUrgency = (a, b) => rank(a) - rank(b) || (rank(a) ? b.at - a.at : a.at - b.at);
const rank = (x) => (x.info ? 2 : x.doneAt ? 1 : 0);
export const isTodo = (x) => !x.info && !x.doneAt;
