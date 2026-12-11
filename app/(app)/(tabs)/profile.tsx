import { zodResolver } from "@hookform/resolvers/zod";
import {
  BookOpen,
  ChevronRight,
  ChevronDown,
  ClipboardCheck,
  GraduationCap,
  LogOut,
  Mail,
  Phone,
  Save,
  UserRound,
  Users,
} from "lucide-react-native";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { z } from "zod";

import { AppBadge } from "@/components/ui/AppBadge";
import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { ErrorBlock } from "@/components/feedback";
import { SkeletonBlock } from "@/components/ui/SkeletonBlock";
import { Field, Row, Section } from "@/modules/profile";
import { MenuGroup, MenuRow, MUTED } from "@/modules/profile/components/MenuList";
import { useMyAdvisor, useMyProfile, useUpdateMyProfile } from "@/lib/queries/profile";
import {
  TranscriptImportFab,
  TranscriptImportHistory,
} from "@/modules/transcript/components/TranscriptImportSection";
import { useAuthStore } from "@/stores/auth";
import { useThemeStore } from "@/stores/theme";
import { useThemeColors } from "@/theme/colors";
import { toast } from "@/lib/toast";
import { apiErrorMessage } from "@/lib/apiError";

const profileSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters"),
  phone: z.string().min(8, "Phone number is too short").or(z.literal("")),
});

type ProfileForm = z.infer<typeof profileSchema>;

