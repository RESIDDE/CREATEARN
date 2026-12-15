import crypto from "node:crypto";
import { REDIRECT_URI, SCOPES, cookie, redirect } from "./_lib.js";
import { bizAuthorizeUrl, bizOn } from "./_biz.js";

// GET /api/tiktok/login?back=creator-login|creator-signup|profile
// Sends the creator to TikTok's own log-in and approval page.
export default function handler(req, res) {
  const key = process.env.TIKTOK_CLIENT_KEY;
  if (!key && !bizOn()) {
    res.statusCode = 500;
    return res.end("TIKTOK_CLIENT_KEY is not set in Vercel's environment variables.");
  }
  const back = new URL(req.url, "https://x").searchParams.get("back") || "creator-login";
  const state = crypto.randomBytes(16).toString("hex");
  // The Business app when it's set up (it also shares video insights), else Login Kit.
  if (bizOn()) return redirect(res, bizAuthorizeUrl(state), [cookie("tt_state", `${state}.${back}`, 600)]);
  const url = new URL("https://www.tiktok.com/v2/auth/authorize/");
  url.search = new URLSearchParams({
    client_key: key,
    scope: SCOPES.join(","),
    response_type: "code",
    redirect_uri: REDIRECT_URI,
    state,
  });
  // The state check stops another site from finishing a log-in in this browser.
  redirect(res, url.toString(), [cookie("tt_state", `${state}.${back}`, 600)]);
}
