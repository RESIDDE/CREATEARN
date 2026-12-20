export const DAY = 24 * 60 * 60 * 1e3;

export const naira = (n) => "₦" + Math.round(n || 0).toLocaleString("en-NG");

/** Naira to the US dollar, for showing rates in both. Update when the rate moves a lot. */
export const NGN_PER_USD = 1500;
export const usd = (n) => {
  const d = (n || 0) / NGN_PER_USD;
  return "$" + (d < 100 ? d.toFixed(2) : Math.round(d).toLocaleString("en-US"));
};
/** A pay rate in both currencies: "₦1,500 · $1.00". */
export const rateBoth = (n) => `${naira(n)} · ${usd(n)}`;

/** Accounts made by TikTok log-in have a made-up address, because TikTok doesn't share theirs. Nobody reads it. */
export const realEmail = (e) => (e && !e.endsWith("@tiktok.createarn.com") ? e : "");

export const compact = (n) =>
  new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Math.abs(n || 0) < 1000 ? Math.round(n || 0) : n || 0); // no "₦809.8" under a thousand

export const round1 = (n) => Math.round(n * 10) / 10;

export const uid = (prefix) => prefix + Math.random().toString(36).slice(2, 9);

export const shortDate = (t) =>
  new Date(t).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
  });

export const rand = (min, max) => min + Math.random() * (max - min);

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** "Ends 24 Dec" / "Ends today" / "Ended", for a campaign's end date (YYYY-MM-DD). */
export const endDateLabel = (d) => {
  const end = new Date(d + "T23:59:59");
  const days = Math.ceil((end - Date.now()) / DAY);
  if (days < 0) return "Ended";
  if (days === 0) return "Ends today";
  return "Ends " + end.toLocaleDateString("en-NG", { day: "numeric", month: "short" });
};
