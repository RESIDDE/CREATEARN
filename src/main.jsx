import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { App } from "./App";
import { StoreProvider } from "./context/StoreContext";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <StoreProvider>
      <App />
    </StoreProvider>
  </StrictMode>,
);

new MutationObserver(() => {
  for (const td of document.querySelectorAll(".stack td:not([data-l])")) {
    let i = 0;
    let p = td;
    while ((p = p.previousElementSibling)) i += p.colSpan;
    td.dataset.l = td.closest("table").rows[0].cells[i]?.textContent || "";
  }
}).observe(document.body, {
  childList: true,
  subtree: true,
});
