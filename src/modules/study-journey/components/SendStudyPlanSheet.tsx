/**
 * Send the roadmap to the advisor: the plan being sent, its totals, an
 * optional comment, and the list of what was already sent.
 *
 * Ported from faaps-fe `SendStudyPlanSheet.tsx`. The advisor gate is the
 * important part: `submit-roadmap` accepts a plan even when the student has no
 * advisor, but then nobody is notified, so the button is replaced by a
 * warning and a way to the Advising tab.
 */
import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/ui/Text";
import { CheckCircle2, Send, TriangleAlert } from "lucide-react-native";

import { useMyAdvisor } from "@/lib/queries/profile";
import { useStudyPlans } from "@/lib/queries/planning";
import { useSubmitRoadmapPlan } from "@/lib/queries/study-journey";
import { AppBadge } from "@/components/ui/AppBadge";
import { AppButton } from "@/components/ui/AppButton";
import { Sheet } from "@/components/ui/sheet";
import { useThemeColors } from "@/theme/colors";
import type { AiRoadmap } from "@/types/ai";
import { formatGenerated, plural } from "../format";

/** The backend caps the comment at 2000 characters (`@Size`). */
const COMMENT_MAX = 2000;

const QUICK_COMMENTS = [
  "Please review my study roadmap.",
  "Can I graduate in my target term?",
  "Is this workload okay per term?",
];

interface SendStudyPlanSheetProps {
  open: boolean;
  onClose: () => void;
  roadmap: AiRoadmap | null;
  /** Goes to the Advising tab to get an advisor assigned. */
  onOpenAdvising: () => void;
}

