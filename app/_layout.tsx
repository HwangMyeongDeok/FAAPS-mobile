import "../global.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef } from "react";
import { ActivityIndicator, Appearance, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { useAuthStore } from "@/stores/auth";
import { useThemeStore, useThemeScheme } from "@/stores/theme";
import { useAppFocusManager } from "@/hooks/useAppFocusManager";
import { useWebDarkMode } from "@/hooks/useWebDarkMode";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { onSessionExpired, setApiErrorListener } from "@/lib/http";
import { toast } from "@/lib/toast";
import { apiErrorMessage, apiErrorStatus } from "@/lib/apiError";
import { colorsFor } from "@/theme/colors";
import { LoopbackBanner } from "@/components/LoopbackBanner";
import { Toaster } from "@/components/Toaster";

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const hydrate = useAuthStore((s) => s.hydrate);
  const markSessionExpired = useAuthStore((s) => s.markSessionExpired);
  const status = useAuthStore((s) => s.status);
  const hydrateTheme = useThemeStore((s) => s.hydrate);
  const setSystemScheme = useThemeStore((s) => s.setSystemScheme);
  const scheme = useThemeScheme();
  const palette = colorsFor(scheme);

  // Dùng useRef để chặn việc gọi hydrate 2 lần trong React 18 Strict Mode
  const hasHydrated = useRef(false);

  // Pause polling while the app is in the background, and keep the OS
  // appearance in sync with the "system" theme option.
  useOnlineStatus();
  useAppFocusManager();
  useWebDarkMode();

  useEffect(() => {
    if (!hasHydrated.current) {
      hasHydrated.current = true;
      hydrateTheme();
      hydrate();
    }
    // Intentionally runs once: hydrate must not repeat on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Any request whose refresh failed lands back on sign-in with a notice.
  useEffect(() => onSessionExpired(() => markSessionExpired()), [markSessionExpired]);

  useEffect(() => {
    if (status !== "unknown") {
      void SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [status]);

  // Global error reporting (the mobile equivalent of the web axios interceptor):
  // silent for the expected auth-bootstrap misses and for 400s, which forms show inline.
  useEffect(() => {
    setApiErrorListener((error, path) => {
      const suppressed = ["/api/auth/me", "/api/auth/csrf", "/api/auth/refresh"].some((p) => path.includes(p));
      if (suppressed) return;
      const status = apiErrorStatus(error);
      if (status === 400) return;
      if (status === 401 && path.includes("/api/auth/")) return;
      toast.error(apiErrorMessage(error));
    });
    return () => setApiErrorListener(null);
  }, []);

  // Track the OS scheme so "system" mode follows it live.
  useEffect(() => {
    const sub = Appearance.addChangeListener(({ colorScheme }) =>
      setSystemScheme(colorScheme === "dark" ? "dark" : "light"),
    );
    return () => sub.remove();
  }, [setSystemScheme]);

  const queryClient = useMemo(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            staleTime: 30_000,
          },
        },
      }),
    [],
  );

  // Signing out drops every cached answer, so the next account on this phone
  // never sees the previous student's profile or grades.
  useEffect(() => {
    if (status === "unauthenticated") queryClient.clear();
  }, [status, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <StatusBar style={scheme === "dark" ? "light" : "dark"} />
        {status === "unknown" ? (
          <View className="flex-1 items-center justify-center bg-ground dark:bg-ground-dark">
            <ActivityIndicator color={palette.brand} size="large" />
          </View>
        ) : (
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(app)" />
          </Stack>
        )}
        {/* Rendered last so the blocking overlay sits above the router. */}
        <LoopbackBanner />
        <Toaster />
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
