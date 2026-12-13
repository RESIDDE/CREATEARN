// Sections shared between the marketing pages.
import { useCallback, useRef, useState } from "react";
import { useStore } from "../context/StoreContext";
import { MAX_RATE, MIN_RATE, campaignMoney, reachFor, splitBudget, viewsFor, walletFor } from "../lib/payouts";
import { MoneyInput } from "../components/MoneyInput";
import { compact, naira, shortDate, usd } from "../lib/format";
import { SubChip } from "../components/Chips";
import { useNavigate } from "./motion/Transition";
import { Panel } from "./motion/Panel";
import { Blobs } from "./motion/Blobs";
import { BlockTitle, Caps, HeroTitle } from "./motion/Type";
import { Shape } from "./motion/Shape";
import { Sticker } from "./motion/Sticker";
import { DetailCard } from "./motion/DetailCard";
import { KeepRolling } from "./motion/KeepRolling";
import { Scramble } from "./motion/Scramble";
import { HalftoneTitle } from "./motion/HalftoneTitle";
import { LayeredText } from "./motion/LayeredText";
import { C, CHECKS, DEFAULT_CAP, DEFAULT_FEE, EXAMPLE_BUDGET, EXAMPLE_RATE, FAQ, MIN_FUNDING, RULES, STEPS } from "./content";

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

// Anchored circle layouts (x: fraction of width, y and r: fractions of height).
export const ANCHORS = {
  // big circle top-centre, one cut by the right edge, one sitting on the bottom edge
  classic: [
    { x: 0.56, y: 0.16, r: 0.38 },
    { x: 1.0, y: 0.42, r: 0.26 },
    { x: 0.8, y: 0.99, r: 0.1 },
    { x: 0.53, y: 0.72, r: 0.032 },
    { x: 0.85, y: 0.21, r: 0.03 },
    { x: 0.8, y: 0.12, r: 0.02 },
    { x: 0.26, y: 0.9, r: 0.034 },
    { x: 0.63, y: 0.93, r: 0.022 },
  ],
  // keeps the top-left free for dark titles
  right: [
    { x: 0.86, y: 0.7, r: 0.3 },
    { x: 0.98, y: 0.05, r: 0.2 },
    { x: 0.5, y: 1.06, r: 0.12 },
    { x: 0.62, y: 0.16, r: 0.03 },
    { x: 0.92, y: 0.62, r: 0.035 },
    { x: 0.18, y: 0.8, r: 0.026 },
    { x: 0.84, y: 0.07, r: 0.02 },
  ],
  // keeps the whole top-left quarter clear
  corner: [
    { x: 0.84, y: 0.62, r: 0.33 },
    { x: 1.0, y: 0.08, r: 0.2 },
    { x: 0.55, y: 1.04, r: 0.11 },
    { x: 0.66, y: 0.2, r: 0.03 },
    { x: 0.94, y: 0.36, r: 0.025 },
    { x: 0.2, y: 0.9, r: 0.03 },
    { x: 0.7, y: 0.9, r: 0.02 },
  ],
  cta: [
    { x: 0.1, y: 0.98, r: 0.24 },
    { x: 0.94, y: 0.06, r: 0.2 },
    { x: 0.86, y: 0.92, r: 0.06 },
    { x: 0.22, y: 0.16, r: 0.03 },
    { x: 0.7, y: 0.86, r: 0.025 },
  ],
};

/** Opening screen: colour field, soft anchored circles, stacked underlined title, flickering caption. */
export function HeroPanel({ bg, ball = C.ink, fg = "#fff", lines, caption, anchors = ANCHORS.classic, seed = 1, w = "100vw", halftone, layered, icons }) {
  return (
    <Panel w={w} bg={bg} fg={fg} tone={fg === "#fff" ? "light" : "dark"} className="mk-hero" label="Introduction">
      <Blobs color={ball} anchors={anchors} floaters={16} seed={seed} icons={icons} avoid={layered ? ".mk-lt" : halftone ? ".mk-ht" : undefined} />
      {layered ? (
        <LayeredText sets={layered.sets} label={layered.label} caption={caption} />
      ) : halftone ? (
        <HalftoneTitle lines={lines.map(([t]) => t)} caption={caption} ink={halftone.ink ?? fg} warm={halftone.warm} />
      ) : (
      <div className="mk-hero-copy">
        <HeroTitle lines={lines} />
        <Caps lines={caption} className="mk-hero-caps" delay={700} />
      </div>
      )}
    </Panel>
  );
}

