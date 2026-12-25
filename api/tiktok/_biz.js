// TikTok API for Business (business-api.tiktok.com): the "createarn" app in the TikTok for Business
// developer portal. Unlike Login Kit it shares a video's insights: views by country, watch time,
// where the views came from (For You, Following, search…) and new vs returning viewers.
// Only imported by the functions next to it ("_" files are not endpoints).

const API = "https://business-api.tiktok.com/open_api/v1.3/";

export const BIZ_APP_ID = process.env.TIKTOK_BIZ_APP_ID;
const BIZ_SECRET = process.env.TIKTOK_BIZ_APP_SECRET;

/** Creator log-in uses the Business app when its ID and secret are set in Vercel. */
export const bizOn = () => !!(BIZ_APP_ID && BIZ_SECRET);

export const BIZ_REDIRECT_URI = process.env.TIKTOK_BIZ_REDIRECT_URI || "https://createarn.com/auth/tiktok-creator/callback";

export const BIZ_SCOPES = (
  process.env.TIKTOK_BIZ_SCOPES ||
  "user.info.basic,user.info.username,user.info.profile,user.info.stats,user.account.type,user.insights,video.list,video.insights,biz.creator.info,biz.creator.insights"
)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

/** TikTok's own approval page for the Business app. */
export function bizAuthorizeUrl(state) {
  const url = new URL("https://www.tiktok.com/v2/auth/authorize/");
  url.search = new URLSearchParams({
    client_key: BIZ_APP_ID,
    scope: BIZ_SCOPES.join(","),
    response_type: "code",
    redirect_uri: BIZ_REDIRECT_URI,
    state,
  });
  return url.toString();
}

async function call(method, path, { token, query, body } = {}) {
  const url = new URL(path, API);
  if (query)
    for (const [k, v] of Object.entries(query))
      if (v != null) url.searchParams.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
  const headers = {};
  if (token) headers["Access-Token"] = token;
  if (body) headers["Content-Type"] = "application/json";
  const r = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.code !== 0) {
    const e = new Error(d.message || `TikTok said ${r.status}`);
    e.tiktok = { status: r.status, code: d.code, message: d.message, request_id: d.request_id };
    throw e;
  }
  return d.data || {};
}

/** Tokens as we keep them: { token, refresh, openId, scope, exp, refreshExp } (times in ms). */
function tokens(d) {
  const now = Date.now();
  return {
    token: d.access_token,
    refresh: d.refresh_token || null,
    openId: d.open_id,
    scope: Array.isArray(d.scope) ? d.scope.join(",") : d.scope || BIZ_SCOPES.join(","),
    exp: now + (Number(d.expires_in) || 86400) * 1000,
    refreshExp: d.refresh_token_expires_in ? now + Number(d.refresh_token_expires_in) * 1000 : null,
  };
}

/** Swap the code from TikTok's approval page for tokens. Needs the secret, so server only. */
export async function bizExchange(code) {
  const d = await call("POST", "tt_user/oauth2/token/", {
    body: { client_id: BIZ_APP_ID, client_secret: BIZ_SECRET, grant_type: "authorization_code", auth_code: code, redirect_uri: BIZ_REDIRECT_URI },
  });
  if (!d.access_token || !d.open_id) throw new Error("TikTok didn't send a token.");
  return tokens(d);
}

async function bizRefresh(refreshToken) {
  const d = await call("POST", "tt_user/oauth2/refresh_token/", {
    body: { client_id: BIZ_APP_ID, client_secret: BIZ_SECRET, grant_type: "refresh_token", refresh_token: refreshToken },
  });
  return tokens(d);
}

/* ---------- tokens kept in Supabase (public.tiktok_tokens, service role only) ---------- */

