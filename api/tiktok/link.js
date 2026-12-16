import { isTikTokOnly, readSession, supabaseAdmin, supabaseUserFrom, tiktokUser } from "./_lib.js";

// POST   /api/tiktok/link  (Authorization: Bearer <Supabase access token>)
//   Link the TikTok account the creator just approved to their Createarn account, so
//   "Continue with TikTok" opens it from now on.
// DELETE /api/tiktok/link  Unlink it (the creator disconnected TikTok).
export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  const send = (code, body) => {
    res.statusCode = code;
    res.end(JSON.stringify(body));
  };
  try {
    const user = await supabaseUserFrom(req);
    if (!user) return send(401, { error: "Log in to Createarn first." });
    const sb = supabaseAdmin();

    if (req.method === "DELETE") {
      // Without the link these older accounts could never be opened again.
      if (!isTikTokOnly(user)) await sb.from("tiktok_links").delete().eq("user_id", user.id);
      return send(200, {});
    }
    if (req.method !== "POST") return send(405, { error: "Use POST or DELETE." });

    const { data: creator } = await sb.from("creators").select("id").eq("user_id", user.id).maybeSingle();
    if (!creator) return send(403, { error: "Only creator accounts can connect TikTok." });
    const s = readSession(req);
    if (!s) return send(401, { error: "Your TikTok connection has expired. Connect TikTok again." });
    const tt = s.app === "biz" ? { open_id: s.openId } : await tiktokUser(s.token);

    const { data: taken } = await sb.from("tiktok_links").select("user_id").eq("open_id", tt.open_id).maybeSingle();
    if (taken && taken.user_id !== user.id)
      return send(409, { error: "This TikTok account is already connected to another Createarn account. Log in with TikTok to use that one." });
    if (!taken) {
      await sb.from("tiktok_links").delete().eq("user_id", user.id); // one TikTok per account: replace an old one
      const ins = await sb.from("tiktok_links").insert({ open_id: tt.open_id, user_id: user.id });
      if (ins.error) throw ins.error;
    }
    send(200, { ok: true });
  } catch (e) {
    console.error("TikTok link failed", e);
    send(500, { error: "Couldn't connect TikTok to your account. Please try again." });
  }
}
