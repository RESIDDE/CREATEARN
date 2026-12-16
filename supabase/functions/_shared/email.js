// What Createarn's emails say and how they're sent (Resend). Plain JavaScript with no imports, so
// it also runs in Node: supabase/scripts/test-emails.mjs checks it.

const SITE = "https://www.createarn.com";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const line = (s) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, 120); // names and titles people typed
const naira = (n) => "₦" + Math.round(Number(n) || 0).toLocaleString("en-NG");
const day = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Africa/Lagos" });

/** One look for every email. `paras` are plain text; everything is escaped here. */
function layout({ title, paras, code, button, foot }) {
  const p = (t, style = "") => `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:#2b2b2e;${style}">${esc(t)}</p>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title></head>
<body style="margin:0;background:#f3f3f0;padding:32px 16px;font-family:Inter,-apple-system,Segoe UI,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border-radius:16px"><tr><td style="padding:32px">
<p style="margin:0 0 24px;font-size:18px;font-weight:700;color:#0b0b0d">Createarn</p>
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#0b0b0d">${esc(title)}</h1>
${paras.map((t) => p(t)).join("\n")}
${code ? `<p style="margin:8px 0 24px;padding:18px;border-radius:12px;background:#f3f3f0;text-align:center;font-size:32px;font-weight:700;letter-spacing:8px;color:#0b0b0d">${esc(code)}</p>` : ""}
${button ? `<p style="margin:8px 0 24px"><a href="${esc(button.url)}" style="display:inline-block;padding:13px 22px;border-radius:99px;background:#0b0b0d;color:#fff;font-size:15px;font-weight:600;text-decoration:none">${esc(button.label)}</a></p>` : ""}
${foot ? p(foot, "font-size:13px;color:#6d6d72;margin:0") : ""}
</td></tr></table></td></tr></table></body></html>`;
  const text = [title, ...paras, code, button && `${button.label}: ${button.url}`, foot].filter(Boolean).join("\n\n");
  return { html, text };
}

const mail = (subject, parts) => ({ subject: line(subject), ...layout({ title: subject, ...parts }) });

/* ---------- log-in emails ---------- */

const IGNORE = "If you didn't ask for this, you can ignore this email. Never share the code: Createarn will never ask you for it.";

/**
 * The email for a Supabase Auth request. Sign-ups in the app get a code to type in. Admin log-in
 * and password resets get a link too. Returns null for kinds the app doesn't use.
 */
export function authEmail({ user, email_data: d }, supabaseUrl) {
  const type = d.email_action_type;
  const link = `${supabaseUrl}/auth/v1/verify?token=${encodeURIComponent(d.token_hash)}&type=${encodeURIComponent(type)}&redirect_to=${encodeURIComponent(d.redirect_to || SITE)}`;
  // Accounts made in the app say whether they're a business or a creator; the admin log-in doesn't.
  if (type === "signup" && user.user_metadata?.role)
    return mail(`${d.token} is your Createarn code`, {
      paras: ["Type this code on the Createarn page to confirm your email. It works for 1 hour."],
      code: d.token,
      foot: IGNORE,
    });
  if (type === "signup" || type === "magiclink" || type === "email" || type === "invite")
    return mail("Log in to Createarn", {
      paras: ["Use this button to log in. Open it in the same browser you asked from. It works once, for 1 hour."],
      button: { label: "Log in", url: link },
      foot: "If you didn't ask for this, you can ignore this email.",
    });
  if (type === "recovery")
    return mail("Reset your Createarn password", {
      paras: ["Use this button to choose a new password. It works once, for 1 hour."],
      button: { label: "Choose a new password", url: link },
      foot: "If you didn't ask for this, you can ignore this email. Your password hasn't changed.",
    });
  if (type === "reauthentication") return mail(`${d.token} is your Createarn code`, { paras: ["Type this code to confirm it's you."], code: d.token, foot: IGNORE });
  return null;
}

/* ---------- notifications ---------- */

const to = (label, hash) => ({ label, url: `${SITE}/#${hash}` });

