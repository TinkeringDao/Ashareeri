// Applies saved theme before first paint (defaults to OSINT dark / tactical).
// Kept in sync with loadInitialTheme() in src/App.tsx (key: ashareeri.theme.v2).
(function () {
  try {
    var t = null;
    try {
      localStorage.removeItem("ashareeri.theme.v1");
      t = localStorage.getItem("ashareeri.theme.v2");
    } catch (e) {}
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
