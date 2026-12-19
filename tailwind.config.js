/**
 * Tailwind / NativeWind config.
 *
 * Every colour, font, radius and type size comes from `src/theme/tokens.json`
 * — the same file `src/theme/colors.ts` reads. Do not add a literal colour
 * here: add it to the token file so the props and the classes stay in sync.
 *
 * Dark mode convention in this app: each semantic token has a `-dark`
 * sibling (e.g. `bg-ground dark:bg-ground-dark`).
 */
const tokens = require("./src/theme/tokens.json");

const { color, font, radius, type } = tokens;
const { light, dark } = color;

/**
 * A semantic token pair: the light value as DEFAULT and the dark value
 * under the `-dark` key, so `bg-ground dark:bg-ground-dark` works.
 */
const pair = (key) => ({ DEFAULT: light[key], dark: dark[key] });

/** The brand scale, plus the semantic brand roles. */
const brand = {
  DEFAULT: color.brand["500"],
  ...Object.fromEntries(
    Object.entries(color.brand).filter(([step]) => /^\d+$/.test(step)),
  ),
  fill: pair("brandFill"),
  ink: pair("brandInk"),
  tint: pair("brandTint"),
  on: pair("onBrand"),
  "on-fill": pair("onBrandFill"),
  "on-tint": pair("onBrandTint"),
};

/** Font families: one family, one entry per weight file. */
const fontFamily = {
  sans: [font.weight.regular],
  "sans-medium": [font.weight.medium],
  "sans-semibold": [font.weight.semibold],
  "sans-bold": [font.weight.bold],
};

/**
 * Weight utilities as font families.
 *
 * React Native cannot pick a weight out of a custom family: `fontWeight`
 * on `BeVietnamPro_400Regular` makes the OS synthesise a fake bold (or drops
 * back to the system font), which looked different on iOS and Android.
 * Tailwind's own `fontWeight` utilities are disabled below and replaced by
 * these, so `font-bold` means "the 700 file", not "700 on a 400 file".
 */
const fontWeightPlugin = ({ addUtilities }) => {
  addUtilities({
    ".font-normal": { fontFamily: font.weight.regular },
    ".font-medium": { fontFamily: font.weight.medium },
    ".font-semibold": { fontFamily: font.weight.semibold },
    ".font-bold": { fontFamily: font.weight.bold },
    ".font-extrabold": { fontFamily: font.weight.bold },
  });
};

/** Type scale roles as `text-<role>` utilities, each with its line height. */
const fontSize = Object.fromEntries(
  Object.entries(type)
    .filter(([, value]) => typeof value === "object")
    .map(([role, value]) => [
      role,
      [`${value.fontSize}px`, { lineHeight: `${value.lineHeight}px` }],
    ]),
);

module.exports = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./src/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  corePlugins: {
    // Replaced by the font-family utilities above: RN cannot pick a weight
    // out of a custom family, so `fontWeight` must never be emitted.
    fontWeight: false,
  },
  plugins: [fontWeightPlugin],
  theme: {
    extend: {
      colors: {
        // ── Brand ────────────────────────────────────────────────────────
        // `primary` is kept as the brand fill name used by existing screens.
        primary: { ...brand, foreground: light.onBrand },
        brand,

        // ── Semantic surfaces & ink ──────────────────────────────────────
        ground: pair("ground"),
        surface: pair("surface"),
        raised: pair("raised"),
        line: pair("line"),
        rule: pair("rule"),
        ink: pair("ink"),
        "ink-muted": pair("inkMuted"),
        "ink-faint": pair("inkFaint"),

        // ── Semantic states ──────────────────────────────────────────────
        success: pair("success"),
        "success-tint": pair("successTint"),
        warning: pair("warning"),
        "warning-tint": pair("warningTint"),
        danger: pair("danger"),
        "danger-tint": pair("dangerTint"),
        "neutral-tint": pair("neutralTint"),

        // Focus ring only (not a text or fill colour).
        ring: color.brand["500"],
      },
      fontFamily,
      fontSize,
      borderRadius: {
        sm: `${radius.sm}px`,
        md: `${radius.md}px`,
        lg: `${radius.lg}px`,
        full: `${radius.full}px`,
        // The scale is exactly four values: anything else collapses onto them.
        DEFAULT: `${radius.md}px`,
        xl: `${radius.md}px`,
        "2xl": `${radius.lg}px`,
        "3xl": `${radius.lg}px`,
      },
    },
  },
};
