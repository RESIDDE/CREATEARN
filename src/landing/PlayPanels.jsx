// The playful "what you get" screens: bold colour cards with bubbles for businesses,
// and the "one e" poster for creators.
import { Panel } from "./motion/Panel";
import { Blobs } from "./motion/Blobs";
import { Shape } from "./motion/Shape";
import { BlockTitle } from "./motion/Type";
import { C } from "./content";
import "./play-panels.css";

const LIME = "#e7fbb8";

/* ---- Bubble pieces, drawn in a 200 x 160 box that sits in the card's bottom-right corner ---- */
const Dot = ({ x, y, r, c, i = 0 }) => <circle className="pp-b" style={{ "--i": i }} cx={x} cy={y} r={r} fill={c} />;

const Smile = ({ x, y, r, c = C.amber, i = 0 }) => (
  <g className="pp-b" style={{ "--i": i }}>
    <circle cx={x} cy={y} r={r} fill={c} />
    <circle cx={x - r * 0.3} cy={y - r * 0.18} r={r * 0.13} fill={C.ink} />
    <circle cx={x + r * 0.3} cy={y - r * 0.18} r={r * 0.13} fill={C.ink} />
    <path d={`M${x - r * 0.46} ${y + r * 0.12}H${x + r * 0.46}A${r * 0.46} ${r * 0.42} 0 0 1 ${x - r * 0.46} ${y + r * 0.12}Z`} fill={C.ink} />
  </g>
);

const Play = ({ x, y, r, c = C.violet, i = 0 }) => (
  <g className="pp-b" style={{ "--i": i }}>
    <circle cx={x} cy={y} r={r} fill={c} />
    <path
      d={`M${x - r * 0.26} ${y - r * 0.4}L${x + r * 0.44} ${y}L${x - r * 0.26} ${y + r * 0.4}Z`}
      fill={LIME}
      stroke={LIME}
      strokeWidth={r * 0.14}
      strokeLinejoin="round"
    />
  </g>
);

const Glyph = ({ x, y, r, c, fg = C.ink, i = 0, children }) => (
  <g className="pp-b" style={{ "--i": i }}>
    <circle cx={x} cy={y} r={r} fill={c} />
    <text x={x} y={y + r * 0.42} textAnchor="middle" fontSize={r * 1.2} fontWeight="800" fill={fg}>
      {children}
    </text>
  </g>
);

const ART = [
  // the brief: hashtag and the length of the shot
  <>
    <Glyph x={138} y={104} r={58} c={C.ink} fg={LIME}>#</Glyph>
    <Dot x={62} y={136} r={26} c={C.red} i={1} />
    <Dot x={190} y={40} r={16} c={C.pink} i={2} />
    <Dot x={78} y={88} r={9} c="#fff" i={3} />
    <Dot x={24} y={150} r={10} c={C.violet} i={4} />
  </>,
  // money going in
  <>
    <Glyph x={142} y={100} r={60} c={LIME}>₦</Glyph>
    <Glyph x={62} y={132} r={30} c={C.amber} i={1}>₦</Glyph>
    <Dot x={82} y={76} r={12} c={C.pink} i={2} />
    <Dot x={186} y={28} r={10} c={C.sky} i={3} />
    <Dot x={20} y={150} r={8} c="#fff" i={4} />
  </>,
  // views climbing, as a row of growing bubbles
  <>
    <Dot x={22} y={146} r={12} c={C.ink} />
    <Dot x={56} y={130} r={20} c={C.red} i={1} />
    <Play x={102} y={106} r={30} i={2} />
    <Smile x={162} y={66} r={42} i={3} />
    <Dot x={176} y={138} r={14} c={LIME} i={4} />
  </>,
  null, // the view counter is drawn in HTML
  // approve first
  <>
    <Play x={134} y={106} r={62} />
    <Smile x={56} y={130} r={32} i={1} />
    <g className="pp-b" style={{ "--i": 2 }}>
      <circle cx={180} cy={42} r={24} fill={C.ink} />
      <path d="M169 43l8 8 15-17" fill="none" stroke={LIME} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </g>
    <Dot x={18} y={148} r={9} c={C.red} i={3} />
    <Dot x={74} y={76} r={8} c={C.pink} i={4} />
  </>,
];
const TONES = ["amber", "violet", "pink", "ink", "lime"];

