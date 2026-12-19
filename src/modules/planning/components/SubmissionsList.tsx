/**
 * The student's plans and their review state.
 *
 * Web shows this as a table of submissions; on mobile it is a list where each
 * row is one semester's plan with its status, the student's note and the
 * advisor's review notes (the notes are what a NEEDS_REVISION or REJECTED plan
 * exists to show). Tapping a row opens its version history.
 */
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import type { CurriculumPlan } from "@/types";
import { ORANGE, statusLabel, statusTone } from "../format";

interface SubmissionsListProps {
  plans: CurriculumPlan[];
  isDark: boolean;
  onOpenVersions: (plan: CurriculumPlan) => void;
}

/** Plans needing attention first, then the ones in review, then the rest. */
const RANK: Record<string, number> = {
  NEEDS_REVISION: 0,
  REJECTED: 1,
  SUBMITTED: 2,
  PENDING_REVIEW: 2,
  DRAFT: 3,
  APPROVED: 4,
};

export function SubmissionsList({ plans, isDark, onOpenVersions }: SubmissionsListProps) {
  if (plans.length === 0) {
    return (
      <Text className="py-3 text-[12px] text-ink-faint dark:text-ink-faint-dark">
        No plans saved yet. Save a term and it will appear here.
      </Text>
    );
  }

  const sorted = [...plans].sort(
    (a, b) => (RANK[a.header.status?.toUpperCase()] ?? 5) - (RANK[b.header.status?.toUpperCase()] ?? 5),
  );

  return (
    <View className="gap-2">
      {sorted.map((plan) => {
        const status = plan.header.status?.toUpperCase() ?? "DRAFT";
        const tone = statusTone(status);
        const needsAttention = status === "NEEDS_REVISION" || status === "REJECTED";
        return (
          <Pressable
            key={plan.header.id}
            onPress={() => onOpenVersions(plan)}
            accessibilityRole="button"
            accessibilityLabel={`${plan.header.semesterCode} plan, ${statusLabel(status)}. Open version history.`}
            className="rounded-2xl border border-line p-3 active:opacity-70 dark:border-line-dark"
          >
            <View className="flex-row items-center gap-2">
              <Text className="flex-1 text-[13px] font-bold text-ink dark:text-ink-dark" numberOfLines={1}>
                {plan.header.semesterCode}
              </Text>
              <View
                className="rounded-full px-2 py-0.5"
                style={{ backgroundColor: isDark ? "#241F1B" : tone.bg }}
              >
                <Text
                  className="text-[9px] font-bold"
                  style={{ color: isDark && tone.bg === "#F3F4F6" ? "#A79C93" : tone.fg }}
                >
                  {statusLabel(status).toUpperCase()}
                </Text>
              </View>
              <Text className="text-[10px] tabular-nums text-ink-faint dark:text-ink-faint-dark">
                v{plan.header.version}
              </Text>
            </View>

            <Text className="mt-1 text-[11px] tabular-nums text-ink-muted dark:text-ink-muted-dark">
              {plan.courses.length} courses · {plan.header.totalCredits} credits
              {plan.header.submittedAt ? ` · sent ${plan.header.submittedAt.slice(0, 10)}` : ""}
            </Text>

            {plan.header.studentNotes ? (
              <Text className="mt-1.5 text-[11px] italic leading-[16px] text-ink-muted dark:text-ink-muted-dark">
                You: {plan.header.studentNotes}
              </Text>
            ) : null}

            {plan.header.reviewNotes ? (
              <View
                className="mt-2 rounded-xl px-2.5 py-2"
                style={{ backgroundColor: isDark ? "#2A1E17" : needsAttention ? "#FEF2F2" : "#F6F5F4" }}
              >
                <Text
                  className="text-[10px] font-bold uppercase tracking-wide"
                  style={{ color: needsAttention ? "#B91C1C" : isDark ? "#A79C93" : "#6B7280" }}
                >
                  Advisor feedback
                </Text>
                <Text className="mt-0.5 text-[11px] leading-[16px] text-ink dark:text-ink-dark">
                  {plan.header.reviewNotes}
                </Text>
              </View>
            ) : null}

            {needsAttention ? (
              <View className="mt-2 flex-row items-center gap-1">
                <MaterialCommunityIcons name="pencil-outline" size={13} color={ORANGE} />
                <Text className="text-[11px] font-semibold" style={{ color: ORANGE }}>
                  Fix the board and send it again
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
