/** Header colour of each theme, used for the browser and installed-app chrome. */
export const chromeColor = { light: "#ffffff", dark: "#1b1e25" };

/** Smallest and largest text size, in percent of normal. */
export const textSizeRange = { min: 80, max: 160 } as const;

/**
 * Runs in <head> before first paint. Mirrors `applyTheme` and `TextSizeSync`
 * in theme.tsx and reads the same stored preference as data/preferences.ts.
 */
export const themeScript = `try {
  var p = JSON.parse(localStorage.getItem("ice-crm-demo") || "{}");
  var t = p.theme;
  var dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  var s = Number(p.textSize);
  if (s >= ${textSizeRange.min} && s <= ${textSizeRange.max} && s !== 100)
    document.documentElement.style.fontSize = s + "%";
} catch (e) {}`;
