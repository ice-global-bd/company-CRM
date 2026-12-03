/** Header colour of each theme, used for the browser and installed-app chrome. */
export const chromeColor = { light: "#ffffff", dark: "#1b1e25" };

/**
 * Runs in <head> before first paint. Mirrors `applyTheme` in theme.tsx and
 * reads the same stored preference as data/preferences.ts.
 */
export const themeScript = `try {
  var t = JSON.parse(localStorage.getItem("ice-crm-demo") || "{}").theme;
  var dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
} catch (e) {}`;
