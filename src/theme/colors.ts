/**
 * Theme colours for places that cannot take a className — icon `color`
 * props, ActivityIndicator, navigator options, inline styles.
 *
 * The values mirror the semantic tokens in `tailwind.config.js` (ground,
 * surface, line, ink, …). Keep both in sync: classes for layout, this hook
 * for props, so light and dark always match.
 *
 * The active scheme comes from `useThemeStore` (light / dark / system) so
 * that forcing a theme in-app repaints these colours too, not only the
 * NativeWind classes.
 */
import { useThemeScheme, type ResolvedScheme } from "@/stores/theme";

export interface ThemeColors {
  ground: string;
  surface: string;
  raised: string;
  line: string;
  ink: string;
  inkMuted: string;
  inkFaint: string;
  brand: string;
  onBrand: string;
  brandTint: string;
  brandInk: string;
  success: string;
  successTint: string;
  warning: string;
  warningTint: string;
  danger: string;
  dangerTint: string;
  neutralTint: string;
}

export const BRAND = "#F37021";

const light: ThemeColors = {
  ground: "#FAFAFA",
  surface: "#FFFFFF",
  raised: "#F3F4F6",
  line: "#E5E7EB",
  ink: "#1A1A1A",
  inkMuted: "#6B7280",
  inkFaint: "#9CA3AF",
  brand: BRAND,
  onBrand: "#FFFFFF",
  brandTint: "#FFF1E7",
  brandInk: "#B45309",
  success: "#047857",
  successTint: "#ECFDF5",
  warning: "#B45309",
  warningTint: "#FEF3E2",
  danger: "#B91C1C",
  dangerTint: "#FEF2F2",
  neutralTint: "#F3F4F6",
};

const dark: ThemeColors = {
  ground: "#121212",
  surface: "#1B1815",
  raised: "#241F1B",
  line: "#302A24",
  ink: "#F7F2EC",
  inkMuted: "#A79C93",
  inkFaint: "#7D746C",
  brand: BRAND,
  onBrand: "#FFFFFF",
  brandTint: "#2E1C0E",
  brandInk: "#FFA371",
  success: "#6EE7B7",
  successTint: "#0F2A22",
  warning: "#FCD34D",
  warningTint: "#2E2410",
  danger: "#FCA5A5",
  dangerTint: "#331717",
  neutralTint: "#241F1B",
};

export const themeColors = { light, dark };

/** Colours for a known scheme (usable outside React, e.g. navigator options). */
export function colorsFor(scheme: ResolvedScheme): ThemeColors {
  return scheme === "dark" ? dark : light;
}

export function useThemeColors(): ThemeColors {
  return colorsFor(useThemeScheme());
}

/** Soft card shadow; disappears in dark mode where it reads as a smudge. */
export const CARD_SHADOW = {
  shadowColor: "#000",
  shadowOpacity: 0.05,
  shadowRadius: 3,
  shadowOffset: { width: 0, height: 1 },
  elevation: 1,
} as const;
