import { CtaPanel, FeaturePanel, Framed, HeroPanel, IntroPanel, LivePanel, MoneyPanel, MoneyPreview, PastelPanel, ANCHORS } from "../parts";
import { FeedDeck } from "../motion/FeedDeck";
import { StatCard } from "../../creators/StatCard";
import "../../businesses/biz.css";
import { Actions } from "./Home";
import { ShopCarousel } from "../motion/ShopCarousel";
import { BUSINESS_POINTS, C, MIN_FUNDING } from "../content";
import { naira } from "../../lib/format";

export function ForBusinesses() {
  return (
    <>
      <HeroPanel
        bg={C.amber}
        fg={C.ink}
        ball={C.paper}
        anchors={ANCHORS.right}
        seed={3}
        lines={[
          ["For", "1.6em"],
          ["businesses.", 0],
        ]}
        caption={["Turn what you sell", "into videos people", "actually watch"]}
      />
      <IntroPanel title="Real creators, real feeds" sub="Videos made for businesses like yours." w="40vw" bg="#0b0b0d" fg="#f4f3f0" className="dark">
        <FeedDeck kind="posts" />
      </IntroPanel>
      <PastelPanel kicker="What you get" title={["Your brand,", "their audience"]} points={BUSINESS_POINTS} />
      <LivePanel
        kicker="Your dashboard"
        lines={["Watch it", "work, live"]}
        text="Every campaign is a shop front. See the pool, every creator and every view, and what was flagged as fake."
        side={
          <>
            <StatCard
              title="Campaign pool"
              stats={[
                { label: "Left for creators", value: naira(52400), note: "about 524K more views" },
                { label: "Paid to creators", value: naira(27600), note: "of ₦80,000 pool" },
              ]}
              pct={66}
              ringLabel="pool left"
              label="Example campaign pool"
            />
            <div className="cd-pc lilac mk-live-pc">
              <span className="cd-pc-badge">Every view checked</span>
              <div className="bz-split">
                <div className="bz-split-bar" aria-hidden="true">
                  <span className="ok" style={{ flexGrow: 276 }} />
                  <span className="wait" style={{ flexGrow: 18 }} />
                  <span className="bad" style={{ flexGrow: 41 }} />
                </div>
                <ul>
                  <li>
                    <i className="ok" aria-hidden="true" />
                    <b>276K</b> verified <small>· paid for</small>
                  </li>
                  <li>
                    <i className="wait" aria-hidden="true" />
                    <b>18K</b> being checked <small>· not paid yet</small>
                  </li>
                  <li>
                    <i className="bad" aria-hidden="true" />
                    <b>41K</b> flagged <small>· never paid</small>
                  </li>
                </ul>
              </div>
            </div>
          </>
        }
        deck={<FeedDeck kind="shops" fill={0.5} fillSmall={0.62} maxW={420} />}
      />
      <FeaturePanel
        label="Your dashboard"
        lines={["Every view,", "one dashboard"]}
        caption={["Creators, videos,", "scores and spend,", "updated live"]}
        icon="shop"
        tilt={-3}
        color={C.amber}
        shapes={[
          { kind: "circle", color: C.amber, size: "36vh", x: "8%", y: "54vh", speed: 0.12, main: true, moon: ["100%", "4%"] },
          { kind: "blob", color: C.violet, size: "44vh", x: "76%", y: "-16vh", speed: -0.08, delay: 80 },
          { kind: "circle", color: C.red, size: "3vh", x: "64%", y: "84vh", speed: 0.22, delay: 200 },
        ]}
        detail={{
          media: (
            <Framed>
              <ShopCarousel />
            </Framed>
          ),
          text: "See which creators joined, what they posted, how each video scored and how much of your pool is left. Approve videos before they earn, and pause or top up whenever you like.",
          actions: () => <Actions page="business-signup" color={C.cream} label="Create an account" />,
        }}
      />
      <MoneyPanel />
      <FeaturePanel
        label="Pricing"
        lines={["What it", "costs"]}
        caption={["Pay for real views", "and nothing else.", "See the numbers"]}
        icon="naira"
        tilt={3}
        color={C.green}
        shapes={[
          { kind: "circle", color: C.green, size: "30vh", x: "72%", y: "10vh", speed: 0.12, main: true },
          { kind: "triangle", color: C.pink, size: "22vh", x: "10%", y: "66vh", speed: -0.1, rotate: 20, delay: 100 },
        ]}
        detail={{
          media: (
            <Framed tilt={-2}>
              <MoneyPreview />
            </Framed>
          ),
          text: "You fund the campaign once, and see our fee before you pay. Your budget is spent only on views that pass our checks, and views past each creator's limit come free.",
          actions: () => <Actions page="pricing" color={C.pink} />,
        }}
      />
      <CtaPanel lines={["Launch your", "first campaign"]} demo="business" text="Create an account, write a brief and fund it with Paystack." />
    </>
  );
}
