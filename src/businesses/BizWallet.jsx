import { useRef, useState } from "react";
import { Deck3D } from "../components/Deck3D";
import { FACES } from "../components/faces";
import { PlatformMark } from "../components/SocialIcons";
import { bizWallet } from "../lib/payouts";
import { naira, shortDate } from "../lib/format";
import { campaignPlatforms } from "../lib/social";
import { useMe, useStore } from "../context/StoreContext";
import { FundModal } from "./components/FundModal";
import { STATUS, campaignView } from "./CampaignCard";
import "../creators/wallet.css";
import "../creators/dash.css";
import "../components/shop.css";
import "./biz.css";
import { Logo } from "../components/Logo";

/**
 * The business wallet: pay in once with Paystack, then move money into campaigns.
 * Same full-screen deck as the creator wallet, but every card is a shop front.
 */
export function BizWallet({ go }) {
  const { db } = useStore();
  const me = useMe();
  const w = bizWallet(db.session.id, db);
  const deck = useRef(null);
  const [active, setActive] = useState(0);
  const [fund, setFund] = useState(null); // null | { campaign? }

  const camps = w.camps.slice().sort((a, b) => b.createdAt - a.createdAt);
  const open = camps.filter((c) => !(c.status === "finished" && c.endedBy)); // a closed one can't be funded again
  const liveCount = camps.filter((c) => c.status === "active").length;
  const fromWallet = db.fundings.filter((f) => f.source === "wallet" && camps.some((c) => c.id === f.campaignId));
  const title = (id) => camps.find((c) => c.id === id)?.title || "Campaign";

  const cards = [
    { key: "balance", label: "Ready to fund campaigns", value: naira(w.balance), foot: me.name, sub: me.area, back: "Your wallet", backSub: "Move it into any campaign whenever you like" },
    { key: "in", label: "Budget left in campaigns", value: naira(w.budgetLeft), foot: `${liveCount} live campaign${liveCount === 1 ? "" : "s"}`, back: "Still yours to spend", backSub: "Used only for views that pass the checks" },
    { key: "spent", label: "Spent on verified views", value: naira(w.budgetUsed), foot: "Verified views only", back: "Every naira earned", backSub: "Bought views are flagged and never paid" },
    { key: "paidin", label: "Paid in with Paystack", value: naira(w.paidIn), foot: `${w.topups.filter((t) => !t.kind).length} top-up${w.topups.filter((t) => !t.kind).length === 1 ? "" : "s"}`, back: w.topups[0] ? `Last: ${naira(w.topups[w.topups.length - 1].amount)}` : "No top-ups yet", backSub: "Card, bank transfer or USSD" },
    { key: "pool", label: "Total campaign budgets", value: naira(w.funded), foot: `${camps.length} campaign${camps.length === 1 ? "" : "s"}`, back: "Pay only for real views", backSub: "Bought views are flagged and never charged" },
  ];
  const vars = (i) => {
    const f = FACES[(i + 2) % FACES.length];
    return { "--a": f[0], "--b": f[1], "--c": f[2], "--delay": `${-i * 1.7}s` };
  };

  const ledger = [
    ...w.topups.map((t) => ({ id: t.id, at: t.at, kind: t.amount < 0 ? "out" : "in", text: t.kind ? t.note : "Wallet top-up with Paystack", amount: t.amount, note: t.reference })),
    ...fromWallet.map((f) => ({ id: f.id, at: f.at, kind: "out", text: `Moved into “${title(f.campaignId)}”`, amount: -f.amount, note: f.reference })),
  ].sort((a, b) => b.at - a.at);

  return (
    <div className="wl">
      <section className="wl-hero">
        <div className="wl-side">
          <span className="wl-label">Wallet · {me.name}</span>
          <span className="wl-label">Ready to fund campaigns</span>
          <div className="wl-big bz-big">{naira(w.balance)}</div>
          <p className="wl-dim">Pay in once with Paystack, then move money into any campaign in a tap.</p>
          <div className="wl-btns">
            <button className="wl-btn" onClick={() => setFund({})}>
              Fund wallet
            </button>
            {open.length > 0 && (
              <button className="wl-btn ghost" onClick={() => document.getElementById("bz-move")?.scrollIntoView({ behavior: "smooth" })}>
                Fund a campaign
              </button>
            )}
          </div>

          <ol className="wl-index" aria-label="Wallet cards">
            {cards.map((c, i) => (
              <li key={c.key}>
                <button type="button" aria-current={i === active || undefined} onClick={() => deck.current?.goTo(i)}>
                  <span className="wl-mono">{String(i + 1).padStart(2, "0")}</span>
                  <span>{c.label}</span>
                  <b>{c.value}</b>
                </button>
              </li>
            ))}
          </ol>
        </div>

        <div className="wl-stage-wrap">
          <Deck3D
            ref={deck}
            className="wl-stage"
            label="Your wallet cards. Scroll, drag or use the arrow keys to flip through."
            items={cards}
            fill={0.36}
            axisSmall="x"
            fillSmall={0.6}
            maxW={460}
            onActive={setActive}
            renderFront={(c, i) => (
              <div className="au-shop bz-wcard" style={vars(i)}>
                <span className="dk-art" />
                <span className="dk-sheen" />
                <span className="au-awning" />
                <span className="bz-wcard-top">
                  <span className="wl-num">{String(i + 1).padStart(2, "0")}</span>
                  <span className="bz-wcard-brand"><Logo size={18} /></span>
                </span>
                <span className="wl-face-amt">
                  <small className="dk-cap">{c.label}</small>
                  <span className="dk-big">{c.value}</span>
                </span>
                <span className="wl-face-foot">
                  {c.foot}
                  {c.sub && <small>{c.sub}</small>}
                </span>
              </div>
            )}
            renderBack={(c, i) => (
              <div className="au-shop bz-wcard" style={vars(i)}>
                <span className="dk-blur" />
                <span className="au-awning" />
                <span className="wl-face-back">
                  <b>{c.back}</b>
                  <small>{c.backSub}</small>
                </span>
              </div>
            )}
          />
          <p className="wl-hint wl-mono" aria-hidden="true">
            <span className="wl-hint-wide">Scroll or drag the cards</span>
            <span className="wl-hint-small">Swipe the cards</span>
          </p>
        </div>
      </section>

      <div className="wl-below">
        {open.length > 0 && (
          <section className="wl-block" id="bz-move">
            <h2>
              Fund a campaign <span className="wl-dim">· from your {naira(w.balance)} wallet</span>
            </h2>
            <ul className="cd-list">
              {open.map((c) => {
                const v = campaignView(db, c);
                return (
                  <li key={c.id}>
                    <div className="cd-opt bz-move-row">
                      <span className="cd-opt-logo">
                        <PlatformMark platforms={campaignPlatforms(c)} named={false} size={22} />
                      </span>
                      <span className="cd-opt-text">
                        <span className="cd-opt-label">
                          <b>{c.title}</b> <small>({STATUS[c.status]})</small>
                        </span>
                        <span className="cd-opt-desc">{c.funded ? `${naira(v.m.left)} budget left` : "Not funded yet"}</span>
                      </span>
                      <button className="cd-btn sm" onClick={() => setFund({ campaign: c })}>
                        {c.funded ? "Top up" : "Fund"}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section className="wl-block">
          <h2>History</h2>
          {ledger.length === 0 ? (
            <p className="wl-dim">Nothing yet. Fund your wallet to get started.</p>
          ) : (
            <ul className="wl-ledger">
              {ledger.map((l) => (
                <li key={l.id}>
                  <span className={"wl-ico " + l.kind} aria-hidden="true">
                    <svg viewBox="0 0 24 24">{l.kind === "in" ? <path d="M12 19V5M6 11l6-6 6 6" /> : <path d="M12 5v14M6 13l6 6 6-6" />}</svg>
                  </span>
                  <div className="wl-what">
                    <span>{l.text}</span>
                    <small className="wl-mono">
                      {shortDate(l.at)} · {l.note}
                    </small>
                  </div>
                  <b className={"wl-amt " + (l.amount < 0 ? "out" : "in")}>
                    {l.amount < 0 ? "−" : "+"}
                    {naira(Math.abs(l.amount))}
                  </b>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {fund && <FundModal campaign={fund.campaign} go={go} onClose={() => setFund(null)} />}
    </div>
  );
}
BizWallet.bleed = true;
