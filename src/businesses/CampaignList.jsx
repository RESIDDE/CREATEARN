import { useRef, useState } from "react";
import { Deck3D } from "../components/Deck3D";
import { PlatformMark } from "../components/SocialIcons";
import { SHOP_EXAMPLES, ShopBack, ShopFront } from "../components/ShopCards";
import { CreatorHead } from "../creators/GigBoard";
import { bizWallet } from "../lib/payouts";
import { compact, naira } from "../lib/format";
import { campaignPlatforms } from "../lib/social";
import { useMe, useStore } from "../context/StoreContext";
import { CategoryPicker } from "../components/CategoryPicker";
import { categoryLabel } from "../lib/categories";
import { Tabs, usePages } from "../admin/parts";
import { CampaignBack, CampaignFront, campaignView, statusOf } from "./CampaignCard";
import "../creators/dash.css";
import "./biz.css";

// [key, label, test]
const TABS = [
  ["live", "Live", (v) => v.c.status === "active" || v.c.status === "paused"],
  ["draft", "Not funded", (v) => v.c.status === "draft"],
  ["past", "Past", (v) => v.c.status === "finished"],
];

/** What a campaign's row says about it. */
function about({ c, m, views, creators }) {
  const results = `${compact(views)} verified views · ${creators} creator${creators === 1 ? "" : "s"}`;
  if (c.status === "draft") return "Not funded yet – creators can't see it until you fund it.";
  if (c.status !== "finished") return `${naira(m.left)} left · ${results}`;
  const back = (c.refunded || 0) + (c.refundedFee || 0);
  if (!creators && back > 0) return `No videos · ${naira(back)} back in your wallet`;
  return [`${naira(m.spent)} spent`, results, back > 0 && `${naira(back)} back in your wallet`].filter(Boolean).join(" · ");
}

/**
 * The business home: its campaigns as a deck of shop-front cards (like the creator gigs screen),
 * the wallet and the front campaign beside it, totals and a list below.
 */
