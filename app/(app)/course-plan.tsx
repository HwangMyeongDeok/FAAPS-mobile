/**
 * F14 — the learning plan of ONE course.
 *
 * Route params: `courseId` (or `course`, a course code, as in the web's
 * `/student/learning-plan?course=CODE`).
 *
 * The plan is picked from the plans list by course, so after every save
 * (which creates a new version with a new id) the screen — and every tick
 * that follows — uses the newest version. Tasks are grouped like the web
 * board: "To do" then "Completed", each in plan order; up/down buttons
 * reorder within a group. Every add/edit/delete/reorder posts the whole
 * task list, i.e. saves a new version.
 */
import { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { BookX, ClipboardList, History, Plus } from "lucide-react-native";
import { useIsMutating } from "@tanstack/react-query";
import { useFocusEffect, useLocalSearchParams } from "expo-router";

import { ScreenHeader, goBack } from "@/components/ScreenHeader";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/ui/states";
import { Progress } from "@/components/ui/progress";
import { AppButton } from "@/components/ui/AppButton";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { apiErrorMessage } from "@/lib/apiError";
import { confirmAction } from "@/lib/confirm";
import {
  useCourseLearningPlans,
  useSaveCourseLearningPlan,
  useToggleCourseLearningTask,
} from "@/lib/queries/course-learning-plan";
import { toast } from "@/lib/toast";
import { useCurriculumCourses } from "@/modules/curriculum/hooks/useGroupedCourses";
import {
  MAX_TASKS,
  ORANGE,
  draftToInput,
  progressLabel,
  progressOf,
  taskToDraft,
  type TaskDraft,
} from "@/modules/learning-plans/format";
import { CourseGradesPanel } from "@/modules/learning-plans/components/CourseGradesPanel";
import { PlanTaskRow } from "@/modules/learning-plans/components/PlanTaskRow";
import { TaskFormSheet } from "@/modules/learning-plans/components/TaskFormSheet";
import { VersionsSheet } from "@/modules/learning-plans/components/VersionsSheet";
import { useThemeColors } from "@/theme/colors";
import type { CourseLearningPlan, CoursePlanTask, CoursePlanTaskInput } from "@/types/course-learning-plan";

const TICK_SCOPE = "course-plan-task-";

function taskInput(t: CoursePlanTask): CoursePlanTaskInput {
  return { title: t.title, description: t.description, dueDate: t.dueDate, resourceUrl: t.resourceUrl };
}

export default function CoursePlanScreen() {
  const params = useLocalSearchParams<{ courseId?: string; course?: string; view?: string }>();
  const [view, setView] = useState<"tasks" | "marks">(params.view === "marks" ? "marks" : "tasks");
  const c = useThemeColors();

  const plans = useCourseLearningPlans({ poll: true });
  const curriculum = useCurriculumCourses();
  const save = useSaveCourseLearningPlan();
  const ticking = useIsMutating({ predicate: (m) => m.options.scope?.id?.startsWith(TICK_SCOPE) ?? false });

  // Ticks made on the web show up when the student comes back to the screen.
  useFocusEffect(
    useCallback(() => {
      void plans.refetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const code = params.course?.toUpperCase();
  const plan: CourseLearningPlan | undefined = (plans.data ?? []).find((p) =>
    params.courseId ? p.header.courseId === params.courseId : p.header.courseCode.toUpperCase() === code,
  );
  const course = (curriculum.data ?? []).find((x) =>
    params.courseId ? x.courseId === params.courseId : x.code.toUpperCase() === code,
  );
  const courseId = plan?.header.courseId ?? course?.courseId ?? params.courseId ?? null;
  const courseCode = plan?.header.courseCode ?? course?.code ?? code ?? "";
  const courseName = plan?.header.courseName ?? course?.name ?? "";
  const courseLabel = [courseCode, courseName].filter(Boolean).join(" · ");

  const tasks = useMemo(() => plan?.tasks ?? [], [plan]);
  const todo = tasks.filter((t) => !t.completed);
  const done = tasks.filter((t) => t.completed);
  const { completed, total, percent } = progressOf(tasks);

  // Form + sheets
  const [form, setForm] = useState<{ mode: "add" | "edit"; index?: number } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [history, setHistory] = useState(false);

  // Editing waits for in-flight ticks (they target the current version id),
  // and ticking waits for a save (it is about to create a new id).
  const busy = save.isPending || ticking > 0;

  const persist = (next: CoursePlanTaskInput[], success: string, onDone?: () => void) => {
    if (!courseId) return;
    save.mutate(
      { courseId, learningGoal: plan?.header.learningGoal ?? null, tasks: next },
      {
        onSuccess: () => {
          toast.success(success);
          onDone?.();
        },
        onError: (err) => {
          const message = apiErrorMessage(err, "Could not save the plan. Please try again.");
          if (form) setFormError(message);
          else toast.error(message);
        },
      },
    );
  };

  const submitForm = (draft: TaskDraft) => {
    setFormError(null);
    const input = draftToInput(draft);
    const current = tasks.map(taskInput);
    if (form?.mode === "edit" && form.index != null) {
      current[form.index] = input;
      persist(current, "Task updated", () => setForm(null));
    } else {
      persist([...current, input], "Task added", () => setForm(null));
    }
  };

  /** Swaps a task with its neighbour in the same group ("To do" / "Completed"). */
  const move = (task: CoursePlanTask, direction: -1 | 1) => {
    const group = task.completed ? done : todo;
    const pos = group.findIndex((t) => t.id === task.id);
    const neighbour = group[pos + direction];
    if (!neighbour) return;
    const a = tasks.findIndex((t) => t.id === task.id);
    const b = tasks.findIndex((t) => t.id === neighbour.id);
    const next = tasks.map(taskInput);
    [next[a], next[b]] = [next[b], next[a]];
    persist(next, "Order saved");
  };

  const remove = async (task: CoursePlanTask) => {
    if (tasks.length <= 1) {
      toast.error("A plan needs at least one task. Edit the remaining task instead of deleting it.");
      return;
    }
    const ok = await confirmAction(
      "Delete this task?",
      `"${task.title}" will be removed from this plan. This saves a new plan version immediately.`,
      "Delete task",
    );
    if (!ok) return;
    persist(
      tasks.filter((t) => t.id !== task.id).map(taskInput),
      "Task deleted",
    );
  };

  const openAdd = () => {
    if (tasks.length >= MAX_TASKS) {
      toast.error("A plan can have at most 100 tasks.");
      return;
    }
    setFormError(null);
    setForm({ mode: "add" });
  };

  const editIndex = form?.mode === "edit" ? form.index : undefined;
  const initialDraft = editIndex != null && tasks[editIndex] ? taskToDraft(tasks[editIndex]) : undefined;

  const loading = plans.isLoading || (!plan && curriculum.isLoading);
  const unknownCourse = !loading && !plan && !course;

  const renderGroup = (title: string, group: CoursePlanTask[], empty: string) => (
    <View className="mt-5">
      <Text className="mb-2 text-body font-bold text-ink dark:text-ink-dark">
        {title} ({group.length})
      </Text>
      {group.length === 0 ? (
        <Text className="text-caption text-ink-faint dark:text-ink-faint-dark">{empty}</Text>
      ) : (
        <View className="overflow-hidden rounded-md border border-line dark:border-line-dark">
          {group.map((task, i) => (
            <TaskItem
              key={task.id}
              plan={plan!}
              task={task}
              isLast={i === group.length - 1}
              disabled={save.isPending}
              actions={{
                disabled: busy,
                canMoveUp: i > 0,
                canMoveDown: i < group.length - 1,
                onMoveUp: () => move(task, -1),
                onMoveDown: () => move(task, 1),
                onEdit: () => {
                  setFormError(null);
                  setForm({ mode: "edit", index: tasks.findIndex((t) => t.id === task.id) });
                },
                onDelete: () => void remove(task),
              }}
            />
          ))}
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <ScreenHeader
        title={courseCode || "Learning plan"}
        subtitle={courseName || undefined}
        onBack={goBack}
        right={
          plan ? (
            <Pressable
              onPress={() => setHistory(true)}
              accessibilityRole="button"
              accessibilityLabel="Version history"
              hitSlop={10}
              className="h-11 w-11 items-center justify-center rounded-full active:bg-raised dark:active:bg-raised-dark"
            >
              <History size={22} color={c.inkMuted} />
            </Pressable>
          ) : undefined
        }
      />

      {loading ? (
        <View className="px-5 pt-6">
          <LoadingBlock rows={4} message="Loading your learning plan…" />
        </View>
      ) : plans.isError && !plans.data ? (
        <View className="px-5 pt-6">
          <ErrorState
            title="Unable to load your learning plans"
            message={apiErrorMessage(plans.error, "Check your connection and try again.")}
            retryLabel="Try again"
            onRetry={() => void plans.refetch()}
          />
        </View>
      ) : unknownCourse ? (
        <View className="px-5 pt-6">
          <EmptyState
            icon={<BookX size={24} color={c.brand} />}
            title="Course not found"
            message="This course is not in your curriculum, so it cannot have a learning plan."
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          refreshControl={
            <RefreshControl
              refreshing={plans.isRefetching && !plans.isLoading}
              onRefresh={() => void plans.refetch()}
              tintColor={ORANGE}
            />
          }
        >
          {courseId ? (
            <SegmentedTabs
              className="mb-4"
              value={view}
              onChange={setView}
              options={[
                { value: "tasks", label: "Tasks" },
                { value: "marks", label: "Marks" },
              ]}
            />
          ) : null}
          {view === "marks" && courseId ? (
            <CourseGradesPanel courseId={courseId} />
          ) : plan ? (
            <>
              {plan.header.learningGoal ? (
                <View className="mb-4 rounded-md bg-brand-tint px-3.5 py-3 dark:bg-brand-tint-dark">
                  <Text className="text-label font-bold uppercase text-brand-ink dark:text-brand-ink-dark">
                    Learning goal
                  </Text>
                  <Text className="mt-1 text-caption leading-5 text-ink dark:text-ink-dark">
                    {plan.header.learningGoal}
                  </Text>
                </View>
              ) : null}

              <View className="flex-row items-center justify-between">
                <Text className="text-body font-bold text-ink dark:text-ink-dark">
                  Progress · version {plan.header.version}
                </Text>
                <Text className="text-body font-bold tabular-nums text-brand-ink dark:text-brand-ink-dark">
                  {percent}%
                </Text>
              </View>
              <View className="mt-2">
                <Progress value={percent} color="primary" />
              </View>
              <Text className="mt-1.5 text-label tabular-nums text-ink-muted dark:text-ink-muted-dark">
                {progressLabel(completed, total)}
              </Text>

              <View className="mt-4">
                <AppButton
                  label="New task"
                  onPress={openAdd}
                  disabled={busy || tasks.length >= MAX_TASKS}
                  icon={<Plus size={18} color={c.onBrandFill} />}
                />
              </View>

              {renderGroup(
                "To do",
                todo,
                tasks.length === 0
                  ? "No tasks in this plan version."
                  : "Everything is checked off. Add a new task to keep the momentum.",
              )}
              {renderGroup(
                "Completed",
                done,
                "Nothing completed yet — check off a task above to see it here.",
              )}

              <Text className="mt-4 text-label text-ink-faint dark:text-ink-faint-dark">
                Overdue tasks are highlighted in red so nothing slips past its deadline.
              </Text>
            </>
          ) : (
            <EmptyState
              icon={<ClipboardList size={24} color={c.brand} />}
              title="No tasks yet"
              message="Break the course into steps with a deadline and a study link each."
              actionLabel="First task"
              onAction={openAdd}
            />
          )}
        </ScrollView>
      )}

      <TaskFormSheet
        open={!!form}
        mode={form?.mode ?? "add"}
        courseLabel={courseLabel}
        initial={initialDraft}
        saving={save.isPending}
        serverError={formError}
        onClose={() => {
          if (!save.isPending) setForm(null);
        }}
        onSubmit={submitForm}
      />

      {plan ? <VersionsSheet plan={plan} open={history} onClose={() => setHistory(false)} /> : null}
    </SafeAreaView>
  );
}

/** A row wired to its own tick mutation (one queue per task). */
function TaskItem({
  plan,
  task,
  isLast,
  disabled,
  actions,
}: {
  plan: CourseLearningPlan;
  task: CoursePlanTask;
  isLast: boolean;
  disabled: boolean;
  actions: NonNullable<React.ComponentProps<typeof PlanTaskRow>["actions"]>;
}) {
  const toggle = useToggleCourseLearningTask(task.id);
  return (
    <PlanTaskRow
      task={task}
      isLast={isLast}
      actions={actions}
      onToggle={
        disabled
          ? undefined
          : () =>
              toggle.mutate({
                planId: plan.header.id,
                courseId: plan.header.courseId,
                taskId: task.id,
                completed: !task.completed,
              })
      }
    />
  );
}
