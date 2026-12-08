export function StatCard({ value, label, tone }) {
  return (
    <div className="card stat">
      <div
        className="num"
        style={
          tone
            ? {
                color: `var(--${tone})`,
              }
            : void 0
        }
      >
        {value}
      </div>
      <div className="mute small">{label}</div>
    </div>
  );
}

export function StatGrid({ children }) {
  return <div className="kpis">{children}</div>;
}
