import { rawBody, send, settlePayment, settleTransfer, signedByPaystack, supabaseAdmin } from "./_lib.js";

// POST /api/paystack/webhook  Paystack tells us a payment or a transfer finished.
// The message itself is never trusted: each one only makes the server ask Paystack's API about that
// reference (settlePayment / settleTransfer), so a forged message can't add or move money. A message
// carrying the classic X-Paystack-Signature header must still have a valid one.
export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST." });
  let event;
  try {
    const raw = await rawBody(req);
    const sig = req.headers["x-paystack-signature"];
    if (sig && !signedByPaystack(raw, sig)) return send(res, 401, { error: "Bad signature." });
    event = JSON.parse(raw.toString() || "{}");
  } catch {
    return send(res, 400, { error: "Unreadable." });
  }
  const reference = event?.data?.reference;
  if (!reference) return send(res, 200, { ok: true });
  try {
    const sb = supabaseAdmin();
    if (event.event === "charge.success") await settlePayment(sb, reference);
    else if (/^transfer\.(success|failed|reversed)$/.test(event.event || "")) await settleTransfer(sb, reference);
    send(res, 200, { ok: true });
  } catch (e) {
    // Not 200, so Paystack sends it again later.
    console.error("Paystack webhook failed", event.event, reference, e.paystack || e);
    send(res, 500, { error: "Try again." });
  }
}
