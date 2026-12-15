import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../../src/styles.css";
import { StoreProvider } from "../../src/context/StoreContext";
import { AdminApp } from "./AdminApp";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <StoreProvider admin>
      <AdminApp />
    </StoreProvider>
  </StrictMode>,
);
