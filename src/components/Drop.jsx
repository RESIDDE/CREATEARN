/** A section that opens and closes: the title and one line, with the rest behind a tap. Styles: creators/dash.css. */
export function Drop({ title, sub, children }) {
  return (
    <details className="gd-sec gd-drop">
      <summary>
        <span>
          <h2>{title}</h2>
          {sub && <small>{sub}</small>}
        </span>
        <svg className="gd-chev" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="gd-drop-body">{children}</div>
    </details>
  );
}
