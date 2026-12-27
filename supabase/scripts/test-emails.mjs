// node supabase/scripts/test-emails.mjs : checks what the emails say. Sends nothing.
import assert from "node:assert/strict";
import { authEmail, notificationEmail, sendEmail } from "../functions/_shared/email.js";

const req = (type, meta = {}) => ({ user: { email: "a@b.c", user_metadata: meta }, email_data: { token: "123456", token_hash: "pkce_h&x", redirect_to: "https://www.createarn.com/?a=1&b=2", email_action_type: type } });
const url = "https://p.supabase.co";

const code = authEmail(req("signup", { role: "creator" }), url);
assert.match(code.subject, /123456/);
assert.match(code.text, /123456/);
assert.ok(!code.html.includes("auth/v1/verify"), "sign-up is a code, not a link");
for (const t of ["signup", "magiclink", "recovery"]) {
  const m = authEmail(req(t), url);
  assert.ok(m.text.includes(`${url}/auth/v1/verify?token=pkce_h%26x&type=${t}&redirect_to=https%3A%2F%2Fwww.createarn.com%2F%3Fa%3D1%26b%3D2`), t);
}
assert.equal(authEmail(req("email_change"), url), null);

const d = { campaign: '<img src=x onerror="1">\nBcc: x', business: "Mama & Co", creator: "Tolu", pay: 16000, reason: "<b>No</b>", amount: 5000, left: 12000, extra: 6000, spent: 80000, used_up: true, release_at: "2026-12-23T10:00:00Z", reference: "TRF1", topic: "My <b>No</b> money", text: "<b>No</b> reply", who: "Tolu", side: "creator" };
for (const k of ["video_waiting", "video_reminder", "video_approved", "team_videos", "video_paid", "video_missing", "video_review", "video_declined", "video_not_paid", "campaign_funded", "campaign_finished", "budget_low", "wallet_refund", "video_extra", "withdrawal", "withdrawal_failed", "complaint_received", "complaint_reply", "team_complaint"]) {
  const m = notificationEmail(k, d);
  assert.ok(m.subject && !/\n/.test(m.subject), k);
  assert.ok(!m.html.includes("<img src=x") && !m.html.includes("<b>No"), `${k} escapes what people typed`);
  assert.ok(!/undefined|null|NaN/.test(m.text), `${k}: ${m.text}`);
}
assert.match(notificationEmail("budget_low", { ...d, counting: 3 }).text, /₦12,000 of its budget left, and 3 videos are/);
assert.match(notificationEmail("campaign_finished", { ...d, counting: 1 }).text, /1 video is still being counted/);
assert.match(notificationEmail("wallet_refund", { ...d, left_over: true }).text, /what was left/);
assert.equal(notificationEmail("video_paid", d).subject, "You earned ₦16,000");
assert.match(notificationEmail("video_approved", { ...d, count_ends: "2026-12-23T10:00:00Z" }).text, /23 December/);
assert.match(notificationEmail("video_declined", { ...d, can_ask: true }).text, /unfair/);
assert.ok(!/unfair/.test(notificationEmail("video_declined", d).text));
assert.match(notificationEmail("video_not_paid", { campaign: "Bread" }).text, /didn't pass our checks/);
const refused = notificationEmail("video_not_paid", { campaign: "Bread", reason: "It doesn't follow the brief. You didn't show the bread" });
assert.match(refused.text, /The reason: It doesn't follow the brief\. You didn't show the bread/);
assert.ok(!/view/i.test(refused.subject) && !/didn't pass/.test(refused.text), "a team decision doesn't blame the views");
assert.match(notificationEmail("video_not_paid", { campaign: "Bread", reason: "x", took_back: 5000 }).text, /took back the ₦5,000/);
assert.match(notificationEmail("video_missing", d).text, /put it back so its views can keep counting/);
assert.match(notificationEmail("video_review", { ...d, missing: true }).text, /put it back now/);
assert.ok(!/put it back/.test(notificationEmail("video_review", { ...d, missing: false }).text));
const which = { ...d, campaign: "Bread", caption: "New <b>No</b> bread\n #bread " + "🍞".repeat(120), sent: "2026-12-24T23:30:00Z", url: "https://www.tiktok.com/@tolu/video/123?utm_source=x&y=1" };
for (const m of [notificationEmail("video_missing", which), notificationEmail("video_review", { ...which, missing: true })]) {
  assert.match(m.text, /Gig: Bread\nYour caption: New <b>No<\/b> bread #bread 🍞+…\nSent to us: 25 December\nVideo link: https:\/\/www\.tiktok\.com\/@tolu\/video\/123\n/u);
  assert.ok(m.html.includes('<a href="https://www.tiktok.com/@tolu/video/123" ') && m.html.includes("New &lt;b&gt;No") && m.text.isWellFormed());
}
for (const url of ["javascript:alert(1)", "https://tiktok.com.evil.test/x", "https://evil.test/?tiktok.com/", null]) assert.ok(!/Video link/.test(notificationEmail("video_missing", { ...which, url }).text), `${url} isn't linked`);
assert.ok(!/Your caption|Sent to us|Video link/.test(notificationEmail("video_missing", { campaign: "Bread" }).text), "emails queued before this still work");
assert.ok(!/Your caption/.test(notificationEmail("video_review", { ...which, missing: false }).text));
for (const k of ["video_approved", "video_missing"]) assert.ok(!/7 days|until then/.test(notificationEmail(k, d).text), `${k} doesn't say when a video can be deleted`);
for (const why of ["late", "appeal", "views", "extra"]) assert.ok(!/undefined|null|NaN/.test(notificationEmail("team_videos", { ...d, why, count: 2 }).text), why);
assert.match(notificationEmail("video_paid", { ...d, pay: 0 }).text, /earned ₦0/);
const long = notificationEmail("complaint_reply", { ...d, text: "First line.\nSecond <i>line</i>. " + "x".repeat(2100) });
assert.ok(long.html.includes("First line.<br>Second &lt;i&gt;line"), "a reply keeps its line breaks, escaped");
assert.ok(long.text.includes("First line.\nSecond"));
assert.equal(notificationEmail("nope"), null);

let sent;
await sendEmail({ key: "k", id: "row1" }, "a@b.c", code, async (u, o) => ((sent = o), new Response("{}")));
assert.equal(sent.headers["Idempotency-Key"], "row1");
assert.deepEqual(JSON.parse(sent.body).to, ["a@b.c"]);
await assert.rejects(sendEmail({ key: "k" }, "a@b.c", code, async () => new Response('{"message":"bad key"}', { status: 401 })), /401: bad key/);
console.log("emails ok");
