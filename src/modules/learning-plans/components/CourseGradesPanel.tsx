/**
 * Marks of one course: a mark per graded part of the syllabus, with the
 * average and pass / fail while typing. Once every part has a mark, the server
 * writes the result to the transcript. Mobile version of web `CourseGradesPanel`.
 */
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";

import { AppBadge } from "@/components/ui/AppBadge";
import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import { Text, TextInput } from "@/components/ui/Text";
import { ErrorState, LoadingBlock } from "@/components/ui/states";
import { apiErrorMessage } from "@/lib/apiError";
import { useCourseGrades, useSaveCourseGrades } from "@/lib/queries/course-learning-plan";
import { toast } from "@/lib/toast";
import { useThemeColors } from "@/theme/colors";
import type { CourseGradeSheet } from "@/types/course-learning-plan";
import { computeGrades, criteriaLabel, parseMark, type GradeStatus } from "../gradeMath";

const STATUS: Record<GradeStatus, { label: string; tone: "success" | "danger" | "primary" | "neutral" }> = {
  PASSED: { label: "Passed", tone: "success" },
  FAILED: { label: "Failed", tone: "danger" },
  IN_PROGRESS: { label: "In progress", tone: "primary" },
  NOT_STARTED: { label: "No marks yet", tone: "neutral" },
};

const TRANSCRIPT_LABEL: Record<string, string> = {
  PASSED: "Passed",
  FAILED: "Failed",
  IN_PROGRESS: "Studying",
  EXEMPTED: "Exempted",
};

const BLOCKS = [
  { value: "", label: "Main term" },
  { value: "BLOCK_5W", label: "5 weeks" },
  { value: "BLOCK_3W", label: "3 weeks after" },
];

const weightLabel = (w: number) => `${Number.isInteger(w) ? w : w.toFixed(1)}%`;
const draftOf = (sheet: CourseGradeSheet) =>
  Object.fromEntries(sheet.columns.map((c) => [c.key, c.score == null ? "" : String(c.score)]));

export function CourseGradesPanel({ courseId }: { courseId: string }) {
  const query = useCourseGrades(courseId);
  if (query.isLoading) return <LoadingBlock rows={4} message="Loading the marks…" />;
  if (query.isError || !query.data) {
    return (
      <ErrorState
        title="Could not load the marks"
        message={apiErrorMessage(query.error, "Check your connection and try again.")}
        onRetry={() => void query.refetch()}
        retrying={query.isRefetching}
      />
    );
  }
  // Remounted when the saved sheet changes, so the fields start from what the server holds.
  return <GradesEditor key={`${courseId}-${query.data.updatedAt ?? "new"}`} sheet={query.data} />;
}

