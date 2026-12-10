/*
 * Shared pieces for the legal pages (Privacy Policy, Terms of Service).
 *
 * Fill in the company details below before submitting to TikTok or Meta. Anything still null
 * shows on the page as a highlighted [placeholder] so it can't slip through unnoticed.
 */
export const COMPANY = {
  company: null, // registered company name
  rc: null, // CAC RC number
  address: null, // registered address (street and area; "Abuja, Nigeria" is added)
  domain: "www.createarn.com",
  supportEmail: null,
  privacyEmail: null,
  dpo: null, // data protection officer's name
  hosting: null, // hosting provider
  messaging: null, // email or SMS provider
};

/** A company detail, or a visible placeholder if it hasn't been filled in. */
export function Fill({ k, label }) {
  const v = COMPANY[k];
  if (v) return k.endsWith("Email") ? <a href={"mailto:" + v}>{v}</a> : v;
  return <mark className="legal-blank">[{label}]</mark>;
}

export function Table({ head, rows }) {
  return (
    <div className="legal-table">
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Scroll to a section on the same page without changing the route. */
export const jumpTo = (prefix, id) => (e) => {
  e.preventDefault();
  document.getElementById(prefix + "-" + id)?.scrollIntoView({ behavior: "smooth", block: "start" });
};

/** A legal page: back link, title, date, table of contents, then the sections. */
export function LegalPage({ go, prefix, title, updated, sections, other, children }) {
  return (
    <article className="legal">
      <button className="legal-back" onClick={() => go("home")}>
        ← Back to Createarn
      </button>
      <header>
        <h1>{title}</h1>
        <p className="mute">
          Last updated {updated}
          {other && (
            <>
              {" · "}
              <a
                href={"#" + other[0]}
                onClick={(e) => {
                  e.preventDefault();
                  go(other[0]);
                  window.scrollTo(0, 0);
                }}
              >
                {other[1]}
              </a>
            </>
          )}
        </p>
      </header>

      <nav className="legal-toc" aria-label="On this page">
        <ol>
          {sections.map(([id, t]) => (
            <li key={id}>
              <a href={"#" + prefix + "-" + id} onClick={jumpTo(prefix, id)}>
                {t}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      {children}
    </article>
  );
}

export function makeSection(prefix) {
  return function Section({ id, title, lead, children }) {
    return (
      <section id={prefix + "-" + id} aria-labelledby={prefix + "-" + id + "-h"}>
        <h2 id={prefix + "-" + id + "-h"}>{title}</h2>
        {lead && <p className="legal-lead">{lead}</p>}
        {children}
      </section>
    );
  };
}
