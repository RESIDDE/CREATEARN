import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "./_lib.js";
import { bizOn, bizProfile, bizVideos, toVideo, tokenFor } from "./_biz.js";

// POST /api/tiktok/insights  { submission: "<id>" }   (Authorization: Bearer <Supabase access token>)
// Reads a submitted TikTok video's numbers straight from TikTok (API for Business) and saves them
// on the video, marked as checked by the server. The creator, the campaign's business and the
// admin team can ask; anyone else can't see the video, so gets a 404.
export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  const send = (code, body) => {
    res.statusCode = code;
    res.end(JSON.stringify(body));
  };
  if (req.method !== "POST") return send(405, { error: "Use POST." });
  if (!bizOn()) return send(501, { error: "TikTok insights aren't set up yet." });
  const jwt = (req.headers.authorization || "").match(/^Bearer (.+)$/)?.[1];
  if (!jwt) return send(401, { error: "Log in first." });

  try {
    const body = typeof req.body === "object" && req.body ? req.body : JSON.parse(req.body || "{}");
    const id = String(body.submission || "");
    if (!id) return send(400, { error: "Which video?" });

    // Read it as the caller, so the database's own rules decide who may see it.
    const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
    const anonKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    const asCaller = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${jwt}` } },
    });
    const { data: sub } = await asCaller.from("submissions").select("id, creator_id, platform, post_id, url, stats").eq("id", id).maybeSingle();
    if (!sub) return send(404, { error: "That video isn't there." });
    if (sub.platform !== "TikTok") return send(400, { error: "Only TikTok videos can be read from TikTok." });
    const videoId = (sub.post_id || "").replace(/^tt_/, "").match(/^\d+$/)?.[0] || (sub.url || "").match(/\/video\/(\d+)/)?.[1];
    if (!videoId) return send(400, { error: "Couldn't tell which TikTok video this is." });

    const sb = supabaseAdmin();
    const { data: creator } = await sb.from("creators").select("user_id").eq("id", sub.creator_id).maybeSingle();
    const { data: link } = creator?.user_id ? await sb.from("tiktok_links").select("open_id").eq("user_id", creator.user_id).maybeSingle() : { data: null };
    const token = link ? await tokenFor(sb, link.open_id) : null;
    if (!token) return send(409, { error: "The creator needs to connect TikTok again before we can read this video's numbers." });

    // This video, plus the creator's recent videos and followers: what's normal for them.
    const [[v], recent, profile] = await Promise.all([
      bizVideos(token, link.open_id, [videoId]),
      bizVideos(token, link.open_id).catch(() => []),
      bizProfile(token, link.open_id).catch(() => ({})),
    ]);
    if (!v) return send(404, { error: "TikTok doesn't list this video on the creator's account. It may be deleted or private." });
    const x = toVideo(v);
    const others = recent.filter((r) => String(r.item_id) !== videoId).map((r) => Number(r.video_views) || 0).sort((a, b) => a - b);
    const now = Date.now();
    // Each reading is kept, so the check can see how fast the views came in.
    const history = [...(Array.isArray(sub.stats?.history) ? sub.stats.history : []), { at: now, views: x.view_count, likes: x.like_count }].slice(-30);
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
    const checkedAt = new Date().toISOString();
    const { error } = await sb.from("submissions").update({ stats, stats_checked_at: checkedAt }).eq("id", sub.id);
    if (error) throw error;
    send(200, { stats, statsCheckedAt: Date.parse(checkedAt) });
  } catch (e) {
    console.error("TikTok insights failed", e.tiktok || e);
    send(502, { error: "Couldn't read this video from TikTok right now. Please try again." });
  }
}
