import { ANCHORS, CampaignPreview, CtaPanel, FeaturePanel, Framed, HeroPanel, IntroPanel, MoneyPreview, ScorePanel, WalletPreview } from "../parts";
import { Actions } from "./Home";
import { C, STEPS } from "../content";

// One feature panel per step; the detail card shows the matching screen from the demo.
const LOOK = [
  { icon: "shop", color: C.amber, kind: "circle", media: <MoneyPreview />, page: "for-businesses", pageColor: C.amber, lines: ["Fund a", "campaign"] },
  { icon: "phone", color: C.pink, kind: "triangle", media: <CampaignPreview />, page: "for-creators", pageColor: C.violet, lines: ["Creators", "post videos"] },
  { icon: "shield", color: C.violet, kind: "diamond", media: <CampaignPreview />, page: "pricing", pageColor: C.pink, lines: ["Every view", "gets checked"] },
  { icon: "naira", color: C.green, kind: "circle", media: <WalletPreview />, page: "for-creators", pageColor: C.violet, lines: ["Creators", "get paid"] },
];
const SIDE = [C.violet, C.sky, C.amber, C.red];

export function HowItWorks() {
  return (
    <>
      <HeroPanel
        bg={C.sky}
        fg={C.ink}
        ball={C.paper}
        anchors={ANCHORS.right}
        seed={5}
        lines={[
          ["How it", "1.2em"],
          ["works.", 0],
        ]}
        caption={["Four steps", "from brief", "to bank"]}
      />
      <IntroPanel title="Four steps" sub="From a brief to a bank transfer." />
      {STEPS.map(([title, text], i) => {
        const look = LOOK[i];
        const flip = i % 2 === 1;
        return (
          <FeaturePanel
            key={title}
            label={`Step ${i + 1}: ${title}`}
            lines={look.lines}
            caption={[`Step 0${i + 1}`, title]}
            icon={look.icon}
            tilt={flip ? 4 : -3}
            color={look.color}
            w="90vw"
            shapes={[
              {
                kind: look.kind,
                color: look.color,
                size: "34vh",
                x: flip ? "66%" : "8%",
                y: flip ? "56vh" : "6vh",
                speed: 0.12,
                rotate: look.kind === "triangle" ? 180 : 0,
                main: true,
              },
              { kind: "circle", color: SIDE[i], size: "22vh", x: flip ? "10%" : "78%", y: flip ? "-6vh" : "70vh", speed: -0.08, delay: 100 },
              { kind: "square", color: C.ink, size: "2.4vh", x: "52%", y: flip ? "10vh" : "88vh", speed: 0.24, rotate: 20, delay: 200 },
            ]}
            detail={{
              media: <Framed tilt={flip ? 2 : -2}>{look.media}</Framed>,
              text,
              actions: () => <Actions page={look.page} color={look.pageColor} />,
            }}
          />
        );
      })}
      <ScorePanel />
      <CtaPanel />
    </>
  );
}
