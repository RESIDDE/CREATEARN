import { CATEGORIES } from "../lib/categories";
import "../creators/dash.css";

/** Pick one business category, as a wrap of chips (a radio group). */
export function CategoryPicker({ value, onChange, label = "Business category", className = "" }) {
  return (
    <div className={"cat-pick " + className} role="radiogroup" aria-label={label}>
      {CATEGORIES.map((c) => (
        <button type="button" role="radio" aria-checked={value === c.key} key={c.key} className={"cat-chip" + (value === c.key ? " on" : "")} onClick={() => onChange(c.key)}>
          {c.label}
        </button>
      ))}
    </div>
  );
}
