/**
 * Createarn's logo.
 * The mark: a bold "C" (create) whose mouth is a play button (video), with a sparkle (earn).
 * The wordmark: "createarn", with the e that "create" and "earn" share set in a lime pill.
 */
export function LogoMark({ size = 28, className = "" }) {
  return (
    <svg className={"logo-mark " + className} viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false">
      <rect width="48" height="48" rx="14" fill="#e7fbb8" />
      <path d="M29.4 15.6A11.6 11.6 0 1 0 29.4 32.4" fill="none" stroke="#111" strokeWidth="6.4" strokeLinecap="round" />
      <path d="M24.6 18.2 35.4 24 24.6 29.8Z" fill="#111" stroke="#111" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M38 6.2c.5 2.7 1.6 3.8 4.3 4.3-2.7.5-3.8 1.6-4.3 4.3-.5-2.7-1.6-3.8-4.3-4.3 2.7-.5 3.8-1.6 4.3-4.3Z" fill="#111" />
    </svg>
  );
}

export function Wordmark({ className = "" }) {
  return (
    <span className={"logo-word " + className} aria-hidden="true">
      creat<span className="logo-e">e</span>arn
    </span>
  );
}

/** Mark + wordmark. `mark={false}` for the wordmark alone. */
export function Logo({ size = 28, mark = true, className = "" }) {
  return (
    <span className={"logo " + className} role="img" aria-label="Createarn">
      {mark && <LogoMark size={size} />}
      <Wordmark />
    </span>
  );
}
