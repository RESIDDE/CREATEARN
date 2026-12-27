// What Createarn's emails say and how they're sent (Resend). Plain JavaScript with no imports, so
// it also runs in Node: supabase/scripts/test-emails.mjs checks it.

const SITE = "https://www.createarn.com";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const line = (s) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, 120); // names and titles people typed
const naira = (n) => "₦" + Math.round(Number(n) || 0).toLocaleString("en-NG");
const day = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Africa/Lagos" });

// The app's look (src/landing/content.js). Shapes and the logo are pictures in public/email, made
// from supabase/email-art/art.html: most email apps can't show SVG. No one needs them to read the email.
const INK = "#17181c", CREAM = "#efede6", LIME = "#e7fbb8";
const BRIGHT = ["#f7a823", "#ee93bd", "#9fc3d4", "#ff6a3d", "#e7fbb8", "#b08cf5"]; // readable on INK
const FONT = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/** Short lines, so a heading stacks in black blocks like the landing page's titles. */
function blocks(title, max = 17) {
  const lines = [];
  for (const w of title.split(" ")) {
    const last = lines.length - 1;
    if (last >= 0 && (lines[last] + " " + w).length <= max) lines[last] += " " + w;
    else lines.push(w);
  }
  return lines;
}
/** Each letter in its own colour, like "For creators" on the landing page. */
const colours = (t) => [...t].map((c, i) => `<span style="color:${BRIGHT[i % BRIGHT.length]}">${esc(c)}</span>`).join("");

/**
 * One look for every email. `art`: "creator" (triangles), "business" (circles) or "account" (bubbles).
 * `facts` are [label, value] rows; a third item makes the value a link to it. `quote` is a message someone wrote: it sits in its own box, keeps its
 * line breaks, and wraps however long it (or a link in it) is. `bright` is the part of the title to colour. Everything passed in
 * is plain text; it's escaped here.
 */
