import { useRef, useState } from "react";
import { compact, naira } from "../../lib/format";
import { Deck3D } from "../../components/Deck3D";
import { SHOP_EXAMPLES, ShopBack, ShopFront } from "../../components/ShopCards";

/** Example business campaigns as a 3D deck of shop-front cards, for the marketing pages' detail cards. */
export function ShopCarousel() {
  const deck = useRef(null);
  const [active, setActive] = useState(0);
  const cur = SHOP_EXAMPLES[active] || SHOP_EXAMPLES[0];
  return (
    <div className="mk-wc">
      <Deck3D
        ref={deck}
        className="mk-wc-stage"
        label="Example campaigns. Use the up and down arrow keys to flip through."
        items={SHOP_EXAMPLES}
        fill={0.42}
        axisSmall="x"
        fillSmall={0.66}
        maxW={336}
        onActive={setActive}
        renderFront={ShopFront}
        renderBack={ShopBack}
      />
      <div className="mk-wc-bar">
        <p aria-live="polite">
          <b>{cur.name}</b> · {compact(cur.views)} verified views for {naira(cur.spent)}
        </p>
        <div className="mk-wc-btns">
          <button type="button" onClick={() => deck.current?.prev()} aria-label="Previous campaign">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 15l6-6 6 6" />
            </svg>
          </button>
          <button type="button" onClick={() => deck.current?.next()} aria-label="Next campaign">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
