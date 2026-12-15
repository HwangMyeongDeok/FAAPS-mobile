import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  GraduationCap,
  KeyRound,
  LogOut,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react-native";
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";

import { AppBadge, type BadgeTone } from "@/components/ui/AppBadge";
import { AppCard } from "@/components/ui/AppCard";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { SkeletonBlock } from "@/components/ui/SkeletonBlock";
import { Row, Section } from "@/modules/profile";
import { MenuGroup, MenuRow } from "@/modules/profile/components/MenuList";
import { PersonalInfoSection } from "@/modules/profile/components/PersonalInfoSection";
import { ProfileAvatar } from "@/modules/profile/components/ProfileAvatar";
import { useMyAdvisor, useMyIdentity, useMyProfile } from "@/lib/queries/profile";
import {
  TranscriptImportFab,
  TranscriptImportHistory,
} from "@/modules/transcript/components/TranscriptImportSection";
import { useAuthStore } from "@/stores/auth";
import { useThemeStore } from "@/stores/theme";
import { useThemeColors } from "@/theme/colors";
import { confirmAction } from "@/lib/confirm";
import { hapticWarning } from "@/lib/haptics";
import { toast } from "@/lib/toast";
import { apiErrorMessage } from "@/lib/apiError";

/** Same labels as web; the last two only exist in the backend enum. */
const ACADEMIC_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  ACTIVE: { label: "Active", tone: "success" },
  PROBATION: { label: "Probation", tone: "warning" },
  SUSPENDED: { label: "Suspended", tone: "danger" },
  GRADUATED: { label: "Graduated", tone: "primary" },
  WITHDRAWN: { label: "Withdrawn", tone: "neutral" },
  LEAVE_OF_ABSENCE: { label: "Leave of absence", tone: "neutral" },
};

type ProfileView = "profile" | "import";

const viewOf = (param: string | undefined): ProfileView =>
  param === "import" ? "import" : "profile";

/**
 * Profile tab — "Profile" (account, advisor, programme) and "Import"
 * (transcript .xlsx import + history) in one place. `?view=import` opens
 * the Import view directly.
 */
