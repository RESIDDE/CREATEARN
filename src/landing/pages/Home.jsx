import { useNavigate } from "../motion/Transition";
import { WalletCarousel } from "../motion/WalletCarousel";
import { ShopCarousel } from "../motion/ShopCarousel";
import { GigsPanel } from "../GigsPanel";
import { useMedia } from "../motion/useMedia";
import { FactsDeck } from "../motion/FactsDeck";
import {
  ANCHORS,
  CtaPanel,
  FeaturePanel,
  Framed,
  HeroPanel,
  IntroPanel,
  MoneyPreview,
  RollPanel,
  StepsPreview,
} from "../parts";
import { C, FACTS } from "../content";

/** Buttons at the bottom of a detail card: read the full page, and optionally sign up. */
export function Actions({ page, color, signup, signupLabel, label = "Read more" }) {
  const navigate = useNavigate();
  return (
    <>
      <button className="mk-btn ink" onClick={(e) => navigate(page, e, color)}>
        {label}
      </button>
      {signup && (
        <button className="mk-btn line" onClick={(e) => navigate(signup, e, C.cream)}>
          {signupLabel}
        </button>
      )}
    </>
  );
}

/** Write-ups the folded hero title waves through: the deal, the business side, the creator side, the promise. */
const HERO_SETS = [
  ["Brands", "Creators", "Videos", "Views", "Verified", "Paid"],
  ["Fund", "Launch", "Approve", "Track", "Reach", "Grow"],
  ["Pick", "Film", "Post", "Earn", "Cash out", "Repeat"],
  ["Real", "People", "Real", "Videos", "Real", "Views"],
];

/**
 * The opening screen with the live gigs next to it. Wide screens: the gigs are the next screen along.
 * Phones: one screen you scroll down, with the gigs under the red.
 */
function Opening() {
  const phone = useMedia("(max-width: 820px)");
  const hero = (
      <HeroPanel
        bg={C.red}
        anchors={ANCHORS.corner}
        icons
        layered={{
          sets: HERO_SETS,
          label: "Businesses fund videos, creators post them and get paid for every verified view.",
        }}
        caption={["Creator marketing", "for any Nigerian business,", "paid per verified view"]}
      />
  );
  if (phone)
    return (
      <div className="mk-panel mk-open" data-tone="light" data-scroll-y>
        {hero}
        <GigsPanel />
      </div>
    );
  return (
    <>
      {hero}
      <GigsPanel />
      <i className="mk-melt" data-melt aria-hidden="true" />
    </>
  );
}