const initialsOf = (name: string | null | undefined) =>
  (name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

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

  // Sign-out now surfaces server failures instead of swallowing them: the
  // local session is dropped either way, but the user must know when the
  // server session could not be invalidated.
  const onSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      toast.error(
        `Signed out on this device, but the server session could not be closed. ${apiErrorMessage(error)}`,
      );
    }
  };

  const { data, isLoading, isError, refetch } = useMyProfile();
  const { data: advisor, isError: advisorError, refetch: refetchAdvisor } = useMyAdvisor();
  const updateProfile = useUpdateMyProfile();

  const [editing, setEditing] = useState(false);
  const [openInfo, setOpenInfo] = useState(false);

  const form = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    values: data ? { fullName: data.fullName, phone: data.phone ?? "" } : undefined,
  });

  const [fullName, phone] = useWatch({ control: form.control, name: ["fullName", "phone"] });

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

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        {chrome}
        <View className="px-5 pt-6">
          <SkeletonBlock height={140} radius={16} />
          <SkeletonBlock height={56} radius={16} className="mt-4" />
          <SkeletonBlock height={56} radius={16} className="mt-3" />
          <SkeletonBlock height={56} radius={16} className="mt-3" />
          <View className="mt-6 items-center">
            <ActivityIndicator color="#F37021" />
          </View>
        </View>
      </SafeAreaView>
    );
  }
  if (isError || !data) {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        {chrome}
        <View className="flex-1 px-5 pt-6">
          <ErrorBlock
            title="Could not load your profile"
            message="Check your connection and try again."
            onRetry={() => refetch()}
          />
        </View>
      </SafeAreaView>
    );
  }

  const onSubmit = form.handleSubmit(async (values) => {
    await updateProfile.mutateAsync({ fullName: values.fullName, phone: values.phone });
    setEditing(false);
  });

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      {chrome}
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 60 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Identity */}
          <AppCard className="items-center px-5 py-6">
            <View
              className="h-24 w-24 items-center justify-center rounded-full bg-primary"
            >
              <Text className="text-[30px] text-white" style={{ fontWeight: "700" }}>
                {initialsOf(data.fullName)}
              </Text>
            </View>
            <Text className="mt-3 text-[18px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
              {data.fullName}
            </Text>
            <Text className="mt-0.5 text-[13px] text-ink-muted dark:text-ink-muted-dark">
              {data.email}
            </Text>
            <View className="mt-2.5 flex-row items-center gap-2">
              <AppBadge
                label={data.accountStatus ?? "ACTIVE"}
                tone={data.accountStatus === "ACTIVE" ? "success" : "neutral"}
                dot
              />
              {data.studentCode ? <AppBadge label={data.studentCode} tone="primary" /> : null}
            </View>
          </AppCard>

          {/* Menu */}
          <Text className="mb-2 mt-5 text-[12px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "600" }}>
            ACCOUNT
          </Text>
          <MenuGroup>
            <MenuRow
              icon={UserRound}
              title="Profile"
              subtitle="Name, email, phone number"
              onPress={() => {
                setOpenInfo(true);
                setEditing(false);
              }}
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
            <MenuRow icon={LogOut} title="Sign out" onPress={onSignOut} destructive isLast />
          </MenuGroup>

          {/* Appearance: light / dark / system, persisted across launches */}
          <Text className="mb-2 mt-5 text-[12px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "600" }}>
            APPEARANCE
          </Text>
          <AppCard className="px-4 py-4">
            <SegmentedTabs
              value={themeMode}
              onChange={(mode) => setThemeMode(mode)}
              options={[
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
                { value: "system", label: "System" },
              ]}
            />
            <Text className="mt-2.5 text-[11px] text-ink-muted dark:text-ink-muted-dark">
              System follows your phone{"\u2019"}s display setting.
            </Text>
          </AppCard>

          {/* Inline detail for "Hồ sơ" — keeps the list short */}
          {openInfo ? (
            <>
              <Pressable
                onPress={() => setOpenInfo(false)}
                accessibilityRole="button"
                accessibilityLabel="Hide profile information"
                className="mb-2 mt-5 flex-row items-center gap-1 active:opacity-70"
              >
                <ChevronDown size={14} color={MUTED} />
                <Text className="text-[12px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "600" }}>
                  PROFILE INFORMATION
                </Text>
              </Pressable>

              <Section title="Basic information">
                {editing ? (
                  <>
                    <Field
                      label="Full name"
                      value={fullName ?? ""}
                      editable
                      onChangeText={(t) => form.setValue("fullName", t, { shouldValidate: true })}
                      error={form.formState.errors.fullName?.message}
                    />
                    <Field
                      label="Phone number"
                      value={phone ?? ""}
                      editable
                      onChangeText={(t) => form.setValue("phone", t, { shouldValidate: true })}
                      error={form.formState.errors.phone?.message}
                      keyboardType="phone-pad"
                      last
                    />
                    <View className="mt-3 flex-row gap-3">
                      <View className="flex-1">
                        <AppButton
                          label="Cancel"
                          variant="outline"
                          onPress={() => {
                            form.reset();
                            setEditing(false);
                          }}
                        />
                      </View>
                      <View className="flex-1">
                        <AppButton
                          label="Save"
                          onPress={onSubmit}
                          loading={updateProfile.isPending}
                          icon={<Save size={16} color="#FFFFFF" />}
                        />
                      </View>
                    </View>
                  </>
                ) : (
                  <>
                    <ContactRow icon={UserRound} label={data.fullName} note="Full name" />
                    <ContactRow icon={Mail} label={data.email} note="Email · managed by the university" />
                    <ContactRow
                      icon={Phone}
                      label={data.phone || "Not provided"}
                      note="Phone number"
                      last
                    />
                    <View className="mt-3">
                      <AppButton label="Edit" variant="accentOutline" onPress={() => setEditing(true)} />
                    </View>
                  </>
                )}
              </Section>

              <Section title="Academic programme">
                <Row label="Student ID" value={data.studentCode ?? "—"} />
                <Row label="Major" value={data.majorName ?? "—"} />
                <Row label="Curriculum" value={data.cohort ?? "—"} />
                <Row label="Current semester" value={String(data.currentSemester ?? "—")} />
                <Row label="Academic status" value={data.academicStatus ?? "—"} last />
              </Section>

              <Section title="Academic advisor">
                {advisorError ? (
                  <View className="flex-row items-center gap-3">
                    <Text className="flex-1 text-sm text-ink-muted dark:text-ink-muted-dark">
                      Could not load advisor information.
                    </Text>
                    <TouchableOpacity
                      onPress={() => refetchAdvisor()}
                      className="rounded-full px-3 py-1.5 active:opacity-70 bg-brand-tint dark:bg-brand-tint-dark"
                    >
                      <Text className="text-xs text-brand-ink dark:text-brand-ink-dark" style={{ fontWeight: "700" }}>
                        Try again
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : advisor ? (
                  <Pressable
                    onPress={() => router.push("/(app)/(tabs)/appointments?view=tickets")}
                    accessibilityRole="button"
                    accessibilityLabel={`Message ${advisor.fullName ?? "advisor"}`}
                    className="flex-row items-center gap-3 active:opacity-70"
                  >
                    <View
                      className="h-12 w-12 items-center justify-center rounded-full bg-brand-tint dark:bg-brand-tint-dark"
                    >
                      <Text className="text-base text-brand-ink dark:text-brand-ink-dark" style={{ fontWeight: "700" }}>
                        {advisor.fullName?.charAt(0) ?? "A"}
                      </Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-sm text-ink dark:text-ink-dark" style={{ fontWeight: "600" }}>
                        {advisor.fullName ?? "Academic advisor"}
                      </Text>
                      <Text className="text-xs text-ink-muted dark:text-ink-muted-dark">
                        {advisor.email ?? advisor.specialization ?? advisor.groupName ?? "—"}
                      </Text>
                    </View>
                    <ChevronRight size={18} color={c.inkFaint} />
                  </Pressable>
                ) : (
                  <EmptyState
                    muted
                    icon={<Users size={22} color={MUTED} />}
                    title="No advisor yet"
                    message="You have not been assigned an academic advisor yet."
                  />
                )}
              </Section>
            </>
          ) : null}

          <Text className="mt-6 text-center text-[11px] text-ink-muted dark:text-ink-muted-dark">
            FAAPS © 2026 FPT University HCMC
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** One read-only contact line with a small icon. */
function ContactRow({
  icon: Icon,
  label,
  note,
  last,
}: {
  icon: typeof Mail;
  label: string;
  note: string;
  last?: boolean;
}) {
  const c = useThemeColors();
  return (
    <View
      style={last ? undefined : { borderBottomWidth: 1, borderBottomColor: c.line }}
      className="flex-row items-center gap-3 py-3"
    >
      <View className="h-8 w-8 items-center justify-center rounded-lg bg-raised dark:bg-raised-dark">
        <Icon size={15} color={c.inkMuted} />
      </View>
      <View className="flex-1">
        <Text className="text-[14px] text-ink dark:text-ink-dark" style={{ fontWeight: "600" }} numberOfLines={1}>
          {label}
        </Text>
        <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark">
          {note}
        </Text>
      </View>
    </View>
  );
}
