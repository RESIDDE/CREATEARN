import { createClient } from "@supabase/supabase-js";
import { TABLES, fromRow, settingsFromRow, snake, toRow } from "./rows";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env");

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
});

/** Turn a Supabase error into a message a person can act on. */
export function friendly(error) {
  if (!error) return null;
  const m = error.message || String(error);
  if (error.code === "23505") return "This video has already been submitted";
  if (/Invalid login credentials/i.test(m)) return "That email and password don't match. Try again, or create an account.";
  if (/User already registered/i.test(m)) return "An account already uses that email. Log in instead.";
  if (error.code === "otp_expired") return "That code is wrong or has expired. Check it, or ask for a new one.";
  const secs = m.match(/after (\d+) seconds?/i)?.[1];
  if (secs) return `We just sent you an email. Check your inbox, or ask for another in ${secs} seconds.`;
  if (error.code === "over_email_send_rate_limit") return "Too many emails have gone out this hour. Use the last one we sent you, or try again in about 30 minutes.";
  if (error.code === "over_request_rate_limit") return "Too many tries just now. Wait a minute, then try again.";
  if (/Password should be at least/i.test(m)) return "Use a password of at least 8 characters.";
  if (/row-level security/i.test(m)) return "You don't have permission to do that.";
  return m;
}

/**
 * Ask Supabase for an emailed link without spoiling one that's already in the inbox: when a request
 * is refused (asked too soon), supabase-js throws away the key the earlier link needs. Put it back.
 */
export async function emailLink(email, options) {
  const keys = () => Object.keys(localStorage).filter((k) => k.includes("code-verifier"));
  const before = keys().map((k) => [k, localStorage.getItem(k)]);
  const res = await supabase.auth.signInWithOtp({ email, options });
  if (res.error) before.forEach(([k, v]) => localStorage.setItem(k, v));
  return must(res);
}

/** Throw a friendly error if a Supabase call failed, else return its data. */
export function must({ data, error }) {
  if (error) throw new Error(friendly(error));
  return data;
}

const all = async (q) => must(await q);
/** For tables a new version adds: none there until its migration is pushed, so nothing to show yet. */
const allIfThere = async (q) => {
  const res = await q;
  return res.error?.code === "PGRST205" ? [] : must(res);
};

/** Note in the audit log that this person is in the admin today. The server decides what to record. */
let checkedIn = "";
async function checkIn(user) {
  const now = user.id + new Date().toDateString();
  if (checkedIn === now) return;
  const { data, error } = await supabase.rpc("admin_checkin");
  if (data) checkedIn = now; // not on the team (yet): ask again next time
  if (error) console.warn("Log-in not recorded:", error.message); // never keep someone out over this
}

/**
 * Everything the signed-in person may see, in the shape the app has always used.
 * Row Level Security decides what each person gets; `admin` loads the admin team and audit log too.
 */