function layout({ title, art = "account", bright, paras, quote, facts = [], code, button, foot }) {
  // Long words and links break instead of pushing the email wider than the screen (word-break is for Outlook).
  const WRAP = "word-wrap:break-word;overflow-wrap:anywhere;word-break:break-word";
  const p = (t, style = "") => `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:${INK};${WRAP};${style}">${esc(t)}</p>`;
  const block = (t) => `<span style="display:inline-block;background:${INK};color:#ffffff;padding:5px 12px 7px">${t === bright ? colours(t) : esc(t)}</span>`;
  const lines = bright ? [...blocks(title.replace(bright, "").trim()), bright] : blocks(title);
  const row = ([k, v, href], i) =>
    `<tr><td style="padding:12px 18px;${i ? "border-top:1px solid #e4e1d8;" : ""}font-size:14px;line-height:1.4;color:#63646b;vertical-align:top;white-space:nowrap">${esc(k)}</td><td align="right" style="padding:12px 18px;${i ? "border-top:1px solid #e4e1d8;" : ""}font-size:14px;line-height:1.4;font-weight:600;color:${INK};${WRAP}">${href ? `<a href="${esc(href)}" style="color:${INK};text-decoration:underline">${esc(v)}</a>` : esc(v)}</td></tr>`;
  const link = (t, hash) => `<a href="${SITE}/${hash}" style="color:#ffffff;text-decoration:underline">${t}</a>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>${esc(title)}</title>
<style>@import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap");</style></head>
<body style="margin:0;padding:0;background:#ffffff">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(paras[0])}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="font-family:${FONT}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${CREAM}" style="max-width:560px;background:${CREAM};border-radius:24px;overflow:hidden;font-family:${FONT}">
<tr><td style="font-size:0;line-height:0"><img src="${SITE}/email/${art}.png" width="560" alt="Createarn" style="display:block;width:100%;height:auto;border:0;border-radius:24px 24px 0 0;font:700 24px/64px ${FONT};color:${INK};text-align:center"></td></tr>
<tr><td style="padding:28px 28px 32px">
<h1 style="margin:0 0 24px;font-size:30px;line-height:1.1;font-weight:700;letter-spacing:-0.03em">${lines.map(block).join("<br>")}</h1>
${paras.map((t) => p(t)).join("\n")}
${quote ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;width:100%;margin:8px 0 24px"><tr><td bgcolor="#ffffff" style="padding:18px 20px;background:#ffffff;border-radius:18px;font-size:16px;line-height:1.55;color:${INK};${WRAP}">${esc(quote.trim()).replace(/\r?\n/g, "<br>")}</td></tr></table>` : ""}
${code ? `<p style="margin:8px 0 24px;padding:20px 8px 22px;border-radius:18px;background:${INK};text-align:center;font-size:40px;line-height:1;font-weight:700;letter-spacing:8px">${colours(code)}</p>` : ""}
${facts.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="margin:8px 0 24px;background:#ffffff;border-radius:18px">${facts.map(row).join("")}</table>` : ""}
${button ? `<p style="margin:8px 0 ${foot ? 24 : 0}px"><a href="${esc(button.url)}" style="display:inline-block;padding:15px 26px;border-radius:99px;background:${LIME};border:1.5px solid ${INK};color:${INK};font-size:16px;line-height:1;font-weight:600;text-decoration:none">${esc(button.label)}&nbsp;&nbsp;&rarr;</a></p>` : ""}
${foot ? p(foot, "font-size:13px;color:#63646b;margin:0") : ""}
</td></tr>
<tr><td bgcolor="${INK}" style="padding:22px 28px 24px;background:${INK};border-radius:0 0 24px 24px;font-size:13px;line-height:1.6;color:#b9bac0">
<div aria-hidden="true" style="margin:0 0 8px;font-size:13px;letter-spacing:6px"><span style="color:#ee93bd">&#9650;</span><span style="color:#f7a823">&#9679;</span><span style="color:#9fc3d4">&#9650;</span><span style="color:#f2421b">&#9679;</span><span style="color:#7d45e0">&#9650;</span></div>
Businesses fund videos. Creators get paid for real views.<br>${link("createarn.com", "")} &nbsp; ${link("Privacy", "#privacy")} &nbsp; ${link("Terms", "#terms")}
</td></tr></table></td></tr></table></body></html>`;
  const text = [title, ...paras, quote, code, facts.map(([k, v, href]) => `${k}: ${href || v}`).join("\n"), button && `${button.label}: ${button.url}`, foot].filter(Boolean).join("\n\n");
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
      title: "Confirm your email",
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
  if (type === "reauthentication") return mail(`${d.token} is your Createarn code`, { title: "Confirm it's you", paras: ["Type this code to confirm it's you."], code: d.token, foot: IGNORE });
  return null;
}

/* ---------- notifications ---------- */

const to = (label, hash) => ({ label, url: `${SITE}/#${hash}` });

