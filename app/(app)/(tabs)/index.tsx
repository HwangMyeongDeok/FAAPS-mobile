/**
 * F17 — Student dashboard: "Where do I stand right now?"
 *
 * Ported from the web StudentPortal page. The container only keeps data
 * hooks and wiring; every visual block lives in `src/modules/home/`.
 *
 * Each block owns its own loading, empty and error state, so one failing API
 * never blanks the whole screen (web shows the profile error inline and keeps
 * the other cards working). The profile itself is the only exception: without
 * it there is nothing to greet the student with.
 */
import { useCallback, useMemo } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import {
  Bell,
  BookOpen,
  ClipboardList,
  FileText,
  UserCircle,
} from "lucide-react-native";

import { Reveal } from "@/components/Reveal";
import { ErrorState } from "@/components/ui/states";
import { useMyAdvisor, useMyIdentity, useMyProfile, useMyProgress } from "@/lib/queries/profile";
import { useNotifications, useUnreadCount } from "@/lib/queries/notifications";
import { useMyAppointments } from "@/lib/queries/appointments";
import { useAuthStore } from "@/stores/auth";
import { useThemeColors } from "@/theme/colors";
import { greetingName } from "@/modules/home/format";
import { HomeSkeleton, DashboardTopBar } from "@/modules/home/components/common";
import {
  AdvisorChip,
  GreetingHeader,
  ProgressHero,
  QuickActions,
  QUICK_ACTION_ICONS,
  type QuickAction,
} from "@/modules/home/components/dashboard";
import { UpcomingSection } from "@/modules/home/components/upcoming";
import { QuickLinks } from "@/modules/home/components/quicklinks";
import { CurriculumBanner, RemindersSection, TranscriptSummary } from "@/modules/home/components/sections";

