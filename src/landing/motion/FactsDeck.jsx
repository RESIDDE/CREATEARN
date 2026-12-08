import { useRef, useState } from "react";
import { Deck3D } from "../../components/Deck3D";
import { FACES } from "../../components/faces";
import { PlatformMark } from "../../components/SocialIcons";
import "../../components/shop.css";
import "./facts-deck.css";

/**
 * The home page's four key facts as a turning deck of tall cards, like the creator gigs screen,
 * each with a shop-front awning across the top.
 */
const EXTRA = [
  { icon: "₦", title: "Paid per view", tag: "#PerView", plat: ["TikTok"], fill: 62, back: "Each business sets its own rate. Creators earn it for every 1,000 views that pass our checks." },
  { icon: "✓", title: "Every video checked", tag: "#RealViews", plat: ["TikTok", "Instagram"], fill: 100, back: "Hashtag, timing, view pattern and engagement are checked before a single naira moves." },
  { icon: "7", title: "A week's hold", tag: "#7DayHold", plat: ["Instagram"], fill: 45, back: "Earnings wait 7 days in the creator's wallet, then go straight to their bank." },
  { icon: "%", title: "One flat fee", tag: "#NoHiddenFees", plat: ["TikTok", "Instagram"], fill: 20, back: "Businesses see the fee before they pay. The rest of the budget goes to creators." },
];

export function FactsDeck({ facts }) {
  const deck = useRef(null);
  const [active, setActive] = useState(0);
  const cards = facts.map(([value, label], i) => ({ value, label, ...EXTRA[i % EXTRA.length], face: FACES[(i + 1) % FACES.length] }));
  const cur = cards[active] || cards[0];
  const vars = (c, i) => ({ "--a": c.face[0], "--b": c.face[1], "--c": c.face[2], "--delay": `${-i * 1.4}s` });

  return (
    <div className="mk-fd">
      <Deck3D
        ref={deck}
        className="mk-fd-stage"
        axis="x"
        aspect={9 / 16}
        fill={0.46}
        fillSmall={0.5}
        maxW={280}
        autoplay={3600}
        wheel={false}
        items={cards}
        onActive={setActive}
        label="Key facts. Drag or use the arrow keys to turn the cards."
        renderFront={(c, i) => (
          <div className="au-shop mk-fd-card" style={vars(c, i)}>
            <span className="dk-art" />
            <span className="dk-sheen" />
            <span className="au-awning" />
            <span className="mk-fd-top">
              <span className="mk-fd-icon">{c.icon}</span>
              <PlatformMark platforms={c.plat} className="mk-fd-plat" stack />
            </span>
            <span className="mk-fd-mid">
              <small>Createarn</small>
              <b>{c.title}</b>
              <span className="mk-fd-tag">{c.tag}</span>
            </span>
            <span className="mk-fd-foot">
              <span className="dk-big">{c.value}</span>
              <small className="dk-cap">{c.label}</small>
              <span className="mk-fd-bar">
                <i style={{ width: `${c.fill}%` }} />
              </span>
            </span>
          </div>
        )}
        renderBack={(c, i) => (
          <div className="au-shop mk-fd-card" style={vars(c, i)}>
            <span className="dk-blur" />
            <span className="au-awning" />
            <span className="mk-fd-back">
              <b>{c.title}</b>
              <small>{c.back}</small>
            </span>
          </div>
        )}
      />
      <div className="mk-fd-bar-row">
        <p aria-live="polite">
          <b>{cur.value}</b> {cur.label}
        </p>
        <div className="mk-fd-btns">
          <button type="button" onClick={() => deck.current?.prev()} aria-label="Previous fact">
            ←
          </button>
          <button type="button" onClick={() => deck.current?.next()} aria-label="Next fact">
            →
          </button>
        </div>
      </div>
    </div>
  );
}