export function Home() {
  return (
    <>
      <Opening />

      <IntroPanel
        title="Two sides, one deal"
        sub="Businesses fund. Creators post. We check."
        w="40vw"
        bg="#0b0b0d"
        fg="#f4f3f0"
        className="dark"
      >
        <FactsDeck facts={FACTS} />
      </IntroPanel>

      <FeaturePanel
        label="For businesses"
        lines={["For", "businesses"]}
        caption={["Launch a campaign,", "set your rate and pay", "only for real views"]}
        icon="shop"
        tilt={-3}
        color={C.amber}
        shapes={[
          { kind: "circle", color: C.amber, size: "34vh", x: "10%", y: "9vh", speed: 0.12, main: true, moon: ["104%", "8%"] },
          { kind: "circle", color: C.violet, size: "56vh", x: "74%", y: "-22vh", speed: -0.08, delay: 80 },
          { kind: "circle", color: C.red, size: "20vh", x: "20%", y: "78vh", speed: 0.06, delay: 160 },
          { kind: "circle", color: C.ink, size: "2.6vh", x: "60%", y: "86vh", speed: 0.2, delay: 240 },
          { kind: "circle", color: C.amber, size: "1.8vh", x: "86%", y: "70vh", speed: 0.26, delay: 300 },
        ]}
        detail={{
          media: (
            <Framed>
              <ShopCarousel />
            </Framed>
          ),
          text: "Write a short brief, set your budget and fund the campaign with Paystack. Creators film your products, shop or service and post on their own accounts.",
          points: ["Only views that pass our checks are paid", "Pause any time, leftover money stays yours", "Every creator and video on one dashboard"],
          actions: () => <Actions page="for-businesses" color={C.amber} signup="business-signup" signupLabel="Create an account" />,
        }}
      />

      <FeaturePanel
        label="For creators"
        lines={["For", "creators"]}
        caption={["Post on your own account,", "pick gigs from real brands", "and withdraw to your bank"]}
        icon="phone"
        tilt={4}
        color={C.pink}
        shapes={[
          { kind: "triangle", color: C.pink, size: "36vh", x: "66%", y: "-8vh", speed: 0.12, rotate: 180, main: true },
          { kind: "triangle", color: C.sky, size: "30vh", x: "8%", y: "56vh", speed: -0.1, rotate: -24, delay: 80 },
          { kind: "triangle", color: C.brown, size: "14vh", x: "84%", y: "72vh", speed: 0.08, rotate: 30, delay: 160 },
          { kind: "circle", color: C.green, size: "3vh", x: "28%", y: "16vh", speed: 0.24, delay: 220 },
          { kind: "circle", color: C.ink, size: "1.8vh", x: "56%", y: "88vh", speed: 0.3, delay: 280 },
        ]}
        detail={{
          media: (
            <Framed tilt={2}>
              <WalletCarousel />
            </Framed>
          ),
          text: "Browse live campaigns from Nigerian businesses, film it your way and submit the post. Once the business approves it, we check the views and your earnings go to your wallet.",
          points: ["No need to share your login", "See exactly why a video scored what it did", "Withdraw to any Nigerian bank"],
          actions: () => <Actions page="for-creators" color={C.violet} signup="creator-signup" signupLabel="Join as a creator" />,
        }}
      />

      <RollPanel text="Keep rolling" />

      <FeaturePanel
        label="How it works"
        lines={["How it", "works"]}
        caption={["From brief to bank", "in four steps,", "with every view checked"]}
        icon="shield"
        tilt={-2}
        color={C.sky}
        shapes={[
          { kind: "diamond", color: C.sky, size: "32vh", x: "12%", y: "8vh", speed: 0.12, main: true },
          { kind: "square", color: C.violet, size: "18vh", x: "78%", y: "10vh", speed: -0.1, rotate: 16, delay: 80 },
          { kind: "circle", color: C.amber, size: "42vh", x: "70%", y: "64vh", speed: 0.06, delay: 160 },
          { kind: "square", color: C.red, size: "3vh", x: "36%", y: "84vh", speed: 0.22, rotate: 30, delay: 240 },
        ]}
        detail={{
          media: (
            <Framed>
              <StepsPreview />
            </Framed>
          ),
          text: "Every video is scored on engagement, audience country, watch time and view spikes before any money moves. Fake views never reach a payout.",
          actions: () => <Actions page="how-it-works" color={C.sky} />,
        }}
      />

      <FeaturePanel
        label="Pricing and FAQ"
        lines={["Pricing", "& FAQ"]}
        caption={["Pay for real views,", "nothing hidden,", "answers to the rest"]}
        icon="naira"
        tilt={3}
        color={C.green}
        shapes={[
          { kind: "circle", color: C.green, size: "30vh", x: "70%", y: "12vh", speed: 0.12, main: true, moon: ["-12%", "90%"] },
          { kind: "blob", color: C.pink, size: "40vh", x: "4%", y: "-14vh", speed: -0.08, delay: 80 },
          { kind: "triangle", color: C.amber, size: "18vh", x: "24%", y: "74vh", speed: 0.1, rotate: 12, delay: 160 },
          { kind: "circle", color: C.ink, size: "2.2vh", x: "90%", y: "84vh", speed: 0.26, delay: 240 },
        ]}
        detail={{
          media: (
            <Framed tilt={-2}>
              <MoneyPreview />
            </Framed>
          ),
          text: "Your budget is paid out per verified view, with a cap so many creators share it. Views past each creator's cap still count for you, free.",
          actions: () => <Actions page="pricing" color={C.pink} />,
        }}
      />

      <CtaPanel />
    </>
  );
}
