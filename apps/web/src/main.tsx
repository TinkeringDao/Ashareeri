import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { App, reloadOnceForStaleChunk } from "./App";
import { initBrowserTelemetry } from "./lib/telemetry";

initBrowserTelemetry();

// Recover gracefully when a user clicks a lazy drawer (SitRep, Inspector, Almanac, Disaster Recon)
// after a new Cloudflare Pages deployment has replaced previous Vite content-hashed chunk files.
if (typeof window !== "undefined") {
  window.addEventListener("vite:preloadError", (event) => {
    if (reloadOnceForStaleChunk()) {
      event.preventDefault();
    }
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
