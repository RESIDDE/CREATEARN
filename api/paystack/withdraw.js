import { bodyOf, newReference, ps, send, sendError, settleTransfer, whoIs } from "./_lib.js";

// POST /api/paystack/withdraw  (Authorization: Bearer <Supabase access token>)
//   {}             withdraw everything available, with a Paystack transfer to the saved account
//   { check: true } ask Paystack about this creator's withdrawals still on their way
export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST." });
  try {
    const { sb, me } = await whoIs(req, "creator");
    const { check } = await bodyOf(req);

    if (check) {
      const { data: pending, error } = await sb.from("withdrawals").select("reference").eq("creator_id", me.id).eq("status", "pending");
      if (error) throw error;
      for (const w of pending || []) await settleTransfer(sb, w.reference).catch((e) => console.error("Checking a transfer failed", w.reference, e.paystack || e));
      return send(res, 200, { ok: true });
    }

    // The database works out the amount and marks it as on its way, so it can't be taken twice.
    const reference = newReference("CEW");
    const { data: w, error } = await sb.rpc("start_withdrawal", { p_creator: me.id, p_reference: reference });
    if (error) throw error;

    let t;
    try {
      t = await ps("POST", "/transfer", {
        source: "balance",
        amount: Math.round(Number(w.amount) * 100), // kobo
        recipient: w.recipient,
        reference,
        reason: "Createarn earnings",
      });
    } catch (e) {
      // Paystack didn't take it, so nothing left: the money goes back in the wallet.
      await sb.rpc("finish_withdrawal", { p_reference: reference, p_ok: false });
      throw e;
    }
    if (t.status === "success" || t.status === "failed" || t.status === "reversed") {
      await sb.rpc("finish_withdrawal", { p_reference: reference, p_ok: t.status === "success" });
    }
    // "pending" / "received" / "otp": Paystack is still sending it; the webhook finishes it.
    if (t.status === "otp") console.error("Paystack wants an OTP for transfers: turn that off under Developers → Transfer approvals.");
    send(res, 200, { amount: Number(w.amount), status: t.status === "success" ? "sent" : ["failed", "reversed"].includes(t.status) ? "failed" : "pending" });
  } catch (e) {
    sendError(res, e, "Withdrawal failed");
  }
}
