import { useState } from "react";
import { BANKS } from "../lib/paystack";
import { Field } from "../components/Field";
import { useMe, useStore } from "../context/StoreContext";

export function BankDetails() {
  const { saveBank, toast } = useStore();
  const me = useMe();
  const [editing, setEditing] = useState(!me.bank);
  const [f, setF] = useState({
    bank: me.bank?.bank || "",
    accountNumber: me.bank?.accountNumber || "",
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const name = await saveBank(f);
      toast(`Bank account confirmed: ${name}`);
      setEditing(false);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };
  if (!editing)
    return (
      <div className="card">
        <h3>Bank account</h3>
        <p>
          <b>{me.bank.accountName}</b>
          <br />
          <span className="mute">
            {me.bank.bank}
            {" · ******"}
            {me.bank.accountNumber.slice(-4)}
          </span>
        </p>
        <button className="btn" onClick={() => setEditing(true)}>
          Change
        </button>
      </div>
    );
  return (
    <form className="card" onSubmit={save}>
      <h3>Bank account</h3>
      <p className="mute small">Withdrawals are sent here with Paystack Transfers.</p>
      <Field
        label="Bank"
        as="select"
        required
        value={f.bank}
        onChange={(e) =>
          setF({
            ...f,
            bank: e.target.value,
          })
        }
      >
        <option value="">Choose bank</option>
        {BANKS.map((b) => (
          <option key={b}>{b}</option>
        ))}
      </Field>
      <Field
        label="Account number"
        inputMode="numeric"
        maxLength={10}
        required
        value={f.accountNumber}
        onChange={(e) =>
          setF({
            ...f,
            accountNumber: e.target.value.replace(/\D/g, ""),
          })
        }
      />
      {err && <p className="err">{err}</p>}
      <div className="row tight">
        <button className="btn pri" disabled={busy}>
          {busy ? "Checking with Paystack…" : "Verify and save"}
        </button>
        {me.bank && (
          <button type="button" className="btn" onClick={() => setEditing(false)}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
