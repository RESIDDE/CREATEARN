/**
 * What the same money buys in paid ads, for the comparison businesses see.
 * Cost per 1,000 impressions (CPM) for Nigerian audiences, in naira, taken from public 2026
 * pricing guides (Grey, TmatNetwork, Bizmartek, Cardtonic, SoniBaze, Froggy). Real prices move
 * with the audience, season and exchange rate, so we show a range and use the middle.
 * Update these numbers here and every page follows.
 */
export const AD_BENCHMARKS = [
  { key: "tiktok", name: "TikTok ads", low: 1000, mid: 2000, high: 4500 },
  { key: "instagram", name: "Instagram ads", low: 500, mid: 1200, high: 2500 },
];
export const BENCHMARK_NOTE =
  "Ad figures use typical Nigerian ad prices from public 2026 guides: TikTok ₦1,000–₦4,500 and Instagram ₦500–₦2,500 per 1,000 impressions. An impression is the ad appearing on someone's screen, even if they scroll straight past it. We only count views that pass our checks.";

/** Impressions an ad budget buys at the middle price. */
export const adImpressions = (amount, b) => (amount / b.mid) * 1e3;

/** How many times more views Createarn gets than the best-value ad platform. */
export const adEdge = (views, amount) => {
  if (!amount) return 0;
  const best = Math.max(...AD_BENCHMARKS.map((b) => adImpressions(amount, b)));
  return views / best;
};
