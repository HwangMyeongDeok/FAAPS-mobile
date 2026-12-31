/**
 * Next term draft: the courses the student wants to take next, by block.
 *
 * The mobile version of web Curriculum's "Draft" column. Web drags cards; here
 * a course is added from the pool below and moved or removed from its sheet.
 * Every change is saved at once, so web shows the same Draft.
 */
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { ListPlus, Plus } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ScreenHeader, goBack } from "@/components/ScreenHeader";
import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import { Sheet } from "@/components/ui/sheet";
import { Text } from "@/components/ui/Text";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/ui/states";
import { apiErrorMessage } from "@/lib/apiError";
import { confirmAction } from "@/lib/confirm";
import { hapticLight, hapticWarning } from "@/lib/haptics";
import { toast } from "@/lib/toast";
import type { BlockPlacementBatch } from "@/lib/api/curriculum";
import {
  blockOf,
  isFixed,
  planAdd,
  planClear,
  planDefault,
  planRemove,
  type DraftCourse,
  type DraftState,
  type TermBlock,
} from "@/modules/curriculum/draft/rules";
import { useDraftTerm } from "@/modules/curriculum/draft/useDraftTerm";
import { useThemeColors } from "@/theme/colors";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function DraftTermScreen() {
  const c = useThemeColors();
  const { state, save, error, refreshing, reload } = useDraftTerm();

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <ScreenHeader title="Next term draft" subtitle={state?.nextTerm} onBack={goBack} />
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={c.brand} />}
      >
        {state ? (
          <DraftBody state={state} busy={save.isPending} onSave={save.mutate} />
        ) : error ? (
          <ErrorState
            title="Could not load your Draft"
            message={apiErrorMessage(error, "Check your connection and try again.")}
            onRetry={reload}
          />
        ) : (
          <LoadingBlock rows={4} message="Loading your Draft…" />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function DraftBody({
  state,
  busy,
  onSave,
}: {
  state: DraftState;
  busy: boolean;
  onSave: (change: BlockPlacementBatch, options?: { onSuccess?: () => void }) => void;
}) {
  const c = useThemeColors();
  const [opened, setOpened] = useState<DraftCourse | null>(null);

  const add = (course: DraftCourse, block?: TermBlock) => {
    const result = planAdd(state, course, block);
    if (!result.ok) {
      hapticWarning();
      toast.error(result.error);
      return;
    }
    hapticLight();
    onSave(result.change, {
      onSuccess: () => {
        setOpened(null);
        toast.success(
          `${course.code} is in ${result.block.shortName}.` +
            (result.ejected.length > 0 ? ` Removed ${result.ejected.join(", ")}: ${course.code} comes first.` : ""),
        );
      },
    });
  };

  const remove = (course: DraftCourse) => {
    const { change, alsoLeft } = planRemove(state, course);
    onSave(change, {
      onSuccess: () => {
        setOpened(null);
        toast.success(
          `${course.code} removed.` + (alsoLeft.length > 0 ? ` ${alsoLeft.join(", ")} left too: it needs ${course.code}.` : ""),
        );
      },
    });
  };

  const clear = async () => {
    if (await confirmAction("Empty the Draft?", "You can add the courses again at any time.", "Empty the Draft")) {
      onSave(planClear(state));
    }
  };

  const changed = (planDefault(state).removeCodes ?? []).length > 0;

  return (
    <View className="gap-5">
      <AppCard>
        <Text className="text-title font-bold tabular-nums text-ink dark:text-ink-dark">
          {plural(state.draft.length, "course")} · {plural(state.credits, "credit")}
        </Text>
        <Text className="mt-1 text-caption text-ink-muted dark:text-ink-muted-dark">
          At most {state.maxCourses} courses and {state.maxCredits} credits in a term. Changes are saved at once and
          show on the web too.
        </Text>
        <View className="mt-3 flex-row gap-2.5">
          <View className="flex-1">
            <AppButton
              label="Suggested"
              variant="outline"
              disabled={busy || !changed}
              accessibilityHint="Goes back to the curriculum's courses for this term"
              onPress={() => onSave(planDefault(state))}
            />
          </View>
          <View className="flex-1">
            <AppButton
              label="Empty"
              variant="outline"
              disabled={busy || state.draft.every(isFixed)}
              onPress={() => void clear()}
            />
          </View>
        </View>
      </AppCard>

      {state.draft.length === 0 ? (
        <EmptyState
          icon={<ListPlus size={24} color={c.brand} />}
          title="No courses picked"
          message="Add courses from the list below."
        />
      ) : (
        state.blocks.map((block) => {
          const list = state.draft.filter((x) => blockOf(state, x).code === block.code);
          if (list.length === 0) return null;
          return (
            <View key={block.code}>
              <Text accessibilityRole="header" className="mb-2 text-body font-bold text-ink dark:text-ink-dark">
                {block.shortName}
              </Text>
              <AppCard padded={false}>
                {list.map((x, i) => (
                  <CourseRow key={x.code} course={x} first={i === 0} onPress={() => setOpened(x)} />
                ))}
              </AppCard>
            </View>
          );
        })
      )}

      <View>
        <Text accessibilityRole="header" className="text-body font-bold text-ink dark:text-ink-dark">
          Courses you can add ({state.pool.length})
        </Text>
        <Text className="mb-2 mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark">
          Failed courses, and courses of earlier terms you have not taken.
        </Text>
        {state.pool.length === 0 ? (
          <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">Nothing left to add.</Text>
        ) : (
          <AppCard padded={false}>
            {state.pool.map((x, i) => (
              <CourseRow key={x.code} course={x} first={i === 0} disabled={busy} adding onPress={() => add(x)} />
            ))}
          </AppCard>
        )}
      </View>

      <Sheet open={!!opened} onClose={() => setOpened(null)}>
        {opened ? (
          <View>
            <Text accessibilityRole="header" className="text-headline text-ink dark:text-ink-dark">
              {opened.code}
            </Text>
            <Text className="mt-0.5 text-callout text-ink-muted dark:text-ink-muted-dark">
              {opened.name} · {plural(opened.credits, "credit")}
            </Text>
            {isFixed(opened) ? (
              <Text className="mt-4 text-callout text-ink-muted dark:text-ink-muted-dark">
                The school fixes when this course runs, so it cannot be moved.
              </Text>
            ) : (
              <View className="mt-4 gap-2">
                {state.blocks
                  .filter((b) => b.code !== blockOf(state, opened).code)
                  .map((b) => (
                    <AppButton
                      key={b.code}
                      label={`Move to ${b.shortName}`}
                      variant="outline"
                      disabled={busy}
                      onPress={() => add(opened, b)}
                    />
                  ))}
                <AppButton label="Remove from the Draft" variant="danger" loading={busy} onPress={() => remove(opened)} />
              </View>
            )}
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}

function CourseRow({
  course,
  first,
  adding = false,
  disabled = false,
  onPress,
}: {
  course: DraftCourse;
  first: boolean;
  adding?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const c = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${adding ? "Add" : "Change"} ${course.code}, ${course.name}`}
      className={`min-h-[56px] flex-row items-center gap-3 px-4 py-2.5 active:opacity-70 ${first ? "" : "border-t border-rule dark:border-rule-dark"}`}
      style={{ opacity: disabled ? 0.6 : 1 }}
    >
      <View className="flex-1">
        <Text className="text-callout font-semibold text-ink dark:text-ink-dark">{course.code}</Text>
        <Text className="text-caption text-ink-muted dark:text-ink-muted-dark" numberOfLines={1}>
          {course.name}
        </Text>
      </View>
      <Text className="text-caption tabular-nums text-ink-muted dark:text-ink-muted-dark">{course.credits} cr</Text>
      {adding ? <Plus size={20} color={c.brandInk} /> : null}
    </Pressable>
  );
}
