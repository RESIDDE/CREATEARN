import { isOpenGig } from "./payouts";

/**
 * The gig someone tapped on the landing page before they had an account. It's kept for this tab
 * only, for an hour, so it survives the trip to TikTok's log-in page and opens once they're in.
 */
const KEY = "createarn-wanted-gig";
const HOUR = 60 * 60 * 1e3;

export function wantGig(id) {
  try {
    if (id) sessionStorage.setItem(KEY, JSON.stringify({ id, at: Date.now() }));
    else sessionStorage.removeItem(KEY);
  } catch {}
}

/** The wanted campaign, if it's still open for videos. */
export function wantedGig(db) {
  try {
    const w = JSON.parse(sessionStorage.getItem(KEY));
    if (!w || Date.now() - w.at > HOUR) return null;
    return db.campaigns.find((c) => c.id === w.id && isOpenGig(c, db)) || null;
  } catch {
    return null;
  }
}

/** Where to go after signing up or logging in: the wanted gig, or the usual page. */
export function goAfterAuth(go, db, page, params = {}) {
  const c = wantedGig(db);
  wantGig(null);
  if (c) go("gig", { id: c.id });
  else go(page, params);
}
