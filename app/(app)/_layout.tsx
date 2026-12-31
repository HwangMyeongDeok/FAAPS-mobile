import { Redirect, Stack, usePathname } from "expo-router";
import { useEffect, useRef } from "react";
import { ActivityIndicator, View } from "react-native";

import { isRoleSupportedByMobile } from "@/modules/auth";
import { useMyProfile } from "@/lib/queries/profile";
import { isUsableStudentSession, useAuthStore } from "@/stores/auth";
import { useThemeColors } from "@/theme/colors";

/** Routes that are already the default landing screen. */
const DEFAULT_ROUTES = new Set([
  "/",
  "/(app)",
  "/(app)/(tabs)",
  "/(app)/(tabs)/index",
  "/(auth)/sign-in",
]);

export default function AppLayout() {
  const status = useAuthStore((s) => s.status);
  const session = useAuthStore((s) => s.session);
  const setPendingRoute = useAuthStore((s) => s.setPendingRoute);
  const takePendingRoute = useAuthStore((s) => s.takePendingRoute);
  const pendingRoute = useAuthStore((s) => s.pendingRoute);
  const pathname = usePathname();
  const c = useThemeColors();

  const signedOut = status !== "authenticated" || !isUsableStudentSession(session);
  const profileQuery = useMyProfile(!signedOut);

  // Remember a deep-link target ONLY on the first render after launch.
  // This must not run on logout: doing that persisted the tab the user was
  // on ("/(app)/(tabs)/profile") so the next login landed on Profile instead
  // of the Dashboard. A real deep link is the initial pathname; a logout is
  // a later state change, which `captured` filters out.
  const captured = useRef(false);
  useEffect(() => {
    if (captured.current) return;
    captured.current = true;
    if (!signedOut) return;
    if (pathname && !DEFAULT_ROUTES.has(pathname)) setPendingRoute(pathname);
  }, [signedOut, pathname, setPendingRoute]);

  // Consume the pending target once we are inside the app, so a later login
  // starts fresh at the Dashboard instead of replaying an old deep link.
  useEffect(() => {
    if (!signedOut && pendingRoute) takePendingRoute();
  }, [signedOut, pendingRoute, takePendingRoute]);

  if (status === "unknown") return null;
  if (signedOut) {
    return <Redirect href="/(auth)/sign-in" />;
  }
  if (!isRoleSupportedByMobile(session?.role)) {
    return <Redirect href="/(auth)/sign-in" />;
  }

  const onGateScreen =
    pathname?.includes("setup") ||
    pathname?.includes("force-change-password");

  // Web ForceChangePasswordModal: default-password accounts must change first.
  if (session?.mustChangePassword && !pathname?.includes("force-change-password")) {
    return <Redirect href="/(app)/force-change-password" />;
  }

  const profile = profileQuery.data;
  // F3: the first-login setup is one wizard. It gates on server data only:
  //   · no Student ID                -> step 1 (details)
  //   · no curriculum / FLM / transcript / not completed -> later steps
  // Web splits this across RequireStudentProfile + the blocking
  // StudentOnboardingModal; mobile keeps it in one full-screen flow.
  // On profile error, let screens show their own retry (avoids redirect loop).
  const needsSetup =
    !!profile &&
    (!profile.studentCode || !profile.curriculumVersionId || !profile.onboardingCompleted);
  if (!onGateScreen && needsSetup) {
    return <Redirect href="/(app)/setup" />;
  }
  if (!onGateScreen && profileQuery.isLoading && !profile) {
    return (
      <View className="flex-1 items-center justify-center bg-ground dark:bg-ground-dark">
        <ActivityIndicator color={c.brand} size="large" />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        contentStyle: { backgroundColor: "transparent" },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="setup" />
      <Stack.Screen name="force-change-password" />
      <Stack.Screen name="change-password" />
      <Stack.Screen name="curriculum" />
      <Stack.Screen name="courses" />
      <Stack.Screen name="draft-term" />
      <Stack.Screen name="study-plan" />
      <Stack.Screen name="learning-plans" />
      <Stack.Screen name="course-plan" />
      <Stack.Screen name="transcript" />
      <Stack.Screen name="advising" />
      <Stack.Screen name="appointment-detail" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="ai-chat" />
      <Stack.Screen name="ai-roadmap" />
      <Stack.Screen name="consultation" />
    </Stack>
  );
}