export default function HomeScreen() {
  const c = useThemeColors();
  const authName = useAuthStore((s) => s.session?.fullName);

  const profileQuery = useMyProfile();
  const progressQuery = useMyProgress();
  const advisorQuery = useMyAdvisor();
  const identityQuery = useMyIdentity();
  const notificationsQuery = useNotifications();
  const unreadQuery = useUnreadCount();
  const appointmentsQuery = useMyAppointments();

  const profile = profileQuery.data;
  const unreadCount = unreadQuery.data ?? 0;

  const name = greetingName(identityQuery.data?.fullName, authName, profile?.fullName);

  const refreshing =
    profileQuery.isRefetching ||
    progressQuery.isRefetching ||
    advisorQuery.isRefetching ||
    notificationsQuery.isRefetching ||
    appointmentsQuery.isRefetching;

  // Every dashboard query, in one place, so pull-to-refresh can never miss one.
  const onRefresh = useCallback(() => {
    void Promise.all([
      profileQuery.refetch(),
      progressQuery.refetch(),
      advisorQuery.refetch(),
      identityQuery.refetch(),
      notificationsQuery.refetch(),
      unreadQuery.refetch(),
      appointmentsQuery.refetch(),
    ]);
  }, [
    profileQuery,
    progressQuery,
    advisorQuery,
    identityQuery,
    notificationsQuery,
    unreadQuery,
    appointmentsQuery,
  ]);

  // Web quick actions: AI Chat · Roadmap · Book Slot · Ask Advisor.
  const quickActions = useMemo<QuickAction[]>(
    () => [
      {
        icon: QUICK_ACTION_ICONS.aiChat,
        label: "AI Chat",
        primary: true,
        onPress: () => router.push("/(app)/(tabs)/ai"),
      },
      {
        icon: QUICK_ACTION_ICONS.roadmap,
        label: "Roadmap",
        onPress: () => router.push("/(app)/ai-roadmap"),
      },
      {
        icon: QUICK_ACTION_ICONS.bookSlot,
        label: "Book Slot",
        onPress: () => router.push("/(app)/(tabs)/appointments"),
      },
      {
        icon: QUICK_ACTION_ICONS.askAdvisor,
        label: "Ask Advisor",
        onPress: () => router.push("/(app)/(tabs)/appointments?view=tickets"),
      },
    ],
    [],
  );

  const quickLinks = useMemo(
    () => [
      { icon: BookOpen, title: "Curriculum", onPress: () => router.push("/(app)/curriculum") },
      { icon: ClipboardList, title: "Study plan", onPress: () => router.push("/(app)/study-plan") },
      { icon: FileText, title: "Transcript", onPress: () => router.push("/(app)/transcript") },
      { icon: UserCircle, title: "My profile", onPress: () => router.push("/(app)/(tabs)/profile") },
      { icon: Bell, title: "Notifications", onPress: () => router.push("/(app)/notifications") },
    ],
    [],
  );

  const refreshControl = (
    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.brand} />
  );

  if (profileQuery.isLoading && !profile) {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 96 }}
          showsVerticalScrollIndicator={false}
        >
          <HomeSkeleton />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // No profile at all: nothing to greet or summarize, so the whole screen is
  // the retry. It still scrolls with a RefreshControl, so pull-to-refresh works.
  if (!profile) {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingTop: 40, paddingBottom: 96 }}
          showsVerticalScrollIndicator={false}
          refreshControl={refreshControl}
        >
          <ErrorState
            title="Could not load your record"
            message="Check your connection and pull down to try again."
            onRetry={() => void profileQuery.refetch()}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 96 }}
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
      >
        <DashboardTopBar unreadCount={unreadCount} onNotif={() => router.push("/(app)/notifications")} />

        {/* Web renders this only when the profile has no curriculum. The F3
            gate normally redirects that student first; kept for parity. */}
        {!profile.curriculumVersionId ? (
          <Reveal index={0}>
            <CurriculumBanner />
          </Reveal>
        ) : null}

        {/* The academic profile failing is not fatal: web keeps the other
            cards working and offers a retry inline. */}
        {profileQuery.isError ? (
          <View className="px-5 pt-4">
            <ErrorState
              title="Unable to load your academic profile"
              message="Your other cards still work. Check your connection and try again."
              onRetry={() => void profileQuery.refetch()}
            />
          </View>
        ) : null}

        <Reveal index={0}>
          <GreetingHeader name={name} profile={profile} />
          <AdvisorChip
            advisor={advisorQuery.data}
            isError={advisorQuery.isError}
            onRetry={() => void advisorQuery.refetch()}
          />
          <QuickActions actions={quickActions} />
        </Reveal>

        {/* Hero: where the student stands, the one emphasized element. */}
        <Reveal index={1}>
          <ProgressHero progress={progressQuery.data} isLoading={progressQuery.isLoading} />
        </Reveal>

        <Reveal index={2}>
          <UpcomingSection
            appointments={appointmentsQuery.data ?? []}
            isError={appointmentsQuery.isError}
            isRetrying={appointmentsQuery.isRefetching}
            onRetry={() => void appointmentsQuery.refetch()}
          />
        </Reveal>

        <Reveal index={3}>
          <TranscriptSummary
            progress={progressQuery.data}
            isError={progressQuery.isError}
            isRetrying={progressQuery.isRefetching}
            onRetry={() => void progressQuery.refetch()}
          />
        </Reveal>

        <Reveal index={4}>
          <RemindersSection
            notifications={notificationsQuery.data}
            unreadCount={unreadCount}
            isError={notificationsQuery.isError}
            isRetrying={notificationsQuery.isRefetching}
            onRetry={() => void notificationsQuery.refetch()}
          />
        </Reveal>

        <Reveal index={5}>
          <QuickLinks links={quickLinks} />
        </Reveal>

        <View className="mt-5 flex-row items-center justify-center gap-1.5 px-5">
          <Text className="text-label text-ink-faint dark:text-ink-faint-dark">
            Data from the FAAPS student portal · refreshed on pull
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
