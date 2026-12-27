import { Panel } from "../motion/Panel";
import { Shape } from "../motion/Shape";
import { BlockTitle } from "../motion/Type";
import { CtaPanel, FeaturePanel, Framed, HeroPanel, IntroPanel, LivePanel, RollPanel } from "../parts";
import { OneEPanel } from "../PlayPanels";
import { FeedDeck } from "../motion/FeedDeck";
import { StatCard } from "../../creators/StatCard";
import { naira } from "../../lib/format";
import { WalletCarousel } from "../motion/WalletCarousel";
import { Actions } from "./Home";
import { C, COUNT_DAYS, CREATOR_POINTS, DEFAULT_CAP, RULES } from "../content";

const FLOW = [
  ["Earn", `Once the business approves your video, a score of ${RULES.passScore}+ is paid straight away from the campaign pool.`],
  ["Count", `We count your views for ${COUNT_DAYS} days, so you're paid for the whole week, not just day one.`],
  ["Withdraw", "Then send the money to your Nigerian bank account in one tap."],
];

export function ForCreators() {
  return (
    <>
      <HeroPanel
        bg={C.violet}
        seed={11}
        lines={[
          ["For", "1.6em"],
          ["creators.", 0],
        ]}
        caption={["Post on your own account,", "get paid per real view,", "withdraw to any bank"]}
      />
      <IntroPanel title="Gigs open right now" sub="Pick one, film it, post as yourself." w="40vw" bg="#0b0b0d" fg="#f4f3f0" className="dark">
        <FeedDeck kind="gigs" />
      </IntroPanel>
      <OneEPanel
        kicker="Why creators join"
        text={"Create and earn share one\u00a0e. On Createarn, what you make is what you earn from."}
        points={CREATOR_POINTS}
      />
      <LivePanel
        kicker="Your feed, your money"
        lines={["Post it.", "Get paid."]}
        text="The business approves your video, we check the views, and real ones turn into naira in your wallet. You keep 100% of the rate."
        side={
          <>
            <StatCard
              tone="violet"
              title="Your earnings"
              stats={[
                { label: "Ready to withdraw", value: naira(18450), note: "to any Nigerian bank" },
                { label: "Being counted", value: naira(6200), note: `paid after ${COUNT_DAYS} days` },
              ]}
              pct={75}
              ringLabel="ready"
              label="Example creator earnings"
            />
            <div className="cd-pc mint mk-live-pc">
              <span className="cd-pc-badge">Latest video · 92/100</span>
              <ul className="kit-rules">
                <li>Real engagement: 7.4% liked, commented or shared</li>
                <li>85% of viewers in Nigeria</li>
                <li>Watched to the end by most viewers</li>
              </ul>
            </div>
          </>
        }
        deck={<FeedDeck kind="posts" fill={0.5} fillSmall={0.5} maxW={300} />}
      />
      <FeaturePanel
        label="Your wallet"
        lines={["Your", "wallet"]}
        caption={["See what's being counted,", "what's ready", "and what you've earned"]}
        icon="phone"
        tilt={4}
        color={C.pink}
        shapes={[
          { kind: "triangle", color: C.pink, size: "36vh", x: "68%", y: "-6vh", speed: 0.12, rotate: 180, main: true },
          { kind: "triangle", color: C.sky, size: "28vh", x: "8%", y: "58vh", speed: -0.1, rotate: -24, delay: 80 },
          { kind: "circle", color: C.amber, size: "3vh", x: "30%", y: "16vh", speed: 0.24, delay: 200 },
        ]}
        detail={{
          media: (
            <Framed tilt={2}>
              <WalletCarousel />
            </Framed>
          ),
          text: `Watch what each video earns while we count its views. After ${COUNT_DAYS} days you're paid for the real ones, and you can withdraw to your bank straight away.`,
          actions: () => <Actions page="creator-login" color={C.cream} label="Get started" />,
        }}
      />
      <RollPanel text="Keep posting" />
      <Panel w="104vw" bg={C.paper} fg={C.ink} className="mk-flow" label="How your money moves">
        <Shape kind="circle" color={C.violet} size="30vh" x="80%" y="-8vh" speed={0.12} moon={["-12%", "92%"]} />
        <Shape kind="square" color={C.amber} size="12vh" x="4%" y="80vh" speed={-0.1} rotate={18} />
        <div className="mk-pad">
          <BlockTitle lines={["How your", "money moves"]} align="left" size="clamp(40px, 8.4vh, 100px)" />
          <ol className="mk-flow-row">
            {FLOW.map(([t, d], i) => (
              <li className="mk-up" style={{ "--d": i + 2 }} key={t}>
                <span className="mk-flow-dot" style={{ "--c": [C.green, C.amber, C.violet][i] }} aria-hidden="true" />
                <b>{t}</b>
                <p>{d}</p>
              </li>
            ))}
          </ol>
          <p className="mk-note mk-up" style={{ "--d": 6 }}>
            On most gigs, each creator can earn up to {DEFAULT_CAP}% of the pool, so more people get paid. Some gigs have no limit.
          </p>
        </div>
      </Panel>
      <CtaPanel lines={["Start", "earning"]} demo="creator" text="Log in or sign up, connect TikTok and pick your first gig." />
    </>
  );
}