export function CampaignList({ go }) {
  const { db, setBusinessCategory } = useStore();
  const me = useMe();
  const [catOpen, setCatOpen] = useState(false);
  const deck = useRef(null);
  const [active, setActive] = useState(0);
  const w = bizWallet(db.session.id, db);
  const views = db.campaigns
    .filter((c) => c.businessId === db.session.id)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((c, i) => campaignView(db, c, i));
  const open = (v) => go("campaign", { id: v.c.id });
  const waiting = views.filter((v) => v.waiting > 0);
  const waitingVideos = waiting.reduce((a, v) => a + v.waiting, 0);
  const live = views.filter((v) => v.c.status === "active").length;

  const [picked, setTab] = useState(null);
  const count = (test) => views.filter(test).length;
  const tab = picked || TABS.find(([, , test]) => count(test))?.[0] || "live";
  const [page, pager] = usePages(views.filter(TABS.find(([k]) => k === tab)[2]), 6, tab);

  // The deck needs a few cards to fold nicely; repeat short lists. With no campaigns, show examples.
  // Past campaigns only take the stage when there's nothing else.
  const current = views.filter((v) => v.c.status !== "finished");
  const deckViews = current.length ? current : views;
  const cards = [...deckViews];
  while (cards.length && cards.length < 5) cards.push(...deckViews.slice(0, 5 - cards.length));
  const cur = cards[active] || cards[0];

  return (
    <div className="cd">
      <section className="cd-hero">
        <div className="cd-side">
          <CreatorHead label={`Campaigns · ${live} live`} title={views.length ? "Your campaigns" : `Welcome, ${me?.name}`} className="soft">
            {views.length
              ? "Every campaign is a shop front on Createarn. Fund one from your wallet and creators start posting."
              : "Write a brief, fund it from your wallet, and Nigerian creators start posting about your business."}
          </CreatorHead>

          {waitingVideos > 0 && (
            <button className="cd-opt" onClick={() => open(waiting[0])}>
              <span className="cd-opt-logo bz-naira" aria-hidden="true">
                {waitingVideos}
              </span>
              <span className="cd-opt-text">
                <span className="cd-opt-label">
                  <b>{waitingVideos === 1 ? "A video needs" : "Videos need"} your approval</b>
                </span>
                <span className="cd-opt-desc">
                  {waiting.length === 1 ? `For “${waiting[0].c.title}”.` : `Across ${waiting.length} campaigns.`} Creators are paid only after you approve.
                </span>
              </span>
              <span className="cd-opt-go" aria-hidden="true">
                →
              </span>
            </button>
          )}

          <button className="cd-opt bz-wallet-opt" onClick={() => go("wallet")}>
            <span className="cd-opt-logo bz-naira" aria-hidden="true">
              ₦
            </span>
            <span className="cd-opt-text">
              <span className="cd-opt-label">
                <b>{naira(w.balance)}</b> <small>(in your wallet)</small>
              </span>
              <span className="cd-opt-desc">
                {w.balance > 0 ? "Ready to move into any campaign." : "Fund your wallet once, then top up campaigns in a tap."}
              </span>
            </span>
            <span className="cd-opt-go" aria-hidden="true">
              →
            </span>
          </button>

          <div className={"bz-cat" + (catOpen || !me?.category ? " open" : "")}>
            <button type="button" className="cd-opt bz-cat-opt" onClick={() => setCatOpen((o) => !o)} aria-expanded={catOpen || !me?.category}>
              <span className="cd-opt-logo bz-naira" aria-hidden="true">
                ◇
              </span>
              <span className="cd-opt-text">
                <span className="cd-opt-label">
                  <b>{me?.category ? categoryLabel(me.category) : "Pick your category"}</b> <small>(business category)</small>
                </span>
                <span className="cd-opt-desc">Creators filter gigs by category. New campaigns use this one.</span>
              </span>
              <span className="cd-opt-go" aria-hidden="true">
                {catOpen ? "×" : "✎"}
              </span>
            </button>
            {(catOpen || !me?.category) && (
              <CategoryPicker
                value={me?.category}
                onChange={(v) => {
                  setBusinessCategory(v);
                  setCatOpen(false);
                }}
                className="dark"
              />
            )}
          </div>

          {cur ? (
            <div className="cd-focus" aria-live="polite">
              <span className="cd-focus-cap">In the spotlight</span>
              <div className="cd-focus-card">
                <div className="cd-focus-row">
                  <span className="cd-opt-logo">
                    <PlatformMark platforms={campaignPlatforms(cur.c)} named={false} size={18} />
                  </span>
                  <span className="cd-opt-text">
                    <span className="cd-opt-label">
                      <b>{cur.c.title}</b> <small>({statusOf(cur.c)})</small>
                    </span>
                    <span className="cd-opt-desc">
                      {cur.c.hashtag} · {compact(cur.views)} verified views
                    </span>
                  </span>
                </div>
                <div className="cd-pool">
                  <div className="cd-bar thin">
                    <i style={{ width: `${100 - cur.m.usedPct}%` }} />
                  </div>
                  <span className="cd-opt-desc">
                    {cur.c.funded ? `${naira(cur.m.left)} left of ${naira(cur.m.pool)} budget · ${cur.creators} creators` : "Not funded yet – creators can't see it."}
                  </span>
                </div>
                <div className="cd-btns">
                  <button className="cd-btn sm" onClick={() => open(cur)}>
                    Open campaign
                  </button>
                  <button className="cd-btn sm ghost" onClick={() => deck.current?.next()}>
                    Next
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="cd-btns">
              <button className="cd-btn" onClick={() => go("new-campaign")}>
                Create your first campaign
              </button>
            </div>
          )}
        </div>

        <div className="cd-stage-wrap">
          {cards.length ? (
            <Deck3D
              ref={deck}
              className="cd-stage bz-stage"
              axis="y"
              fill={0.46}
              axisSmall="x"
              fillSmall={0.58}
              maxW={440}
              autoplay={4200}
              items={cards}
              onActive={setActive}
              onSelect={(i) => open(cards[i])}
              label="Your campaigns. Scroll, drag or use the arrow keys; press Enter or click the front card to open it."
              renderFront={(v, i) => <CampaignFront v={v} i={i} />}
              renderBack={(v, i) => <CampaignBack v={v} i={i} />}
            />
          ) : (
            <Deck3D
              className="cd-stage bz-stage"
              axis="y"
              fill={0.46}
              axisSmall="x"
              fillSmall={0.58}
              maxW={440}
              autoplay={3200}
              items={SHOP_EXAMPLES}
              label="Example campaigns from other businesses."
              renderFront={ShopFront}
              renderBack={ShopBack}
            />
          )}
          <p className="cd-hint cd-mono" aria-hidden="true">
            <span className="cd-wide">{cards.length ? "Scroll or drag · click a card to open it" : "Example campaigns from other businesses"}</span>
            <span className="cd-small">{cards.length ? "Swipe · tap a card to open it" : "Example campaigns"}</span>
          </p>
        </div>
      </section>

      <section className="cd-below bz-below">

        {views.length > 0 && (
          <>
            <div className="bz-list-head">
              <h2 className="cd-h2">All campaigns</h2>
              <button className="cd-btn sm" onClick={() => go("new-campaign")}>
                New campaign
              </button>
            </div>
            <Tabs tabs={TABS.map(([k, l, test]) => [k, l, count(test)])} value={tab} onChange={setTab} label="Which campaigns" />
            {!page.length && <p className="cd-dim">{tab === "past" ? "Campaigns that have used up their budget or been closed are kept here." : tab === "draft" ? "Campaigns you've saved but not funded show up here." : "No live campaigns right now."}</p>}
            <ul className="cd-list">
              {page.map((v) => {
                const on = cur?.c.id === v.c.id;
                return (
                  <li key={v.c.id}>
                    <button className={"cd-opt" + (on ? " on" : "")} onClick={() => open(v)}>
                      <span className="cd-opt-logo">
                        <PlatformMark platforms={campaignPlatforms(v.c)} named={false} size={24} />
                      </span>
                      <span className="cd-opt-text">
                        <span className="cd-opt-label">
                          <b>{v.c.title}</b> <small>({statusOf(v.c)})</small>
                        </span>
                        <span className="cd-opt-desc">
                          {about(v)}
                          {v.waiting > 0 && <span className="bz-waiting"> · {v.waiting} to approve</span>}
                        </span>
                      </span>
                      <span className="cd-opt-radio" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
            {pager}
          </>
        )}
      </section>
    </div>
  );
}
CampaignList.bleed = true;
