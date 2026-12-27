import { useEffect, useRef, useState } from "react";
import { walletFor } from "../lib/payouts";
import { COUNT_DAYS, countEnds, isMissing } from "../lib/approvals";
import { compact, naira, shortDate } from "../lib/format";
import { checkSoFar } from "../lib/fraudCheck";
import { Modal } from "../components/Modal";
import { VideoDetails } from "../components/VideosTable";
import { useMe, useStore } from "../context/StoreContext";
import { Deck3D } from "../components/Deck3D";
import { FACES } from "../components/faces";
import "./wallet.css";
import { Logo } from "../components/Logo";

const MIN_WITHDRAW = 100;

/** Turns the page background dark while a full-screen dark page is shown. */
export function useDarkPage() {
  useEffect(() => {
    document.documentElement.classList.add("dark-page");
    return () => document.documentElement.classList.remove("dark-page");
  }, []);
}

/** One video from the wallet: which it is, what it has earned so far and how that was worked out. */
function VideoMoney({ s, c, onClose }) {
  const { views, ng } = s.stats;
  const check = checkSoFar(s);
  const counted = check?.payableViews ?? 0;
  const full = c ? (counted / 1e3) * c.rate : 0;
  return (
    <Modal title={c?.title || "Video"} onClose={onClose}>
      {s.caption && <p className="wl-cap-full">{s.caption}</p>}
      <dl className="wl-sum">
        <div>
          <dt>Views</dt>
          <dd>{views.toLocaleString("en-NG")}</dd>
        </div>
        <div>
          <dt>{ng == null ? "Counted for now" : `In Nigeria (${ng}%)`}</dt>
          <dd>{counted.toLocaleString("en-NG")}</dd>
        </div>
        {c && (
          <div>
            <dt>Pay per 1,000 views</dt>
            <dd>{naira(c.rate)}</dd>
          </div>
        )}
        <div className="total">
          <dt>Earned so far</dt>
          <dd>{naira(s.pay)}</dd>
        </div>
      </dl>
      {ng == null && <p className="small mute">TikTok hasn't told us where your viewers are yet.</p>}
      {full - s.pay > 1 && <p className="small mute">This is less than your views would earn. Either the amount hasn't caught up with the latest views yet, or you've reached a limit on this gig or the money left in it.</p>}
      <VideoDetails s={s} c={c} check={check} own />
    </Modal>
  );
}

export function Wallet({ go }) {
  const { db, withdraw, checkWithdrawals, toast } = useStore();
  const me = useMe();
  const w = walletFor(me.id, db.subs, db.withdrawals);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(0);
  const [openId, setOpenId] = useState(null); // the video whose details are open
  const deck = useRef(null);
  useDarkPage();

  const now = Date.now();
  const handle = Object.values(me.accounts || {}).find(Boolean);
  const title = (s) => db.campaigns.find((c) => c.id === s.campaignId)?.title || "Campaign earnings";
  const paid = db.subs.filter((s) => s.creatorId === me.id && s.status === "paid" && s.pay > 0);
  const readyAt = (s) => (s.status === "paid" ? s.releaseAt : countEnds(s));
  const holds = [...w.counting].sort((a, b) => readyAt(a) - readyAt(b));
  const opened = holds.find((s) => s.id === openId);
  const outs = db.withdrawals.filter((x) => x.creatorId === me.id).sort((a, b) => b.at - a.at);
  // A withdrawal still on its way: ask Paystack how it's going when the wallet opens.
  const onTheWay = outs.some((x) => x.status === "pending");
  useEffect(() => {
    if (onTheWay) checkWithdrawals().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onTheWay]);
  const masked = me.bank ? `•••• ${me.bank.accountNumber.slice(-4)}` : "";

  // One card per part of the wallet.
  const cards = [
    {
      key: "available",
      label: "Ready to withdraw",
      value: naira(w.available),
      foot: me.name,
      sub: handle,
      back: me.bank ? `${me.bank.bank}  ${masked}` : "No bank account yet",
      backSub: me.bank ? `Paid out to ${me.bank.accountName} with Paystack` : "Add one in Profile to withdraw",
    },
    {
      key: "held",
      label: "Being counted",
      value: naira(w.held),
      foot: w.nextRelease ? `Next one paid ${shortDate(w.nextRelease)}` : "Nothing being counted",
      back: `${holds.length} video${holds.length === 1 ? "" : "s"} being counted`,
      backSub: `We count views for ${COUNT_DAYS} days, remove fake ones, then pay you`,
    },
    {
      key: "withdrawn",
      label: "Withdrawn",
      value: naira(w.withdrawn),
      foot: `${outs.length} withdrawal${outs.length === 1 ? "" : "s"}`,
      back: outs[0] ? `Last: ${naira(outs[0].amount)} · ${shortDate(outs[0].at)}` : "No withdrawals yet",
      backSub: outs[0]?.reference || "Withdrawals land in your bank the same day",
    },
    {
      key: "lifetime",
      label: "Earned all time",
      value: naira(w.lifetime),
      foot: `${paid.length} paid video${paid.length === 1 ? "" : "s"}`,
      back: "Verified views only",
      backSub: "Every view passed our engagement, audience and watch-time checks",
    },
    {
      key: "bank",
      label: "Payout account",
      value: me.bank ? me.bank.bank : "Add bank",
      foot: me.bank ? `${me.bank.accountName}` : "Needed to withdraw",
      sub: masked,
      back: me.bank ? `${me.bank.bank}  •••• •••• ${me.bank.accountNumber.slice(-4)}` : "No bank account yet",
      backSub: "Change it any time in Profile",
    },
  ];
  const vars = (i) => {
    const f = FACES[i % FACES.length];
    return { "--a": f[0], "--b": f[1], "--c": f[2], "--delay": `${-i * 1.7}s` };
  };

  const ledger = [
    ...paid.map((s) => ({
      id: s.id,
      at: s.submittedAt,
      kind: "in",
      text: title(s),
      amount: s.pay,
      note: s.releaseAt > now ? `On hold until ${shortDate(s.releaseAt)}` : "Available",
      held: s.releaseAt > now,
    })),
    ...outs.map((x) => ({
      id: x.id,
      at: x.at,
      kind: "out",
      text: `Withdrawal to ${me.bank?.bank || "bank"}`,
      amount: -x.amount,
      note: x.status === "pending" ? "On its way" : x.status === "failed" ? "Didn't go through, so the money is back in your wallet" : x.reference,
    })),
  ].sort((a, b) => b.at - a.at);

  const doWithdraw = async () => {
    setBusy(true);
    try {
      const r = await withdraw();
      if (r.status === "failed") toast(`The transfer didn't go through, so ${naira(r.amount)} is back in your wallet. Check your bank details in Profile.`, "err");
      else if (r.status === "pending") toast(`${naira(r.amount)} is on its way to ${me.bank.bank}. It usually arrives within minutes.`);
      else toast(`${naira(r.amount)} sent to ${me.bank.bank}.`);
    } catch (e) {
      toast(e.message, "err");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="wl">
      <section className="wl-hero">
        <div className="wl-side">
          <span className="wl-label">
            Wallet · {me.name}
          </span>
          <span className="wl-label">Available to withdraw</span>
          <div className="wl-big">{naira(w.available)}</div>
          {me.bank ? (
            <p className="wl-mono wl-dim">
              To {me.bank.bank} {masked} · {me.bank.accountName}
            </p>
          ) : (
            <p className="wl-dim">Add a bank account to get paid out.</p>
          )}
          <div className="wl-btns">
            {me.bank ? (
              <button className="wl-btn" disabled={busy || w.available < MIN_WITHDRAW} onClick={doWithdraw}>
                {busy ? "Sending…" : `Withdraw ${naira(w.available)}`}
              </button>
            ) : (
              <button className="wl-btn" onClick={() => go("profile")}>
                Add bank account
              </button>
            )}
          </div>
          {me.bank && w.available > 0 && w.available < MIN_WITHDRAW && (
            <p className="wl-dim small">You can withdraw once you have {naira(MIN_WITHDRAW)} or more.</p>
          )}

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
              <div className="wl-face" style={vars(i)}>
                <span className="dk-art" />
                <span className="dk-sheen" />
                <span className="wl-num dk-mono">{String(i + 1).padStart(2, "0")}</span>
                <span className="dk-brand"><Logo size={18} /></span>
                <span className="dk-chip">₦</span>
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
              <div className="wl-face" style={vars(i)}>
                <span className="dk-blur" />
                <span className="dk-strip" />
                <span className="wl-face-back dk-mono">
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
        {holds.length > 0 && (
          <section className="wl-block">
            <h2>
              Being counted <span className="wl-dim">· what each video has earned so far, paid {COUNT_DAYS} days after you sent it</span>
            </h2>
            <ul className="wl-holds">
              {holds.map((s) => {
                const done = Math.min(1, Math.max(0, 1 - (readyAt(s) - now) / (COUNT_DAYS * 864e5)));
                const days = Math.ceil((readyAt(s) - now) / 864e5);
                return (
                  <li key={s.id}>
                    <button type="button" className="wl-hold" aria-haspopup="dialog" onClick={() => setOpenId(s.id)}>
                      <span className="wl-row">
                        <span>{title(s)}</span>
                        <b>{naira(s.pay)} so far</b>
                      </span>
                      <span className="wl-cap wl-dim">{s.caption || `${s.platform} video sent ${shortDate(s.submittedAt)}`}</span>
                      <span className="wl-bar" aria-hidden="true">
                        <i style={{ width: `${done * 100}%` }} />
                      </span>
                      <span className="wl-mono wl-dim">
                        {compact(s.stats.views)} {s.stats.views === 1 ? "view" : "views"} ·{" "}
                        {isMissing(s) ? "We can't find it on TikTok. If you deleted or hid it, put it back" : s.status === "review" ? "Our team is checking its views" : days > 0 ? `${days} day${days === 1 ? "" : "s"} left · ${shortDate(readyAt(s))}` : "Checking its views now"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {opened && <VideoMoney s={opened} c={db.campaigns.find((c) => c.id === opened.campaignId)} onClose={() => setOpenId(null)} />}

        <section className="wl-block">
          <h2>History</h2>
          {ledger.length === 0 ? (
            <p className="wl-dim">Nothing yet. Earnings from verified videos show up here.</p>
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
                  <b className={"wl-amt " + (l.amount < 0 ? "out" : l.held ? "held" : "in")}>
                    {l.amount < 0 ? "−" : "+"}
                    {naira(Math.abs(l.amount))}
                  </b>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
Wallet.bleed = true;
