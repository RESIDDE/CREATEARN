import bank from "./_bank.js";
import banks from "./_banks.js";
import start from "./_start.js";
import verify from "./_verify.js";
import webhook from "./_webhook.js";
import withdraw from "./_withdraw.js";
import { send } from "./_lib.js";

// Every /api/paystack/<action> in one Vercel function: the free plan allows 12 functions per
// deployment, and each file in api/ counts as one. "_" files are the handlers, not endpoints.
const HANDLERS = { bank, banks, start, verify, webhook, withdraw };

export default function handler(req, res) {
  const action = req.query?.action ?? new URL(req.url, "https://x").pathname.split("/").pop();
  const run = Object.hasOwn(HANDLERS, action) && HANDLERS[action];
  if (!run) return send(res, 404, { error: "Not found." });
  return run(req, res);
}
