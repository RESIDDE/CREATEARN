import { REDIRECT_URI, cookie, fail, readCookies, redirect, sessionCookie } from "./_lib.js";

const BACKS = ["creator-login", "creator-signup", "profile"];

// TikTok sends the creator here (via the /auth/tiktok/callback rewrite) after they approve.
// Swaps the one-time code for an access token. This needs the client secret, which is why it
// runs on the server and never in the browser.
export default async function handler(req, res) {
  const q = new URL(req.url, "https://x").searchParams;
  const [state, rawBack] = (readCookies(req).tt_state || "").split(".");
  const back = BACKS.includes(rawBack) ? rawBack : "creator-login";

  if (q.get("error")) return fail(res, q.get("error_description") || "TikTok log-in was cancelled.", back);
  if (!state || q.get("state") !== state) return fail(res, "That TikTok log-in expired. Please try again.", back);
  if (!q.get("code")) return fail(res, "TikTok didn't send a log-in code. Please try again.", back);

  let t;
  try {
    const r = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_key: process.env.TIKTOK_CLIENT_KEY,
        client_secret: process.env.TIKTOK_CLIENT_SECRET,
        code: q.get("code"),
        grant_type: "authorization_code",
        redirect_uri: REDIRECT_URI,
      }),
    });
    t = await r.json();
  } catch {
    return fail(res, "Couldn't reach TikTok. Please try again.", back);
  }
  if (!t.access_token) {
    console.error("TikTok token exchange failed", t);
    return fail(res, t.error_description || "TikTok turned down the log-in.", back);
  }

  const maxAge = Number(t.expires_in) || 86400;
  const session = { token: t.access_token, openId: t.open_id, scope: t.scope || "", exp: Date.now() + maxAge * 1000 };
  redirect(res, `/?tiktok=ok#${back}`, [cookie("tt_state", "", 0), sessionCookie(session, maxAge)]);
}