/** Narrow white panel with a small two-line header, like a chapter divider. */
export function IntroPanel({ title, sub, w = "30vw", bg = C.paper, fg = C.ink, className = "", children }) {
  return (
    <Panel w={w} bg={bg} fg={fg} tone={bg === C.paper ? "dark" : "light"} className={"mk-intro " + className} label={title}>
      <header className="mk-intro-head">
        <Scramble className="mk-intro-title" text={title} />
        <span className="mk-intro-sub">{sub}</span>
      </header>
      {children && <div className="mk-intro-body">{children}</div>}
    </Panel>
  );
}

/* ------------------------------------------------------------------ */
/* Feature ("project") panels                                          */
/* ------------------------------------------------------------------ */

/**
 * Centred black-block title with a sticker on top and a caption beside it, surrounded by
 * shapes. Clicking the title morphs the main shape into a detail card.
 */
export function FeaturePanel({ lines, caption, icon, tilt, shapes, color, label, detail, w = "100vw" }) {
  const inner = useRef(null);
  const [open, setOpen] = useState(false);
  const getShape = useCallback(() => inner.current?.closest(".mk-panel")?.querySelector("[data-main] > i"), []);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <Panel w={w} bg={C.cream} fg={C.ink} className="mk-feature" label={label}>
        {shapes.map((s, i) => (
          <Shape key={i} {...s} />
        ))}
        <div className="mk-feature-in" ref={inner}>
          <div className="mk-feature-title">
            <Sticker icon={icon} tilt={tilt} />
            <BlockTitle lines={lines} onClick={() => setOpen(true)} />
          </div>
          <Caps dash lines={caption} className="mk-feature-caps" />
        </div>
      </Panel>
      <DetailCard open={open} onClose={close} getShape={getShape} color={color} media={detail.media} label={label}>
        <div className="mk-detail-titles">
          {lines.map((l) => (
            <span key={l}>{l}</span>
          ))}
        </div>
        <p>{detail.text}</p>
        {detail.points && (
          <ul>
            {detail.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        <div className="mk-detail-actions">{detail.actions(close)}</div>
      </DetailCard>
    </>
  );
}

/** "Keep rolling" break between sections. */
const ROLL_COLORS = [C.red, C.amber, C.violet, C.pink, C.sky, C.green];
export function RollPanel({ text = "Keep rolling" }) {
  return (
    <Panel w="62vw" bg={C.cream} fg={C.ink} className="mk-rollpanel" label="Interlude">
      <KeepRolling text={text} colors={ROLL_COLORS} />
    </Panel>
  );
}

/* ------------------------------------------------------------------ */
/* Content panels                                                      */
/* ------------------------------------------------------------------ */

export function PointsPanel({ kicker, title, points, w = "64vw", shapes = [] }) {
  return (
    <Panel w={w} bg={C.cream} fg={C.ink} className="mk-points" label={title}>
      {shapes.map((s, i) => (
        <Shape key={i} {...s} />
      ))}
      <div className="mk-pad">
        <div>
          <span className="mk-kicker mk-up">{kicker}</span>
          <BlockTitle lines={title} align="left" size="clamp(38px, 7.4vh, 88px)" />
        </div>
        <ol className="mk-plist">
          {points.map(([t, d], i) => (
            <li className="mk-up" style={{ "--d": i + 1 }} key={t}>
              <span className="mk-num">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <b>{t}</b>
                <p>{d}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </Panel>
  );
}

const BUDGETS = [50000, 100000, 500000, 1000000, 5000000];
const RATES = [200, 500, 1000, 1500];
const short = (n) => "₦" + (n >= 1e6 ? n / 1e6 + "M" : n / 1e3 + "K");

/** Set a budget and what creators earn per 1,000 views, and see roughly what that buys. */
export function MoneyPanel() {
  const [amount, setAmount] = useState(EXAMPLE_BUDGET);
  const [rate, setRate] = useState(EXAMPLE_RATE);
  const shown = Math.min(amount || 0, 1e10);
  return (
    <Panel w="96vw" bg={C.cream} fg={C.ink} className="mk-money" label="What your budget gets you">
      <Shape kind="circle" color={C.amber} size="30vh" x="76%" y="-9vh" speed={0.12} moon={["-14%", "92%"]} />
      <Shape kind="triangle" color={C.sky} size="18vh" x="86%" y="66vh" speed={-0.08} rotate={18} />
      <div className="mk-pad">
        <BlockTitle lines={["What your", "budget gets you"]} align="left" size="clamp(40px, 7.6vh, 88px)" />
        <div className="mk-calc mk-up" style={{ "--d": 2 }}>
          <div className="mk-calc-col">
            <div className="mk-calc-head">
              <label htmlFor="mk-budget">Your budget</label>
              <span className="mk-calc-usd">≈ {usd(shown)}</span>
            </div>
            <MoneyInput id="mk-budget" value={amount} onChange={setAmount} />
            <div className="mk-calc-chips" role="group" aria-label="Example budgets">
              {BUDGETS.map((b) => (
                <button type="button" key={b} className={amount === b ? "on" : ""} aria-pressed={amount === b} onClick={() => setAmount(b)}>
                  {short(b)}
                </button>
              ))}
            </div>
            {amount > 0 && amount < MIN_FUNDING && <small>Campaigns start at {naira(MIN_FUNDING)}.</small>}
          </div>
          <div className="mk-calc-col">
            <div className="mk-calc-head">
              <label htmlFor="mk-rate">Pay creators per 1,000 views</label>
              <span className="mk-calc-usd">≈ {usd(rate)}</span>
            </div>
            <div className="mk-rate">
              <output htmlFor="mk-rate">{naira(rate)}</output>
              <input
                id="mk-rate"
                type="range"
                min={MIN_RATE}
                max={MAX_RATE}
                step={10}
                value={rate}
                aria-valuetext={`${naira(rate)}, about ${usd(rate)}`}
                onChange={(e) => setRate(+e.target.value)}
                style={{ "--fill": `${reachFor(rate).pct}%` }}
              />
            </div>
            <div className="mk-calc-chips" role="group" aria-label="Example pay rates">
              {RATES.map((r) => (
                <button type="button" key={r} className={rate === r ? "on" : ""} aria-pressed={rate === r} onClick={() => setRate(r)}>
                  {naira(r)}
                </button>
              ))}
            </div>
          </div>
        </div>
        <MoneyBreakdown amount={shown} rate={rate} />
      </div>
    </Panel>
  );
}

export function MoneyBreakdown({ compactView, amount = EXAMPLE_BUDGET, rate = EXAMPLE_RATE }) {
  const reach = reachFor(rate);
  const split = splitBudget(amount, DEFAULT_FEE);
  const views = viewsFor(amount, { rate, fee: DEFAULT_FEE });
  const items = [
    [amount >= 1e6 ? "₦" + +(amount / 1e6).toFixed(2) + "M" : naira(amount), "Your budget", `${naira(split.creators)} for creators, ${naira(split.fee)} Createarn fee (${DEFAULT_FEE}%)`, true],
    [`≈ ${compact(views)}`, "Verified views", "Real people in Nigeria watching"],
    // higher pay buys fewer paid views but draws more creators, so show both sides
    ...(compactView ? [] : [[reach.label, "Visibility to creators", reach.note]]),
    [`${DEFAULT_CAP}%`, "Max per creator", "So your budget reaches more people"],
  ];
  return (
    <div className={"mk-moneybox" + (compactView ? " is-compact" : "")}>
      <div className="mk-money-bar mk-up" style={{ "--d": 2 }} aria-hidden="true">
        <b style={{ "--to": "100%" }} />
      </div>
      <div className="mk-money-grid">
        {items.map(([v, l, n, on], i) => (
          <div className={"mk-money-item mk-up" + (on ? " on" : "")} style={{ "--d": i + 3 }} key={l}>
            <span>{l}</span>
            <strong>{v}</strong>
            <small>{n}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

/** "If 100 creators join, who gets what?" – a worked example. */
const SHARE_EXAMPLE = [
  ["Ada", 180000],
  ["Tunde", 64000],
  ["Zainab", 22000],
  ["Emeka", 3000],
];
export function SharePanel() {
  const cap = DEFAULT_CAP;
  return (
    <Panel w="104vw" bg={C.ink} fg={C.cream} className="mk-share dark" label="How creators share a budget">
      <Shape kind="circle" color={C.violet} size="34vh" x="82%" y="-10vh" speed={0.1} moon={["-10%", "92%"]} />
      <div className="mk-pad mk-share-grid">
        <div>
          <BlockTitle lines={["100 creators,", "one budget"]} align="left" size="clamp(38px, 7.2vh, 84px)" />
          <p className="mk-lead mk-up" style={{ "--d": 2 }}>
            The budget isn't split evenly. Every creator is paid for the verified views on their own videos, so the
            money follows the videos people actually watch.
          </p>
          <ol className="mk-share-rules">
            {[
              ["Paid per view", `Each creator earns ${naira(EXAMPLE_RATE)} for every 1,000 views that pass our checks. Ten times the views means ten times the pay.`],
              ["First come, first paid", "Videos are paid as soon as they're verified, in the order they come in, until the budget is used up."],
              [`No one takes more than ${cap}%`, `One creator can earn at most ${cap}% of what a campaign pays out, so the money always reaches at least ${Math.ceil(100 / cap)} creators, and usually many more.`],
              ["Nobody posts for nothing", "Creators see how much is left before they film. When the budget runs out, the gig closes."],
            ].map(([t, d], i) => (
              <li className="mk-up" style={{ "--d": i + 3 }} key={t}>
                <b>{t}</b>
                <span>{d}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="mk-share-card mk-up" style={{ "--d": 4 }}>
          <span className="mk-share-badge">Example · 100 creators join</span>
          <ul>
            {SHARE_EXAMPLE.map(([name, v]) => (
              <li key={name}>
                <span>
                  <b>{name}</b>
                  <small>{compact(v)} verified views</small>
                </span>
                <i aria-hidden="true">
                  <em style={{ width: `${(v / SHARE_EXAMPLE[0][1]) * 100}%` }} />
                </i>
                <strong>{naira((v / 1000) * EXAMPLE_RATE)}</strong>
              </li>
            ))}
            <li className="more">
              <span>
                <b>+ 96 more creators</b>
                <small>each paid for their own views</small>
              </span>
            </li>
          </ul>
          <p>Ada's video got the most real views, so she earns the most. Emeka's got fewer, so he earns less, but every verified view is paid.</p>
        </div>
      </div>
    </Panel>
  );
}

export function FaqPanel() {
  return (
    <Panel w="66vw" bg={C.paper} fg={C.ink} className="mk-faq" label="Questions">
      <div className="mk-pad" data-scroll-y>
        <BlockTitle lines={["Good", "to know"]} align="left" size="clamp(38px, 7.4vh, 88px)" />
        {FAQ.map((group, g) => (
          <section className="mk-faq-group" key={group.title}>
            <h3 className="mk-faq-h mk-up" style={{ "--d": g + 2 }}>
              {group.title}
            </h3>
            {group.tagline && (
              <p className="mk-faq-tag mk-up" style={{ "--d": g + 2 }}>
                {group.tagline}
              </p>
            )}
            <div className="mk-faq-list">
              {group.items.map(([q, a], i) => (
                <details className="mk-up" style={{ "--d": g + i + 3 }} key={q}>
                  <summary>{q}</summary>
                  <div className="mk-faq-a">
                    {a.map((part, k) =>
                      Array.isArray(part) ? (
                        <ul key={k}>
                          {part.map((li) => (
                            <li key={li}>{li}</li>
                          ))}
                        </ul>
                      ) : (
                        <p key={k}>{part}</p>
                      ),
                    )}
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Panel>
  );
}

export function ScorePanel() {
  return (
    <Panel w="98vw" bg={C.cream} fg={C.ink} className="mk-score" label="Fraud checks">
      <Shape kind="circle" color={C.violet} size="48vh" x="72%" y="-18vh" speed={0.1} moon={["-6%", "96%"]} />
      <Shape kind="square" color={C.red} size="11vh" x="54%" y="80vh" speed={-0.12} rotate={14} />
      <div className="mk-pad mk-score-grid">
        <div>
          <BlockTitle lines={["Only real", "views get paid"]} align="left" size="clamp(40px, 7.6vh, 88px)" />
          <p className="mk-lead mk-up" style={{ "--d": 2 }}>
            Every submission starts at 100 points and loses points for warning signs. Businesses never pay for bought
            views, and honest creators don't have to compete with them.
          </p>
          <div className="mk-scale mk-up" style={{ "--d": 3 }}>
            <span className="chip verified">{RULES.passScore}+ paid</span>
            <span className="chip review">
              {RULES.reviewScore}–{RULES.passScore - 1} reviewed
            </span>
            <span className="chip flagged">Under {RULES.reviewScore} flagged</span>
          </div>
        </div>
        <div className="mk-checks">
          {CHECKS.map(([t, d], i) => (
            <div className="mk-check mk-up" style={{ "--d": i + 3 }} key={t}>
              <b>{t}</b>
              <p>{d}</p>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}

/** Closing screen with sign-up buttons and a demo shortcut. */
export function CtaPanel({ lines = ["Ready when", "you are."], text, demo = "both" }) {
  const navigate = useNavigate();
  const tryAs = useTryAs();
  const { db } = useStore();
  const biz = db.businesses[0];
  const creator = db.creators[0];
  return (
    <Panel w="80vw" bg={C.ink} fg="#f4f3f0" tone="light" className="mk-cta" label="Get started">
      <Blobs color={C.red} anchors={ANCHORS.cta} floaters={10} seed={21} />
      <div className="mk-cta-in">
        <BlockTitle lines={lines} invert size="clamp(48px, 10vh, 124px)" />
        <p className="mk-lead mk-up" style={{ "--d": 2 }}>
          {text || "Setup takes about two minutes, whichever side you're on."}
        </p>
        <div className="mk-cta-row mk-up" style={{ "--d": 3 }}>
          {demo !== "creator" && (
            <button className="mk-btn red" onClick={(e) => navigate("business-signup", e, C.cream)}>
              I'm a business
            </button>
          )}
          {demo !== "business" && (
            <button className="mk-btn light" onClick={(e) => navigate("creator-signup", e, C.cream)}>
              I'm a creator
            </button>
          )}
        </div>
        <div className="mk-demo mk-up mk-serif" style={{ "--d": 4 }}>
          Just looking? Try the demo{" "}
          {demo !== "creator" && biz && <button onClick={tryAs("business")}>as {biz.name}</button>}
          {demo === "both" && biz && creator && " or "}
          {demo !== "business" && creator && <button onClick={tryAs("creator")}>as {creator.name}</button>}
        </div>
      </div>
    </Panel>
  );
}

/** Sign in as the first sample business or creator, under a page transition. */
export function useTryAs() {
  const navigate = useNavigate();
  const { db, signIn } = useStore();
  return (role) => (e) => {
    const id = role === "business" ? db.businesses[0]?.id : db.creators[0]?.id;
    if (!id) return;
    navigate(
      () => {
        signIn(role, id);
        window.location.hash = role === "business" ? "campaigns" : "gigs";
      },
      e,
      C.cream,
    );
  };
}

/* ------------------------------------------------------------------ */
/* Previews shown inside the white frame of a detail card              */
/* ------------------------------------------------------------------ */

export function Framed({ children, tilt = 0 }) {
  return (
    <div className="mk-frame" style={{ "--tilt": tilt + "deg" }}>
      {children}
    </div>
  );
}

/** A real campaign from the sample data, shown as a dashboard card. */
export function CampaignPreview() {
  const { db } = useStore();
  const c = db.campaigns.find((x) => x.status === "active" && x.funded > 0);
  if (!c) return null;
  const biz = db.businesses.find((b) => b.id === c.businessId);
  const m = campaignMoney(c, db.subs);
  const mine = db.subs.filter((s) => s.campaignId === c.id);
  const subs = [...mine].sort((a, b) => b.submittedAt - a.submittedAt).slice(0, 3);
  const views = mine.filter((s) => s.status === "paid").reduce((a, s) => a + s.check.payableViews, 0);
  const handle = (s) => db.creators.find((x) => x.id === s.creatorId)?.accounts?.[s.platform] || "Creator";
  return (
    <div className="mk-preview" aria-label="Example campaign">
      <div className="mk-preview-top">
        <span className="mk-live">
          <i /> Live campaign
        </span>
        <span>{biz?.name}</span>
      </div>
      <h3>{c.title}</h3>
      <div className="mk-preview-stats">
        <div>
          <strong>{compact(views)}</strong>
          <span>verified views</span>
        </div>
        <div>
          <strong>{naira(m.spent)}</strong>
          <span>paid to creators</span>
        </div>
      </div>
      <div className="mk-pbar">
        <b style={{ width: `${Math.max(4, m.usedPct)}%` }} />
      </div>
      <span className="mk-preview-left">{naira(m.left)} left in the pool</span>
      <ul>
        {subs.map((s) => (
          <li key={s.id}>
            <span>
              <b>{handle(s)}</b>
              <small>
                {s.platform} · {compact(s.stats.views)} views · {s.check ? `score ${s.check.score}` : "not checked yet"}
              </small>
            </span>
            <SubChip sub={s} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The first sample creator's wallet. */
export function WalletPreview() {
  const { db } = useStore();
  const cr = db.creators[0];
  if (!cr) return null;
  const w = walletFor(cr.id, db.subs, db.withdrawals);
  return (
    <div className="mk-preview" aria-label="Example creator wallet">
      <div className="mk-preview-top">
        <span className="mk-live">
          <i /> Wallet
        </span>
        <span>{cr.name}</span>
      </div>
      <h3 className="mk-preview-big">{naira(w.available)}</h3>
      <span className="mk-preview-left">ready to withdraw</span>
      <div className="mk-preview-stats">
        <div>
          <strong>{naira(w.held)}</strong>
          <span>on hold</span>
        </div>
        <div>
          <strong>{naira(w.lifetime)}</strong>
          <span>earned so far</span>
        </div>
      </div>
      <span className="mk-preview-left">
        {w.nextRelease ? `Next release ${shortDate(w.nextRelease)}` : "Nothing waiting on hold"}
      </span>
    </div>
  );
}

export function StepsPreview() {
  return (
    <ol className="mk-preview mk-steps-mini" aria-label="Four steps">
      {STEPS.map(([t, d], i) => (
        <li key={t}>
          <span>{String(i + 1).padStart(2, "0")}</span>
          <div>
            <b>{t}</b>
            <small>{d}</small>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function MoneyPreview() {
  return (
    <div className="mk-preview mk-money-mini">
      <div className="mk-preview-top">
        <span className="mk-live">
          <i /> Example
        </span>
        <span>{naira(EXAMPLE_BUDGET)} budget</span>
      </div>
      <MoneyBreakdown compactView />
    </div>
  );
}

const PASTELS = [
  ["peach", "hash", "#"],
  ["lilac", "coin", "₦"],
  ["mint", "play", null],
  ["sky", "coin", "✓"],
  ["peach", "play", null],
];

/** The points as the app's pastel cards: badge, title, copy and a soft 3D shape in the corner. */
export function PastelPanel({ kicker, title, points, w = "104vw" }) {
  return (
    <Panel w={w} bg={C.cream} fg={C.ink} className="mk-pastel" label={title.join(" ")}>
      <div className="mk-pad">
        <div className="mk-pastel-head">
          <span className="mk-kicker mk-up">{kicker}</span>
          <BlockTitle lines={title} align="left" size="clamp(36px, 6.6vh, 80px)" />
        </div>
        {points.map(([t, d], i) => {
          const [tone, art, glyph] = PASTELS[i % PASTELS.length];
          return (
            <div className={`cd-pc ${tone} mk-up`} style={{ "--d": i + 2 }} key={t}>
              <span className="cd-pc-badge">{String(i + 1).padStart(2, "0")}</span>
              <h3>{t}</h3>
              <p>{d}</p>
              <span className={`cd-pc-art ${art}`} aria-hidden="true">
                {art === "coin" ? <i>{glyph}</i> : glyph}
              </span>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

/**
 * A dark panel that looks like the app: the bold stat card and a pastel card on one side,
 * a turning 3D deck on the other.
 */
export function LivePanel({ kicker, lines, text, side, deck, w = "110vw" }) {
  return (
    <Panel w={w} bg="#0b0b0d" fg="#f4f3f0" tone="light" className="mk-live" label={lines.join(" ")}>
      <div className="mk-pad">
        <div className="mk-live-side">
          <span className="mk-kicker mk-up">{kicker}</span>
          <h2 className="mk-live-title mk-up" style={{ "--d": 1 }}>
            {lines.map((l) => (
              <span key={l}>{l}</span>
            ))}
          </h2>
          {text && (
            <p className="mk-live-text mk-up" style={{ "--d": 2 }}>
              {text}
            </p>
          )}
          <div className="mk-live-cards mk-up" style={{ "--d": 3 }}>
            {side}
          </div>
        </div>
        <div className="mk-live-deck">{deck}</div>
      </div>
    </Panel>
  );
}