export function SendStudyPlanSheet({ open, onClose, roadmap, onOpenAdvising }: SendStudyPlanSheetProps) {
  const c = useThemeColors();
  const advisor = useMyAdvisor();
  const plans = useStudyPlans();
  const submit = useSubmitRoadmapPlan();
  const [comment, setComment] = useState("");

  const terms = useMemo(
    () =>
      (roadmap?.semesters ?? [])
        .map((s) => ({ semesterCode: s.semesterCode, courseIds: (s.courses ?? []).map((x) => x.courseId) }))
        .filter((t) => t.courseIds.length > 0),
    [roadmap],
  );
  const courseCount = terms.reduce((sum, t) => sum + t.courseIds.length, 0);
  const credits = (roadmap?.semesters ?? []).reduce(
    (sum, s) => sum + (s.courses ?? []).reduce((x, course) => x + course.credits, 0),
    0,
  );

  const hasAdvisor = !!advisor.data;
  const canSubmit = hasAdvisor && terms.length > 0 && !submit.isPending;

  /** Plans already sent, newest first (the plan list carries the submissions). */
  const sent = useMemo(() => {
    const list = (plans.data ?? []).filter((p) => (p.header.status ?? "").toUpperCase() === "SUBMITTED");
    return list.slice(0, 3);
  }, [plans.data]);

  const send = () => {
    if (!canSubmit) return;
    submit.mutate(
      { planType: "REGULAR", terms, comment: comment.trim() || undefined },
      { onSuccess: () => { setComment(""); onClose(); } },
    );
  };

  return (
    <Sheet open={open} onClose={onClose}>
      <View className="gap-2.5 pb-2">
        <Text className="text-[17px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
          Send to advisor
        </Text>

        {!advisor.isLoading && !hasAdvisor ? (
          <View className="rounded-2xl bg-amber-50 px-3.5 py-3 dark:bg-amber-950/40">
            <View className="flex-row items-center gap-1.5">
              <TriangleAlert size={14} color="#B45309" />
              <Text className="flex-1 text-[12px] leading-4" style={{ color: "#B45309", fontWeight: "700" }}>
                You have no academic advisor yet
              </Text>
            </View>
            <Text className="mt-1 text-[11px] leading-4" style={{ color: "#B45309" }}>
              A plan can only be reviewed once an advisor is assigned, so it cannot be sent now. Get one in
              Advising, then come back.
            </Text>
            <AppButton
              label="Go to Advising"
              variant="outline"
              onPress={onOpenAdvising}
              className="mt-2.5"
            />
          </View>
        ) : null}

        {roadmap == null || terms.length === 0 ? (
          <View className="rounded-2xl border border-line px-4 py-5 dark:border-line-dark">
            <Text className="text-center text-[12px] text-ink-muted dark:text-ink-muted-dark">
              There is no roadmap to send yet. Generate one first.
            </Text>
          </View>
        ) : (
          <>
            <View className="rounded-2xl border border-line bg-surface px-3.5 py-3 dark:border-line-dark dark:bg-surface-dark">
              <Text className="text-[13px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
                {roadmap.title || "Study roadmap"}
              </Text>
              <View className="mt-1.5 flex-row flex-wrap items-center gap-1.5">
                <AppBadge label={plural(terms.length, "term")} tone="neutral" />
                <AppBadge label={plural(courseCount, "course")} tone="neutral" />
                <AppBadge label={`${credits} credits`} tone="primary" />
              </View>
              {roadmap.goalCheck?.projectedGraduationTerm ? (
                <Text className="mt-1.5 text-[11px] text-ink-muted dark:text-ink-muted-dark">
                  Projected graduation: {roadmap.goalCheck.projectedGraduationTerm}
                </Text>
              ) : null}
            </View>

            <ScrollView style={{ maxHeight: 180 }} showsVerticalScrollIndicator={false}>
              <View className="gap-1">
                {terms.map((term) => {
                  const semester = roadmap.semesters.find((s) => s.semesterCode === term.semesterCode);
                  return (
                    <View key={term.semesterCode} className="flex-row items-center gap-2 rounded-lg bg-raised px-2.5 py-1.5 dark:bg-raised-dark">
                      <Text className="w-[54px] text-[11px] tabular-nums text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
                        {term.semesterCode}
                      </Text>
                      <Text className="flex-1 text-[11px] text-ink-muted dark:text-ink-muted-dark" numberOfLines={1}>
                        {(semester?.courses ?? []).map((x) => x.courseCode).join(", ")}
                      </Text>
                      <Text className="text-[10px] tabular-nums text-ink-faint dark:text-ink-faint-dark">
                        {term.courseIds.length}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </ScrollView>

            <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "600" }}>
              Comment for your advisor (optional)
            </Text>
            <TextInput
              value={comment}
              onChangeText={(text) => setComment(text.slice(0, COMMENT_MAX))}
              multiline
              numberOfLines={3}
              placeholder="Anything they should know about your plan?"
              placeholderTextColor={c.inkFaint}
              accessibilityLabel="Comment for your advisor"
              className="min-h-[72px] rounded-xl border border-line bg-surface px-3 py-2 text-[13px] text-ink dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark"
              style={{ textAlignVertical: "top" }}
            />
            <View className="flex-row items-center justify-between">
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {QUICK_COMMENTS.map((quick) => (
                  <Text
                    key={quick}
                    onPress={() => setComment(quick)}
                    accessibilityRole="button"
                    accessibilityLabel={quick}
                    className="rounded-full border border-line px-2.5 py-1 text-[10px] text-ink-muted dark:border-line-dark dark:text-ink-muted-dark"
                  >
                    {quick}
                  </Text>
                ))}
              </ScrollView>
              <Text className="ml-2 text-[10px] tabular-nums text-ink-faint dark:text-ink-faint-dark">
                {comment.length}/{COMMENT_MAX}
              </Text>
            </View>

            <AppButton
              label={submit.isPending ? "Sending…" : "Send to advisor"}
              onPress={send}
              loading={submit.isPending}
              disabled={!canSubmit}
              icon={<Send size={14} color="#FFFFFF" />}
            />
            {!hasAdvisor && !advisor.isLoading ? (
              <Text className="text-center text-[10px] text-ink-faint dark:text-ink-faint-dark">
                Assign an advisor first to enable sending.
              </Text>
            ) : null}
          </>
        )}

        {sent.length > 0 ? (
          <View className="mt-1">
            <Text className="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-faint dark:text-ink-faint-dark">
              Already sent
            </Text>
            {sent.map((plan) => (
              <View key={plan.header.id} className="mt-1 flex-row items-center gap-1.5">
                <CheckCircle2 size={12} color={c.success} />
                <Text className="flex-1 text-[11px] text-ink-muted dark:text-ink-muted-dark" numberOfLines={1}>
                  {plan.header.semesterCode || plan.header.planType} · {plural(plan.courses.length, "course")}
                </Text>
                <Text className="text-[10px] text-ink-faint dark:text-ink-faint-dark">
                  {formatGenerated(plan.header.submittedAt ?? plan.header.createdAt)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </Sheet>
  );
}
