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
