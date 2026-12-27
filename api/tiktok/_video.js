import { bizProfile, bizVideos, toVideo, tokenFor } from "./_biz.js";

/** Which TikTok video this is and the creator's connection to read it with, or { code, error }. */
async function connection(sb, sub) {
  const videoId = (sub.post_id || "").replace(/^tt_/, "").match(/^\d+$/)?.[0] || (sub.url || "").match(/\/video\/(\d+)/)?.[1];
  if (!videoId) return { code: 400, error: "Couldn't tell which TikTok video this is." };

  const { data: creator, error: e1 } = await sb.from("creators").select("user_id").eq("id", sub.creator_id).maybeSingle();
  if (e1) throw e1;
  const { data: link, error: e2 } = creator?.user_id ? await sb.from("tiktok_links").select("open_id").eq("user_id", creator.user_id).maybeSingle() : { data: null };
  if (e2) throw e2;
  const token = link ? await tokenFor(sb, link.open_id) : null;
  if (!token) return { code: 409, error: "The creator needs to connect TikTok again before we can read this video's numbers." };
  return { videoId, token, openId: link.open_id };
}

/** Note whether TikTok still lists the video. Returns since when it's missing (null for a paid one: only our team may know). */
async function markSeen(sb, sub, seen) {
  const { data, error } = await sb.rpc("mark_video_seen", { p_sub: sub.id, p_seen: seen });
  if (error) console.error("Noting a missing video failed", sub.id, error); // never lose the numbers over this
  return data ? Date.parse(data) : null;
}

/** Is a video we've already paid for still up? Its numbers are left as they were when it was paid. */
export async function checkPaidVideo(sb, sub) {
  const { error, videoId, token, openId } = await connection(sb, sub);
  if (error) return; // we can't look, which says nothing about the video
  const listed = await bizVideos(token, openId, [videoId]);
  await markSeen(sb, sub, listed.some((v) => String(v.item_id) === videoId));
}

/**
 * Read a submitted video's numbers straight from TikTok (API for Business) and save them on the
 * video, marked as checked by the server. Returns { stats, checkedAt }, or { code, error } when the
 * creator or the video is the problem (with missingAt when TikTok doesn't list the video). Throws when TikTok itself couldn't be reached.
 * `sub`: { id, creator_id, platform, post_id, url, stats }.
 */
export async function readVideo(sb, sub) {
  const c = await connection(sb, sub);
  if (c.error) return c;
  const { videoId, token, openId } = c;

  // This video, plus the creator's recent videos and followers: what's normal for them.
  const [[v], recent, profile] = await Promise.all([
    bizVideos(token, openId, [videoId]),
    bizVideos(token, openId).catch(() => []),
    bizProfile(token, openId).catch(() => ({})),
  ]);
  if (!v) return { code: 404, error: "TikTok doesn't list this video on the creator's account. It may be deleted or private.", missingAt: await markSeen(sb, sub, false) };
  const x = toVideo(v);
  const others = recent.filter((r) => String(r.item_id) !== videoId).map((r) => Number(r.video_views) || 0).sort((a, b) => a - b);
  const now = Date.now();
  // Each reading is kept, so the check can see how fast the views came in. It ignores readings under
  // half an hour apart, so reading again sooner doesn't add one (it would hide a jump in views).
  const before = Array.isArray(sub.stats?.history) ? sub.stats.history : [];
  const history = now - (before.at(-1)?.at || 0) < 30 * 60e3 ? before : [...before, { at: now, views: x.view_count, likes: x.like_count }].slice(-30);
  const stats = {
    views: x.view_count,
    likes: x.like_count,
    comments: x.comment_count,
    shares: x.share_count,
    ng: x.insights.ng,
    length: x.duration || sub.stats?.length || 0,
    watch: x.insights.watch,
    peak: null, // TikTok doesn't share views by hour
    source: "tiktok_business",
    ...(x.media_type === "photo" ? { photo: true } : {}),
    insights: x.insights,
    postedAt: x.create_time ? x.create_time * 1000 : null,
    usual: {
      medianViews: others.length ? others[Math.floor(others.length / 2)] : null,
      bestViews: others.length ? others[others.length - 1] : null,
      videos: others.length,
      followers: profile.follower_count ?? null,
    },
    history,
    fetchedAt: now,
  };
  const { error } = await sb.from("submissions").update({ stats, stats_checked_at: new Date(now).toISOString() }).eq("id", sub.id);
  if (error) throw error;
  await markSeen(sb, sub, true);
  return { stats, checkedAt: now };
}
