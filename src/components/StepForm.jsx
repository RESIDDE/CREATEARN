import { useEffect, useRef, useState } from "react";

/**
 * Email-style form that asks one thing at a time: answer, Next, and the next field slides in.
 * Earlier answers fold into small rows that can be tapped to go back and change them.
 * Styles live in creators/auth.css.
 *
 * fields   [{ key, label, type, autoComplete, placeholder, hint, minLength, check(value) => error }]
 * values   { [key]: string }      onChange(key, value)
 * finish   label for the last button     onFinish() may throw; the message is shown
 * errorStep  optional (message) => index of the step to return to after a failed finish
 */
export function StepForm({ fields, values, onChange, finish, onFinish, errorStep, resetKey }) {
  const [step, setStep] = useState(0);
  const [err, setErr] = useState("");
  const [show, setShow] = useState(false);
  const input = useRef(null);

  useEffect(() => {
    setStep(0);
    setErr("");
  }, [resetKey]);

  const f = fields[step];
  const last = step === fields.length - 1;
  const isPw = f.type === "password";

  const submit = async (e) => {
    e.preventDefault();
    const v = values[f.key] || "";
    const own = f.check?.(v);
    if (own) return setErr(own);
    if (input.current && !input.current.checkValidity()) return setErr(input.current.validationMessage);
    setErr("");
    if (!last) return setStep(step + 1);
    try {
      await onFinish();
    } catch (e2) {
      setErr(e2.message);
      const back = errorStep?.(e2.message);
      if (back != null) setStep(back);
    }
  };

  const emailField = fields.find((x) => x.type === "email");
  return (
    <form className="au-form au-in" onSubmit={submit} noValidate>
      {step > 0 && (
        <ul className="au-done">
          {fields.slice(0, step).map((x, i) => (
            <li key={x.key}>
              <button type="button" onClick={() => setStep(i)} aria-label={`Change ${x.label.toLowerCase()}`}>
                <span className="au-check" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </span>
                <span className="au-done-v">{x.type === "password" ? "••••••••" : values[x.key]}</span>
                <span className="au-done-edit">Edit</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {/* Lets password managers pair the email with the password */}
      {isPw && emailField && (
        <input className="au-sr" type="email" autoComplete="username" value={values[emailField.key] || ""} readOnly tabIndex={-1} aria-hidden="true" />
      )}

      <label className="au-field au-in" key={f.key}>
        <span className="au-step-label">
          {f.label}
          <span className="au-mono au-count">
            {step + 1}/{fields.length}
          </span>
        </span>
        <span className={isPw ? "au-pw" : undefined}>
          <input
            ref={input}
            // On phones, don't jump to the first field (and pop the keyboard) before they've started.
            autoFocus={step > 0 || window.innerWidth >= 860}
            type={isPw && show ? "text" : f.type || "text"}
            required
            minLength={f.minLength}
            value={values[f.key] || ""}
            onChange={(e) => {
              onChange(f.key, e.target.value);
              if (err) setErr("");
            }}
            autoComplete={f.autoComplete}
            placeholder={f.placeholder}
            aria-invalid={!!err || undefined}
          />
          {isPw && (
            <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} title={show ? "Hide password" : "Show password"}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
                <circle cx="12" cy="12" r="3" />
                {show && <path d="M4 4l16 16" />}
              </svg>
            </button>
          )}
        </span>
        {f.hint && <small>{f.hint}</small>}
      </label>

      {err && (
        <p className="au-err" role="alert">
          {err}
        </p>
      )}
      <div className="au-step-btns">
        {step > 0 && (
          <button type="button" className="au-btn ghost back" onClick={() => setStep(step - 1)}>
            Back
          </button>
        )}
        <button className="au-btn">{last ? finish : "Next"}</button>
      </div>
      <div className="au-progress" aria-hidden="true">
        {fields.map((x, i) => (
          <i key={x.key} className={i <= step ? "on" : ""} />
        ))}
      </div>
    </form>
  );
}
