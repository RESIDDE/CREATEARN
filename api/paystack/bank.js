import { bodyOf, httpError, ps, send, sendError, whoIs } from "./_lib.js";

// POST /api/paystack/bank  (Authorization: Bearer <Supabase access token>)
//   { bankCode, bankName, accountNumber }
// A creator saves their payout account. Paystack confirms the account's real name, and makes the
// transfer recipient that withdrawals are paid into. Only the server can save a bank account.
export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST." });
  try {
    const { sb, me } = await whoIs(req, "creator");
    const { bankCode, bankName, accountNumber } = await bodyOf(req);
    if (!/^\d{10}$/.test(String(accountNumber || ""))) throw httpError(400, "Account number must be 10 digits");
    if (!bankCode || typeof bankCode !== "string") throw httpError(400, "Choose your bank");

    let account;
    try {
      account = await ps("GET", `/bank/resolve?account_number=${accountNumber}&bank_code=${encodeURIComponent(bankCode)}`);
    } catch (e) {
      if (e.status === 400) throw httpError(400, "Paystack couldn't find that account. Check the number and the bank.");
      throw e;
    }
    const accountName = account.account_name;
    const recipient = await ps("POST", "/transferrecipient", {
      type: "nuban",
      name: accountName,
      account_number: accountNumber,
      bank_code: bankCode,
      currency: "NGN",
      metadata: { creator_id: me.id },
    });

    const bank = {
      bank: String(bankName || "").slice(0, 80) || "Bank",
      bankCode,
      accountNumber,
      accountName,
      recipient: recipient.recipient_code,
      checkedAt: new Date().toISOString(),
    };
    const { error } = await sb.from("creator_private").update({ bank }).eq("creator_id", me.id);
    if (error) throw error;
    send(res, 200, { bank });
  } catch (e) {
    sendError(res, e, "Saving a bank account failed");
  }
}
