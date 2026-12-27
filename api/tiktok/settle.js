import { supabaseAdmin } from "./_lib.js";
import { bizOn } from "./_biz.js";
import { checkPaidVideo, readVideo } from "./_video.js";
import { checkVideo } from "../../src/lib/fraudCheck.js";

const DAY = 864e5;

// POST /api/tiktok/settle  Called every 10 minutes by the database (cron job "count-views").
// Reads the views of approved videos. Once a video's 7 days are over, the view check runs and the
// database pays it (settle_video). With the time left, it looks whether videos paid in the last 30 days
// are still up. Anyone may call this: it takes no instructions, and the database
// decides which videos are due.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const send = (code, body) => {
    res.statusCode = code;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(body));
  };
  if (req.method !== "POST") return send(405, { error: "Use POST." });
  try {
    const sb = supabaseAdmin();
    const { data: subs, error } = await sb.rpc("claim_counting", { p_limit: 10 });
    if (error) throw error;
    // One at a time, oldest first, so a campaign's money goes to videos in the order they were sent.
    subs.sort((a, b) => Date.parse(a.submitted_at) - Date.parse(b.submitted_at));
    const started = Date.now();
    for (const sub of subs) {
      if (Date.now() - started > 45e3) break; // the rest are tried again later
      await settle(sb, sub).catch((e) => console.error("Counting views failed", sub.id, e.tiktok || e));
    }
    if (bizOn()) {
      const { data: paid, error: e2 } = await sb.rpc("claim_paid_checks", { p_limit: 10 });
      if (e2) console.error("Checks on paid videos failed", e2);
      for (const sub of paid || []) {
        if (Date.now() - started > 45e3) break; // looked at again tomorrow
        await checkPaidVideo(sb, sub).catch((e) => console.error("Looking for a paid video failed", sub.id, e.tiktok || e));
      }
    }
    send(200, { ok: true });
  } catch (e) {
    console.error("Settle failed", e);
    send(500, { error: "Something went wrong." });
  }
}

async function settle(sb, sub) {
  const over = Date.now() - (Date.parse(sub.submitted_at) + 7 * DAY); // time since its last day ended
  let read;
  if (sub.platform !== "TikTok" || !bizOn()) read = { error: "We can't read this video's numbers automatically." };
  else
    try {
      read = await readVideo(sb, sub);
    } catch (e) {
      if (over < DAY) throw e; // TikTok trouble: try again, for up to a day
      console.error("Giving up on TikTok", sub.id, e.tiktok || e);
      read = { error: "TikTok didn't give us this video's final numbers." };
    }
  if (read.error && over < 0) return; // maybe fixed by the last day
  const check = checkVideo(read.stats || sub.stats);
  if (read.error) {
    // A person decides, from the last numbers we have.
    check.verdict = "review";
    check.why = [["warn", `${read.error} These are the last numbers we have.`], ...check.why];
  }
  const { error } = await sb.rpc("settle_video", { p_sub: sub.id, p_check: check });
  if (error) throw error;
}
