// Sends the notifications waiting in public.email_outbox through Resend. The database calls it when
// one is queued, and every 5 minutes if any are left. It ignores whatever the caller sends, so being
// public is harmless: all anyone can do is make it check the queue.
import { createClient } from "npm:@supabase/supabase-js@2";
import { notificationEmail, sendEmail } from "../_shared/email.js";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "Use POST." });
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return json(503, { error: "Email isn't set up yet." }); // before claiming, so tries aren't used up
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  const { data: rows, error } = await sb.rpc("claim_emails", { p_limit: 20 });
  if (error) {
    console.error("claim_emails failed:", error.message);
    return json(500, { error: "Couldn't read the queue." });
  }
  for (const row of rows) {
    let done: Record<string, unknown>;
    try {
      const message = notificationEmail(row.kind, row.data);
      if (!message) throw new Error(`No email for ${row.kind}`);
      await sendEmail({ key, from: Deno.env.get("EMAIL_FROM"), id: row.id }, row.email, message);
      done = { sent_at: new Date().toISOString(), error: null };
    } catch (e) {
      console.error("email failed:", row.kind, row.id, (e as Error).message);
      done = { error: (e as Error).message.slice(0, 300) };
    }
    const saved = await sb.from("email_outbox").update(done).eq("id", row.id);
    if (saved.error) console.error("email_outbox update failed:", row.id, saved.error.message);
    await new Promise((r) => setTimeout(r, 550)); // stay under Resend's requests-per-second limit
  }
  return json(200, { ok: true });
});