export async function loadAll({ admin = false } = {}) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user || null;

  const [settings, businesses, campaigns] = await Promise.all([
    all(supabase.from("settings").select("*").eq("id", 1).maybeSingle()),
    all(supabase.from("businesses").select("*")),
    all(supabase.from("campaigns").select("*")),
  ]);
  let creators = [], subs = [], fundings = [], topups = [], withdrawals = [], bizPriv = [], crPriv = [], team = [], audit = [], done = [], complaints = [], messages = [], edits = [], gone = [];
  if (user) {
    [creators, subs, fundings, topups, withdrawals, bizPriv, crPriv, team, complaints, messages, edits] = await Promise.all([
      all(supabase.from("creators").select("*")),
      all(supabase.from("submissions").select("*")),
      all(supabase.from("fundings").select("*")),
      all(supabase.from("topups").select("*")),
      all(supabase.from("withdrawals").select("*")),
      all(supabase.from("business_private").select("*")),
      all(supabase.from("creator_private").select("*")),
      all(supabase.from("team_members").select("*")),
      allIfThere(supabase.from("complaints").select("*")),
      allIfThere(supabase.from("complaint_messages").select("*").order("at")),
      allIfThere(supabase.from("edits").select("*").order("at", { ascending: false }).limit(5000)),
    ]);
    if (admin) await checkIn(user);
    if (admin) audit = await all(supabase.from("audit_log").select("*").order("at", { ascending: false }).limit(5000));
    if (admin) done = await allIfThere(supabase.from("issues_done").select("*"));
    if (admin) gone = await allIfThere(supabase.from("paid_checks").select("submission_id, gone_at").not("gone_at", "is", null));
  }
  const bp = new Map(bizPriv.map((r) => [r.business_id, r]));
  const cp = new Map(crPriv.map((r) => [r.creator_id, r]));
  const byTime = (k) => (a, b) => a[k] - b[k];

  const db = {
    settings: settingsFromRow(settings),
    businesses: businesses.map((r) => fromRow(r, bp.get(r.id))).sort(byTime("createdAt")),
    creators: creators.map((r) => fromRow(r, cp.get(r.id))).sort(byTime("createdAt")),
    campaigns: campaigns.map((r) => fromRow(r)).sort((a, b) => b.createdAt - a.createdAt),
    subs: subs.map((r) => fromRow(r)).sort(byTime("submittedAt")),
    fundings: fundings.map((r) => fromRow(r)).sort(byTime("at")),
    topups: topups.map((r) => fromRow(r)).sort(byTime("at")),
    withdrawals: withdrawals.map((r) => fromRow(r)).sort(byTime("at")),
    team: team.map((r) => fromRow(r)),
    // The database writes "closed"; everywhere people read it, it's "resolved".
    audit: audit.map((r) => fromRow({ ...r, action: r.action.replace("Closed complaint", "Resolved complaint").replace("closed complaint", "resolved complaint") })),
    done: done.map((r) => fromRow(r)),
    edits: edits.map((r) => fromRow(r)),
    // Paid videos that were deleted or hidden afterwards: { video id: since when }. Kept off the videos
    // themselves, because the creator can read those.
    gone: Object.fromEntries(gone.map((r) => [r.submission_id, Date.parse(r.gone_at)])),
    complaints: complaints.map((r) => {
      const said = messages.filter((m) => m.complaint_id === r.id).map((m) => fromRow(m));
      return { ...fromRow(r), messages: said, lastAt: said[said.length - 1]?.at || Date.parse(r.created_at) };
    }),
    user: user ? { id: user.id, email: user.email } : null,
    session: { role: null, id: null },
    adminAs: null,
  };
  if (user) {
    const biz = db.businesses.find((b) => b.userId === user.id);
    const cr = db.creators.find((c) => c.userId === user.id);
    const member = db.team.find((m) => m.userId === user.id && m.status === "active");
    if (admin && member) db.session = { role: "admin", id: member.id };
    else if (biz) db.session = { role: "business", id: biz.id };
    else if (cr) db.session = { role: "creator", id: cr.id };
    db.adminAs = member?.id || null;
  }
  return db;
}

/**
 * Save the fields `keys` of an object back to its table (and its private table). Only the named
 * fields are sent, so totals the server keeps (like a campaign's `spent`) are never overwritten.
 */
export async function saveRow(table, obj, keys) {
  const t = TABLES[table];
  const { row, priv } = toRow(table, obj);
  const cols = new Set(t.cols);
  const pcols = new Set(t.private?.cols || []);
  const pub = {};
  const p = {};
  for (const k of keys) {
    const c = snake(k);
    if (cols.has(c)) pub[c] = row[c] ?? null;
    else if (pcols.has(c)) p[c] = priv[c] ?? null;
    else if (t.extra) pub.extra = row.extra; // fields without a column of their own live in `extra`, saved whole
  }
  if (Object.keys(pub).length) must(await supabase.from(table).update(pub).eq("id", obj.id));
  if (Object.keys(p).length) must(await supabase.from(t.private.table).update(p).eq(t.private.key, obj.id));
}

export async function insertRow(table, obj) {
  const { row } = toRow(table, obj);
  must(await supabase.from(table).insert(row));
}

/** Upload a brand-kit file to Storage and return its public URL. */
export async function uploadBrandFile(blob, name) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Log in to upload files.");
  const path = `${user.id}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}-${(name || "file").replace(/[^\w.-]+/g, "-")}`;
  must(await supabase.storage.from("brand-kits").upload(path, blob, { contentType: blob.type || undefined, upsert: false }));
  return supabase.storage.from("brand-kits").getPublicUrl(path).data.publicUrl;
}
