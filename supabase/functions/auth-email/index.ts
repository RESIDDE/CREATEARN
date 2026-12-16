// Supabase Auth's "Send Email" hook: every log-in email (codes, links) goes out through Resend.
// Supabase signs each request with SEND_EMAIL_HOOK_SECRET, so nobody else can use this to send mail.
import { Webhook } from "npm:standardwebhooks@1.0.0";
import { authEmail, sendEmail } from "../_shared/email.js";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const fail = (status: number, message: string) => json(status, { error: { http_code: status, message } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return fail(405, "Use POST.");
  const secret = Deno.env.get("SEND_EMAIL_HOOK_SECRET");
  const key = Deno.env.get("RESEND_API_KEY");
  if (!secret || !key) return fail(500, "Email isn't set up yet.");

  let payload;
  try {
    payload = new Webhook(secret.replace("v1,whsec_", "")).verify(await req.text(), Object.fromEntries(req.headers));
  } catch {
    return fail(401, "Bad signature.");
  }
  try {
    const { user, email_data } = payload as { user: { email: string }; email_data: { email_action_type: string } };
    const message = authEmail(payload, Deno.env.get("SUPABASE_URL"));
    if (!message) {
      if (email_data.email_action_type.endsWith("_notification")) return json(200, {});
      return fail(400, `Createarn has no ${email_data.email_action_type} email.`);
    }
    await sendEmail({ key, from: Deno.env.get("EMAIL_FROM") }, user.email, message);
    return json(200, {});
  } catch (e) {
    console.error("auth email failed:", (e as Error).message); // never log the payload: it holds the code
    return fail(502, "Couldn't send the email. Please try again.");
  }
});
