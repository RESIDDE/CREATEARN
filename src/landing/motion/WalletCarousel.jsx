import { useRef, useState } from "react";
import { useShowcase } from "../../context/StoreContext";
import { walletFor } from "../../lib/payouts";
import { naira } from "../../lib/format";
import { Deck3D } from "../../components/Deck3D";
import { FACES } from "../../components/faces";
import { Logo } from "../../components/Logo";

/** Every sample creator's wallet as a 3D card deck, for the marketing pages' detail cards. */
export function WalletCarousel() {
  const db = useShowcase(); // example wallets, never real accounts
  const deck = useRef(null);
  const [active, setActive] = useState(0);
  const cards = db.creators.map((cr, i) => {
    const w = walletFor(cr.id, db.subs, db.withdrawals);
    return {
      name: cr.name,
      handle: Object.values(cr.accounts || {}).find(Boolean),
      available: w.available,
      held: w.held,
      lifetime: w.lifetime,
      bank: cr.bank ? `${cr.bank.bank} •••• ${cr.bank.accountNumber.slice(-4)}` : "Bank not added yet",
      face: FACES[i % FACES.length],
    };
  });
  if (!cards.length) return null;
  const cur = cards[active] || cards[0];
  const vars = (c, i) => ({ "--a": c.face[0], "--b": c.face[1], "--c": c.face[2], "--delay": `${-i * 1.7}s` });

  return (
    <div className="mk-wc">
      <Deck3D
        ref={deck}
        className="mk-wc-stage"
        label="Creator wallets. Use the up and down arrow keys to flip through."
        items={cards}
        fill={0.42}
        axisSmall="x"
        fillSmall={0.66}
        maxW={336}
        onActive={setActive}
        renderFront={(c, i) => (
          <div className="mk-wc-front" style={vars(c, i)}>
            <span className="dk-art" />
            <span className="dk-sheen" />
            <span className="dk-brand"><Logo size={18} /></span>
            <span className="dk-chip">₦</span>
            <span className="mk-wc-amount">
              <small className="dk-cap">Ready to withdraw</small>
              <span className="dk-big">{naira(c.available)}</span>
            </span>
            <span className="mk-wc-who">
              {c.name}
              {c.handle && <small>{c.handle}</small>}
            </span>
          </div>
        )}
        renderBack={(c, i) => (
          <div className="mk-wc-front" style={vars(c, i)}>
            <span className="dk-blur" />
            <span className="dk-strip" />
            <span className="mk-wc-backtext dk-mono">
              <b>
                {naira(c.held)} being counted · {naira(c.lifetime)} earned
              </b>
              <small>{c.bank}</small>
            </span>
          </div>
        )}
      />
      <div className="mk-wc-bar">
        <p aria-live="polite">
          <b>{cur.name}</b> has {naira(cur.available)} ready and {naira(cur.held)} being counted
        </p>
        <div className="mk-wc-btns">
          <button type="button" onClick={() => deck.current?.prev()} aria-label="Previous wallet">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 15l6-6 6 6" />
            </svg>
          </button>
          <button type="button" onClick={() => deck.current?.next()} aria-label="Next wallet">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
