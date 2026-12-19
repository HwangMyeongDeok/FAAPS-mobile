/**
 * Theme colours for places that cannot take a className — icon `color`
 * props, ActivityIndicator, navigator options, inline styles.
 *
 * Every value comes from `tokens.json`, which is also what
 * `tailwind.config.js` reads. That file is the single source of truth: a
 * colour added there reaches both the classes and the props, so light and
 * dark can never drift apart again.
 *
 * The active scheme comes from `useThemeStore` (light / dark / system) so
 * that forcing a theme in-app repaints these colours too, not only the
 * NativeWind classes.
 */
import tokens from "@/theme/tokens.json";
import { useThemeScheme, type ResolvedScheme } from "@/stores/theme";

export interface ThemeColors {
  ground: string;
  surface: string;
  raised: string;
  line: string;
  ink: string;
  inkMuted: string;
  inkFaint: string;
  /** Brand orange. Large fills, icons, borders, focus rings. Never text on a light surface. */
  brand: string;
  /** Filled brand surface for primary actions (#F37021 in both schemes). */
  brandFill: string;
  /** Brand-coloured text and links (5.02:1 on white, 9.03:1 on dark). */
  brandInk: string;
  brandTint: string;
  /** Text/icon on `brand`. */
  onBrand: string;
  /** Text/icon on `brandFill` (#231205, 6.16:1). */
  onBrandFill: string;
  /** Text/icon on `brandTint`. */
  onBrandTint: string;
  success: string;
  successTint: string;
  warning: string;
  warningTint: string;
  danger: string;
  dangerTint: string;
  neutralTint: string;
}

/**
 * The brand hue itself. For fills, icons, borders and focus rings only:
 * 2.93:1 on white, so never text. Prefer `useThemeColors().brand`.
 */
export const BRAND = tokens.color.brand["500"];

/** Filled brand surface for primary actions (#F37021 in both schemes). */
export const BRAND_FILL = tokens.color.light.brandFill;

/** Brand text/links on a light surface (5.02:1). */
export const BRAND_INK = tokens.color.light.brandInk;

/** Brand text/links on a dark surface (9.03:1). */
export const BRAND_INK_DARK = tokens.color.dark.brandInk;

/** Brand-tinted surface, light. */
export const BRAND_TINT = tokens.color.light.brandTint;

export const themeColors: Record<ResolvedScheme, ThemeColors> = {
  light: tokens.color.light,
  dark: tokens.color.dark,
};

/** Type scale roles, for text that cannot take a className. */
export const typeScale = tokens.type;

/** Radius scale (4 values). */
export const radii = tokens.radius;

/** 4/8 spacing grid. */
export const space = tokens.space;

/** Standard layout numbers (screen padding, card padding, tablet cap, touch target). */
export const layout = tokens.layout;

/** Colours for a known scheme (usable outside React, e.g. navigator options). */
export function colorsFor(scheme: ResolvedScheme): ThemeColors {
  return themeColors[scheme];
}

export function useThemeColors(): ThemeColors {
  return colorsFor(useThemeScheme());
}

/**
 * Soft card shadow; disappears in dark mode where it reads as a smudge.
 * Values come from the token file so iOS and Android stay in step.
 */
export const CARD_SHADOW = {
  shadowColor: "#000",
  shadowOpacity: tokens.shadow.card.opacity,
  shadowRadius: tokens.shadow.card.radius,
  shadowOffset: { width: 0, height: tokens.shadow.card.offsetY },
  elevation: tokens.shadow.card.elevation,
} as const;
