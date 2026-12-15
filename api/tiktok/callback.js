import { REDIRECT_URI, cookie, fail, readCookies, redirect, sessionCookie, supabaseAdmin, tiktokSignIn, tiktokUser } from "./_lib.js";
import { bizExchange, bizProfile, saveTokens } from "./_biz.js";

const BACKS = ["creator-login", "creator-signup", "profile"];

// TikTok sends the creator here (via the /auth/tiktok/callback rewrite) after they approve.
// From the log-in and sign-up pages it also signs them in to Createarn (see tiktokSignIn).
// Swaps the one-time code for an access token. This needs the client secret, which is why it
// runs on the server and never in the browser.
export default async function handler(req, res) {
  const q = new URL(req.url, "https://x").searchParams;
  const [state, rawBack] = (readCookies(req).tt_state || "").split(".");
  const back = BACKS.includes(rawBack) ? rawBack : "creator-login";

  if (q.get("error")) return fail(res, q.get("error_description") || "TikTok log-in was cancelled.", back);
  if (!state || q.get("state") !== state) return fail(res, "That TikTok log-in expired. Please try again.", back);
  if (!q.get("code")) return fail(res, "TikTok didn't send a log-in code. Please try again.", back);

  // Back from the Business app (via /auth/tiktok-creator/callback): see bizCallback below.
  if (q.get("app") === "biz") return bizCallback(res, q.get("code"), back);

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
  const cookies = [cookie("tt_state", "", 0), sessionCookie(session, maxAge)];

  // From the Profile, a signed-in creator is linking TikTok: the app finishes that (api/tiktok/link).
  if (back === "profile") return redirect(res, `/?tiktok=ok#${back}`, cookies);

  // From log-in or sign-up: sign in to the Createarn account this TikTok account uses, made the first time.
  await signInAndReturn(res, () => tiktokUser(t.access_token), back, cookies);
}

/** Sign in to the Createarn account this TikTok account uses (made the first time) and go back to the app. */
async function signInAndReturn(res, who, back, cookies, alongside) {
  let login;
  try {
    // Anything passed as `alongside` (saving the tokens) runs at the same time and must finish
    // before replying: Vercel can stop a function once it has answered.
    [login] = await Promise.all([who().then(tiktokSignIn), alongside]);
  } catch (e) {
    console.error("TikTok sign-in to Createarn failed", e);
    return fail(res, "TikTok confirmed it's you, but we couldn't open your Createarn account. Please try again.", back);
  }
  const q2 = new URLSearchParams({ tiktok: "ok", tt_login: login.tokenHash, ...(login.created ? { tt_new: "1" } : {}) });
  redirect(res, `/?${q2}#${back}`, cookies);
}

/**
 * The Business app's code -> tokens. The tokens are also kept in Supabase (tiktok_tokens), so the
 * server can re-read a video's insights later, when the business approves it.
 */
async function bizCallback(res, code, back) {
  let t;
  try {
    t = await bizExchange(code);
  } catch (e) {
    console.error("TikTok Business token exchange failed", e.tiktok || e);
    return fail(res, "TikTok turned down the log-in. Please try again.", back);
  }
  // Saved alongside signing in, not before it.
  const saved = saveTokens(supabaseAdmin(), t).catch((e) => console.error("Saving TikTok tokens failed", e));
  const maxAge = Math.max(60, Math.round((t.exp - Date.now()) / 1000));
  const session = { app: "biz", token: t.token, openId: t.openId, scope: t.scope, exp: t.exp };
  const cookies = [cookie("tt_state", "", 0), sessionCookie(session, maxAge)];
  if (back === "profile") {
    await saved;
    return redirect(res, `/?tiktok=ok#${back}`, cookies);
  }
  // The TikTok profile (for the name) is only read when a new Createarn account is made.
  const who = { open_id: t.openId, profile: () => bizProfile(t.token, t.openId).catch(() => ({})) };
  await signInAndReturn(res, async () => who, back, cookies, saved);
}
