// Builds supabase/seed.sql from the app's own sample data (src/data/sample.js).
// Run: node supabase/scripts/build-seed.mjs owner@email
import { createServer } from "vite";
import { writeFileSync } from "node:fs";

const owner = (process.argv[2] || "").trim().toLowerCase();
const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const { buildSample } = await vite.ssrLoadModule("/src/data/sample.js");
const { toRow } = await vite.ssrLoadModule("/src/lib/rows.js");
await vite.close();

const d = buildSample();
const DEFAULTS = {
  businesses: { suspended: false, suspend_reason: "", area: "" },
  creators: { suspended: false, suspend_reason: "", accounts: {}, tiktok_history: [] },
  creator_private: { moderation: [] },
  campaigns: { refunded: 0, refunded_fee: 0, spent: 0, max_per_video: 0, ad_rights: false, materials: "", brief: "" },
  submissions: { pay: 0, ads_ok: false, caption: "", stats: {} },
};
const out = {};
const add = (table, row) => (out[table] ||= []).push({ ...(DEFAULTS[table] || {}), ...row });
const put = (table, list) =>
  list.forEach((o) => {
    const { row, priv } = toRow(table, o);
    add(table, row);
    if (priv) add(table === "businesses" ? "business_private" : "creator_private", priv);
  });
put("businesses", d.businesses);
put("creators", d.creators);
put("campaigns", d.campaigns);
put("submissions", d.subs);
put("fundings", d.fundings.map((f) => ({ source: "paystack", ...f })));
put("topups", d.topups);
put("withdrawals", d.withdrawals);
if (owner) put("team_members", [{ id: "m1", name: "", email: owner, role: "owner", status: "invited", addedAt: Date.now() }]);

const q = (s) => "'" + s.replace(/'/g, "''") + "'";
let sql = "-- Sample data for Createarn, built from src/data/sample.js by supabase/scripts/build-seed.mjs.\n";
for (const [table, rows] of Object.entries(out)) {
  const cols = [...new Set(rows.flatMap(Object.keys))];
  sql += `\ninsert into public.${table} (${cols.join(", ")})\nselect ${cols.join(", ")} from jsonb_populate_recordset(null::public.${table}, ${q(JSON.stringify(rows))}::jsonb)\non conflict do nothing;\n`;
}
writeFileSync("supabase/seed.sql", sql);
console.log(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])), (sql.length / 1024).toFixed(0) + " KB");
