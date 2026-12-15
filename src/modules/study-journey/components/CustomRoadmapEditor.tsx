/**
 * The custom planner: the student's own arrangement of a roadmap, edited in
 * place and saved as the CUSTOM version.
 *
 * Ported from faaps-fe `CustomRoadmapEditor.tsx` + `CustomRoadmapTermSection.tsx`.
 * Web drags course chips between columns; a phone cannot, so each course card
 * opens an action sheet instead: "Move to term…", "Target score", "Remove",
 * and a "Restore" list of the courses of the base version that are not placed.
 *
 * Known limitation (backend): `PUT /roadmap/custom` only keeps courses that
 * exist in the base roadmap (`saveCustom` looks each id up in `base.roadmap()`),
 * so the restore list only offers the base version's courses, never arbitrary
 * curriculum courses.
 */
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/ui/Text";
import { ChevronDown, ChevronUp, Plus, RotateCcw, Trash2, X } from "lucide-react-native";

import { AppBadge } from "@/components/ui/AppBadge";
import { AppButton } from "@/components/ui/AppButton";
import { Sheet } from "@/components/ui/sheet";
import { useThemeColors } from "@/theme/colors";
import type { AiRoadmap, AiRoadmapCourse } from "@/types/ai";
import { scoreText } from "../format";
import {
  buildTermOptions,
  computeProjectedGpa,
  computeTermTargetGpa,
  parseScoreInput,
  termLabel,
} from "../helpers/customRoadmapPreview";
import { validateRoadmap, type RoadmapIssue } from "../helpers/roadmapValidation";

interface CustomRoadmapEditorProps {
  base: AiRoadmap;
  targetGpa: number | null;
  saving: boolean;
  onSave: (input: {
    terms: { semesterCode: string; courseIds: string[] }[];
    targetGpa: number | null;
    courseTargetScores: Record<string, number>;
  }) => void;
  onCancel: () => void;
  /** Courses already passed, for the prerequisite check. */
  passedCodes?: Set<string>;
}