/** The email for a row in email_outbox, or null for an unknown kind. */
export function notificationEmail(kind, d = {}) {
  const gig = `“${line(d.campaign)}”`;
  const business = line(d.business) || "The business";
  switch (kind) {
    case "video_waiting":
      return mail("A new video is waiting for your approval", {
        paras: [`${line(d.creator) || "A creator"} sent a video for ${gig}.`, "Watch it and approve or decline it within 7 days. If you don't, our team decides for you."],
        button: to("Watch the video", "campaigns"),
      });
    case "video_paid":
      if (!(Number(d.pay) > 0))
        return mail("Your video was approved", {
          paras: [`${business} approved your video for ${gig}, but it earned ₦0. That happens when it has no views that count yet, you've reached your limit on the gig, or the gig's money has run out.`],
          button: to("See your videos", "my-videos"),
        });
      return mail(`You earned ${naira(d.pay)}`, {
        paras: [`Your video for ${gig} was approved and its views passed our checks.`, d.release_at ? `You can withdraw the money from ${day(d.release_at)}.` : "You can withdraw the money after the 7-day wait."],
        button: to("Open your wallet", "wallet"),
      });
    case "video_review":
      return mail("We're checking your video's views", {
        paras: [`Your video for ${gig} was approved. Our team is taking a closer look at its views before it's paid.`, "You don't need to do anything. We'll email you when it's done."],
        button: to("See your videos", "my-videos"),
      });
    case "video_declined":
      return mail("Your video was declined", {
        paras: [`Your video for ${gig} was declined, so it won't be paid.`, ...(d.reason ? [`The reason given: ${String(d.reason).slice(0, 600)}`] : [])],
        button: to("See your videos", "my-videos"),
      });
    case "video_not_paid":
      return mail("Your video didn't pass our view check", {
        paras: [`The views on your video for ${gig} didn't pass our checks, so it hasn't been paid.`, "You can see the reasons next to the video."],
        button: to("See why", "my-videos"),
      });
    case "campaign_funded":
      return mail(`${naira(d.amount)} added to your campaign`, {
        paras: [`Your campaign ${gig} has been funded with ${naira(d.amount)}.`, ...(d.reference ? [`Reference: ${line(d.reference)}`] : [])],
        button: to("Open your campaigns", "campaigns"),
      });
    case "campaign_finished":
      return mail("Your campaign has finished", {
        paras: [d.used_up ? `The money for creators in ${gig} has been used up, so it has stopped taking videos.` : `${gig} has ended and stopped taking videos.`, `Creators earned ${naira(d.spent)} from it.`],
        button: to("See the results", "campaigns"),
      });
    case "withdrawal":
      return mail(`Your ${naira(d.amount)} withdrawal`, {
        paras: [`We've received your request to withdraw ${naira(d.amount)} to your bank account.`, ...(d.reference ? [`Reference: ${line(d.reference)}`] : [])],
        button: to("Open your wallet", "wallet"),
        foot: "If this wasn't you, contact the Createarn team straight away.",
      });
    case "withdrawal_failed":
      return mail("Your withdrawal didn't go through", {
        paras: [`Your withdrawal of ${naira(d.amount)} failed, so the money is back in your wallet.`, "Check your bank details on your Profile, then try again."],
        button: to("Open your wallet", "wallet"),
      });
    default:
      return null;
  }
}

/* ---------- sending ---------- */

/** Send one email through Resend. `id` stops the same email going out twice. Throws if refused. */
export async function sendEmail({ key, from, id }, email, { subject, html, text }, fetcher = fetch) {
  const r = await fetcher("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(id ? { "Idempotency-Key": id } : {}) },
    body: JSON.stringify({ from: from || "Createarn <no-reply@createarn.com>", to: [email], subject, html, text }),
    signal: AbortSignal.timeout(4500), // Supabase Auth gives up on slow hooks
  });
  if (!r.ok) {
    const d = await r.json().catch(() => ({}));
    throw new Error(`Resend ${r.status}: ${d.message || "refused the email"}`);
  }
}