function GradesEditor({ sheet }: { sheet: CourseGradeSheet }) {
  const c = useThemeColors();
  const save = useSaveCourseGrades(sheet.courseId);
  const saved = useMemo(() => draftOf(sheet), [sheet]);
  const [draft, setDraft] = useState<Record<string, string>>(saved);
  const [refusal, setRefusal] = useState<string | null>(null);
  // The rules refuse a course that shares a term with its prerequisite, unless it ran in a later block.
  const [askBlock, setAskBlock] = useState(false);
  const [block, setBlock] = useState("");

  const marks = useMemo(
    () => Object.fromEntries(sheet.columns.map((col) => [col.key, parseMark(draft[col.key] ?? "")])),
    [draft, sheet.columns],
  );
  const invalid = sheet.columns.some((col) => Number.isNaN(marks[col.key]));
  const dirty = sheet.columns.some((col) => (draft[col.key] ?? "") !== (saved[col.key] ?? ""));
  const result = computeGrades(sheet.columns, marks, sheet.passMark);

  // A finished course often has only its final mark: the transcript result is then the result shown.
  const finished = ["PASSED", "FAILED", "EXEMPTED"].includes(sheet.transcriptStatus ?? "");
  const fromTranscript = finished && result.status === "NOT_STARTED";
  const status = fromTranscript ? STATUS[sheet.transcriptStatus === "FAILED" ? "FAILED" : "PASSED"] : STATUS[result.status];
  const shown = fromTranscript ? sheet.transcriptScore : result.average;
  const replacesTranscript =
    finished &&
    result.complete &&
    result.average != null &&
    sheet.transcriptScore != null &&
    Math.abs(result.average - sheet.transcriptScore) >= 0.05;

  const onSave = () => {
    if (invalid || save.isPending) return;
    setRefusal(null);
    save.mutate(
      { scores: marks, block: block || null },
      {
        onSuccess: (next) =>
          toast.success(
            next.syncedToTranscript
              ? `Marks saved. ${next.courseCode} is now ${next.status === "PASSED" ? "passed" : "failed"} in your transcript.`
              : "Marks saved.",
          ),
        onError: (error) => {
          const message = apiErrorMessage(error, "Could not save the marks. Please try again.");
          setRefusal(message);
          if (/3-week block/i.test(message)) setAskBlock(true);
        },
      },
    );
  };

  const notes: { text: string; tone: "danger" | "warning" | "muted" }[] = [
    ...(invalid ? [{ text: "Marks are numbers from 0 to 10.", tone: "danger" as const }] : []),
    ...result.issues.map((text) => ({ text, tone: "danger" as const })),
    ...(replacesTranscript
      ? [{
          text: `Your marks give ${result.average?.toFixed(2)}, the transcript says ${sheet.transcriptScore?.toFixed(2)}. Saving replaces the transcript mark.`,
          tone: "warning" as const,
        }]
      : []),
    ...(!finished && result.neededOnFinal != null
      ? [result.neededOnFinal > 10
          ? { text: "The pass mark can no longer be reached with the final exam.", tone: "danger" as const }
          : { text: `To pass, the final exam needs at least ${result.neededOnFinal.toFixed(2)}.`, tone: "muted" as const }]
      : []),
    ...(refusal
      ? [{ text: `Not saved: ${refusal}`, tone: "danger" as const }]
      : (sheet.transcriptIssues ?? []).map((text) => ({
          text: `The recorded result breaks a rule: ${text}`,
          tone: "danger" as const,
        }))),
  ];
  const toneColor = { danger: c.danger, warning: c.warning, muted: c.inkMuted };

  return (
    <View className="gap-3">
      <AppCard>
        <View className="flex-row items-center justify-between gap-3">
          <View>
            <Text className="text-label text-ink-muted dark:text-ink-muted-dark">
              {fromTranscript ? "Final result" : result.complete ? "Average" : "Average so far"}
            </Text>
            <Text className="text-title font-bold tabular-nums text-ink dark:text-ink-dark">
              {shown == null ? "—" : shown.toFixed(2)}
            </Text>
          </View>
          <View className="items-end gap-1">
            <AppBadge label={status.label} tone={status.tone} />
            <Text className="text-label text-ink-muted dark:text-ink-muted-dark">Pass mark {sheet.passMark}</Text>
          </View>
        </View>
        <Text className="mt-2 text-label leading-4 text-ink-muted dark:text-ink-muted-dark">
          Transcript:{" "}
          {sheet.transcriptStatus
            ? `${TRANSCRIPT_LABEL[sheet.transcriptStatus] ?? sheet.transcriptStatus}${sheet.transcriptScore != null ? ` · ${sheet.transcriptScore}` : ""}`
            : "not recorded yet"}
          {finished ? ". Saving every mark updates it." : ". It is updated once every part has a mark."}
        </Text>
      </AppCard>

      {!sheet.fromSyllabus ? (
        <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">
          This course has no grading structure in its syllabus, so only the overall final mark is recorded.
        </Text>
      ) : null}

      <AppCard padded={false}>
        {sheet.columns.map((col, i) => {
          const bad = Number.isNaN(marks[col.key]) || result.failingKeys.has(col.key);
          return (
            <View
              key={col.key}
              className={`flex-row items-center gap-3 px-4 py-2.5 ${i > 0 ? "border-t border-rule dark:border-rule-dark" : ""}`}
            >
              <View className="flex-1">
                <Text className="text-callout font-semibold text-ink dark:text-ink-dark">{col.name}</Text>
                <Text className="mt-0.5 text-label tabular-nums text-ink-muted dark:text-ink-muted-dark">
                  Weight {weightLabel(col.weight)}
                  {criteriaLabel(col) === "—" ? "" : ` · needs ${criteriaLabel(col)}`}
                  {col.finalExam ? " · final exam" : ""}
                </Text>
              </View>
              <TextInput
                value={draft[col.key] ?? ""}
                onChangeText={(v) => setDraft((d) => ({ ...d, [col.key]: v }))}
                editable={!save.isPending}
                keyboardType="decimal-pad"
                maxLength={5}
                placeholder="—"
                placeholderTextColor={c.inkFaint}
                accessibilityLabel={`Mark for ${col.name}`}
                className="h-11 w-20 rounded-sm border px-3 text-right text-body tabular-nums"
                style={{ borderColor: bad ? c.danger : c.line, color: bad ? c.danger : c.ink, backgroundColor: c.ground }}
              />
            </View>
          );
        })}
      </AppCard>

      {notes.length > 0 ? (
        <View accessibilityLiveRegion="polite" className="gap-1">
          {notes.map((n) => (
            <Text key={n.text} className="text-caption" style={{ color: toneColor[n.tone] }}>
              {n.text}
            </Text>
          ))}
        </View>
      ) : null}

      {askBlock ? (
        <View>
          <Text className="mb-2 text-callout font-semibold text-ink dark:text-ink-dark">When did this course run?</Text>
          <View className="flex-row gap-2">
            {BLOCKS.map((b) => {
              const active = block === b.value;
              return (
                <Pressable
                  key={b.label}
                  onPress={() => setBlock(b.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  className="min-h-[44px] flex-1 items-center justify-center rounded-sm border px-2 active:opacity-70"
                  style={{ borderColor: active ? c.brand : c.line, backgroundColor: active ? c.brandTint : c.surface }}
                >
                  <Text className="text-caption font-semibold" style={{ color: active ? c.brandInk : c.ink }}>
                    {b.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <AppButton
        label="Save marks"
        loading={save.isPending}
        disabled={(!dirty && !askBlock) || invalid}
        onPress={onSave}
      />
      {dirty ? (
        <AppButton
          label="Undo changes"
          variant="ghost"
          disabled={save.isPending}
          onPress={() => {
            setDraft(saved);
            setRefusal(null);
          }}
        />
      ) : null}
    </View>
  );
}
