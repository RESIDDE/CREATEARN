import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../context/StoreContext";
import { naira, realEmail } from "../lib/format";
import { ledger } from "./adminData";
import { can } from "../lib/adminRoles";
import { GUIDE, guideText, matchesAll } from "./guide";

const PAGES = [
  ["overview", "Overview"],
  ["videos", "Videos to review", { tab: "review" }],
  ["campaigns", "Campaigns"],
  ["creators", "Creators"],
  ["businesses", "Businesses"],
  ["complaints", "Complaints"],
  ["guide", "Guide"],
  ["money", "Money"],
  ["team", "Team"],
  ["audit", "Audit log"],
  ["settings", "Settings"],
];

/** ⌘K / Ctrl+K: find any creator, business, campaign, video, payment reference or page. */
export function AdminSearch({ open, onClose, go }) {
  const { db } = useStore();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const input = useRef(null);
  const list = useRef(null);
  useEffect(() => {
    if (open) {
      setQ("");
      setI(0);
      setTimeout(() => input.current?.focus(), 0);
    }
  }, [open]);

  const results = useMemo(() => {
    const n = q.trim().toLowerCase();
    const has = (...xs) => xs.some((x) => (x || "").toString().toLowerCase().includes(n));
    const out = [];
    const me = db.team?.find((m) => m.id === db.adminAs);
    const mine = (r) => can(me, r.page === "a-campaign" ? "campaigns" : r.page);
    const push = (group, items, max = 5) => items.filter(mine).slice(0, max).forEach((x) => out.push({ group, ...x }));
    push(
      "Pages",
      PAGES.filter(([, l]) => !n || has(l)).map(([page, label, params]) => ({ key: "p" + page, label, sub: "Go to page", page, params: params || {} })),
      n ? 4 : 10,
    );
    if (!n) return out;
    push(
      "Guide",
      GUIDE.filter((g) => matchesAll(n, guideText(g)))
        .sort((a, b) => matchesAll(n, b.q) - matchesAll(n, a.q))
        .map((g) => ({ key: "g" + g.id, label: g.q, sub: "How to solve it", page: "guide", params: { open: g.id } })),
      3,
    );
    push(
      "Creators",
      db.creators
        .filter((c) => has(c.name, c.email, c.state, ...Object.values(c.accounts || {}), c.tiktok?.name))
        .map((c) => ({ key: "c" + c.id, label: c.name, sub: [Object.values(c.accounts || {}).filter(Boolean).join(" · "), realEmail(c.email), c.suspended ? "suspended" : c.standing].filter(Boolean).join(" · "), page: "creators", params: { q: c.name, open: c.id } })),
    );
    push(
      "Businesses",
      db.businesses
        .filter((b) => has(b.name, b.email, b.area, b.phone))
        .map((b) => ({ key: "b" + b.id, label: b.name, sub: [b.area, b.email].filter(Boolean).join(" · "), page: "businesses", params: { q: b.name, open: b.id } })),
    );
    push(
      "Campaigns",
      db.campaigns
        .filter((c) => has(c.title, c.hashtag))
        .map((c) => ({ key: "k" + c.id, label: c.title, sub: `${c.hashtag} · ${db.businesses.find((b) => b.id === c.businessId)?.name || ""}`, page: "a-campaign", params: { id: c.id } })),
    );
    push(
      "Videos",
      db.subs
        .filter((s) => has(s.url, s.videoId, db.creators.find((c) => c.id === s.creatorId)?.name))
        .map((s) => {
          const name = db.creators.find((c) => c.id === s.creatorId)?.name || "Creator";
          return { key: "v" + s.id, label: `${name} · ${db.campaigns.find((c) => c.id === s.campaignId)?.title || ""}`, sub: `${s.platform} · ${s.status}`, page: "videos", params: { tab: "all", q: name } };
        }),
    );
    push(
      "Money",
      ledger(db)
        .filter((l) => has(l.ref, l.who))
        .map((l) => ({ key: "m" + l.type + l.id, label: `${l.ref || l.what}`, sub: `${l.who} · ${l.amount < 0 ? "−" : ""}${naira(Math.abs(l.amount))}`, page: "money", params: { q: l.ref || l.who } })),
    );
    return out;
  }, [q, db]);

  useEffect(() => setI(0), [q]);
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [i]);
  if (!open) return null;
  const pick = (r) => {
    onClose();
    go(r.page, r.params);
  };
  const key = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setI((x) => Math.min(results.length - 1, x + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setI((x) => Math.max(0, x - 1));
    } else if (e.key === "Enter" && results[i]) {
      e.preventDefault();
      pick(results[i]);
    } else if (e.key === "Escape") onClose();
  };
  let last = null;

  return (
    <div className="ad-cmdk-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ad-cmdk" role="dialog" aria-modal="true" aria-label="Search the admin">
        <div className="ad-cmdk-in">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={key}
            placeholder="Search names, emails, TikTok handles, hashtags, references…"
            role="combobox"
            aria-expanded="true"
            aria-controls="ad-cmdk-list"
            aria-activedescendant={results[i] ? "cmdk-" + results[i].key : undefined}
          />
          <kbd>esc</kbd>
        </div>
        <ul className="ad-cmdk-list" id="ad-cmdk-list" role="listbox" ref={list}>
          {results.length === 0 && <li className="ad-cmdk-none">Nothing found for “{q}”.</li>}
          {results.map((r, n) => {
            const head = r.group !== last;
            last = r.group;
            return (
              <li key={r.key} role="presentation">
                {head && <span className="ad-cmdk-group">{r.group}</span>}
                <button type="button" id={"cmdk-" + r.key} role="option" aria-selected={n === i} onMouseMove={() => setI(n)} onClick={() => pick(r)}>
                  <b>{r.label}</b>
                  {r.sub && <small>{r.sub}</small>}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="ad-cmdk-foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> to move
          </span>
          <span>
            <kbd>↵</kbd> to open
          </span>
        </div>
      </div>
    </div>
  );
}
