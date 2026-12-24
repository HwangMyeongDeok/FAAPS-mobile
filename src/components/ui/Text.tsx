/**
 * Text / TextInput with the app font as the default face.
 *
 * React Native has no font inheritance, and Be Vietnam Pro is not the
 * platform default, so a plain <Text> rendered in the system font.
 *
 * This wrapper is also where `fontWeight` is translated: RN cannot pick a
 * weight out of a custom family, so `fontWeight: "700"` on the 400 file makes
 * the OS synthesise a fake bold (or drops back to the system font) and looks
 * different on iOS and Android. Every numeric weight is replaced by the
 * matching family file, once, here.
 *
 * Import `Text` / `TextInput` from here, not from "react-native".
 */
import {
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  type TextInputProps,
  type TextProps,
} from "react-native";

import tokens from "@/theme/tokens.json";

const WEIGHTS = tokens.font.weight;

/** Numeric weight → the family file that actually contains that weight. */
const FAMILY_BY_WEIGHT: Record<string, string> = {
  "400": WEIGHTS.regular,
  normal: WEIGHTS.regular,
  "500": WEIGHTS.medium,
  "600": WEIGHTS.semibold,
  "700": WEIGHTS.bold,
  "800": WEIGHTS.bold,
  "900": WEIGHTS.bold,
  bold: WEIGHTS.bold,
};

/** `font-bold` and friends already select a family file through Tailwind. */
const WEIGHT_CLASS = /\bfont-(normal|medium|semibold|bold|extrabold)\b/;

type AnyStyle = TextProps["style"];

/**
 * Drop any `fontWeight` and put the matching family in its place, keeping the
 * rest of the style (colour, size, spacing) untouched.
 */
function withFamily(style: AnyStyle, defaultFamily: string | null): AnyStyle {
  const flat = StyleSheet.flatten(style) ?? {};
  const { fontWeight, fontFamily, ...rest } = flat;
  const family =
    fontFamily ??
    (fontWeight ? FAMILY_BY_WEIGHT[String(fontWeight)] : undefined) ??
    defaultFamily ??
    undefined;
  if (!family) return style;
  return [rest, { fontFamily: family }];
}

/**
 * The weight each type role carries in tokens.json, used when no weight class
 * is given: `text-title` alone used to render in the 400 file.
 */
function roleFamily(className: string | undefined): string {
  if (!className) return WEIGHTS.regular;
  if (/\btext-(display|title)\b/.test(className)) return WEIGHTS.bold;
  if (/\btext-(headline|label)\b/.test(className)) return WEIGHTS.semibold;
  return WEIGHTS.regular;
}

export function Text({ style, className, ...props }: TextProps & { className?: string }) {
  const hasWeightClass = className ? WEIGHT_CLASS.test(className) : false;
  return (
    <RNText
      {...props}
      className={className}
      style={withFamily(style, hasWeightClass ? null : roleFamily(className))}
    />
  );
}

export function TextInput({ style, className, ...props }: TextInputProps & { className?: string }) {
  const hasWeightClass = className ? WEIGHT_CLASS.test(className) : false;
  return (
    <RNTextInput
      {...props}
      className={className}
      style={withFamily(style, hasWeightClass ? null : WEIGHTS.regular)}
    />
  );
}