export default function ProfileScreen() {
  const { view: viewParam } = useLocalSearchParams<{ view?: string }>();
  // The `?view=` param wins until the user taps a tab for that same param.
  // Deriving it keeps render pure: the old `if (viewParam !== lastParam)
  // setView(...)` during render made React warn "Cannot update a component
  // while rendering a different component".
  const [picked, setPicked] = useState<{ param?: string; view: ProfileView } | null>(null);
  const view: ProfileView =
    picked && picked.param === viewParam ? picked.view : viewOf(viewParam);
  const setView = (next: ProfileView) => setPicked({ param: viewParam, view: next });

  const signOut = useAuthStore((s) => s.signOut);
  const c = useThemeColors();
  const themeMode = useThemeStore((s) => s.mode);
  const setThemeMode = useThemeStore((s) => s.setMode);
  const [signingOut, setSigningOut] = useState(false);

  // Sign-out surfaces server failures instead of swallowing them: the local
  // session is dropped either way, but the user must know when the server
  // session could not be invalidated. What sign-out does is unchanged.
  const doSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } catch (error) {
      toast.error(
        `Signed out on this device, but the server session could not be closed. ${apiErrorMessage(error)}`,
      );
    } finally {
      setSigningOut(false);
    }
  };

  const onSignOut = async () => {
    hapticWarning();
    const ok = await confirmAction(
      "Sign out?",
      "You will need to sign in again to see your courses and grades.",
      "Sign out",
    );
    if (ok) await doSignOut();
  };

  const profileQuery = useMyProfile();
  const identityQuery = useMyIdentity();
  const { data: advisor, isError: advisorError, refetch: refetchAdvisor } = useMyAdvisor();
  const data = profileQuery.data;
  const identity = identityQuery.data;

  const [openInfo, setOpenInfo] = useState(false);

  // Tabs stay mounted, so coming back does not refetch by itself. Reload here
  // to pick up edits made on web.
  const { refetch: refetchProfile, isRefetching: profileRefetching } = profileQuery;
  const { refetch: refetchIdentity, isRefetching: identityRefetching } = identityQuery;
  const reload = useCallback(() => {
    void refetchProfile();
    void refetchIdentity();
  }, [refetchProfile, refetchIdentity]);
  useFocusEffect(reload);

  const refreshing = profileRefetching || identityRefetching;

  const chrome = (
    <>
      <ScreenHeader
        title={view === "import" ? "Import" : "My profile"}
        subtitle={
          view === "import"
            ? "Import your transcript from an .xlsx file"
            : "Manage your personal information"
        }
      />
      <View className="bg-surface px-5 pb-3 dark:bg-surface-dark">
        <SegmentedTabs
          value={view}
          onChange={setView}
          options={[
            { value: "profile", label: "Profile" },
            { value: "import", label: "Import" },
          ]}
        />
      </View>
    </>
  );

  if (view === "import") {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        {chrome}
        <TranscriptImportFab variant="card" />
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 48 }}
          showsVerticalScrollIndicator={false}
        >
          <TranscriptImportHistory />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // One skeleton, no spinner under it.
  if (profileQuery.isLoading || identityQuery.isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        {chrome}
        <View className="px-5 pt-6" accessibilityRole="progressbar" accessibilityLabel="Loading your profile">
          <SkeletonBlock height={140} radius={12} />
          <SkeletonBlock height={56} radius={12} className="mt-4" />
          <SkeletonBlock height={56} radius={12} className="mt-3" />
          <SkeletonBlock height={56} radius={12} className="mt-3" />
        </View>
      </SafeAreaView>
    );
  }

  if (!data || !identity) {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        {chrome}
        <View className="flex-1 px-5 pt-6">
          <ErrorState
            title="Could not load your profile"
            message="Check your connection and try again."
            onRetry={reload}
          />
        </View>
      </SafeAreaView>
    );
  }

  const academicStatus = data.academicStatus
    ? (ACADEMIC_STATUS[data.academicStatus] ?? {
        label: data.academicStatus.replace(/_/g, " "),
        tone: "neutral" as const,
      })
    : null;
  const usesGoogle = identity.authProvider?.toUpperCase() === "GOOGLE";

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      {chrome}
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 60 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={c.brand} />}
      >
        {/* Identity */}
        <AppCard flat className="items-center px-5 py-6">
          <ProfileAvatar fullName={identity.fullName} avatarUrl={identity.avatarUrl} />
          <Text className="mt-3 text-headline text-ink dark:text-ink-dark">
            {identity.fullName}
          </Text>
          <Text className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark">
            {identity.email}
          </Text>
          <View className="mt-2.5 flex-row items-center gap-2">
            {data.studentCode ? <AppBadge label={data.studentCode} tone="primary" /> : null}
          </View>
        </AppCard>

        {/* Academic snapshot */}
        <AppCard flat className="mt-4 px-5 py-4">
          <View className="mb-1 flex-row items-center justify-between">
            <Text accessibilityRole="header" className="text-body font-semibold text-ink dark:text-ink-dark">
              Academic
            </Text>
            {academicStatus ? (
              <AppBadge label={academicStatus.label} tone={academicStatus.tone} dot />
            ) : null}
          </View>
          <Row label="Student ID" value={data.studentCode ?? "—"} />
          <Row label="Major group" value={data.majorGroupName ?? data.majorGroupCode ?? "Not assigned yet"} />
          <Row
            label="Major & cohort"
            value={data.majorCode ? `${data.majorCode}${data.cohort ? ` · ${data.cohort}` : ""}` : "Not set"}
          />
          <Row label="Current term" value={data.currentSemester != null ? `Semester ${data.currentSemester}` : "—"} />
          <Row
            label="Current GPA"
            value={data.currentGpa != null ? `${Number(data.currentGpa).toFixed(2)} / 10` : "No grades"}
          />
          <Row label="Credits earned" value={`${data.totalCreditsEarned ?? 0} cr`} last />
        </AppCard>

        {/* Menu */}
        <Text accessibilityRole="header" className="mb-2 mt-5 text-label text-ink-muted dark:text-ink-muted-dark">
          Account
        </Text>
        <MenuGroup>
          <MenuRow
            icon={UserRound}
            title="Personal information"
            subtitle="Name, phone number, date of birth"
            onPress={() => setOpenInfo(true)}
          />
          <MenuRow
            icon={Users}
            title="Advisor"
            subtitle={advisor ? (advisor.fullName ?? "Not assigned yet") : "Not assigned yet"}
            onPress={() => router.push("/(app)/(tabs)/appointments?view=tickets")}
          />
          <MenuRow
            icon={BookOpen}
            title="Curriculum"
            subtitle={data.majorName ?? data.cohort ?? "Training programme"}
            onPress={() => router.push("/(app)/curriculum")}
          />
          <MenuRow
            icon={GraduationCap}
            title="Major & curriculum"
            subtitle={
              data.curriculumVersionId
                ? `${data.majorCode ?? ""}${data.cohort ? ` · ${data.cohort}` : ""} · change it here`
                : "Choose your major and curriculum"
            }
            onPress={() => router.push("/(app)/setup?step=curriculum")}
          />
          <MenuRow
            icon={ClipboardCheck}
            title="Learning plans"
            subtitle="Per-course study plans and tasks"
            onPress={() => router.push("/(app)/learning-plans")}
          />
          {usesGoogle ? (
            <View className="flex-row items-start gap-3 border-b border-rule px-4 py-3.5 dark:border-rule-dark">
              <ShieldCheck size={18} color={c.inkMuted} />
              <Text className="flex-1 text-caption text-ink-muted dark:text-ink-muted-dark">
                Your account signs in through Google. Manage your password in your Google account.
              </Text>
            </View>
          ) : (
            <MenuRow
              icon={KeyRound}
              title="Change password"
              subtitle="Update the password you sign in with"
              onPress={() => router.push("/(app)/change-password")}
            />
          )}
          <MenuRow
            icon={LogOut}
            title="Sign out"
            onPress={() => void onSignOut()}
            destructive
            busy={signingOut}
            isLast
          />
        </MenuGroup>

        {/* Appearance: light / dark / system, persisted across launches */}
        <Text accessibilityRole="header" className="mb-2 mt-5 text-label text-ink-muted dark:text-ink-muted-dark">
          Appearance
        </Text>
        <AppCard flat className="px-4 py-4">
          <SegmentedTabs
            value={themeMode}
            onChange={(mode) => setThemeMode(mode)}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
              { value: "system", label: "System" },
            ]}
          />
          <Text className="mt-2.5 text-caption text-ink-muted dark:text-ink-muted-dark">
            System follows your phone{"\u2019"}s display setting.
          </Text>
        </AppCard>

        {/* Inline detail — keeps the list short */}
        {openInfo ? (
          <>
            <Pressable
              onPress={() => setOpenInfo(false)}
              accessibilityRole="button"
              accessibilityLabel="Hide profile information"
              className="mb-2 mt-5 min-h-[44px] flex-row items-center gap-1 active:opacity-70"
            >
              <ChevronDown size={14} color={c.inkMuted} />
              <Text className="text-label text-ink-muted dark:text-ink-muted-dark">
                Profile information
              </Text>
            </Pressable>

            <PersonalInfoSection identity={identity} />

            <Section title="Academic advisor">
              {advisorError ? (
                <View className="flex-row items-center gap-3">
                  <Text className="flex-1 text-callout text-ink-muted dark:text-ink-muted-dark">
                    Could not load advisor information.
                  </Text>
                  <Pressable
                    onPress={() => refetchAdvisor()}
                    accessibilityRole="button"
                    accessibilityLabel="Try loading your advisor again"
                    className="min-h-[44px] justify-center rounded-full bg-brand-tint px-3 active:opacity-70 dark:bg-brand-tint-dark"
                  >
                    <Text className="text-label text-brand-ink dark:text-brand-ink-dark">
                      Try again
                    </Text>
                  </Pressable>
                </View>
              ) : advisor ? (
                <Pressable
                  onPress={() => router.push("/(app)/(tabs)/appointments?view=tickets")}
                  accessibilityRole="button"
                  accessibilityLabel={`Message ${advisor.fullName ?? "advisor"}`}
                  className="min-h-[44px] flex-row items-center gap-3 active:opacity-70"
                >
                  <View className="h-12 w-12 items-center justify-center rounded-full bg-brand-tint dark:bg-brand-tint-dark">
                    <Text className="text-body font-semibold text-brand-ink dark:text-brand-ink-dark">
                      {advisor.fullName?.charAt(0) ?? "A"}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-callout font-semibold text-ink dark:text-ink-dark">
                      {advisor.fullName ?? "Academic advisor"}
                    </Text>
                    <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">
                      {advisor.email ?? advisor.specialization ?? advisor.groupName ?? "—"}
                    </Text>
                  </View>
                  <ChevronRight size={18} color={c.inkFaint} />
                </Pressable>
              ) : (
                <EmptyState
                  bare
                  muted
                  icon={<Users size={22} color={c.inkMuted} />}
                  title="No advisor yet"
                  message="You have not been assigned an academic advisor yet."
                />
              )}
            </Section>
          </>
        ) : null}

        <Text className="mt-6 text-center text-label text-ink-muted dark:text-ink-muted-dark">
          FAAPS © 2026 FPT University HCMC
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
