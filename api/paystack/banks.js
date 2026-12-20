import { ps, send, sendError } from "./_lib.js";

// GET /api/paystack/banks  Nigerian banks Paystack can pay into: [{ name, code }]. Cached for a day.
export default async function handler(req, res) {
  try {
    const seen = new Map();
    for (let page = 1; page <= 10; page++) {
      const list = await ps("GET", `/bank?country=nigeria&currency=NGN&perPage=100&page=${page}`);
      for (const b of list || []) if (b.active !== false && !b.is_deleted && b.code && !seen.has(b.code)) seen.set(b.code, { name: b.name, code: b.code });
      if (!list || list.length < 100) break;
    }
    const banks = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
    res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=86400");
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ banks }));
  } catch (e) {
    sendError(res, e, "Listing Paystack banks failed");
  }
}
