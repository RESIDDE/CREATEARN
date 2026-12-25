import { DAY } from "./format";
import { lengthOf } from "./nigeria";
import { ADVERTS, ADVERT_STARTS } from "./advert";
import { categoryLabel } from "./categories";
import { followersText } from "./joining";

/**
 * Edit history (the database writes it: migration edit_history). Each edit is
 * { kind, refId, businessId, at, by, live, brief, changes: { field: { from, to } } }.
 * Only the business and the team are ever sent any. Creators get a short summary (BriefChanged).
 */
export const editsFor = (db, kind, id) => (db.edits || []).filter((e) => e.kind === kind && e.refId === id).sort((a, b) => b.at - a.at);

/** The gig as it was at a moment: today's, with every later edit undone. */
export function campaignAt(c, edits, at) {
  const then = { ...c };
  for (const e of edits) if (e.at > at) for (const [k, v] of Object.entries(e.changes)) then[k] = v.from; // newest first
  return then;
}

/**
 * Edits that make declining this video unfair: what creators must make changed in the 24 hours
 * before it was sent, or since. The team decides instead (the database holds the same rule).
 */
export const briefEditsNear = (db, s) => editsFor(db, "campaign", s.campaignId).filter((e) => e.live && e.brief && e.at > s.submittedAt - DAY);

/** "9 minutes", "3 hours", "2 days". */
export function span(ms) {
  const m = Math.max(1, Math.round(ms / 6e4));
  const [n, unit] = m < 60 ? [m, "minute"] : m < 1440 ? [Math.round(m / 60), "hour"] : [Math.round(m / 1440), "day"];
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}

/** When an edit happened next to when the video was sent. */
export const editTiming = (e, s) => `${span(Math.abs(s.submittedAt - e.at))} ${e.at <= s.submittedAt ? "before" : "after"} this video was sent`;

export const editTime = (at) => new Date(at).toLocaleString("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

const LABELS = {
  title: "Title", brief: "Brief", points: "Must say or show", hashtag: "Main hashtag", hashtags: "Hashtags", tagHandles: "Accounts to tag",
  collab: "Instagram Collab", advert: "Advert length", advertStart: "Where it appears", length: "Video length", assets: "Files", address: "Address", links: "Links", whatsapp: "WhatsApp",
  states: "For creators in", endDate: "Runs until", platforms: "Apps", category: "Category", rate: "Pay per 1,000 views", minFollowers: "Followers needed", maxVideos: "Videos per creator", adRights: "Use in ads",
  fee: "Service fee", capPct: "Max per creator", videoPct: "Max per video", maxPerVideo: "Fixed max per video", name: "Name", area: "Area", email: "Email", phone: "Phone",
};
const naira = (n) => "\u20a6" + Number(n).toLocaleString("en-NG");
const FILES = { logo: "Logo", photo: "Photo", pricelist: "Price list" };

/** A value as short text a person can compare. */
function show(k, v) {
  if (k === "states" && !v?.length) return "All of Nigeria";
  if (k === "minFollowers") return followersText({ minFollowers: v }) || "Anyone";
  if (k === "maxVideos") return v > 0 ? `Up to ${v}` : "No limit";
  if (typeof v === "boolean" || k === "collab" || k === "adRights") return v ? "Yes" : "No";
  if (v == null || v === "" || (Array.isArray(v) && !v.length)) return "Nothing";
  if (k === "assets") return v.map((f) => [FILES[f.kind] || "File", f.name].filter(Boolean).join(": ")).join("\n");
  if (k === "points") return v.map((p, i) => `${i + 1}. ${p}`).join("\n");
  if (k === "tagHandles") return Object.entries(v).filter(([, h]) => h).map(([p, h]) => `${p}: ${h}`).join("\n") || "Nothing";
  if (k === "advert") return ADVERTS.find((a) => a.key === v)?.label || String(v);
  if (k === "advertStart") return ADVERT_STARTS.find((a) => a.key === v)?.label || String(v);
  if (k === "length") return lengthOf(v)?.label || String(v);
  if (k === "category") return categoryLabel(v);
  if (k === "rate" || k === "maxPerVideo") return naira(v);
  if (k === "capPct" && v >= 100) return "No limit";
  if (k === "fee" || k === "capPct" || k === "videoPct") return `${v}%`;
  if (Array.isArray(v)) return v.join(k === "links" ? "\n" : ", ");
  return typeof v === "object" ? JSON.stringify(v) : String(v);
}

export const fieldLabel = (k) => LABELS[k] || k;

/** An edit's changes as [label, before, after], in the order of LABELS. */
export function editRows(e) {
  const order = Object.keys(LABELS);
  const at = (k) => (order.includes(k) ? order.indexOf(k) : order.length);
  return Object.entries(e.changes)
    .filter(([k]) => !(k === "hashtag" && e.changes.hashtags)) // the main hashtag is the first of them
    .sort(([a], [b]) => at(a) - at(b))
    .map(([k, { from, to }]) => [LABELS[k] || k, show(k, from), show(k, to)]);
}
