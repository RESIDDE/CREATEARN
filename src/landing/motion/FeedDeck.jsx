import { useMemo, useRef, useState } from "react";
import { useShowcase, useStore } from "../../context/StoreContext";
import { Deck3D } from "../../components/Deck3D";
import { FACES } from "../../components/faces";
import { InstagramIcon, TikTokIcon } from "../../components/SocialIcons";
import { SHOP_EXAMPLES, ShopBack, ShopFront } from "../../components/ShopCards";
import { GigFront } from "../../creators/GigBoard";
import { campaignMoney, isOpenGig } from "../../lib/payouts";
import { compact, naira, rateBoth } from "../../lib/format";
import "../../creators/dash.css";
import "../../creators/auth.css";
import "../../components/shop.css";
import "./feed-deck.css";
import { Logo } from "../../components/Logo";

const ICON = { TikTok: TikTokIcon, Instagram: InstagramIcon };
const vars = (face, i) => ({ "--a": face[0], "--b": face[1], "--c": face[2], "--delay": `${-i * 1.3}s` });

/** Verified creator videos from the sample data, as tall TikTok / Reels cards. */
function usePosts(db) {
  return useMemo(() => {
    const list = db.subs
      .filter((s) => s.status === "paid" && s.pay > 0)
      .sort((a, b) => b.stats.views - a.stats.views)
      .slice(0, 10)
      .map((s, i) => {
        const cr = db.creators.find((c) => c.id === s.creatorId);
        const c = db.campaigns.find((x) => x.id === s.campaignId);
        return {
          key: s.id,
          platform: s.platform,
          handle: cr?.accounts?.[s.platform] || cr?.name,
          title: c?.title || "Campaign",
          business: db.businesses.find((b) => b.id === c?.businessId)?.name,
          views: s.stats.views,
          ng: s.stats.ng,
          score: s.check?.score,
          pay: s.pay,
          face: FACES[i % FACES.length],
        };
      });
    while (list.length && list.length < 7) list.push(...list.slice(0, 7 - list.length).map((p) => ({ ...p, key: p.key + "x" + list.length })));
    return list;
  }, [db]);
}

/** Live gigs, exactly as creators see them on their gigs screen. */
export function useGigs(db) {
  return useMemo(
    () =>
      db.campaigns
        .filter((c) => isOpenGig(c, db))
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 9)
        .map((c, i) => ({
          key: c.id,
          c,
          b: db.businesses.find((x) => x.id === c.businessId),
          m: campaignMoney(c, db.subs),
          earned: null,
          face: FACES[i % FACES.length],
        })),
    [db],
  );
}

/**
 * A turning 3D deck for the marketing pages, styled like the app itself.
 *  kind="posts": creators' verified videos (what a business gets)
 *  kind="gigs":  open gigs (what a creator can pick)
 *  kind="shops": business campaigns as shop fronts
 */
export function FeedDeck({ kind = "posts", tone = "dark", fill = 0.46, fillSmall = 0.5, maxW = 280, autoplay = 3200 }) {
  const { db } = useStore();
  const deck = useRef(null);
  const [active, setActive] = useState(0);
  const posts = usePosts(useShowcase()); // example videos, never real accounts
  const gigs = useGigs(db);
  const items = kind === "posts" ? posts : kind === "gigs" ? gigs : SHOP_EXAMPLES.map((s, i) => ({ ...s, key: s.name + i }));
  if (!items.length) return null;
  const cur = items[active] || items[0];
  const shop = kind === "shops";

  const caption =
    kind === "posts" ? (
      <>
        <b>{cur.handle}</b> · {compact(cur.views)} views · earned {naira(cur.pay)}
      </>
    ) : kind === "gigs" ? (
      <>
        <b>{cur.b?.name}</b> · {rateBoth(cur.c.rate)} per 1,000 views
      </>
    ) : (
      <>
        <b>{cur.name}</b> · {compact(cur.views)} verified views for {naira(cur.spent)}
      </>
    );

  return (
    <div className={"mk-fd mk-feed " + tone}>
      <Deck3D
        ref={deck}
        className="mk-fd-stage"
        axis={shop ? "y" : "x"}
        axisSmall="x"
        aspect={shop ? undefined : 9 / 16}
        fill={fill}
        fillSmall={fillSmall}
        maxW={maxW}
        autoplay={autoplay}
        wheel={false}
        items={items}
        onActive={setActive}
        label={`${kind === "posts" ? "Creator videos" : kind === "gigs" ? "Open gigs" : "Business campaigns"}. Drag or use the arrow keys to turn the cards.`}
        renderFront={(it, i) =>
          kind === "posts" ? (
            <PostCard p={it} i={i} />
          ) : kind === "gigs" ? (
            <GigFront g={it} i={i} />
          ) : (
            ShopFront(it, i)
          )
        }
        renderBack={(it, i) =>
          kind === "posts" ? (
            <div className="au-post" style={vars(it.face, i)}>
              <span className="dk-blur" />
              <span className="au-post-back dk-mono">
                <b>Score {it.score ?? "—"}/100</b>
                {it.ng != null && <small>Viewers in Nigeria {it.ng}%</small>}
                <small>{it.business ? `For ${it.business}` : ""}</small>
              </span>
            </div>
          ) : kind === "gigs" ? (
            <div className="cd-gig" style={vars(it.face, i)}>
              <span className="dk-blur" />
              <span className="au-post-back dk-mono">
                <b>{it.c.title}</b>
                <small>{naira(it.m.left)} left in the pool</small>
              </span>
            </div>
          ) : (
            ShopBack(it, i)
          )
        }
      />
      <div className="mk-fd-bar-row">
        <p aria-live="polite">{caption}</p>
        <div className="mk-fd-btns">
          <button type="button" onClick={() => deck.current?.prev()} aria-label="Previous card">
            ←
          </button>
          <button type="button" onClick={() => deck.current?.next()} aria-label="Next card">
            →
          </button>
        </div>
      </div>
    </div>
  );
}

function PostCard({ p, i }) {
  const Icon = ICON[p.platform] || TikTokIcon;
  return (
    <div className="au-post" style={vars(p.face, i)}>
      <span className="dk-art" />
      <span className="dk-sheen" />
      <span className="au-post-top">
        <Icon size={22} />
        <span className="au-post-brand"><Logo size={20} /></span>
      </span>
      <span className="au-play" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d="M9 6.5v11l9-5.5z" />
        </svg>
      </span>
      <span className="au-post-foot">
        <b>{p.handle}</b>
        <small>{p.title}</small>
        <span className="au-post-stats">
          <span>{compact(p.views)} views</span>
          <span className="au-paid">+{naira(p.pay)}</span>
        </span>
      </span>
    </div>
  );
}
