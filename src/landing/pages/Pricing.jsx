import { ANCHORS, CtaPanel, FaqPanel, HeroPanel, IntroPanel, MoneyPanel } from "../parts";
import { C, DEFAULT_FEE, MIN_FUNDING } from "../content";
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
        caption={[`${DEFAULT_FEE}% platform fee,`, `from ${naira(MIN_FUNDING)} per campaign,`, "nothing hidden"]}
      />
      <IntroPanel title="Simple pricing" sub="One fee. Everything else goes to creators." />
      <MoneyPanel />
      <FaqPanel />
      <CtaPanel />
    </>
  );
}
