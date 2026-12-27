// Real TikTok log-in (Login Kit + Display API). The secret work happens in /api/tiktok/*.
import { supabase } from "./supabase";

/** Leave the app for TikTok's own approval page. `back` is the screen to return to. */
export function startTikTok(back) {
  window.location.href = `/api/tiktok/login?back=${encodeURIComponent(back)}`;
}

/** The connected creator's TikTok profile, stats and recent videos. */
export async function fetchTikTok() {
  // Logged in: the server uses the TikTok connection it keeps for this account, which doesn't run out daily.
  const token = (await supabase.auth.getSession()).data.session?.access_token;
  const r = await fetch("/api/tiktok/me", { credentials: "same-origin", headers: token ? { Authorization: `Bearer ${token}` } : {} });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) throw Object.assign(new Error("Your TikTok connection has expired. Reconnect TikTok on your Profile page, then try again."), { expired: true });
  if (!r.ok) throw new Error(d.error || "Couldn't read your TikTok account.");
  // A real reply always says whose account it is. Anything else (the site running on a computer has no
  // server part, say) must not be saved over the numbers we already have.
  if (!d.user?.open_id) throw new Error("We couldn't read your TikTok just now, so nothing has changed. Try again in a minute.");
  return d;
}

/**
 * TikTok sends a title and a description, and the description usually repeats the title, so
 * joining them printed every caption twice. Use the description (it has the hashtags) and only
 * add the title when it says something the description doesn't.
 */
function captionOf(v) {
  const title = (v.title || "").trim();
  const desc = (v.video_description || "").trim();
  if (!desc) return title || (v.media_type === "photo" ? "Photo post" : "Untitled video");
  if (!title || desc.includes(title) || title.includes(desc)) return desc.length >= title.length ? desc : title;
  return `${title} ${desc}`;
}

/** The creator's recent TikTok videos as posts the submit screen can use, with their real numbers. */
export async function realTikTokPosts() {
  const { videos = [] } = await fetchTikTok();
  return videos.map((v) => ({
    id: "tt_" + v.id,
    videoId: v.id,
    platform: "TikTok",
    url: v.share_url,
    photo: v.media_type === "photo",
    caption: captionOf(v),
    cover: v.cover_image_url,
    postedAt: v.create_time ? v.create_time * 1000 : Date.now(),
    length: v.duration || 0,
    real: { views: v.view_count || 0, likes: v.like_count || 0, comments: v.comment_count || 0, shares: v.share_count || 0, insights: v.insights || null },
  }));
}

/** Whether a creator's saved TikTok numbers are missing or half a day old, so the app should read them again by itself. */
export const tiktokStale = (cr, now = Date.now()) => !!cr?.tiktok && !cr.tiktok.sample && (cr.tiktok.followers == null || now - (cr.tiktok.syncedAt || 0) > 12 * 3600e3);

export function forgetTikTok(accessToken) {
  // Unlink it from the Createarn account too, so "Continue with TikTok" stops opening this account.
  if (accessToken) fetch("/api/tiktok/link", { method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` }, credentials: "same-origin" }).catch(() => {});
  return fetch("/api/tiktok/me", { method: "DELETE", credentials: "same-origin" }).catch(() => {});
}

/** Link the TikTok account just approved to the signed-in Createarn account (see api/tiktok/link.js). */
export async function linkTikTokAccount(accessToken) {
  const r = await fetch("/api/tiktok/link", { method: "POST", headers: { Authorization: `Bearer ${accessToken}` }, credentials: "same-origin" });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Couldn't connect TikTok to your account.");
}

/** Shape the API reply into what we keep on the creator. */
export function toTikTokAccount({ user = {}, videos = [] }) {
  const handle = "@" + (user.username || (user.display_name || "tiktok").replace(/\s+/g, "").toLowerCase());
  return {
    handle,
    tiktok: {
      openId: user.open_id,
      name: user.display_name,
      avatar: user.avatar_url,
      verified: !!user.is_verified,
      link: user.profile_deep_link,
      followers: user.follower_count,
      following: user.following_count,
      likes: user.likes_count,
      videoCount: user.video_count,
      videos: videos.map((v) => ({
        id: v.id,
        title: captionOf(v),
        photo: v.media_type === "photo",
        cover: v.cover_image_url,
        url: v.share_url,
        views: v.view_count,
        likes: v.like_count,
        comments: v.comment_count,
        shares: v.share_count,
        postedAt: v.create_time ? v.create_time * 1000 : null,
      })),
      syncedAt: Date.now(),
    },
  };
}

/**
 * Ask the server to read a submitted video's numbers from TikTok (api/tiktok/insights.js).
 * Returns { stats, statsCheckedAt }, or null when that isn't possible yet (not set up, or the
 * creator connected TikTok before the Business app). Throws only for messages worth showing.
 * `say`: someone asked for it, so throw the reason instead of returning null.
 * When TikTok doesn't list the video any more: { missingAt }, or with `say` an error that has it.
 */
export async function readVideoNumbers(subId, accessToken, say = false) {
  const r = await fetch("/api/tiktok/insights", {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ submission: subId }),
  });
  const d = await r.json().catch(() => ({}));
  if (!say && d.missingAt) return { missingAt: d.missingAt };
  if (!say && ([501, 409, 404].includes(r.status) || !(r.headers.get("content-type") || "").includes("json"))) return null;
  if (!r.ok || !d.stats) throw Object.assign(new Error(d.error || "Couldn't read this video from TikTok."), { missingAt: d.missingAt });
  return d;
}
