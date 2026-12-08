import { uid, wait } from "./format";

export const BANKS = [
  "Access Bank",
  "Fidelity Bank",
  "First Bank",
  "GTBank",
  "Kuda",
  "Moniepoint",
  "OPay",
  "PalmPay",
  "Stanbic IBTC",
  "Sterling Bank",
  "UBA",
  "Wema Bank",
  "Zenith Bank",
];

export async function checkout({ email, amount }) {
  if (!email) throw new Error("Email is needed for the Paystack receipt");
  if (amount < 100) throw new Error("Amount too small");
  await wait(1200);
  return {
    status: "success",
    reference: uid("PSK_"),
    amount,
    channel: "card",
  };
}

export async function resolveAccount({ accountNumber, bank, nameHint }) {
  await wait(700);
  if (!/^\d{10}$/.test(accountNumber)) throw new Error("Account number must be 10 digits");
  if (!bank) throw new Error("Choose your bank");
  return {
    accountName: (nameHint || "Account holder").toUpperCase(),
  };
}

export async function transfer({ amount, bankAccount }) {
  if (!bankAccount) throw new Error("Add your bank account first");
  if (amount < 100) throw new Error("Minimum withdrawal is ₦100");
  await wait(1100);
  return {
    status: "success",
    reference: uid("TRF_"),
  };
}
