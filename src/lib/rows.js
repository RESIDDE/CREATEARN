/**
 * The app's objects (camelCase, times in ms) <-> Supabase rows (snake_case, timestamptz).
 * Fields a table has no column for are kept in its `extra` jsonb column, so objects round-trip whole.
 * Private fields (contact details, bank, moderation) live in their own tables that only the owner
 * and the admin team can read.
 */

const TIMES = new Set(["extraAskedAt", "extraDecidedAt", "createdAt", "submittedAt", "releaseAt", "decidedAt", "at", "addedAt", "riskClearedAt", "updatedAt", "askedAt", "answeredAt", "closedAt", "seenAt", "statsCheckedAt", "appealedAt", "remindedAt", "escalatedAt", "referredAt", "countTryAt", "missingAt"]);
/** App field -> column, where the plain snake_case name doesn't work. */
const RENAME = { check: "check_result", by: "by_member" };
const BACK = Object.fromEntries(Object.entries(RENAME).map(([k, v]) => [v, k]));

export const TABLES = {
  businesses: {
    cols: ["id", "user_id", "name", "area", "category", "suspended", "suspend_reason", "created_at"],
    extra: true,
    private: { table: "business_private", key: "business_id", cols: ["email", "phone"] },
  },
  creators: {
    cols: ["id", "user_id", "name", "city", "state", "accounts", "tiktok", "tiktok_history", "suspended", "suspend_reason", "created_at"],
    extra: true,
    private: {
      table: "creator_private",
      key: "creator_id",
      cols: ["email", "phone", "bank", "standing", "moderation", "risk_cleared_at", "risk_cleared_score", "saved_gigs"],
    },
  },
  campaigns: {
    cols: ["id", "business_id", "title", "brief", "materials", "hashtag", "platforms", "category", "rate", "fee", "cap_pct", "max_per_video", "video_pct", "past_hashtags", "ad_rights", "funded", "refunded", "refunded_fee", "spent", "status", "ended_by", "created_at"],
    extra: true,
  },
  submissions: {
    cols: ["id", "campaign_id", "creator_id", "platform", "post_id", "url", "caption", "stats", "check_result", "submitted_at", "pay", "status", "release_at", "ads_ok", "decided_by", "decided_at", "decline_reason", "stats_checked_at", "appealed_at", "appeal_note", "reminded_at", "escalated_at", "referred_at", "refer_note", "count_try_at", "short", "extra_asked_at", "extra_decided_at", "extra_ok", "missing_at"],
    extra: true,
  },
  fundings: { cols: ["id", "campaign_id", "amount", "at", "reference", "source"] },
  topups: { cols: ["id", "business_id", "campaign_id", "amount", "fee", "at", "reference", "kind", "note"] },
  withdrawals: { cols: ["id", "creator_id", "amount", "at", "reference", "status"] },
  team_members: { cols: ["id", "user_id", "name", "email", "role", "pages", "status", "added_at"] },
  audit_log: { cols: ["id", "at", "by_member", "by_name", "role", "action", "target", "detail", "amount"] },
  issues_done: { cols: ["id", "issue", "page", "at", "by_name", "note"] },
};

export const snake = (k) => RENAME[k] || k.replace(/[A-Z]/g, (m) => "_" + m.toLowerCase());
const camel = (k) => BACK[k] || k.replace(/_([a-z])/g, (_, m) => m.toUpperCase());
const toCol = (k, v) => (TIMES.has(k) && v != null ? new Date(v).toISOString() : v === undefined ? null : v);
const fromCol = (k, v) => (TIMES.has(k) && v != null ? Date.parse(v) : v);

/** One app object -> { row, priv } for `table`. Unknown fields go in `extra` (if the table has it). */
export function toRow(table, obj) {
  const t = TABLES[table];
  const cols = new Set(t.cols);
  const pcols = new Set(t.private?.cols || []);
  const row = {};
  const priv = t.private ? { [t.private.key]: obj.id } : null;
  const extra = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    const s = snake(k);
    if (cols.has(s)) row[s] = toCol(k, v);
    else if (pcols.has(s)) priv[s] = toCol(k, v);
    else if (t.extra) extra[k] = v;
  }
  if (t.extra) row.extra = extra;
  // Columns the object doesn't have are left out, so the database keeps (or defaults) them.
  return { row, priv };
}

/** A row (and its private row, if any) -> the app's object. */
export function fromRow(row, priv) {
  if (!row) return null;
  const out = { ...(row.extra || {}) };
  for (const [k, v] of Object.entries(row)) {
    if (k === "extra") continue;
    const c = camel(k);
    out[c] = fromCol(c, v);
  }
  if (priv) for (const [k, v] of Object.entries(priv)) if (!k.endsWith("_id")) out[camel(k)] = fromCol(camel(k), v);
  return out;
}

/** Settings row <-> the app's `settings` object. */
export const settingsFromRow = (r) => (r ? { rate: +r.rate, fee: +r.fee, capPct: +r.cap_pct, tiktokRate: +r.tiktok_rate } : {});
export const settingsToRow = (s) => {
  const row = {};
  if (s.rate != null) row.rate = s.rate;
  if (s.fee != null) row.fee = s.fee;
  if (s.capPct != null) row.cap_pct = s.capPct;
  if (s.tiktokRate != null) row.tiktok_rate = s.tiktokRate;
  return row;
};
