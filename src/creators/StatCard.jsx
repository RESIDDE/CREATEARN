/**
 * One bold stat card: icon tile + title, a row of figures split by thin dividers,
 * and a tilted 3D ring on the right showing a percentage.
 */
export const TrendIcon = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m3 17 6-6 4 4 8-8" />
    <path d="M15 7h6v6" />
  </svg>
);

export const PlayIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
    <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
  </svg>
);

export function StatCard({ icon = <TrendIcon />, title, stats, pct = 0, ringLabel, tone = "blue", label }) {
  const p = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <section className={"cd-sc " + tone} aria-label={label || title}>
      <div className="cd-sc-main">
        <div className="cd-sc-head">
          <span className="cd-sc-icon">{icon}</span>
          <h2>{title}</h2>
        </div>
        <div className="cd-sc-stats">
          {stats.map((s) => (
            <div key={s.label}>
              <span>{s.label}</span>
              <b>{s.value}</b>
              {s.note && <small>{s.note}</small>}
            </div>
          ))}
        </div>
      </div>
      <div className="cd-sc-ring" style={{ "--p": p }} role="img" aria-label={`${p}% ${ringLabel}`}>
        <span className="cd-sc-donut" />
        <span className="cd-sc-core">
          <b>{p}%</b>
          <small>{ringLabel}</small>
        </span>
      </div>
    </section>
  );
}
