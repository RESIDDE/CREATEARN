export function EmptyState({ title, children, action }) {
  return (
    <div className="card empty">
      <h3>{title}</h3>
      {children && <p className="mute">{children}</p>}
      {action}
    </div>
  );
}
