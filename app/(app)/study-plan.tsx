/**
 * F13 — Study Plan board.
 *
 * Container keeps all data logic (React Query, the local draft, validation).
 * Every visual block lives in `src/modules/planning/`.
 *
 * The web board is nine drag-and-drop columns. On a phone the same model is
 * kept but the interaction changes: terms are accordions, and a course moves
 * through the action sheet (the spec forbids drag-and-drop).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { useThemeScheme } from "@/stores/theme";
import { ChevronDown, ChevronUp, Lock, PlusCircle } from "lucide-react-native";

import { ScreenHeader, goBack } from "@/components/ScreenHeader";
import { ErrorState } from "@/components/ui/states";
import { apiErrorMessage } from "@/lib/apiError";
import { usePersistBoard } from "@/lib/queries/planning";
import { useThemeColors } from "@/theme/colors";
import { CourseActionSheet } from "@/modules/planning/components/CourseActionSheet";
import { PlanToolbar } from "@/modules/planning/components/PlanToolbar";
import { SubmissionsList } from "@/modules/planning/components/SubmissionsList";
import { TermCard } from "@/modules/planning/components/TermCard";
import { ValidationBanner } from "@/modules/planning/components/ValidationBanner";
import { PlanVersionsSheet } from "@/modules/planning/components/PlanVersionsSheet";
import { PlanSkeleton } from "@/modules/planning/components/PlanSkeleton";
import { useStudyPlanBoard } from "@/modules/planning/hooks/useStudyPlanBoard";
import { buildStudyPlanXlsx, type XlsxRow } from "@/modules/planning/utils/studyPlanXlsx";
import { exportXlsx } from "@/modules/planning/utils/exportXlsx";
import { hasEnded } from "@/modules/planning/utils/termSemesters";
import { BOARD_POOL, validateBoard, type PlanItem } from "@/modules/planning/utils/validateBoard";
import { validateStudyPlan } from "@/lib/api/planning";
import type { CurriculumPlan } from "@/types";

/** "Unsaved changes" comparison: everything is a placement or a terms count. */
export default function StudyPlanBoardScreen() {
  const c = useThemeColors();
  const isDark = useThemeScheme() === "dark";

  const board = useStudyPlanBoard();
  const persist = usePersistBoard();

  const [expanded, setExpanded] = useState<Set<number> | null>(null);
  const [selected, setSelected] = useState<PlanItem | null>(null);
  const [versionsFor, setVersionsFor] = useState<CurriculumPlan | null>(null);
  const [poolOpen, setPoolOpen] = useState(false);

  const [checked, setChecked] = useState(false);
  const [backendIssues, setBackendIssues] = useState<string[]>([]);
  const [backendError, setBackendError] = useState<string | null>(null);
  /** True when Validate ran before any term was saved: not an error, a next step. */
  const [needsSave, setNeedsSave] = useState(false);
  const [backendLoading, setBackendLoading] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [exportPath, setExportPath] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  }, []);
  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  /* ── the board's columns ─────────────────────────────────────────── */

  const placed = board.items.filter((c) => c.semesterNumber > 0);
  const pool = board.items.filter((c) => c.semesterNumber === BOARD_POOL);

  const byTerm = useMemo(() => {
    const map = new Map<number, PlanItem[]>();
    for (const c of placed) {
      const list = map.get(c.semesterNumber) ?? [];
      list.push(c);
      map.set(c.semesterNumber, list);
    }
    return map;
  }, [placed]);

  /** Term numbers that hold something, or have a semester to save into. */
  const termNumbers = useMemo(() => {
    const set = new Set<number>();
    for (let i = 1; i <= Math.max(board.orderedSemesters.length, ...byTerm.keys(), 1); i++) set.add(i);
    for (const n of byTerm.keys()) set.add(n);
    return [...set].sort((a, b) => a - b);
  }, [board.orderedSemesters.length, byTerm]);

  /** Until the student touches a card, the first term still to come is open. */
  const firstOpenTerm = termNumbers.find((n) => !hasEnded(board.orderedSemesters[n - 1], board.today)) ?? 1;
  const openTerms = expanded ?? new Set([firstOpenTerm]);

  /* ── validation ─────────────────────────────────────────────────── */

  const localIssues = useMemo(() => {
    if (!board.data) return [];
    // The pool counts too: a prerequisite left there still has to be placed.
    return validateBoard(board.items, board.data.passedCodes, firstOpenTerm);
  }, [board.items, board.data, firstOpenTerm]);

  const issueCodes = useMemo(() => new Set(localIssues.map((i) => i.code)), [localIssues]);

  /** Runs both checks: the local order check and the backend's own validator. */
  const runValidation = useCallback(async () => {
    setChecked(true);
    setBackendIssues([]);
    setBackendError(null);
    setNeedsSave(false);

    // The backend validator only knows saved plans, so it runs on each term's
    // current plan. Nothing saved yet means nothing to ask it about.
    const planIds = termNumbers
      .map((n) => {
        const semester = board.orderedSemesters[n - 1];
        return semester ? board.planBySemester.get(semester.id)?.header.id : undefined;
      })
      .filter((id): id is string => !!id);

    if (planIds.length === 0) {
      setNeedsSave(true);
      return;
    }

    setBackendLoading(true);
    const collected: string[] = [];
    const failures: string[] = [];
    for (const id of planIds) {
      try {
        collected.push(...(await validateStudyPlan(id)));
      } catch (error) {
        failures.push(apiErrorMessage(error));
      }
    }
    setBackendIssues([...new Set(collected)]);
    setBackendError(failures.length > 0 ? failures[0] : null);
    setBackendLoading(false);
  }, [board.orderedSemesters, board.planBySemester, termNumbers]);

  /* ── saving and submitting ──────────────────────────────────────── */

  /**
   * Saves every term still to come, then optionally submits the saved plans.
   * Finished semesters and courses already passed are history, not a plan. A
   * semester the school has not created yet can be sent (the backend creates
   * it) but not saved as a draft, so that is reported. A failed term never
   * stops the next one.
   */
  const persistBoard = useCallback(
    (submit: boolean) => {
      const terms = termNumbers
        .map((n) => ({ semesterNumber: n, semester: board.orderedSemesters[n - 1], courseIds: (byTerm.get(n) ?? []).filter((c) => !board.data?.passedCodes.has(c.code.toUpperCase())).map((c) => c.courseId) }))
        .filter((t) => t.courseIds.length > 0 && !hasEnded(t.semester, board.today));

      const missing = submit ? [] : terms.filter((t) => !t.semester?.id).map((t) => t.semester?.name ?? `Term ${t.semesterNumber}`);
      const savable = submit ? terms : terms.filter((t) => !!t.semester?.id);
      if (savable.length === 0) {
        notify("Nothing to save yet: place some courses in an upcoming term first.");
        return;
      }

      persist.mutate(
        { terms: savable.map((t) => ({ semesterNumber: t.semesterNumber, semester: t.semester!, courseIds: t.courseIds })), submit },
        {
          onSuccess: (results) => {
            const failed = results.filter((r) => r.error);
            const ok = results.filter((r) => !r.error);
            if (failed.length === 0) {
              notify(submit ? `Sent ${ok.length} term${ok.length === 1 ? "" : "s"} to your advisor` : `Saved ${ok.length} term${ok.length === 1 ? "" : "s"}`);
            } else {
              // Name exactly which term failed and why (the spec's partial-save case).
              const names = failed.map((f) => `Term ${f.semesterNumber}: ${f.error}`).join("\n");
              notify(
                ok.length > 0
                  ? `Saved ${ok.length}, but ${failed.length} failed:\n${names}`
                  : `Could not save:\n${names}`,
              );
            }
            if (missing.length > 0) {
              notify(`Saved ${ok.length} term${ok.length === 1 ? "" : "s"}. ${missing.join(", ")} not open yet: kept on this device until you send the plan.`);
            }
            setChecked(false);
          },
          onError: (error) => notify(apiErrorMessage(error)),
        },
      );
    },
    [board.data, board.orderedSemesters, board.today, byTerm, termNumbers, notify, persist],
  );

  /** Sends only when the order check is clean: a bad order wastes the advisor's time. */
  const handleSubmit = useCallback(() => {
    if (localIssues.length > 0) {
      setChecked(true);
      notify("Fix the prerequisite order first — see the issues above.");
      return;
    }
    persistBoard(true);
  }, [localIssues.length, persistBoard, notify]);

  /* ── export ────────────────────────────────────────────────────── */

  const handleExport = useCallback(async () => {
    const rows: XlsxRow[] = [["Semester", "Course Code", "Course Name", "Credits", "Status"]];
    for (const n of termNumbers) {
      const semester = board.orderedSemesters[n - 1];
      const label = semester?.name ?? `Term ${n}`;
      for (const course of byTerm.get(n) ?? []) {
        rows.push([label, course.code, course.name, course.credits, issueCodes.has(course.code) ? "PREREQUISITE ISSUE" : "Planned"]);
      }
    }
    if (pool.length > 0) {
      for (const course of pool) rows.push(["Course Pool", course.code, course.name, course.credits, "Not placed"]);
    }
    const plannedCredits = placed.reduce((sum, c) => sum + c.credits, 0);
    rows.push([]);
    rows.push(["Total planned credits", plannedCredits]);

    setExporting(true);
    setExportPath(null);
    try {
      const bytes = buildStudyPlanXlsx(rows);
      const outcome = await exportXlsx(`study-plan-${new Date().toISOString().slice(0, 10)}`, bytes);
      if (outcome.shared) notify("Study plan exported.");
      else {
        setExportPath(outcome.uri);
        notify("Sharing is unavailable on this device. The file is saved below.");
      }
    } catch (error) {
      notify(apiErrorMessage(error));
    } finally {
      setExporting(false);
    }
  }, [board.orderedSemesters, byTerm, termNumbers, pool, placed, issueCodes, notify]);

  /* ── rendering ────────────────────────────────────────────────── */

  if (board.isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        <ScreenHeader title="Study plan" subtitle="Plan your terms" onBack={goBack} />
        <PlanSkeleton />
      </SafeAreaView>
    );
  }

  if (board.isError || !board.data) {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        <ScreenHeader title="Study plan" subtitle="Plan your terms" onBack={goBack} />
        <View className="flex-1 px-5 pt-6">
          <ErrorState
            title="Could not load your study plan"
            message="Check your connection and try again."
            onRetry={() => board.refetch()}
            retrying={board.isRefetching}
          />
        </View>
      </SafeAreaView>
    );
  }

  const busy = persist.isPending || exporting;
  const draftLabel = board.draft
    ? `Draft saved on this device · ${new Date(board.draft.savedAt).toLocaleString()}`
    : "No draft yet";

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <ScreenHeader
        title="Study plan"
        subtitle={`${placed.length} placed · ${placed.reduce((s, course) => s + course.credits, 0)} credits`}
        onBack={goBack}
        right={
          board.isRefetching ? (
            <Text className="text-label text-ink-muted dark:text-ink-muted-dark">Updating…</Text>
          ) : undefined
        }
      />

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 48 }}
        refreshControl={
          <RefreshControl
            refreshing={board.isRefetching}
            onRefresh={() => board.refetch()}
            tintColor={c.brand}
          />
        }
      >
        <View className="px-5 pt-3">
          <PlanToolbar
            onValidate={() => void runValidation()}
            onSave={() => persistBoard(false)}
            onSubmit={handleSubmit}
            onExport={() => void handleExport()}
            onReset={() => {
              board.reset();
              setChecked(false);
              notify("Draft cleared: every course is back in its curriculum term.");
            }}
            busy={busy}
            validating={backendLoading}
            saving={persist.isPending && !persist.variables?.submit}
            submitting={persist.isPending && !!persist.variables?.submit}
            exporting={exporting}
            hasCourses={placed.length > 0}
            isDark={isDark}
          />

          <View className="mt-3 flex-row items-center gap-1.5">
            <Lock size={13} color={c.inkFaint} />
            <Text className="flex-1 text-label text-ink-faint dark:text-ink-faint-dark">
              {draftLabel} · the draft stays on this device until you save or send it.
            </Text>
          </View>

          {exportPath ? (
            <View className="mt-3 rounded-sm border border-line px-3 py-2.5 dark:border-line-dark">
              <Text className="text-label text-ink-faint dark:text-ink-faint-dark">Saved file</Text>
              <Text selectable className="mt-0.5 text-caption text-ink dark:text-ink-dark">
                {exportPath}
              </Text>
            </View>
          ) : null}

          <View className="mt-4">
            <ValidationBanner
              localIssues={localIssues}
              backendIssues={backendIssues}
              backendLoading={backendLoading}
              backendError={backendError}
              needsSave={needsSave}
              checked={checked}
              onDismiss={() => setChecked(false)}
            />
          </View>
        </View>

        {/* ── terms ── */}
        <View className="px-5 pt-6">
          <Text accessibilityRole="header" className="text-headline text-ink dark:text-ink-dark">
            Terms
          </Text>
          <Text className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark">
            Tap a term to open it, tap a course to move it
          </Text>

          <View className="mt-3 gap-3">
            {termNumbers.map((n) => {
              const semester = board.orderedSemesters[n - 1] ?? null;
              const courses = byTerm.get(n) ?? [];
              const isOpen = openTerms.has(n);
              return (
                <TermCard
                  key={n}
                  semesterNumber={n}
                  semester={semester}
                  courses={courses}
                  issueCodes={issueCodes}
                  status={semester ? (board.planBySemester.get(semester.id)?.header.status ?? null) : null}
                  expanded={isOpen}
                  onToggle={() =>
                    setExpanded((prev) => {
                      const next = new Set(prev ?? openTerms);
                      if (next.has(n)) next.delete(n);
                      else next.add(n);
                      return next;
                    })
                  }
                  onCoursePress={setSelected}
                  isDark={isDark}
                />
              );
            })}
          </View>
        </View>

        {/* ── course pool ── */}
        <View className="px-5 pt-6">
          <Pressable
            onPress={() => setPoolOpen((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: poolOpen }}
            accessibilityLabel={`${poolOpen ? "Hide" : "Show"} the course pool, ${pool.length} courses`}
            className="min-h-[44px] flex-row items-center gap-2 active:opacity-70"
          >
            <Text className="flex-1 text-headline text-ink dark:text-ink-dark">Course pool</Text>
            <View className="rounded-full bg-neutral-tint px-2.5 py-0.5 dark:bg-neutral-tint-dark">
              <Text className="text-label tabular-nums text-brand-ink dark:text-brand-ink-dark">
                {pool.length}
              </Text>
            </View>
            {poolOpen ? (
              <ChevronUp size={20} color={c.inkMuted} />
            ) : (
              <ChevronDown size={20} color={c.inkMuted} />
            )}
          </Pressable>
          <Text className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark">
            Courses not placed in any term
          </Text>

          {poolOpen ? (
            <View className="mt-3 gap-1.5">
              {pool.length === 0 ? (
                <Text className="py-3 text-caption text-ink-faint dark:text-ink-faint-dark">
                  Every course is placed. Remove one from a term to see it here.
                </Text>
              ) : (
                pool.map((course) => (
                  <Pressable
                    key={course.courseId}
                    onPress={() => setSelected(course)}
                    accessibilityRole="button"
                    accessibilityLabel={`${course.code} ${course.name}. Place in a term.`}
                    className="min-h-[44px] flex-row items-center gap-2 rounded-sm border border-line px-3 py-2.5 active:opacity-70 dark:border-line-dark"
                  >
                    <Text className="text-label tabular-nums text-brand-ink dark:text-brand-ink-dark">
                      {course.code}
                    </Text>
                    <Text className="flex-1 text-callout text-ink dark:text-ink-dark" numberOfLines={1}>
                      {course.name}
                    </Text>
                    <Text className="text-label tabular-nums text-ink-faint dark:text-ink-faint-dark">
                      {course.credits} cr
                    </Text>
                    <PlusCircle size={17} color={c.inkMuted} />
                  </Pressable>
                ))
              )}
            </View>
          ) : null}
        </View>

        {/* ── submissions ── */}
        <View className="px-5 pt-6">
          <Text accessibilityRole="header" className="text-headline text-ink dark:text-ink-dark">
            Your submissions
          </Text>
          <Text className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark">
            Tap one to see its versions and the advisor&apos;s notes
          </Text>
          <View className="mt-3">
            <SubmissionsList plans={board.plans} isDark={isDark} onOpenVersions={setVersionsFor} />
          </View>
        </View>

        <Text className="mt-6 px-5 text-center text-label text-ink-faint dark:text-ink-faint-dark">
          Keep each term to 14–18 credits so you stay on track for graduation.
        </Text>
      </ScrollView>

      <CourseActionSheet
        course={selected}
        semesters={board.orderedSemesters}
        today={board.today}
        currentTerm={selected?.semesterNumber ?? BOARD_POOL}
        onClose={() => setSelected(null)}
        onMove={(courseId, semesterNumber) => {
          board.place(courseId, semesterNumber);
          if (semesterNumber > 0) {
            setExpanded((prev) => new Set(prev ?? openTerms).add(semesterNumber));
          }
        }}
        isDark={isDark}
      />

      <PlanVersionsSheet plan={versionsFor} onClose={() => setVersionsFor(null)} isDark={isDark} />

      {toast ? (
        <View className="absolute bottom-6 left-4 right-4" pointerEvents="none">
          <View
            accessibilityRole="alert"
            className="rounded-md bg-ink px-4 py-3 dark:bg-ink-dark"
          >
            <Text className="text-caption font-semibold text-ground dark:text-ground-dark">
              {toast}
            </Text>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}
