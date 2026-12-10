import { ANCHORS, CtaPanel, FaqPanel, HeroPanel, IntroPanel, MoneyPanel, SharePanel } from "../parts";
import { C, MIN_FUNDING } from "../content";
import { naira } from "../../lib/format";

export function Pricing() {
  return (
    <>
      <HeroPanel
        bg={C.pink}
        fg={C.ink}
        ball={C.ink}
        anchors={ANCHORS.right}
        seed={9}
        lines={[
          ["Pricing", "0.9em"],
          ["& FAQ.", 0],
        ]}
        caption={["Pay for real views,", `from ${naira(MIN_FUNDING)} per campaign,`, "nothing hidden"]}
      />
      <IntroPanel title="Simple pricing" sub="Your budget buys verified views. See how it compares with ads." />
      <MoneyPanel />
      <SharePanel />
      <FaqPanel />
      <CtaPanel />
    </>
  );
}
