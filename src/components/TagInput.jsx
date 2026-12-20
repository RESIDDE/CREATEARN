import { useState } from "react";

/**
 * Type, then press Enter or comma to add. Each entry shows as a removable chip.
 * `clean` turns raw text into the stored value (or "" to reject it).
 * `first` labels the first entry (e.g. "main"); every other entry then gets a button to make it first.
 */
export function TagInput({ values, onChange, placeholder, clean = (s) => s.trim(), max = 20, label, first, words = false }) {
  const [text, setText] = useState("");
  const add = (raw) => {
    const parts = raw.split(words ? /[,\n\s]+/ : /[,\n]/).map(clean).filter(Boolean);
    if (!parts.length) return;
    const next = [...values];
    for (const p of parts) if (!next.some((v) => v.toLowerCase() === p.toLowerCase()) && next.length < max) next.push(p);
    onChange(next);
    setText("");
  };
  return (
    <div className="tag-in">
      {values.map((v, i) => (
        <span className={"tag-chip" + (i === 0 && first ? " first" : "")} key={v}>
          {v}
          {i === 0 && first && <small>{first}</small>}
          {i > 0 && first && (
            <button type="button" className="tag-make" aria-label={`Make ${v} the ${first} one`} onClick={() => onChange([v, ...values.filter((x) => x !== v)])}>
              Make {first}
            </button>
          )}
          <button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(values.filter((x) => x !== v))}>
            ×
          </button>
        </span>
      ))}
      {values.length < max && (
        <input
          aria-label={label}
          value={text}
          placeholder={values.length ? "Add another…" : placeholder}
          onChange={(e) => (/,/.test(e.target.value) || (words && /\S\s$/.test(e.target.value)) ? add(e.target.value) : setText(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add(text);
            } else if (e.key === "Backspace" && !text && values.length) onChange(values.slice(0, -1));
          }}
          onBlur={() => add(text)}
        />
      )}
    </div>
  );
}
