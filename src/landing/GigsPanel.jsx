import { useRef, useState } from "react";
import { useStore } from "../context/StoreContext";
import { Deck3D } from "../components/Deck3D";
import { GigFront } from "../creators/GigBoard";
import { compact, naira, rateBoth } from "../lib/format";
import { statesText } from "../lib/nigeria";
import { followersText } from "../lib/joining";
import { isOpenGig } from "../lib/payouts";
import { wantGig } from "../lib/wantedGig";
import { useGigs } from "./motion/FeedDeck";
import { useNavigate } from "./motion/Transition";
import { Panel } from "./motion/Panel";
import { C } from "./content";
import "./gigs-panel.css";

/**
 * Live gigs on the landing page, as the same turning deck creators see after logging in.
 * Tapping one goes to creator sign-up, and that gig opens once they're in.
 */
export function GigsPanel() {
  const { db } = useStore();
  const navigate = useNavigate();
  const deck = useRef(null);
  const [active, setActive] = useState(0);
  const gigs = useGigs(db);
  if (!gigs.length) return null;
  const open = db.campaigns.filter((c) => isOpenGig(c, db)).length;
  // The deck folds best with a few cards, so short lists repeat.
  const cards = [...gigs];
  while (cards.length < 5) cards.push(...gigs.slice(0, 5 - cards.length));
  const cur = cards[active] || cards[0];

  const join = (gig, e) => {
    wantGig(gig?.c.id);
    navigate("creator-login", e, C.ink);
  };

  return (
    <Panel bg="#0b0b0d" fg="#f4f3f0" tone="light" className="mk-gigs" label="Gigs you can earn from today">
      <div className="mk-gigs-in">
        <div className="mk-gigs-copy">
          <span className="mk-gigs-live">
            <i aria-hidden="true" /> {open} {open === 1 ? "gig" : "gigs"} open now
          </span>
          <h2>Gigs you can earn from today</h2>
          <p className="mk-gigs-sub">Pick a gig, post a video on your own TikTok, and get paid for every real view. Instagram and X are coming soon.</p>
        </div>
        <div className="mk-gigs-deck" data-own-swipe>
          <Deck3D
            ref={deck}
            className="mk-gigs-stage"
            axis="x"
            aspect={9 / 16}
            fill={0.34}
            fillSmall={0.43}
            maxW={300}
            autoplay={3600}
            wheel={false}
            items={cards}
            onActive={setActive}
            onSelect={(i) => join(cards[i])}
            label="Open gigs. Swipe or use the arrow keys to turn the cards; press Enter or tap the front card to log in and take it."
            renderFront={(g, i) => <GigFront g={g} i={i} />}
            renderBack={(g, i) => (
              <div className="cd-gig" style={{ "--a": g.face[0], "--b": g.face[1], "--c": g.face[2], "--delay": `${-i * 1.4}s` }}>
                <span className="dk-blur" />
                <span className="au-post-back dk-mono">
                  <b>{g.c.title}</b>
                  <small>{naira(g.m.left)} left to earn</small>
                </span>
              </div>
            )}
          />
        </div>
        <div className="mk-gigs-cur">
          <div className="mk-gigs-now">
            <div>
              <b>{cur.c.title}</b>
              <small>
                {cur.b?.name} · {rateBoth(cur.c.rate)} per 1,000 views · ₦{compact(cur.m.left)} left
                {cur.c.states?.length ? ` · For creators in ${statesText(cur.c)}` : ""}
                {cur.c.minFollowers > 0 ? ` · ${followersText(cur.c)}` : ""}
              </small>
            </div>
            <div className="mk-gigs-turn">
              <button type="button" onClick={() => deck.current?.prev()} aria-label="Previous gig">
                ←
              </button>
              <button type="button" onClick={() => deck.current?.next()} aria-label="Next gig">
                →
              </button>
            </div>
          </div>
          <div className="mk-gigs-btns">
            <button type="button" className="mk-btn mk-gigs-take" onClick={(e) => join(cur, e)}>
              Take this gig
            </button>
            <button type="button" className="mk-btn mk-gigs-all" onClick={(e) => join(null, e)}>
              See all gigs
            </button>
          </div>
        </div>
      </div>
    </Panel>
  );
}
