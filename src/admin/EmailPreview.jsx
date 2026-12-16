import { useEffect, useRef, useState } from "react";
import { notificationEmail } from "../../supabase/functions/_shared/email.js";

const SIZES = [
  ["phone", "Phone", 375],
  ["computer", "Computer", 640],
];

/**
 * An email exactly as it will be sent: drawn by the same code that sends it.
 *   kind, data  as in email_outbox      to  who gets it
 *   onClose     back to editing         children  the buttons that send it
 */
export function EmailPreview({ kind, data, to, onClose, children }) {
  const box = useRef(null);
  const [size, setSize] = useState("phone");
  const [height, setHeight] = useState(600);
  const mail = notificationEmail(kind, data);
  // A real <dialog> keeps the keyboard inside it and closes with Esc.
  useEffect(() => {
    box.current.showModal();
  }, []);
  const fit = (frame) => frame?.contentDocument?.body && setHeight(frame.contentDocument.body.scrollHeight);
  return (
    <dialog ref={box} className="ad-preview" aria-labelledby="ad-preview-h" onClose={onClose} onClick={(e) => e.target === box.current && onClose()}>
      <header>
        <div>
          <h2 id="ad-preview-h">How {to} will see it</h2>
          <p>
            Subject: <b>{mail.subject}</b>
          </p>
        </div>
        <div className="ad-seg" role="group" aria-label="Screen size">
          {SIZES.map(([k, l]) => (
            <button type="button" key={k} aria-pressed={size === k} onClick={() => setSize(k)}>
              {l}
            </button>
          ))}
        </div>
      </header>
      <div className="ad-preview-mail" tabIndex={0} role="region" aria-label="The email">
        {/* No scripts run in it, and its links can't be pressed. Same origin only so we can read its height. */}
        <iframe
          key={size}
          title="Email preview"
          sandbox="allow-same-origin"
          srcDoc={mail.html}
          tabIndex={-1}
          style={{ width: SIZES.find(([k]) => k === size)[2], height }}
          onLoad={(e) => fit(e.currentTarget)}
        />
      </div>
      <footer>
        <button type="button" className="cd-btn ghost sm" onClick={onClose}>
          Keep editing
        </button>
        {children}
      </footer>
    </dialog>
  );
}
