import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { App } from "./App";
import { initBrowserTelemetry } from "./lib/telemetry";

initBrowserTelemetry();

// Recover gracefully when a user clicks a lazy drawer (SitRep, Inspector, Almanac, Disaster Recon)
// after a new Cloudflare Pages deployment has replaced previous Vite content-hashed chunk files.
if (typeof window !== "undefined") {
  window.addEventListener("vite:preloadError", (event) => {
    event.preventDefault();
    try {
      const lastReload = Number(sessionStorage.getItem("ashareeri.chunkReloadAt") ?? "0");
      if (Date.now() - lastReload > 15_000) {
        sessionStorage.setItem("ashareeri.chunkReloadAt", String(Date.now()));
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
