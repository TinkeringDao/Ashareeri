// Applies saved theme before first paint (defaults to OSINT dark / tactical).
// Kept in sync with loadInitialTheme() in src/App.tsx (key: ashareeri.theme.v1).
(function () {
  try {
    var t = null;
    try { t = localStorage.getItem("ashareeri.theme.v1"); } catch (e) {}
    if (t !== "daylight" && t !== "tactical") {
      t = "tactical";
    }
    if (t === "tactical") {
      document.documentElement.dataset.theme = "tactical";
    } else {
      delete document.documentElement.dataset.theme;
    }
  } catch (e) {}
})();
