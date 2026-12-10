// Real TikTok log-in (Login Kit + Display API). The secret work happens in /api/tiktok/*.

/** Leave the app for TikTok's own approval page. `back` is the screen to return to. */
export function startTikTok(back) {
  window.location.href = `/api/tiktok/login?back=${encodeURIComponent(back)}`;
}

/** The connected creator's TikTok profile, stats and recent videos. */
export async function fetchTikTok() {
  const r = await fetch("/api/tiktok/me", { credentials: "same-origin" });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) throw new Error("Your TikTok connection has expired. Reconnect TikTok on your Profile page, then try again.");
  if (!r.ok) throw new Error(d.error || "Couldn't read your TikTok account.");
  return d;
}

/** The creator's recent TikTok videos as posts the submit screen can use, with their real numbers. */
export async function realTikTokPosts() {
  const { videos = [] } = await fetchTikTok();
  return videos.map((v) => ({
    id: "tt_" + v.id,
    videoId: v.id,
    platform: "TikTok",
    url: v.share_url,
    // TikTok keeps the caption (with hashtags) in the description; the title is often empty.
    caption: [v.title, v.video_description].filter(Boolean).join(" ").trim() || "Untitled video",
    postedAt: v.create_time ? v.create_time * 1000 : Date.now(),
    length: v.duration || 0,
    real: { views: v.view_count || 0, likes: v.like_count || 0, comments: v.comment_count || 0, shares: v.share_count || 0 },
  }));
}

export function forgetTikTok() {
  return fetch("/api/tiktok/me", { method: "DELETE", credentials: "same-origin" }).catch(() => {});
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
      likes: user.likes_count,
      videoCount: user.video_count,
      videos: videos.map((v) => ({
        id: v.id,
        title: v.title || v.video_description || "Untitled video",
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