/** Five bold cards with bubbles in the corner, around a black-block title. */
export function BubblePanel({ kicker, title, points }) {
  return (
    <Panel w="104vw" bg={C.cream} fg={C.ink} className="pp-biz" label={title.join(" ")}>
      <Shape kind="circle" color={C.red} size="15vh" x="25%" y="-5vh" speed={0.1} />
      <Shape kind="circle" color={C.sky} size="6vh" x="3%" y="14vh" speed={-0.08} delay={90} />
      <Shape kind="circle" color={C.violet} size="24vh" x="58%" y="86vh" speed={0.06} delay={140} />
      <Shape kind="circle" color={C.amber} size="9vh" x="52%" y="92vh" speed={-0.06} delay={200} />
      <div className="mk-pad">
        <div className="pp-head">
          <span className="mk-kicker mk-up">{kicker}</span>
          <BlockTitle lines={title} align="left" size="clamp(36px, min(7.4vh, 5vw), 88px)" />
        </div>
        {points.map(([t, d], i) => (
          <div className={`pp-card ${TONES[i % TONES.length]} mk-up`} style={{ "--d": i + 2 }} key={t}>
            <h3>{t}</h3>
            <p>{d}</p>
            {ART[i] ? (
              <svg className="pp-art" viewBox="0 0 200 160" aria-hidden="true" focusable="false">
                {ART[i]}
              </svg>
            ) : (
              <div className="pp-count" aria-hidden="true">
                <b>1</b>
                <i>,</i>
                <b>0</b>
                <b>0</b>
                <b>0</b>
              </div>
            )}
          </div>
        ))}
      </div>
    </Panel>
  );
}

/** Two words stacked on the letter they share: outlined in both words, solid in a lime pill between them. */
function SharedLetter({ before, letter, after }) {
  return (
    <div className="pp-word" role="img" aria-label={`${before}${letter}, ${letter}${after}`}>
      <span className="pp-first">{before}</span>
      <span className="pp-e pp-out pp-e1">{letter}</span>
      <span className="pp-e pp-e2">{letter}</span>
      <span className="pp-e pp-out pp-e3">{letter}</span>
      <span className="pp-last">{after}</span>
    </div>
  );
}

/** Opening screen in the poster's pattern: page name on top, the stacked words, then one bold line. */
export function PosterHero({ title, word, text, anchors, seed }) {
  return (
    <Panel bg={C.amber} fg={C.ink} className="mk-hero pp-hero" label="Introduction">
      <Blobs color={C.paper} anchors={anchors} floaters={16} seed={seed} avoid=".pp-hero-copy" />
      <div className="mk-hero-copy pp-hero-copy">
        <h1 className="pp-kicker mk-up">{title}</h1>
        <SharedLetter {...word} />
        <p className="pp-say mk-up" style={{ "--d": 5 }}>
          {text}
        </p>
      </div>
    </Panel>
  );
}

/** The "Why the name?" poster: create and earn stacked on the e they share, with the points beside it. */
export function OneEPanel({ kicker, text, points }) {
  return (
    <Panel w="108vw" bg={C.amber} fg={C.ink} className="pp-one" label={kicker}>
      <div className="mk-pad">
        <div className="pp-poster">
          <span className="pp-kicker mk-up">{kicker}</span>
          <SharedLetter before="creat" letter="e" after="arn" />
          <h2 className="pp-say mk-up" style={{ "--d": 5 }}>
            {text}
          </h2>
        </div>
        <ol className="pp-list">
          {points.map(([t, d], i) => (
            <li className="mk-up" style={{ "--d": i + 3 }} key={t}>
              <h3>{t}</h3>
              <p>{d}</p>
            </li>
          ))}
        </ol>
      </div>
    </Panel>
  );
}
