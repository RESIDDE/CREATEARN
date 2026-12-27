import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "./_lib.js";
import { bizOn } from "./_biz.js";
import { readVideo } from "./_video.js";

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
    const r = await readVideo(supabaseAdmin(), sub);
    if (r.error) return send(r.code, { error: r.error, missingAt: r.missingAt || null });
    send(200, { stats: r.stats, statsCheckedAt: r.checkedAt });
  } catch (e) {
    console.error("TikTok insights failed", e.tiktok || e);
    send(502, { error: "Couldn't read this video from TikTok right now. Please try again." });
  }
}