export function CustomRoadmapEditor({
  base,
  targetGpa,
  saving,
  onSave,
  onCancel,
  passedCodes,
}: CustomRoadmapEditorProps) {  const c = useThemeColors();
  const termOptions = useMemo(() => buildTermOptions(base), [base]);

  // courseId → term code. Starts from the base version's own arrangement.
  const [placement, setPlacement] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const semester of base.semesters) {
      for (const course of semester.courses ?? []) initial[course.courseId] = semester.semesterCode;
    }
    return initial;
  });
  const [scores, setScores] = useState<Record<string, string>>({});
  const [openTerms, setOpenTerms] = useState<Set<string>>(
    () => new Set(base.semesters.slice(0, 1).map((s) => s.semesterCode)),
  );
  const [selected, setSelected] = useState<AiRoadmapCourse | null>(null);
  /** Which course's score field is being edited. */
  const [scoring, setScoring] = useState<AiRoadmapCourse | null>(null);
  const [scoreDraft, setScoreDraft] = useState("");
  const [restoring, setRestoring] = useState(false);
  /** Filter of the restore list (code or name). */
  const [restoreQuery, setRestoreQuery] = useState("");

  const courseById = useMemo(() => {
    const map = new Map<string, AiRoadmapCourse>();
    for (const semester of base.semesters) for (const course of semester.courses ?? []) map.set(course.courseId, course);
    return map;
  }, [base]);

  const grouped = useMemo(() => {
    return termOptions.map((code) => {
      const ids = Object.keys(placement).filter((id) => placement[id] === code);
      const list = ids.map((id) => courseById.get(id)).filter((x): x is AiRoadmapCourse => !!x);
      return [code, list] as [string, AiRoadmapCourse[]];
    });
  }, [termOptions, placement, courseById]);

  const nonEmpty = useMemo(() => grouped.filter(([, list]) => list.length > 0), [grouped]);
  const placedIds = useMemo(() => new Set(Object.keys(placement)), [placement]);
  const unplaced = useMemo(
    () => Array.from(courseById.values()).filter((course) => !placedIds.has(course.courseId)),
    [courseById, placedIds],
  );

  /** The restore list, filtered by the search box. */
  const restoreResults = useMemo(() => {
    const q = restoreQuery.trim().toLowerCase();
    if (!q) return unplaced;
    return unplaced.filter(
      (course) =>
        course.courseCode.toLowerCase().includes(q) || course.courseName.toLowerCase().includes(q),
    );
  }, [unplaced, restoreQuery]);

  const totalCredits = useMemo(
    () => nonEmpty.reduce((sum, [, list]) => sum + list.reduce((s, x) => s + x.credits, 0), 0),
    [nonEmpty],
  );
  const projectedGpa = useMemo(() => computeProjectedGpa(nonEmpty, scores), [nonEmpty, scores]);

  const issues: RoadmapIssue[] = useMemo(() => {
    const items = nonEmpty.flatMap(([, list], index) => list.map((course) => ({ course, term: index + 1 })));
    return validateRoadmap(items, passedCodes ?? new Set());
  }, [nonEmpty, passedCodes]);
  const issueByCourse = useMemo(() => new Map(issues.map((i) => [i.courseId, i.message])), [issues]);

  const invalidScores = Object.values(scores).filter((raw) => parseScoreInput(raw).invalid).length;

  const moveTo = (course: AiRoadmapCourse, code: string) => {
    setPlacement((prev) => ({ ...prev, [course.courseId]: code }));
    setSelected(null);
    setOpenTerms((prev) => new Set(prev).add(code));
  };

  const remove = (course: AiRoadmapCourse) => {
    setPlacement((prev) => {
      const next = { ...prev };
      delete next[course.courseId];
      return next;
    });
    setSelected(null);
  };

  const restore = (course: AiRoadmapCourse) => {
    const original = base.semesters.find((s) => (s.courses ?? []).some((x) => x.courseId === course.courseId));
    if (!original) return;
    setPlacement((prev) => ({ ...prev, [course.courseId]: original.semesterCode }));
    setRestoring(false);
    setOpenTerms((prev) => new Set(prev).add(original.semesterCode));
  };

  const commitScore = () => {
    if (!scoring) return;
    const { value, invalid } = parseScoreInput(scoreDraft);
    if (invalid) return;
    setScores((prev) => {
      const next = { ...prev };
      if (value == null) delete next[scoring.courseId];
      else next[scoring.courseId] = String(value);
      return next;
    });
    setScoring(null);
  };

  const save = () => {
    const courseTargetScores: Record<string, number> = {};
    for (const [id, raw] of Object.entries(scores)) {
      const { value, invalid } = parseScoreInput(raw);
      if (!invalid && value != null) courseTargetScores[id] = value;
    }
    onSave({
      terms: nonEmpty.map(([semesterCode, list]) => ({ semesterCode, courseIds: list.map((x) => x.courseId) })),
      targetGpa,
      courseTargetScores,
    });
  };

  const toggleTerm = (code: string) => {
    setOpenTerms((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  return (
    <View className="gap-2.5">
      <View className="rounded-2xl border border-line bg-surface px-4 py-3 dark:border-line-dark dark:bg-surface-dark">
        <Text className="text-[13px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
          Customize your roadmap
        </Text>
        <Text className="mt-1 text-[11px] leading-4 text-ink-muted dark:text-ink-muted-dark">
          Tap a course to move it to another term, set its target score or remove it. You edit a copy of the{" "}
          {base.title || "roadmap"}.
        </Text>
        <View className="mt-2 flex-row flex-wrap items-center gap-1.5">
          <AppBadge label={`${nonEmpty.length} terms`} tone="neutral" />
          <AppBadge label={`${totalCredits} credits`} tone="neutral" />
          {projectedGpa != null ? <AppBadge label={`Projected ${projectedGpa.toFixed(2)}`} tone="primary" /> : null}
          {issues.length > 0 ? <AppBadge label={`${issues.length} prerequisite issues`} tone="warning" /> : null}
        </View>
      </View>

      {nonEmpty.map(([code, list]) => {
        const open = openTerms.has(code);
        const credits = list.reduce((sum, x) => sum + x.credits, 0);
        const termTarget = computeTermTargetGpa(list, scores);
        return (
          <View
            key={code}
            className="overflow-hidden rounded-2xl border border-line bg-surface dark:border-line-dark dark:bg-surface-dark"
          >
            <Pressable
              onPress={() => toggleTerm(code)}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              accessibilityLabel={`${termLabel(code)}, ${list.length} courses`}
              className="flex-row items-center gap-2 px-3.5 py-2.5 active:opacity-80"
            >
              <Text className="text-[13px] tabular-nums text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
                {code}
              </Text>
              <Text className="flex-1 text-[10px] tabular-nums text-ink-muted dark:text-ink-muted-dark">
                {list.length} courses · {credits} cr{termTarget != null ? ` · aim ${termTarget.toFixed(2)}` : ""}
              </Text>
              {open ? <ChevronUp size={16} color={c.inkMuted} /> : <ChevronDown size={16} color={c.inkMuted} />}
            </Pressable>

            {open ? (
              <View className="gap-1.5 px-3 pb-3">
                {list.map((course) => {
                  const score = scores[course.courseId];
                  const { invalid } = parseScoreInput(score);
                  const issue = issueByCourse.get(course.courseId);
                  return (
                    <Pressable
                      key={course.courseId}
                      onPress={() => setSelected(course)}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${course.courseCode}`}
                      className="rounded-xl border border-line px-3 py-2 active:opacity-70 dark:border-line-dark"
                    >
                      <View className="flex-row items-center gap-2">
                        <Text className="text-[11px] tabular-nums" style={{ color: c.brandInk, fontWeight: "700" }}>
                          {course.courseCode}
                        </Text>
                        <Text className="flex-1 text-[11px] text-ink dark:text-ink-dark" numberOfLines={1}>
                          {course.courseName}
                        </Text>
                        <Text className="text-[10px] tabular-nums text-ink-muted dark:text-ink-muted-dark">
                          {course.credits} cr
                        </Text>
                        {score ? (
                          <View className="rounded-full bg-brand-tint px-1.5 py-0.5 dark:bg-brand-tint-dark">
                            <Text className="text-[10px] tabular-nums" style={{ color: c.brandInk, fontWeight: "700" }}>
                              {invalid ? "!" : scoreText(Number(score))}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      {issue ? (
                        <Text className="mt-1 text-[10px] leading-[14px]" style={{ color: "#B45309", fontWeight: "600" }}>
                          {issue}
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
        );
      })}

      <Pressable
        onPress={() => setRestoring(true)}
        disabled={unplaced.length === 0}
        accessibilityRole="button"
        accessibilityLabel="Restore a removed course"
        className="flex-row items-center justify-center gap-1.5 rounded-2xl border border-dashed py-2.5 active:opacity-70"
        style={{ borderColor: c.line, opacity: unplaced.length === 0 ? 0.5 : 1 }}
      >
        <RotateCcw size={13} color={c.inkMuted} />
        <Text className="text-[12px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "600" }}>
          {unplaced.length > 0 ? `Restore a course (${unplaced.length})` : "Nothing removed"}
        </Text>
      </Pressable>

      {invalidScores > 0 ? (
        <Text className="text-[11px]" style={{ color: "#B91C1C", fontWeight: "600" }}>
          {invalidScores} target scores are invalid (0–10). Fix them before saving.
        </Text>
      ) : null}

      <View className="flex-row gap-2">
        <View className="flex-1">
          <AppButton label="Cancel" variant="outline" onPress={onCancel} disabled={saving} />
        </View>
        <View className="flex-1">
          <AppButton
            label="Save roadmap"
            onPress={save}
            loading={saving}
            disabled={saving || nonEmpty.length === 0 || invalidScores > 0}
          />
        </View>
      </View>

      {/* Course actions. */}
      <Sheet open={!!selected} onClose={() => setSelected(null)}>
        {selected ? (
          <View className="gap-2 pb-2">
            <View className="flex-row items-center gap-2">
              <Text className="flex-1 text-[15px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
                {selected.courseCode}
              </Text>
              <Pressable onPress={() => setSelected(null)} hitSlop={10} accessibilityLabel="Close">
                <X size={18} color={c.inkMuted} />
              </Pressable>
            </View>
            <Text className="-mt-1 text-[11px] text-ink-muted dark:text-ink-muted-dark">{selected.courseName}</Text>

            <View className="mt-1 flex-row gap-2">
              <Pressable
                onPress={() => {
                  setScoreDraft(scores[selected.courseId] ?? "");
                  setScoring(selected);
                  setSelected(null);
                }}
                accessibilityRole="button"
                className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-line py-2.5 active:opacity-70 dark:border-line-dark"
              >
                <Plus size={13} color={c.ink} />
                <Text className="text-[12px] text-ink dark:text-ink-dark" style={{ fontWeight: "600" }}>
                  Target score
                </Text>
              </Pressable>
              <Pressable
                onPress={() => remove(selected)}
                accessibilityRole="button"
                className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-red-200 py-2.5 active:opacity-70 dark:border-red-900"
              >
                <Trash2 size={13} color="#B91C1C" />
                <Text className="text-[12px]" style={{ color: "#B91C1C", fontWeight: "600" }}>
                  Remove
                </Text>
              </Pressable>
            </View>

            <Text className="mt-2 text-[11px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "600" }}>
              Move to term
            </Text>
            <View className="flex-row flex-wrap gap-1.5">
              {termOptions.map((code) => {
                const current = placement[selected.courseId] === code;
                return (
                  <Pressable
                    key={code}
                    onPress={() => moveTo(selected, code)}
                    disabled={current}
                    accessibilityRole="button"
                    accessibilityState={{ selected: current }}
                    className="rounded-lg border px-2.5 py-1.5"
                    style={{ borderColor: current ? c.brand : c.line, backgroundColor: current ? c.brandTint : c.surface }}
                  >
                    <Text
                      className="text-[11px] tabular-nums"
                      style={{ color: current ? c.brandInk : c.ink, fontWeight: "600" }}
                    >
                      {code}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
      </Sheet>

      {/* Target score input. */}
      <Sheet open={!!scoring} onClose={() => setScoring(null)}>
        {scoring ? (
          <View className="gap-2 pb-2">
            <Text className="text-[15px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
              Target score · {scoring.courseCode}
            </Text>
            <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark">
              A score from 0 to 10. Leave it empty to clear it.
            </Text>
            <TextInput
              value={scoreDraft}
              onChangeText={setScoreDraft}
              keyboardType="decimal-pad"
              placeholder="e.g. 8.5"
              placeholderTextColor={c.inkFaint}
              accessibilityLabel="Target score"
              className="rounded-xl border border-line bg-surface px-3 py-2.5 text-[14px] text-ink dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark"
            />
            {parseScoreInput(scoreDraft).invalid ? (
              <Text className="text-[11px]" style={{ color: "#B91C1C", fontWeight: "600" }}>
                Enter a number between 0 and 10.
              </Text>
            ) : null}
            <AppButton label="Apply" onPress={commitScore} disabled={parseScoreInput(scoreDraft).invalid} />
          </View>
        ) : null}
      </Sheet>

      {/* Restore list. */}
      <Sheet open={restoring} onClose={() => setRestoring(false)}>
        <View className="gap-2 pb-2">
          <Text className="text-[15px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
            Restore a course
          </Text>
          <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark">
            Only courses of the version you started from can be restored.
          </Text>
          <TextInput
            value={restoreQuery}
            onChangeText={setRestoreQuery}
            placeholder="Search by code or name"
            placeholderTextColor={c.inkFaint}
            accessibilityLabel="Search courses to restore"
            className="rounded-xl border border-line bg-surface px-3 py-2 text-[13px] text-ink dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark"
          />
          {restoreResults.length === 0 ? (
            <Text className="py-4 text-center text-[12px] text-ink-muted dark:text-ink-muted-dark">
              {unplaced.length === 0 ? "Every course is placed." : "No course matches that search."}
            </Text>
          ) : (
            restoreResults.map((course) => (
              <Pressable
                key={course.courseId}
                onPress={() => restore(course)}
                accessibilityRole="button"
                accessibilityLabel={`Restore ${course.courseCode}`}
                className="flex-row items-center gap-2 rounded-xl border border-line px-3 py-2.5 active:opacity-70 dark:border-line-dark"
              >
                <Text className="text-[11px] tabular-nums" style={{ color: c.brandInk, fontWeight: "700" }}>
                  {course.courseCode}
                </Text>
                <Text className="flex-1 text-[12px] text-ink dark:text-ink-dark" numberOfLines={1}>
                  {course.courseName}
                </Text>
                <Text className="text-[10px] text-ink-muted dark:text-ink-muted-dark">{course.credits} cr</Text>
              </Pressable>
            ))
          )}
        </View>
      </Sheet>
    </View>
  );
}
