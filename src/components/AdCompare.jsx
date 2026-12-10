import { AD_BENCHMARKS, BENCHMARK_NOTE, adEdge, adImpressions } from "../lib/adBenchmarks";
import { naira } from "../lib/format";

// round figures: these are estimates, so 833K not 833.3K
const est = (n) => (n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, "") + "M" : n >= 1e3 ? Math.round(n / 1e3) + "K" : String(Math.round(n)));
import { PlatformMark } from "./SocialIcons";
import "./adcompare.css";

/** The same money on Createarn vs TikTok and Instagram ads, as three bars. */
export function AdCompare({ amount, views, className = "", title }) {
  if (!(amount > 0)) return null;
  const rows = [
    { key: "us", name: "Createarn", sub: "verified views", n: views },
    ...AD_BENCHMARKS.map((b) => ({
      key: b.key,
      name: b.name,
      sub: "ad impressions",
      n: adImpressions(amount, b),
      range: `${est((amount / b.high) * 1e3)}–${est((amount / b.low) * 1e3)}`,
      plat: b.key === "tiktok" ? "TikTok" : "Instagram",
    })),
  ];
  const max = Math.max(...rows.map((r) => r.n));
  const edge = adEdge(views, amount);
  return (
    <div className={"adc " + className}>
      <div className="adc-head">
        <span>{title || `What ${naira(amount)} gets you`}</span>
        {edge >= 1.5 && <b>≈ {Math.round(edge)}× more than ads</b>}
      </div>
      <ul>
        {rows.map((r) => (
          <li key={r.key} className={r.key}>
            <span className="adc-name">
              {r.plat && <PlatformMark platforms={[r.plat]} named={false} size={13} />}
              {r.name}
            </span>
            <span className="adc-bar" aria-hidden="true">
              <i style={{ width: `${Math.max(3, (r.n / max) * 100)}%` }} />
            </span>
            <span className="adc-n">
              <b>≈ {est(r.n)}</b>
              <small>{r.range ? `${r.range} ${r.sub}` : r.sub}</small>
            </span>
          </li>
        ))}
      </ul>
      <p className="adc-note">{BENCHMARK_NOTE}</p>
    </div>
  );
}
