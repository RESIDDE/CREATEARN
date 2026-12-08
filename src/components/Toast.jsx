import { useEffect } from "react";
import { useStore } from "../context/StoreContext";

export function Toast() {
  const { toastMsg, clearToast } = useStore();
  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(clearToast, 5e3);
    return () => clearTimeout(t);
  }, [toastMsg, clearToast]);
  if (!toastMsg) return null;
  return (
    <div className={`toast ${toastMsg.tone}`} role="status" onClick={clearToast}>
      {toastMsg.text}
    </div>
  );
}
