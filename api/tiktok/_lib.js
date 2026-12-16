import { createClient } from "@supabase/supabase-js";

// Shared helpers for the TikTok login functions. Files starting with "_" are not deployed as
// endpoints by Vercel, so this is only imported by the functions next to it.

export const SCOPES = (process.env.TIKTOK_SCOPES || "user.info.basic,user.info.profile,user.info.stats,video.list")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export const REDIRECT_URI = process.env.TIKTOK_REDIRECT_URI || "https://createarn.com/auth/tiktok/callback";

export function readCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function cookie(name, value, maxAgeSeconds) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

export function redirect(res, location, cookies = []) {
  if (cookies.length) res.setHeader("Set-Cookie", cookies);
  res.statusCode = 302;
  res.setHeader("Location", location);
  res.end();
}

/** Back to the app with a message the creator can read. */
export function fail(res, message, back = "creator-login") {
  redirect(res, `/?tiktok_error=${encodeURIComponent(message)}#${back}`, [cookie("tt_state", "", 0)]);
}

/** The signed-in TikTok session kept in an httpOnly cookie: { token, openId, scope, exp }. */
export function readSession(req) {
  try {
    const s = JSON.parse(Buffer.from(readCookies(req).tt_session || "", "base64url").toString());
    return s.token && s.exp > Date.now() ? s : null;
  } catch {
    return null;
  }
}

export function sessionCookie(s, maxAgeSeconds) {
  return cookie("tt_session", Buffer.from(JSON.stringify(s)).toString("base64url"), maxAgeSeconds);
}

/* ---------- Signing in to Createarn (Supabase) with TikTok ---------- */


/**
 * Supabase with the service role key: it can make accounts and sign-in codes. Server only. Set
 * SUPABASE_SERVICE_ROLE_KEY (the project's secret key) in Vercel's environment variables.
 */
export function supabaseAdmin() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not set in Vercel's environment variables.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Who TikTok says this is: { open_id, display_name, username }. */
export async function tiktokUser(token) {
  const u = await fetch("https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,username", {
    headers: { Authorization: `Bearer ${token}` },
  }).then((r) => r.json());
  if (u.error?.code && u.error.code !== "ok") throw new Error(u.error.message || u.error.code);
  if (!u.data?.user?.open_id) throw new Error("TikTok didn't say who you are.");
  return u.data.user;
}

/**
 * The Createarn user this TikTok account is linked to, or null. Accounts are only made with an
 * email (TikTok never shares one); creators link TikTok afterwards, see link.js.
 */
export async function linkedUser(openId) {
  const { data, error } = await supabaseAdmin().from("tiktok_links").select("user_id").eq("open_id", openId).maybeSingle();
  if (error) throw error;
  return data?.user_id || null;
}

/** A one-time code (token_hash) the browser swaps for that user's session. */
export async function signInCode(userId) {
  const sb = supabaseAdmin();
  const { data: found, error: findErr } = await sb.auth.admin.getUserById(userId);
  if (findErr) throw findErr;
  const { data, error } = await sb.auth.admin.generateLink({ type: "magiclink", email: found.user.email });
  if (error) throw error;
  return data.properties.hashed_token;
}

/** True for accounts made by TikTok log-in before email sign-up was required: TikTok is their only way in. */
export const isTikTokOnly = (user) => (user.email || "").endsWith("@tiktok.createarn.com");

/** The Supabase user behind a `Authorization: Bearer <access token>` header, or null. */
export async function supabaseUserFrom(req) {
  const m = (req.headers.authorization || "").match(/^Bearer (.+)$/);
  if (!m) return null;
  const { data, error } = await supabaseAdmin().auth.getUser(m[1]);
  return error ? null : data.user;
}
