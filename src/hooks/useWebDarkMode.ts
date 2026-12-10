import { useEffect } from "react";
import { Platform } from "react-native";

import { useThemeStore } from "@/stores/theme";

/**
 * Keeps the `dark` class on `<html>` in sync with the app theme on web.
 *
 * The Tailwind config uses `darkMode: "class"`, which NativeWind compiles
 * to `.dark <variant>` on web — but nothing ever adds that class, so the web
 * build would be stuck in light mode. On native the same `dark:` variants
 * are driven by `Appearance` (which `Appearance.setColorScheme` overrides),
 * so this hook is a no-op there.
 *
 * It follows the app's theme store, not the OS scheme, so forcing
 * light/dark inside the app also repaints the web build.
 */
export function useWebDarkMode() {
  const mode = useThemeStore((s) => s.mode);
  const systemScheme = useThemeStore((s) => s.systemScheme);
  const isDark = mode === "system" ? systemScheme === "dark" : mode === "dark";

  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const root = document.documentElement;
    root.classList.toggle("dark", isDark);
    root.style.colorScheme = isDark ? "dark" : "light";
  }, [isDark]);
}
