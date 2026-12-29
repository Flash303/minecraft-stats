/**
 * Single source of truth for colors outside the Tailwind utility system:
 * canvas rendering (uPlot, Hero3D) and third-party brand colors.
 *
 * Canvas contexts cannot read Tailwind classes, so resolveToken() reads the
 * CSS variables from computed document styles at call time (theme-aware,
 * works after light/dark switches as long as it is called during render /
 * options rebuild).
 */

const FALLBACKS: Record<string, { light: string; dark: string }> = {
  "--primary": { light: "#f55a12", dark: "#ff7a3d" },
  "--info": { light: "#2563eb", dark: "#6ea8ff" },
  "--success": { light: "#12a366", dark: "#6fdc9b" },
  "--warning": { light: "#955800", dark: "#fbbf24" },
  "--destructive": { light: "#be123c", dark: "#ff9b8f" },
  "--border": { light: "#e2e2e7", dark: "#323237" },
  "--card": { light: "#ffffff", dark: "#1e1e21" },
  "--muted-foreground": { light: "#5c5c66", dark: "#aeaaa3" },
  "--foreground": { light: "#141416", dark: "#f6f3ee" },
  "--chart-1": { light: "#f55a12", dark: "#ff7a3d" },
  "--chart-2": { light: "#2563eb", dark: "#5b9dff" },
  "--chart-3": { light: "#0f9d6b", dark: "#2fb574" },
  "--chart-4": { light: "#9333ea", dark: "#b86bf5" },
  "--chart-5": { light: "#b7860b", dark: "#c99a1a" },
  "--chart-grid": { light: "#ededf0", dark: "#2a2a2e" },
  "--chart-axis-text": { light: "#5c5c66", dark: "#aeaaa3" },
};

function isDarkTheme(): boolean {
  if (typeof document === "undefined") return true;
  return document.documentElement.classList.contains("dark");
}

/** Resolves a design token (--info, --chart-1...) to its current color value. */
export function resolveToken(token: string): string {
  const fallback = FALLBACKS[token];
  const fb = fallback ? (isDarkTheme() ? fallback.dark : fallback.light) : "#888888";
  if (typeof window === "undefined") return fb;
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  return value || fb;
}

/** Converts a resolved #rrggbb color to rgba() with the given alpha. */
export function withAlpha(color: string, alpha: number): string {
  const hex = color.replace("#", "");
  if (hex.length !== 6) return color;
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Series palette for multi-series charts, cycling through chart tokens. */
export function chartPalette(count: number): string[] {
  return Array.from({ length: count }, (_, i) => resolveToken(`--chart-${(i % 5) + 1}`));
}

/**
 * Third-party brand colors (deliberately NOT theme tokens: they must match
 * the external brands, not our design system).
 */
export const BRAND_COLORS = {
  lunarPartnered: "text-orange-500",
  lunarDefault: "text-sky-500",
  labyPartnered: "text-cyan-500",
} as const;

/** Reusable class pair for the Lunar Client logo across cards/detail/search. */
export function lunarLogoClass(partnered: boolean | undefined): string {
  return partnered ? BRAND_COLORS.lunarPartnered : BRAND_COLORS.lunarDefault;
}

/** Reusable class pair for the LabyClient logo across cards/search/tags. */
export function labyLogoClass(partnered: boolean | undefined): string {
  return partnered ? BRAND_COLORS.labyPartnered : "text-foreground";
}
