export function ProgressBar({ pct, tone = "red", thin }) {
  return (
    <div
      className={"bar" + (thin ? " thin" : "")}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <b
        style={{
          width: `${Math.max(0, Math.min(100, pct))}%`,
          background: `var(--${tone})`,
        }}
      />
    </div>
  );
}