/** Which video it is: a creator can send many for one gig. Only links to TikTok, without the tracking on the end. */
function whichVideo(d) {
  const caption = [...String(d.caption ?? "").replace(/\s+/g, " ").trim()];
  const url = /^https:\/\/(www\.)?tiktok\.com\/[^\s?#]+/.exec(d.url || "")?.[0];
  return [
    ["Gig", line(d.campaign)],
    ...(caption.length ? [["Your caption", caption.length > 100 ? caption.slice(0, 100).join("").trim() + "…" : caption.join("")]] : []),
    ...(d.sent ? [["Sent to us", day(d.sent)]] : []),
    ...(url ? [["Video link", url.replace(/^https:\/\/(www\.)?/, ""), url]] : []),
  ];
}

/** The email for a row in email_outbox, or null for an unknown kind. */
export function notificationEmail(kind, d = {}) {
  const gig = `“${line(d.campaign)}”`;
  const business = line(d.business) || "The business";
  switch (kind) {
    case "video_waiting":
      return mail("A new video is waiting for your approval", {
        art: "business",
        paras: [`${line(d.creator) || "A creator"} sent a video for ${gig}.`, "Watch it and approve or decline it within 24 hours. After that, our team decides for you."],
        facts: [["Creator", line(d.creator) || "A creator"], ["Campaign", line(d.campaign)]],
        button: to("Watch the video", "campaigns"),
      });
    case "video_reminder":
      return mail("4 hours left to check a video", {
        art: "business",
        paras: [`${line(d.creator) || "A creator"}'s video for ${gig} is still waiting for you.`, "If you don't approve or decline it in time, our team decides for you."],
        facts: [["Creator", line(d.creator) || "A creator"], ["Campaign", line(d.campaign)]],
        button: to("Watch the video", "campaigns"),
      });
    case "video_approved":
      return mail("Your video was approved", {
        art: "creator",
        paras: [`Your video for ${gig} follows the brief. Now we count its views, then pay you for the real ones.`, "Leave your video up on TikTok. If you delete it or make it private, you could lose the pay for it."],
        facts: [["Business", business], ["Gig", line(d.campaign)], ...(d.count_ends ? [["Counting until", day(d.count_ends)]] : [])],
        button: to("See your videos", "my-videos"),
      });
    case "video_paid":
      if (!(Number(d.pay) > 0))
        return mail("Your video's views are counted", {
          art: "creator",
          paras: [`Your video for ${gig} passed our checks, but it earned ₦0. That happens when it has no views that count, you've reached your limit on the gig, or the gig's money has run out.`],
          button: to("See your videos", "my-videos"),
        });
      return mail(`You earned ${naira(d.pay)}`, {
        bright: naira(d.pay),
        art: "creator",
        paras: [`We counted the views on your video for ${gig}, and they passed our checks. You can withdraw the money now.`],
        facts: [["Business", business], ["Gig", line(d.campaign)], ["You earned", naira(d.pay)]],
        button: to("Open your wallet", "wallet"),
      });
    case "video_extra":
      return mail(`You earned ${naira(d.extra)} more`, {
        bright: naira(d.extra),
        art: "creator",
        paras: [`The money in ${gig} ran out before your video was paid in full. Some of it came back, so we've added what we could to your pay. You can withdraw it now.`],
        facts: [["Gig", line(d.campaign)], ["Added", naira(d.extra)], ["This video has earned", naira(d.pay)]],
        button: to("Open your wallet", "wallet"),
      });
    case "video_missing":
      return mail("We can't find your video on TikTok", {
        art: "creator",
        paras: [`TikTok doesn't show your video for ${gig} any more, so we can't count its views.`, "If you deleted it or made it private, please put it back so its views can keep counting. If you don't, you could lose the pay for it."],
        facts: whichVideo(d),
        button: to("See your videos", "my-videos"),
      });
    case "video_review":
      if (d.missing)
        return mail("We can't find your video on TikTok", {
          art: "creator",
          paras: [`We've finished counting the views on your video for ${gig}, but TikTok doesn't show it any more. Our team will decide whether it's paid.`, "If you deleted it or made it private, please put it back now, so our team can see it. We'll email you when they've decided."],
          facts: whichVideo(d),
          button: to("See your videos", "my-videos"),
        });
      return mail("We're checking your video's views", {
        art: "creator",
        paras: [`We've finished counting the views on your video for ${gig}. Our team is taking a closer look at them before it's paid.`, "You don't need to do anything. We'll email you when it's done."],
        button: to("See your videos", "my-videos"),
      });
    case "video_declined":
      return mail("Your video was declined", {
        art: "creator",
        paras: [
          `Your video for ${gig} was declined, so it won't be paid.`,
          ...(d.reason ? [`What needs fixing: ${String(d.reason).slice(0, 600)}`] : []),
          "While the gig is still open, you can fix this and send a new video. It gets checked the same way.",
          d.can_ask ? "Think that's unfair? You can ask our team to watch it, once, within 7 days. If it follows the brief, it gets approved." : "Our team made this decision, so it's final.",
        ],
        button: to("See your videos", "my-videos"),
      });
    case "video_not_paid":
      // Our team decided, and said why. Without a reason, it was the automatic view check.
      if (d.reason)
        return mail(d.took_back ? "We took back a payment" : "Your video wasn't paid", {
          art: "creator",
          paras: [
            d.took_back ? `We took back the ${naira(d.took_back)} paid for your video for ${gig}.` : `Our team looked at your video for ${gig}, and it won't be paid.`,
            `The reason: ${String(d.reason).slice(0, 600)}`,
            "Think we got this wrong? Tell us from the Help page in your account, and we'll look at it again.",
          ],
          button: to("See your videos", "my-videos"),
        });
      return mail("Your video didn't pass our view check", {
        art: "creator",
        paras: [`The views on your video for ${gig} didn't pass our checks, so it hasn't been paid.`, "You can see the reasons next to the video."],
        button: to("See why", "my-videos"),
      });
    case "team_videos": { // to Createarn's own team; there's no public address for the admin app to link to
      const n = Number(d.count) || 1;
      const foot = "Open the admin app, then Videos. Aim to decide within 24 hours: the creator is waiting.";
      if (d.why === "appeal")
        return mail("A creator asked for a review", {
          paras: [`${line(d.creator)} thinks ${business} was wrong to decline their video for ${gig}.`, ...(d.note ? [`They said: ${String(d.note).slice(0, 600)}`] : [])],
          facts: [["Business's reason", line(d.reason) || "None given"]],
          foot,
        });
      if (d.why === "brief")
        return mail("A business changed its brief, then wants to decline a video", {
          paras: [`${business} wants to decline ${line(d.creator)}'s video for ${gig}, but changed the brief close to when it was sent. The video shows both versions, so please decide what's fair.`],
          facts: [["Business's reason", line(d.note) || "None given"]],
          foot,
        });
      if (d.why === "extra")
        return mail(`Check a video before we pay ${naira(d.extra)} more`, {
          paras: [
            `${line(d.creator)}'s video for ${gig} was paid ${naira(d.pay)}, because the money ran out. Money has now come back, and they're owed ${naira(d.extra)} more.`,
            "It's a big payout on a gig with no limit, so please check that the views are real. Until you decide, nothing goes back to the business.",
          ],
          facts: [["Already paid", naira(d.pay)], ["Still owed", naira(d.extra)]],
          foot,
        });
      if (d.why === "views")
        return mail("A video's views need a check", { paras: [`The views on ${line(d.creator)}'s video for ${gig} need a person to look before it's paid.`], foot });
      return mail(n === 1 ? "A video needs your decision" : `${n} videos need your decision`, {
        paras: [n === 1 ? "The business didn't decide within 24 hours, so it's up to our team." : "The businesses didn't decide within 24 hours, so it's up to our team."],
        foot,
      });
    }
    case "campaign_funded":
      return mail(`${naira(d.amount)} added to your campaign`, {
        art: "business",
        paras: [`Your campaign ${gig} has been funded with ${naira(d.amount)}.`],
        facts: [["Campaign", line(d.campaign)], ["Added", naira(d.amount)], ...(d.reference ? [["Reference", line(d.reference)]] : [])],
        button: to("Open your campaigns", "campaigns"),
      });
    case "wallet_funded":
      return mail(`${naira(d.amount)} added to your wallet`, {
        bright: naira(d.amount),
        art: "business",
        paras: [
          "Your Paystack payment went through. The money is in your Createarn wallet, ready to move into any campaign.",
          ...(d.note ? [`${line(d.note)}, so it went to your wallet instead.`] : []),
        ],
        facts: [["Added", naira(d.amount)], ...(d.reference ? [["Reference", line(d.reference)]] : [])],
        button: to("Open your wallet", "wallet"),
      });
    case "wallet_refund":
      return mail(`${naira(d.amount)} returned to your wallet`, {
        bright: naira(d.amount),
        art: "business",
        paras: [
          d.left_over ? `Every video in ${gig} has been counted and decided, and this is what was left, including our fee on it. That can include money from videos that didn't pass our checks.` : d.campaign ? `${gig} has ended, so the money it didn't spend is back in your wallet.` : "Money from a campaign is back in your wallet.",
          "You can move it into another campaign whenever you like.",
        ],
        facts: [["Returned", naira(d.amount)], ...(d.campaign ? [["Campaign", line(d.campaign)]] : [])],
        button: to("Open your wallet", "wallet"),
      });
    case "campaign_finished":
      return mail("Your campaign has finished", {
        art: "business",
        paras: [d.used_up ? `The money for creators in ${gig} has been used up, so it has stopped taking videos.` : `${gig} has ended and stopped taking videos.`,
          ...(d.used_up && Number(d.counting) > 0 ? [`${Number(d.counting) === 1 ? "1 video is" : `${Number(d.counting)} videos are`} still being counted. Top up now to open the campaign again and keep paying for their new views.`] : [])],
        facts: [["Campaign", line(d.campaign)], ["Creators earned", naira(d.spent)]],
        button: to("See the results", "campaigns"),
      });
    case "budget_low": {
      const n = Number(d.counting) || 0;
      return mail("Your campaign's budget is almost finished", {
        art: "business",
        paras: [
          `${gig} has ${naira(d.left)} of its budget left${n ? `, and ${n === 1 ? "1 video is" : `${n} videos are`} still earning from it` : ""}.`,
          "Top up to keep the views coming. When only 5% is left, creators can't send new videos, and once it's finished, new views aren't paid.",
        ],
        facts: [["Campaign", line(d.campaign)], ["Budget left", naira(d.left)]],
        button: to("Top up your campaign", "campaigns"),
      });
    }
    case "withdrawal":
      return mail(`Your ${naira(d.amount)} withdrawal`, {
        art: "creator",
        paras: [`We've received your request to withdraw ${naira(d.amount)} to your bank account.`],
        facts: [["Amount", naira(d.amount)], ...(d.reference ? [["Reference", line(d.reference)]] : [])],
        button: to("Open your wallet", "wallet"),
        foot: "If this wasn't you, contact the Createarn team straight away.",
      });
    case "withdrawal_failed":
      return mail("Your withdrawal didn't go through", {
        art: "creator",
        paras: [`Your withdrawal of ${naira(d.amount)} failed, so the money is back in your wallet.`, "Check your bank details on your Profile, then try again."],
        button: to("Open your wallet", "wallet"),
      });
    case "complaint_received":
      return mail("We've received your complaint", {
        art: d.side === "business" ? "business" : "creator",
        paras: ["Thanks for writing to us. Someone on our team will look into it as soon as possible, and we'll email you when we reply.", `You wrote to us about “${line(d.topic)}”${d.text ? ":" : "."}`],
        quote: d.text ? String(d.text).slice(0, 2000) : undefined,
        button: to("See your complaint", "help"),
        foot: "Want to add something? Write it on Createarn. Replies to this email don't reach us.",
      });
    case "complaint_reply":
      return mail("We replied to your complaint", {
        art: d.side === "business" ? "business" : "creator",
        paras: [`You wrote to us about “${line(d.topic)}”. Here's our reply:`],
        quote: String(d.text ?? "").slice(0, 2000), // the most a reply can be
        button: to("Read and reply", "help"),
        foot: "Please reply on Createarn. Replies to this email don't reach us.",
      });
    case "team_complaint": // to Createarn's own team, like team_videos
      return mail(`A ${d.side === "business" ? "business" : "creator"} needs your help`, {
        paras: [`${line(d.who) || "Someone"} wrote to us about “${line(d.topic)}”${d.text ? ". They said:" : "."}`],
        quote: d.text ? String(d.text).slice(0, 2000) : undefined,
        foot: "Open the admin app, then Complaints, to reply.",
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
