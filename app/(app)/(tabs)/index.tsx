/**
 * FE-S-1 — Home dashboard: "Where do I stand right now?"
 * Container keeps data hooks; visuals live in `src/modules/home/`.
 */
import { useMemo } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View, useColorScheme } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";

import { ErrorBlock } from "@/components/feedback";
import { useMyAdvisor, useMyProfile, useMyProgress } from "@/lib/queries/profile";
import { useNotifications, useUnreadCount } from "@/lib/queries/notifications";
import { useCourses } from "@/lib/queries/course";
import { useMyAppointments } from "@/lib/queries/appointments";
import { ORANGE } from "@/modules/home/format";
import { HomeSkeleton } from "@/modules/home/components/common";
import { DashboardHero, DashboardTopBar, KpiGrid } from "@/modules/home/components/dashboard";
import { UpcomingSection } from "@/modules/home/components/upcoming";
import { QuickLinks } from "@/modules/home/components/quicklinks";
import {
  AdvisorSection,
  AiEntryCard,
  CatalogPreview,
  RemindersSection,
  StudyMetaFooter,
} from "@/modules/home/components/sections";

export default function HomeScreen() {
  const isDark = useColorScheme() === "dark";
  const { data: profile, isLoading: profileLoading, isError: profileError, refetch: refetchProfile, isRefetching: profileRefreshing } = useMyProfile();
  const { data: progress, refetch: refetchProgress } = useMyProgress();
  const { data: advisor, isError: advisorError, refetch: refetchAdvisor } = useMyAdvisor();
  const { data: notifications, refetch: refetchNotifs } = useNotifications();
  const { data: unreadCount = 0, refetch: refetchUnread } = useUnreadCount();
  const { data: coursesData, refetch: refetchCourses } = useCourses({ size: 6 });
  const appointmentsQuery = useMyAppointments();
  const { data: appointments = [] } = appointmentsQuery;
  const courses = useMemo(() => coursesData?.pages.flatMap((p) => p) ?? [], [coursesData]);

  const refreshing = profileRefreshing || appointmentsQuery.isRefetching;
  const onRefresh = () => {
    void Promise.all([refetchProfile(), refetchProgress(), refetchAdvisor(), refetchNotifs(), refetchUnread(), refetchCourses(), appointmentsQuery.refetch()]);
  };

  const stats = useMemo(() => {
    if (!progress) return null;
    const earned = progress.earnedCredits ?? 0;
    const total = progress.requiredCredits ?? 0;
    const pct = total === 0 ? 0 : Math.min(100, Math.round((earned / total) * 100));
    return { earned, total, pct, left: Math.max(0, total - earned) };
  }, [progress]);

  if (profileLoading && !profile) {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
          <HomeSkeleton />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (profileError || !profile) {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        <View className="flex-1 px-5 pt-10">
          <ErrorBlock
            title="Could not load your record"
            message="Check your connection and pull down to try again."
            onRetry={() => void refetchProfile()}
          />
        </View>
      </SafeAreaView>
    );
  }

  const gpa = profile.currentGpa ?? progress?.currentGpa ?? null;
  const earnedCredits = progress?.earnedCredits ?? profile.totalCreditsEarned ?? 0;
  const requiredCredits = progress?.requiredCredits ?? 0;
  const safeStats = stats ?? { earned: earnedCredits, total: requiredCredits, pct: requiredCredits ? Math.min(100, Math.round((earnedCredits / requiredCredits) * 100)) : 0, left: Math.max(0, requiredCredits - earnedCredits) };

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 48 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ORANGE} />}
      >
        <DashboardTopBar unreadCount={unreadCount} onNotif={() => router.push("/(app)/notifications")} />
        {!profile.curriculumVersionId ? (
          <Pressable
            onPress={() => router.push("/(app)/pick-curriculum")}
            accessibilityRole="button"
            accessibilityLabel="Choose your curriculum"
            className="mx-5 mb-3 flex-row items-center gap-3 rounded-2xl border border-line bg-brand-tint px-4 py-3.5 active:opacity-80 dark:border-line-dark dark:bg-brand-tint-dark"
          >
            <MaterialCommunityIcons name="book-open-variant" size={22} color={ORANGE} />
            <View className="flex-1">
              <Text className="text-sm font-bold text-ink dark:text-ink-dark">Choose your curriculum</Text>
              <Text className="mt-0.5 text-xs leading-4 text-ink-muted dark:text-ink-muted-dark">
                You can use FAAPS now, but picking your major and cohort unlocks your study plan.
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color={isDark ? "#A79C93" : "#6B7280"} />
          </Pressable>
        ) : null}
        <DashboardHero profile={profile} gpa={gpa} stats={safeStats} />
        <KpiGrid profile={profile} gpa={gpa} stats={safeStats} />
        <UpcomingSection appointments={appointments} advisor={advisor} />
        <QuickLinks
          links={[
            { icon: "book-open-page-variant", title: "Curriculum", onPress: () => router.push("/(app)/curriculum") },
            { icon: "clipboard-check-outline", title: "Learning plans", onPress: () => router.push("/(app)/learning-plans") },
            { icon: "clipboard-text-clock-outline", title: "Study plan", onPress: () => router.push("/(app)/study-plan") },
            { icon: "file-document-outline", title: "Transcript", onPress: () => router.push("/(app)/transcript") },
            { icon: "calendar-clock", title: "Book a session", onPress: () => router.push("/(app)/(tabs)/appointments") },
            { icon: "message-text-outline", title: "Advising", onPress: () => router.push("/(app)/(tabs)/appointments?view=tickets") },
            { icon: "account-outline", title: "My profile", onPress: () => router.push("/(app)/(tabs)/profile") },
          ]}
        />
        <AiEntryCard />
        <AdvisorSection advisor={advisor} advisorError={advisorError} isDark={isDark} onRetry={() => refetchAdvisor()} />
        <RemindersSection notifications={notifications} unreadCount={unreadCount} />
        <CatalogPreview courses={courses} />
        <StudyMetaFooter profile={profile} progress={progress} stats={safeStats} />

        <View className="mt-4 flex-row items-center justify-center gap-1.5 px-5">
          <MaterialCommunityIcons name="shield-check-outline" size={12} color={isDark ? "#7D746C" : "#6B7280"} />
          <Text className="text-[11px] text-ink-faint dark:text-ink-faint-dark">
            Data from the FAAPS student portal · refreshed on pull
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
