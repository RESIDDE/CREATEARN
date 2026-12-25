const isNigeria = (c) => /^(NG|NGA|Nigeria)$/i.test(c || "");

/** "KE" → "Kenya". TikTok sometimes sends a name already, or "Others": those stay as they are. */
function countryName(code) {
  if (isNigeria(code)) return "Nigeria";
  if (!/^[A-Z]{2}$/i.test(code || "")) return code || "Unknown";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code.toUpperCase());
  } catch {
    return code;
  }
}

/** Every country TikTok says a video was watched in, biggest first. Only Nigeria's views are paid. */
export function Countries({ stats }) {
  const list = [...(stats?.insights?.countries || [])].filter((c) => c.pct > 0).sort((a, b) => b.pct - a.pct);
  if (!list.length) return null;
  return (
    <div className="countries small">
      <b>Where viewers are</b>
      <ol>
        {list.map((c) => (
          <li className={isNigeria(c.country) ? "paid" : undefined} key={c.country}>
            <span>
              {countryName(c.country)}
              {isNigeria(c.country) && <em>Paid</em>}
            </span>
            <i aria-hidden="true">
              <s style={{ width: `${Math.min(c.pct, 100)}%` }} />
            </i>
            <span className="r">{c.pct}%</span>
          </li>
        ))}
      </ol>
      <p className="mute">Only views from Nigeria are paid.</p>
    </div>
  );
}
