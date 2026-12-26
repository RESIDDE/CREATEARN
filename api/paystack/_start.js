import { bodyOf, httpError, newReference, ps, send, sendError, whoIs } from "./_lib.js";

const MIN_FUNDING = 10_000; // same as MIN_FUNDING in src/lib/payouts.js
const MAX = 100_000_000; // ₦100m in one payment

// POST /api/paystack/start  (Authorization: Bearer <Supabase access token>)
//   { kind: "wallet" | "campaign", amount: naira, campaign?: id }
// A business starts paying. The payment is noted here first, then Paystack makes the checkout;
// the browser opens it with the returned access code (or goes to `url`).
export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST." });
  try {
    const { user, sb, me } = await whoIs(req, "business");
    const { kind, amount, campaign } = await bodyOf(req);
    if (!["wallet", "campaign"].includes(kind)) throw httpError(400, "Say what the payment is for.");
    const naira = Math.round(Number(amount));
    if (!Number.isFinite(naira) || naira < MIN_FUNDING) throw httpError(400, `The minimum is ₦${MIN_FUNDING.toLocaleString("en-NG")}.`);
    if (naira > MAX) throw httpError(400, "That's more than one payment can take. Split it into smaller payments.");

    let campaignId = null;
    if (kind === "campaign") {
      const { data: c, error } = await sb.from("campaigns").select("id, business_id, status, ended_by").eq("id", campaign).maybeSingle();
      if (error) throw error;
      if (!c || c.business_id !== me.id) throw httpError(403, "That campaign isn't yours.");
      if (c.status === "finished" && c.ended_by) throw httpError(400, "This campaign has ended.");
      campaignId = c.id;
    }
    if (!user.email) throw httpError(400, "Add an email to your account first. Paystack sends the receipt there.");

    const reference = newReference("CE");
    const { error: e1 } = await sb.from("payments").insert({ reference, business_id: me.id, kind, campaign_id: campaignId, amount: naira });
    if (e1) throw e1;
    const t = await ps("POST", "/transaction/initialize", {
      email: user.email,
      amount: naira * 100, // kobo
      currency: "NGN",
      reference,
      // Paystack adds ?trxref=…&reference=… and the app confirms the payment when it opens.
      callback_url: `${siteOf(req)}/`,
      metadata: { kind, business_id: me.id, campaign_id: campaignId },
    });
    send(res, 200, { reference, accessCode: t.access_code, url: t.authorization_url });
  } catch (e) {
    sendError(res, e, "Starting a Paystack payment failed");
  }
}

/** Where to come back to after paying: this site, if it's one of ours. */
function siteOf(req) {
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "");
  const ours = /^(www\.)?createarn\.com$|\.vercel\.app$|^localhost(:\d+)?$/.test(host);
  return ours ? `${host.startsWith("localhost") ? "http" : "https"}://${host}` : "https://www.createarn.com";
}