export async function saveTokens(sb, t) {
  const { error } = await sb.from("tiktok_tokens").upsert({
    open_id: t.openId,
    access_token: t.token,
    refresh_token: t.refresh,
    expires_at: new Date(t.exp).toISOString(),
    refresh_expires_at: t.refreshExp ? new Date(t.refreshExp).toISOString() : null,
    scope: t.scope,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

/** A working access token for this TikTok account, refreshed when it's about to run out. Null if none. */
export async function tokenFor(sb, openId) {
  const { data: row, error } = await sb.from("tiktok_tokens").select("*").eq("open_id", openId).maybeSingle();
  if (error) throw error;
  if (!row) return null;
  if (Date.parse(row.expires_at) > Date.now() + 5 * 60e3) return row.access_token;
  if (!row.refresh_token || (row.refresh_expires_at && Date.parse(row.refresh_expires_at) < Date.now())) return null;
  const t = await bizRefresh(row.refresh_token);
  t.openId = openId;
  t.refresh ||= row.refresh_token;
  await saveTokens(sb, t);
  return t.token;
}

/**
 * Remember how many followers TikTok says an account has, for gigs that need a minimum. Does nothing
 * when the account isn't linked to a creator. Never stops the caller: without it only those gigs are closed.
 */
export async function saveFollowers(sb, openId, followers) {
  if (!openId || !Number.isFinite(followers)) return;
  const { error } = await sb.from("tiktok_links").update({ followers, followers_at: new Date().toISOString() }).eq("open_id", openId);
  if (error) console.error("Saving the follower count failed", error);
}

/* ---------- reading the creator's account ---------- */

const day = (ms) => new Date(ms).toISOString().slice(0, 10);

/** The creator's profile, in the shape Login Kit's user/info uses so the app can read either. */
export async function bizProfile(token, openId) {
  const p = await call("GET", "business/get/", {
    token,
    query: {
      business_id: openId,
      start_date: day(Date.now() - 7 * 864e5),
      end_date: day(Date.now() - 864e5),
      fields: ["username", "display_name", "profile_image", "is_verified", "profile_deep_link", "bio_description", "followers_count", "following_count", "total_likes", "videos_count", "is_business_account", "audience_countries"],
    },
  });
  return {
    open_id: openId,
    username: p.username,
    display_name: p.display_name,
    avatar_url: p.profile_image,
    is_verified: p.is_verified,
    profile_deep_link: p.profile_deep_link,
    bio_description: p.bio_description,
    follower_count: p.followers_count,
    following_count: p.following_count,
    likes_count: p.total_likes,
    video_count: p.videos_count,
    business_account: p.is_business_account,
    audience_countries: p.audience_countries,
  };
}

const VIDEO_FIELDS = [
  "item_id", "media_type", "caption", "thumbnail_url", "share_url", "video_duration", "create_time",
  "likes", "comments", "shares", "favorites", "reach", "video_views",
  "total_time_watched", "average_time_watched", "full_video_watched_rate",
  "new_followers", "profile_views", "impression_sources", "audience_countries", "audience_types",
];

/** Up to 20 videos: the newest, or the ones named in `ids`. */
export async function bizVideos(token, openId, ids) {
  const d = await call("GET", "business/video/list/", {
    token,
    query: { business_id: openId, fields: VIDEO_FIELDS, max_count: 20, filters: ids?.length ? { video_ids: ids } : undefined },
  });
  return d.videos || [];
}

/** TikTok gives shares as 0–1 fractions (and sometimes as percents): always return a percent. */
const pct = (p) => (p == null ? null : Math.round((p <= 1 ? p * 100 : p) * 10) / 10);

/** Login Kit's video shape (so the app reads either), plus `insights` only the Business API has. */
export function toVideo(v) {
  const ng = (v.audience_countries || []).find((c) => /^(NG|NGA|Nigeria)$/i.test(c.country || ""));
  const type = (t) => pct((v.audience_types || []).find((x) => x.type === t)?.percentage);
  const created = Number(v.create_time);
  const photo = v.media_type === "PHOTO";
  return {
    id: String(v.item_id),
    // A photo post (slideshow). TikTok won't show its pictures outside TikTok, and gigs only take videos.
    media_type: photo ? "photo" : "video",
    title: v.caption || "",
    video_description: v.caption || "",
    // Photo posts' covers are on a TikTok server that refuses other sites, so don't send a broken link.
    cover_image_url: photo ? null : v.thumbnail_url,
    share_url: v.share_url,
    view_count: v.video_views ?? 0,
    like_count: v.likes ?? 0,
    comment_count: v.comments ?? 0,
    share_count: v.shares ?? 0,
    create_time: created > 1e12 ? Math.round(created / 1000) : created || null,
    duration: v.video_duration ?? 0,
    insights: {
      reach: v.reach ?? null,
      // Viewers in Nigeria, as a percent. Null until TikTok has the country split (some time after 100 views).
      ng: (v.audience_countries || []).length ? (ng ? pct(ng.percentage) : 0) : null,
      countries: (v.audience_countries || []).map((c) => ({ country: c.country, pct: pct(c.percentage) })).filter((c) => c.pct > 0).sort((a, b) => b.pct - a.pct),
      watch: v.average_time_watched ?? null, // seconds
      fullWatch: pct(v.full_video_watched_rate),
      sources: (v.impression_sources || []).map((s) => ({ source: s.impression_source, pct: pct(s.percentage) })).filter((s) => s.pct > 0),
      newViewers: type("NEW_VIEWER"),
      followers: type("FOLLOWER_PERCENT"),
      newFollowers: v.new_followers ?? null,
      favorites: v.favorites ?? null,
    },
  };
}
