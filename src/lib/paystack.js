// Real Paystack. The secret work (checking payments, saving bank accounts, sending transfers) happens
// on the server in /api/paystack/*; the browser only opens Paystack's own payment window.

async function call(path, token, body) {
  let r;
  try {
    r = await fetch(path, {
      method: body ? "POST" : "GET",
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("You seem to be offline. Check your connection and try again.");
  }
  // The /api functions only run on Vercel, not on the local dev server.
  if (!(r.headers.get("content-type") || "").includes("json")) throw new Error("Payments only work on the live site, not on localhost.");
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Paystack didn't answer. Please try again.");
  return d;
}

/** Nigerian banks Paystack can pay into: [{ name, code }]. */
let banks;
export function loadBanks() {
  banks ||= call("/api/paystack/banks").then((d) => d.banks).catch((e) => {
    banks = null; // try again next time
    throw e;
  });
  return banks;
}

/** Note the payment on the server and get Paystack's checkout for it: { reference, accessCode, url }. */
export const startPayment = (token, { kind, amount, campaign }) => call("/api/paystack/start", token, { kind, amount, campaign });

/** Ask the server to confirm a payment with Paystack: { status: "paid" | "pending" | "failed" | "unknown", kind, campaign, amount }. */
export const confirmPayment = (token, reference) => call("/api/paystack/verify", token, { reference });

/** Confirm a bank account with Paystack and save it: { bank }. */
export const saveBankAccount = (token, { bankCode, bankName, accountNumber }) => call("/api/paystack/bank", token, { bankCode, bankName, accountNumber });

/** Withdraw everything available: { amount, status: "sent" | "pending" | "failed" }. */
export const requestWithdrawal = (token) => call("/api/paystack/withdraw", token, {});

/** Ask Paystack about withdrawals still on their way. */
export const checkWithdrawals = (token) => call("/api/paystack/withdraw", token, { check: true });

let inline;
function loadInline() {
  inline ||= new Promise((resolve, reject) => {
    if (window.PaystackPop) return resolve(window.PaystackPop);
    const s = document.createElement("script");
    s.src = "https://js.paystack.co/v2/inline.js";
    s.async = true;
    s.onload = () => (window.PaystackPop ? resolve(window.PaystackPop) : reject(new Error("no PaystackPop")));
    s.onerror = () => {
      inline = null;
      reject(new Error("Paystack's payment window didn't load"));
    };
    document.head.appendChild(s);
  });
  return inline;
}

/**
 * Open Paystack's payment window for a checkout the server started. Resolves when Paystack says it's
 * paid (the server still checks), rejects with { cancelled: true } if they close it. If the window
 * can't load, the page goes to Paystack's checkout page instead and comes back with ?reference=….
 */
export async function payWithPaystack({ accessCode, url }) {
  let Pop;
  try {
    Pop = await loadInline();
  } catch {
    window.location.assign(url);
    return new Promise(() => {}); // leaving the page
  }
  return new Promise((resolve, reject) => {
    new Pop().resumeTransaction(accessCode, {
      onSuccess: (t) => resolve(t),
      onCancel: () => reject(Object.assign(new Error("Payment cancelled."), { cancelled: true })),
      onError: (e) => reject(new Error(e?.message || "Paystack couldn't take the payment.")),
    });
  });
}
