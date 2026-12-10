/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./src/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        // shadcn-style tokens kept for the primitives ported from web.
        // They are single-value hues, so any use MUST also carry a `dark:`
        // variant of the matching semantic token (e.g. `bg-background
        // dark:bg-ground-dark`). New code should prefer the semantic tokens
        // below instead.
        border: "hsl(214.3 31.8% 91.4%)",
        input: "hsl(214.3 31.8% 91.4%)",
        ring: "#F37021",
        background: "hsl(0 0% 100%)",
        foreground: "hsl(222.2 47.4% 11.2%)",
        primary: {
          // FPT orange #F37021. DEFAULT === primary-500 so `bg-primary` and
          // `bg-primary-500` render the exact same shade.
          DEFAULT: "#F37021",
          foreground: "#FFFFFF",
          50: "#FFF4ED",
          100: "#FFE5D4",
          200: "#FFC7A8",
          300: "#FFA371",
          400: "#FF7A39",
          500: "#F37021",
          600: "#D85A11",
          700: "#B45309",
          800: "#93370E",
          900: "#772E0F",
        },
        secondary: {
          DEFAULT: "hsl(210 40% 96.1%)",
          foreground: "hsl(222.2 47.4% 11.2%)",
        },
        destructive: {
          DEFAULT: "hsl(0 84.2% 60.2%)",
          foreground: "hsl(0 0% 100%)",
        },
        muted: {
          DEFAULT: "hsl(210 40% 96.1%)",
          foreground: "hsl(215.4 16.3% 46.9%)",
        },
        accent: {
          DEFAULT: "hsl(210 40% 96.1%)",
          foreground: "hsl(222.2 47.4% 11.2%)",
        },
        popover: {
          DEFAULT: "hsl(0 0% 100%)",
          foreground: "hsl(222.2 47.4% 11.2%)",
        },
        card: {
          DEFAULT: "hsl(0 0% 100%)",
          foreground: "hsl(222.2 47.4% 11.2%)",
        },
        // FPT orange brand — kept as the *primary* scale
        brand: {
          50: "#FFF4ED",
          100: "#FFE5D4",
          200: "#FFC7A8",
          300: "#FFA371",
          400: "#FF7A39",
          500: "#F37021",
          600: "#D85A11",
          700: "#B45309",
          800: "#93370E",
          900: "#772E0F",
        },

        // ── FAAPS semantic tokens ────────────────────────────────────────────
        // Design system: nền #FAFAFA, card #FFFFFF, text #1A1A1A, subtext
        // #6B7280, border #E5E7EB. Cam FPT #F37021 là accent duy nhất.
        ground: { DEFAULT: "#FAFAFA", dark: "#121212" },
        surface: { DEFAULT: "#FFFFFF", dark: "#1B1815" },
        raised: { DEFAULT: "#F3F4F6", dark: "#241F1B" },
        line: { DEFAULT: "#E5E7EB", dark: "#302A24" },
        rule: { DEFAULT: "#E5E7EB", dark: "#262019" },
        ink: { DEFAULT: "#1A1A1A", dark: "#F7F2EC" },
        "ink-muted": { DEFAULT: "#6B7280", dark: "#A79C93" },
        "ink-faint": { DEFAULT: "#6B7280", dark: "#7D746C" },
        "brand-tint": { DEFAULT: "#FFF1E7", dark: "#2E1C0E" },
        "brand-ink": { DEFAULT: "#B45309", dark: "#FFA371" },
      },
      fontFamily: {
        // Instrument Sans — the dealt typeface. Every weight is its own
        // family because expo-font registers one family per font file.
        sans: ["InstrumentSans_400Regular"],
        "sans-medium": ["InstrumentSans_500Medium"],
        "sans-semibold": ["InstrumentSans_600SemiBold"],
        "sans-bold": ["InstrumentSans_700Bold"],
        // Instrument Serif — the greeting only.
        serif: ["InstrumentSerif_400Regular"],
      },
      borderRadius: {
        lg: "0.5rem",
        md: "0.375rem",
        sm: "0.25rem",
      },
    },
  },
  plugins: [],
};
