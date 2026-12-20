import crypto from "node:crypto";
import { supabaseAdmin, supabaseUserFrom } from "../tiktok/_lib.js";

// Shared helpers for the Paystack functions ("_" files are not endpoints). The secret key is only
// ever read here, on the server: set PAYSTACK_SECRET_KEY in Vercel's environment variables.
//
// Nothing a browser or a webhook *says* about money is trusted: before anything is recorded, the
// server asks Paystack's own API what happened to that reference, and for how much.

export { supabaseAdmin, supabaseUserFrom };

const API = "https://api.paystack.co";

/** A Paystack API call. Throws an Error with `.status` (the HTTP code to answer with) on failure. */
export async function ps(method, path, body) {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw httpError(501, "Payments aren't set up yet.");
  let r, d;
  try {
    r = await fetch(API + path, {
      method,
      headers: { Authorization: `Bearer ${key}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    d = await r.json().catch(() => ({}));
  } catch {
    throw httpError(502, "Couldn't reach Paystack. Please try again.");
  }
  if (!r.ok || d.status === false) {
    const e = httpError(r.status >= 500 ? 502 : 400, d.message || "Paystack turned that down.");
    e.paystack = d;
    throw e;
  }
  return d.data;
}

export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

export function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

/** Answer with the error's message for our own errors and the database's P0001 messages, else a generic one. */
export function sendError(res, e, what) {
  if (e.status) return send(res, e.status, { error: e.message });
  if (e.code === "P0001" || e.code === "42501") return send(res, e.code === "42501" ? 403 : 400, { error: e.message });
  console.error(what, e.paystack || e);
  send(res, 500, { error: "Something went wrong. Please try again." });
}

/** The signed-in Createarn user, and their business or creator row. */
export async function whoIs(req, role) {
  const user = await supabaseUserFrom(req);
  if (!user) throw httpError(401, "Log in first.");
  const sb = supabaseAdmin();
  const table = role === "business" ? "businesses" : "creators";
  const { data, error } = await sb.from(table).select("id, name, suspended").eq("user_id", user.id).maybeSingle();
  if (error) throw error;
  if (!data) throw httpError(403, role === "business" ? "Log in as a business first." : "Log in as a creator first.");
  if (data.suspended) throw httpError(403, "This account is suspended.");
  return { user, sb, me: data };
}

export const newReference = (prefix) => `${prefix}_${crypto.randomBytes(9).toString("hex")}`;

/** The request body as JSON (Vercel has usually parsed it already). */
export async function bodyOf(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const raw = await rawBody(req);
  try {
    return JSON.parse(raw.toString() || "{}");
  } catch {
    return {};
  }
}

/**
 * The exact bytes sent, for checking a signature. Reads the stream itself: touching `req.body` first
 * would make Vercel parse the body and use the stream up, so call this before anything reads `req.body`.
 */
export async function rawBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}

/** Paystack's long-standing webhook signature: HMAC-SHA512 of the raw body with the secret key. */
export function signedByPaystack(raw, header) {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key || !header) return false;
  const mine = crypto.createHmac("sha512", key).update(raw).digest("hex");
  const a = Buffer.from(mine);
  const b = Buffer.from(String(header));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/* ---------- settling: ask Paystack, then record ---------- */

/**
 * Confirm a business payment with Paystack and credit it. Safe to call any number of times.
 * Returns { status: "paid" | "pending" | "failed" | "unknown", payment }.
 */
export async function settlePayment(sb, reference) {
  const { data: p, error } = await sb.from("payments").select("*").eq("reference", reference).maybeSingle();
  if (error) throw error;
  if (!p) return { status: "unknown" };
  if (p.status === "paid") return { status: "paid", payment: p };
  const t = await ps("GET", `/transaction/verify/${encodeURIComponent(reference)}`);
  if (t.status !== "success") return { status: ["failed", "reversed"].includes(t.status) ? "failed" : "pending", payment: p };
  const naira = Number(t.amount) / 100;
  if (t.currency !== "NGN" || naira !== Number(p.amount)) {
    console.error("Paystack amount doesn't match the payment", reference, t.currency, naira, p.amount);
    return { status: "failed", payment: p };
  }
  const { error: e2 } = await sb.rpc("credit_payment", { p_reference: reference, p_amount: naira, p_channel: t.channel || null });
  if (e2) throw e2;
  return { status: "paid", payment: { ...p, status: "paid" } };
}

/** Ask Paystack how a withdrawal went, and record it. Returns Paystack's transfer status. */
export async function settleTransfer(sb, reference) {
  const t = await ps("GET", `/transfer/verify/${encodeURIComponent(reference)}`);
  if (t.status === "success" || ["failed", "reversed", "abandoned"].includes(t.status)) {
    const { error } = await sb.rpc("finish_withdrawal", { p_reference: reference, p_ok: t.status === "success" });
    if (error) throw error;
  }
  return t.status;
}
