import { cookie, readSession } from "./_lib.js";
import { bizProfile, bizVideos, toVideo } from "./_biz.js";

// GET /api/tiktok/me    -> the connected creator's TikTok profile, stats and recent videos.
// DELETE /api/tiktok/me -> forget the TikTok session.
export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "DELETE") {
    res.setHeader("Set-Cookie", cookie("tt_session", "", 0));
    return res.end("{}");
  }

  const s = readSession(req);
  if (!s) {
    res.statusCode = 401;
    return res.end(JSON.stringify({ error: "Not connected to TikTok." }));
  }
  if (s.app === "biz") return bizMe(res, s);
  const has = (scope) => s.scope.split(",").includes(scope);
  const auth = { Authorization: `Bearer ${s.token}` };

  // Only ask for the fields the creator actually approved.
  const fields = ["open_id", "avatar_url", "display_name"];
  if (has("user.info.profile")) fields.push("username", "is_verified", "profile_deep_link", "bio_description");
  if (has("user.info.stats")) fields.push("follower_count", "following_count", "likes_count", "video_count");

  try {
    const u = await fetch(`https://open.tiktokapis.com/v2/user/info/?fields=${fields.join(",")}`, { headers: auth }).then((r) => r.json());
    if (u.error?.code && u.error.code !== "ok") throw new Error(u.error.message || u.error.code);

    let videos = [];
    if (has("video.list")) {
      const vf = "id,title,video_description,cover_image_url,share_url,view_count,like_count,comment_count,share_count,create_time,duration";
      const v = await fetch(`https://open.tiktokapis.com/v2/video/list/?fields=${vf}`, {
        method: "POST",
        headers: { ...auth, "Content-Type": "application/json" },
        body: JSON.stringify({ max_count: 20 }),
      }).then((r) => r.json());
      if (v.error?.code && v.error.code !== "ok") console.error("TikTok video list failed", v.error);
      videos = v.data?.videos || [];
    }

    res.end(JSON.stringify({ user: u.data?.user || {}, videos, scope: s.scope }));
  } catch (e) {
    console.error("TikTok user info failed", e);
    res.statusCode = 502;
    res.end(JSON.stringify({ error: "Couldn't read your TikTok account. Please connect again." }));
  }
}

/** The same reply from the Business app, with each video's insights (country, watch time, sources). */
async function bizMe(res, s) {
  try {
    const [user, videos] = await Promise.all([
      bizProfile(s.token, s.openId),
      bizVideos(s.token, s.openId).catch((e) => {
        console.error("TikTok Business video list failed", e.tiktok || e);
        return [];
      }),
    ]);
    res.end(JSON.stringify({ user, videos: videos.map(toVideo), scope: s.scope, app: "biz" }));
  } catch (e) {
    console.error("TikTok Business profile failed", e.tiktok || e);
    res.statusCode = 502;
    res.end(JSON.stringify({ error: "Couldn't read your TikTok account. Please connect again." }));
  }
}
