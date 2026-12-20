import { bodyOf, httpError, send, sendError, settlePayment, whoIs } from "./_lib.js";

// POST /api/paystack/verify  (Authorization: Bearer <Supabase access token>)  { reference }
// The business is back from paying: ask Paystack whether it worked, and credit it if so.
// The webhook does the same, so whichever comes first records it; the other finds it done.
export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST." });
  try {
    const { sb, me } = await whoIs(req, "business");
    const { reference } = await bodyOf(req);
    if (!reference || typeof reference !== "string") throw httpError(400, "Which payment?");
    const { data: p, error } = await sb.from("payments").select("business_id").eq("reference", reference).maybeSingle();
    if (error) throw error;
    if (!p || p.business_id !== me.id) throw httpError(404, "We couldn't find that payment.");
    const r = await settlePayment(sb, reference);
    send(res, 200, { status: r.status, kind: r.payment?.kind, campaign: r.payment?.campaign_id, amount: Number(r.payment?.amount) });
  } catch (e) {
    sendError(res, e, "Confirming a Paystack payment failed");
  }
}
