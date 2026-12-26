import { useEffect } from "react";
import { createPortal } from "react-dom";

/** `corner={false}` leaves out the corner Close button, for a pop-up whose own buttons say it better. */
export function Modal({ title, onClose, corner = true, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  // Rendered on <body>, so a modal opened from inside a form can never submit that form.
  return createPortal(
    <div className="modal-back" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="row sp">
          <h2>{title}</h2>
          {onClose && corner && (
            <button type="button" className="btn ghost" onClick={onClose} aria-label="Close">
              Close
            </button>
          )}
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
