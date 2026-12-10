/**
 * Theme store — light / dark / system, persisted across launches.
 *
 * The choice is stored in AsyncStorage under `faaps.theme` and applied with
 * `Appearance.setColorScheme()`:
 *
 *   · "light" / "dark" force that scheme app-wide, so NativeWind's `dark:`
 *     variants and `useColorScheme()` agree with each other.
 *   · "system" hands control back to the OS (`null`).
 *
 * Everything that reads colours goes through this store (directly or via
 * `useThemeColors`), so a single write repaints the whole app.
 */
import { create } from "zustand";
import { Appearance } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedScheme = "light" | "dark";

/** Storage key (web uses `faaps-theme`; mobile keeps the same prefix). */
export const THEME_STORAGE_KEY = "faaps.theme";

/** Applies a mode to the native appearance API. */
function applyMode(mode: ThemeMode): void {
  // RN accepts "light" | "dark" | "auto" | "unspecified"; "auto" follows
  // the OS, which is what "system" means. Not every platform implements
  // the override (react-native-web may not), so it stays best-effort.
  try {
    Appearance.setColorScheme(mode === "system" ? "auto" : mode);
  } catch {
    /* the store value still drives our own colours */
  }
}

function isThemeMode(value: unknown): value is ThemeMode {
  return value === "light" || value === "dark" || value === "system";
}

interface ThemeState {
  mode: ThemeMode;
  /** What "system" currently resolves to (kept in sync by the root layout). */
  systemScheme: ResolvedScheme;
  /** True once the persisted value has been read back. */
  hydrated: boolean;
  setMode: (mode: ThemeMode) => void;
  setSystemScheme: (scheme: ResolvedScheme) => void;
  hydrate: () => Promise<void>;
}

export const useThemeStore = create<ThemeState>()((set, get) => ({
  mode: "system",
  systemScheme: Appearance.getColorScheme() === "dark" ? "dark" : "light",
  hydrated: false,
  setMode: (mode) => {
    applyMode(mode);
    set({ mode });
    AsyncStorage.setItem(THEME_STORAGE_KEY, mode).catch(() => undefined);
  },
  setSystemScheme: (scheme) => set({ systemScheme: scheme }),
  hydrate: async () => {
    let stored: string | null = null;
    try {
      stored = await AsyncStorage.getItem(THEME_STORAGE_KEY);
    } catch {
      /* storage is best-effort */
    }
    const mode: ThemeMode = isThemeMode(stored) ? stored : "system";
    applyMode(mode);
    set({ mode, hydrated: true });
    // Keep the resolved system value fresh once hydrated.
    get().setSystemScheme(Appearance.getColorScheme() === "dark" ? "dark" : "light");
  },
}));

/** The scheme the UI should paint with right now. */
export function resolveScheme(mode: ThemeMode, systemScheme: ResolvedScheme): ResolvedScheme {
  return mode === "system" ? systemScheme : mode;
}

/** Hook form: the resolved scheme, re-rendering on any change. */
export function useThemeScheme(): ResolvedScheme {
  const mode = useThemeStore((s) => s.mode);
  const systemScheme = useThemeStore((s) => s.systemScheme);
  return resolveScheme(mode, systemScheme);
}
