// Applies saved / OS theme before first paint to avoid a light flash on reload.
// Kept in sync with loadInitialTheme() in src/App.tsx (key: ashareeri.theme.v1).
(function () {
  try {
    var t = null;
    try { t = localStorage.getItem("ashareeri.theme.v1"); } catch (e) {}
    if (t !== "daylight" && t !== "tactical") {
      t = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "tactical" : "daylight";
    }
    if (t === "tactical") document.documentElement.dataset.theme = "tactical";
  } catch (e) {}
})();
