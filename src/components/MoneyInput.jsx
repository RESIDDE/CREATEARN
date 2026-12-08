import { useEffect, useState } from "react";

const fmt = (n) => (n ? Math.round(n).toLocaleString("en-NG") : "");

/** A naira amount box that adds thousands commas as you type. `value` and `onChange` use plain numbers. */
export function MoneyInput({ value, onChange, id, placeholder = "0", ...rest }) {
  const [text, setText] = useState(fmt(value));
  // keep in step when the amount is set from outside (e.g. a quick-amount button)
  useEffect(() => {
    if (Number(text.replace(/\D/g, "")) !== Math.round(value || 0)) setText(fmt(value));
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <span className="money-in">
      <span aria-hidden="true">₦</span>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        placeholder={placeholder}
        value={text}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 12);
          const n = digits ? Number(digits) : 0;
          setText(fmt(n));
          onChange(n);
        }}
        {...rest}
      />
    </span>
  );
}
