import { Text, View, Pressable } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Progress } from "@/components/ui/progress";
import { cardShadow } from "@/lib/shadow";
import type { AcademicProgress, AppNotification, NotificationPage, StudentAdvisor, StudentProfile } from "@/types";
import type { Course } from "@/types/course";
import { ORANGE, NOTIFICATION_DOT, NOTIFICATION_LABEL, initials, timeAgo } from "../format";
import { SectionTitle } from "./common";

/** AI entry card — two actions. */
export function AiEntryCard() {
  return (
    <View className="px-5 pt-5">
      <View className="overflow-hidden rounded-2xl border border-line dark:border-line-dark bg-surface dark:bg-surface-dark" style={cardShadow(false)}>
        <View className="flex-row items-center gap-3 px-4 py-3.5">
          <View className="h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: ORANGE }}>
            <MaterialCommunityIcons name="creation" size={20} color="#fff" />
          </View>
          <View className="flex-1">
            <Text className="text-[14px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
              AI academic assistant
            </Text>
            <Text className="mt-0.5 text-[11px] leading-4 text-ink-muted dark:text-ink-muted-dark">
              Answers based on your curriculum · with citations
            </Text>
          </View>
        </View>
        <View className="flex-row border-t border-rule">
          <Pressable
            onPress={() => router.push("/(app)/(tabs)/ai")}
            accessibilityRole="button"
            accessibilityLabel="Ask the AI assistant"
            className="flex-1 flex-row items-center justify-center gap-2 py-3.5 active:opacity-70"
          >
            <MaterialCommunityIcons name="message-text-outline" size={17} color={ORANGE} />
            <Text className="text-[13px] font-bold" style={{ color: ORANGE }}>
              Ask AI
            </Text>
          </Pressable>
          <View className="w-px bg-rule" />
          <Pressable
            onPress={() => router.push("/(app)/ai-roadmap")}
            accessibilityRole="button"
            accessibilityLabel="View AI roadmap"
            className="flex-1 flex-row items-center justify-center gap-2 py-3.5 active:opacity-70"
          >
            <MaterialCommunityIcons name="map-marker-path" size={17} color={ORANGE} />
            <Text className="text-[13px] font-bold" style={{ color: ORANGE }}>
              AI roadmap
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/** Advisor section with retry. */
export function AdvisorSection({ advisor, advisorError, isDark, onRetry }: { advisor?: StudentAdvisor | null; advisorError: boolean; isDark: boolean; onRetry: () => void }) {
  return (
    <View className="px-5 pt-5">
      <SectionTitle title="Your advisor" />
      <View className="mt-3 rounded-2xl border border-line dark:border-line-dark bg-surface dark:bg-surface-dark p-4" style={cardShadow(false)}>
        {advisorError ? (
          <View className="flex-row items-center gap-3">
            <MaterialCommunityIcons name="cloud-off-outline" size={24} color="#9CA3AF" />
            <View className="flex-1">
              <Text className="text-[13px] text-ink dark:text-ink-dark" style={{ fontWeight: "600" }}>
                Couldn{"\u2019"}t load advisor info
              </Text>
              <Text className="mt-0.5 text-[11px] text-ink-muted dark:text-ink-muted-dark">
                Check your connection and try again.
              </Text>
            </View>
            <Pressable onPress={onRetry} hitSlop={8} className="rounded-full bg-raised dark:bg-raised-dark px-3 py-1.5 active:opacity-70">
              <Text className="text-[11px] text-brand-ink dark:text-brand-ink-dark" style={{ fontWeight: "700" }}>
                Try again
              </Text>
            </Pressable>
          </View>
        ) : advisor ? (
          <View className="flex-row items-center gap-3">
            <View className="items-center justify-center rounded-full bg-brand-tint dark:bg-brand-tint-dark" style={{ width: 52, height: 52 }}>
              <Text className="text-lg text-brand-ink dark:text-brand-ink-dark" style={{ fontWeight: "700" }}>
                {initials(advisor.fullName)}
              </Text>
            </View>
            <View className="flex-1">
              <Text className="text-[15px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
                {advisor.fullName ?? "Academic advisor"}
              </Text>
              <Text className="mt-0.5 text-[11px] text-ink-muted dark:text-ink-muted-dark" numberOfLines={1}>
                {advisor.email ?? advisor.specialization ?? advisor.groupName ?? "No email yet"}
              </Text>
              <View className="mt-1.5 self-start rounded-full bg-raised dark:bg-raised-dark px-2.5 py-1">
                <Text className="text-[10px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "600" }}>
                  {advisor.specialization ?? advisor.groupName ?? "Advisor"}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => router.push("/(app)/(tabs)/appointments?view=tickets")}
              accessibilityRole="button"
              accessibilityLabel={`Message ${advisor.fullName ?? "advisor"}`}
              className="h-11 w-11 items-center justify-center rounded-full active:opacity-70"
              style={{ backgroundColor: ORANGE }}
            >
              <MaterialCommunityIcons name="chat-outline" size={20} color="#fff" />
            </Pressable>
          </View>
        ) : (
          <Text className="text-[13px] text-ink-muted dark:text-ink-muted-dark">
            You haven{"\u2019"}t been assigned an academic advisor yet. Contact the academic office for help.
          </Text>
        )}
      </View>
    </View>
  );
}

/** Latest reminders. */
export function RemindersSection({ notifications, unreadCount }: { notifications?: NotificationPage; unreadCount: number }) {
  // The backend may answer with a null `items` array — normalise once and
  // use the safe list everywhere below.
  const items = notifications?.items ?? [];
  if (items.length === 0) return null;
  return (
    <View className="px-5 pt-5">
      <SectionTitle title="Reminders" action={`${unreadCount} new`} onPress={() => router.push("/(app)/notifications")} />
      <View className="mt-3 overflow-hidden rounded-2xl border border-line dark:border-line-dark bg-surface dark:bg-surface-dark">
        {items.slice(0, 3).map((n: AppNotification, i: number) => (
          <View key={n.id}>
            <View className="flex-row items-start gap-3 p-4">
              <View className="mt-1.5 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: NOTIFICATION_DOT[n.notificationType] ?? "#9CA3AF" }} />
              <View className="flex-1">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="flex-1 text-[13px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
                    {n.title}
                  </Text>
                  {!n.isRead ? (
                    <View className="rounded-full bg-brand-tint px-2 py-0.5 dark:bg-brand-tint-dark">
                      <Text className="text-[10px] text-brand-ink dark:text-brand-ink-dark" style={{ fontWeight: "700" }}>
                        NEW
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text className="mt-1 text-[12px] leading-5 text-ink-muted dark:text-ink-muted-dark" numberOfLines={2}>
                  {n.message}
                </Text>
                <Text className="mt-1.5 text-[11px] text-ink-faint dark:text-ink-faint-dark">
                  {NOTIFICATION_LABEL[n.notificationType] ?? n.notificationType} · {timeAgo(n.createdAt)}
                </Text>
              </View>
            </View>
            {i < Math.min(2, items.length - 1) ? <View className="ml-[30px] h-px bg-rule" /> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Horizontal course preview. */
export function CatalogPreview({ courses }: { courses: Course[] }) {
  if (!courses || courses.length === 0) return null;
  return (
    <View className="pt-5">
      <View className="px-5">
        <SectionTitle title="Course catalogue" action="See all" onPress={() => router.push("/(app)/courses")} />
      </View>
      <View className="mt-3 flex-row gap-3 px-5">
        {courses.slice(0, 6).map((c) => (
          <Pressable
            key={c.id}
            onPress={() => router.push("/(app)/courses")}
            className="w-[200px] rounded-2xl border border-line dark:border-line-dark bg-surface dark:bg-surface-dark p-4 active:opacity-90"
          >
            <View className="flex-row items-center justify-between">
              <Text className="text-[11px] text-brand-ink dark:text-brand-ink-dark" style={{ fontWeight: "700" }}>
                {c.code}
              </Text>
              <View className="rounded-full bg-raised dark:bg-raised-dark px-2 py-0.5">
                <Text className="text-[10px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "700" }}>
                  {c.credits} cr
                </Text>
              </View>
            </View>
            <Text className="mt-2 min-h-[40px] text-[13px] leading-5 text-ink dark:text-ink-dark" style={{ fontWeight: "700" }} numberOfLines={2}>
              {c.name}
            </Text>
            <View className="mt-3 flex-row items-center gap-1">
              <MaterialCommunityIcons name="arrow-right" size={14} color={ORANGE} />
              <Text className="text-[11px]" style={{ color: ORANGE, fontWeight: "700" }}>
                View details
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Footer meta strip. */
export function StudyMetaFooter({ profile, stats }: { profile: StudentProfile; progress?: AcademicProgress | null; stats: { pct: number } }) {
  return (
    <View className="mx-5 mt-6 rounded-2xl bg-raised dark:bg-raised-dark p-4">
      <View className="flex-row items-center justify-between">
        <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "600" }}>
          {profile.majorName ?? "FAAPS"}
        </Text>
        <Text className="text-[11px] text-ink-faint dark:text-ink-faint-dark">{profile.cohort ?? ""}</Text>
      </View>
      <View className="mt-3">
        <Progress value={stats.pct} color="primary" />
      </View>
      <Text className="mt-2 text-center text-[10px] text-ink-faint dark:text-ink-faint-dark">
        FAAPS · FPT University HCMC — with you all the way to graduation
      </Text>
    </View>
  );
}
