import { useState } from "react";
import { Field } from "../components/Field";
import { ProgressBar } from "../components/ProgressBar";
import { RULES, checkVideo } from "../lib/fraudCheck";
import { Reasons } from "../components/Reasons";
import { VerdictChip } from "../components/Chips";
import { naira } from "../lib/format";
import { DEFAULT_RATE } from "../lib/payouts";

const PRESETS = {
  "Real video": {
    views: 25e3,
    likes: 1400,
    comments: 110,
    shares: 60,
    ng: 86,
    watch: 20,
    length: 40,
    peak: 16,
  },
  "Bought views": {
    views: 9e4,
    likes: 300,
    comments: 9,
    shares: 4,
    ng: 12,
    watch: 3,
    length: 40,
    peak: 82,
  },
  Borderline: {
    views: 18e3,
    likes: 260,
    comments: 20,
    shares: 8,
    ng: 64,
    watch: 10,
    length: 45,
    peak: 38,
  },
};

const FIELDS = [
  ["views", "Views"],
  ["likes", "Likes"],
  ["comments", "Comments"],
  ["shares", "Shares"],
  ["ng", "Viewers in Nigeria (%) – blank if unknown"],
  ["peak", "Views in busiest hour (%)"],
  ["watch", "Average watch time (sec)"],
  ["length", "Video length (sec)"],
];

const TONE = {
  verified: "ok",
  review: "warn",
  flagged: "red",
};

export function ViewChecker() {
  const [s, setS] = useState(PRESETS["Real video"]);
  const [rate, setRate] = useState(DEFAULT_RATE);
  const v = checkVideo({
    ...s,
    ng: s.ng === "" ? null : s.ng,
  });
  const set = (k) => (e) =>
    setS({
      ...s,
      [k]: e.target.value === "" ? "" : +e.target.value,
    });
  return (
    <div className="split">
      <div>
        <h1>View checker</h1>
        <p className="mute">Type a video's stats or load an example to see how the system decides.</p>
        <div className="row tight chips-row">
          {Object.keys(PRESETS).map((p) => (
            <button className="btn" onClick={() => setS(PRESETS[p])} key={p}>
              {p}
            </button>
          ))}
        </div>
        <div className="g2">
          {FIELDS.map(([k, l]) => (
            <Field label={l} type="number" min={0} value={s[k] ?? ""} onChange={set(k)} key={k} />
          ))}
          <Field
            label="Pay per 1,000 views (₦)"
            type="number"
            min={0}
            value={rate}
            onChange={(e) => setRate(+e.target.value)}
          />
        </div>
      </div>
      <div className="sticky-col">
        <div className="card">
          <div className="row sp">
            <span className="mute small">Trust score</span>
            <VerdictChip verdict={v.verdict} />
          </div>
          <div
            className="odo"
            style={{
              color: `var(--${TONE[v.verdict]})`,
            }}
          >
            {v.score}
            <small>{" / 100"}</small>
          </div>
          <ProgressBar pct={v.score} tone={TONE[v.verdict]} />
          <Reasons why={v.why} />
          <table className="sum">
            <tbody>
              <tr>
                <td>Views that would be paid</td>
                <td className="r">{v.verdict === "verified" ? v.payableViews.toLocaleString("en-NG") : 0}</td>
              </tr>
              <tr>
                <td>Creator earns</td>
                <td className="r">
                  <b>{naira(v.verdict === "verified" ? (v.payableViews / 1e3) * rate : 0)}</b>
                </td>
              </tr>
            </tbody>
          </table>
          <p className="note">
            {RULES.passScore}
            {"+ is paid after the hold, "}
            {RULES.reviewScore}–{RULES.passScore - 1}
            {" goes to manual review, below "}
            {RULES.reviewScore}
            {" is flagged."}
          </p>
        </div>
      </div>
    </div>
  );
}
