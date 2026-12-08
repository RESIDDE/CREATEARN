export function Field({ label, hint, as = "input", children, ...props }) {
  const Tag = as;
  return (
    <label className="field">
      <span>{label}</span>
      {as === "select" ? <select {...props}>{children}</select> : <Tag {...props} />}
      {hint && <small className="mute">{hint}</small>}
    </label>
  );
}
