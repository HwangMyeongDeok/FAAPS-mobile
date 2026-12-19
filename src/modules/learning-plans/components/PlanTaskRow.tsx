/**
 * PlanTaskRow — one task of a course plan.
 *
 * Checkbox, title, description, deadline (red when overdue) and the study
 * link. In edit mode it also shows move up/down, edit and delete. A
 * read-only row (an old version) has no checkbox action.
 */
import { Linking, Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { toast } from "@/lib/toast";
import { useThemeColors } from "@/theme/colors";
import type { CoursePlanTask } from "@/types/course-learning-plan";
import { ORANGE, displayUrl, dueLabel, isOverdue, isValidUrl, normalizeUrl } from "../format";

/** Opens a task's study link; a broken link shows a message instead of crashing. */
export async function openResource(url: string): Promise<void> {
  const target = normalizeUrl(url);
  if (!isValidUrl(target)) {
    toast.error("This link is not a valid web address.");
    return;
  }
  try {
    await Linking.openURL(target);
  } catch {
    toast.error("Could not open this link.");
  }
}

interface PlanTaskRowProps {
  task: CoursePlanTask;
  isLast: boolean;
  /** Undefined = read-only (old version). */
  onToggle?: () => void;
  actions?: {
    disabled: boolean;
    canMoveUp: boolean;
    canMoveDown: boolean;
    onMoveUp: () => void;
    onMoveDown: () => void;
    onEdit: () => void;
    onDelete: () => void;
  };
}

export function PlanTaskRow({ task, isLast, onToggle, actions }: PlanTaskRowProps) {
  const c = useThemeColors();
  const due = dueLabel(task.dueDate);
  const late = isOverdue(task.dueDate, task.completed);

  const icon = (
    name: React.ComponentProps<typeof MaterialCommunityIcons>["name"],
    label: string,
    onPress: () => void,
    enabled: boolean,
    color = c.inkMuted,
  ) => (
    <Pressable
      onPress={onPress}
      disabled={!enabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled }}
      className="h-8 w-8 items-center justify-center rounded-full active:opacity-60"
      style={{ opacity: enabled ? 1 : 0.35 }}
    >
      <MaterialCommunityIcons name={name} size={18} color={color} />
    </Pressable>
  );

  return (
    <View
      className="bg-surface px-3.5 py-3 dark:bg-surface-dark"
      style={isLast ? undefined : { borderBottomWidth: 1, borderBottomColor: c.line }}
    >
      <View className="flex-row items-start gap-3">
        <Pressable
          onPress={onToggle}
          disabled={!onToggle}
          hitSlop={8}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: task.completed, disabled: !onToggle }}
          accessibilityLabel={task.title}
          className="mt-0.5 active:opacity-70"
        >
          <View
            className="h-[22px] w-[22px] items-center justify-center rounded-[7px] border"
            style={{
              borderColor: task.completed ? ORANGE : c.inkFaint,
              backgroundColor: task.completed ? ORANGE : "transparent",
              opacity: onToggle ? 1 : 0.6,
            }}
          >
            {task.completed ? <MaterialCommunityIcons name="check" size={15} color="#FFFFFF" /> : null}
          </View>
        </Pressable>

        <View className="flex-1">
          <Text
            className="text-[13px] leading-[18px]"
            style={{
              color: task.completed ? c.inkMuted : c.ink,
              fontWeight: task.completed ? "400" : "600",
              textDecorationLine: task.completed ? "line-through" : "none",
            }}
          >
            {task.title}
          </Text>

          {task.description ? (
            <Text className="mt-0.5 text-[11px] leading-[16px] text-ink-muted dark:text-ink-muted-dark">
              {task.description}
            </Text>
          ) : null}

          <View className="mt-1.5 flex-row items-center gap-1">
            <MaterialCommunityIcons
              name={late ? "alert-circle-outline" : "calendar-blank-outline"}
              size={12}
              color={late ? c.danger : c.inkFaint}
            />
            <Text className="text-[11px] tabular-nums" style={{ color: late ? c.danger : c.inkMuted }}>
              {due ? (late ? `Overdue · ${due}` : `Due ${due}`) : "No due date"}
            </Text>
          </View>

          {task.resourceUrl ? (
            <Pressable
              onPress={() => void openResource(task.resourceUrl!)}
              accessibilityRole="link"
              accessibilityLabel={`Open ${displayUrl(task.resourceUrl)}`}
              hitSlop={6}
              className="mt-1.5 flex-row items-center gap-1 self-start active:opacity-60"
            >
              <MaterialCommunityIcons name="link-variant" size={12} color={ORANGE} />
              <Text className="text-[11px] font-semibold" style={{ color: ORANGE }} numberOfLines={1}>
                {displayUrl(task.resourceUrl)}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {actions ? (
        <View className="mt-1 flex-row items-center justify-end gap-1">
          {icon("arrow-up", "Move task up", actions.onMoveUp, !actions.disabled && actions.canMoveUp)}
          {icon("arrow-down", "Move task down", actions.onMoveDown, !actions.disabled && actions.canMoveDown)}
          {icon("pencil-outline", "Edit task", actions.onEdit, !actions.disabled)}
          {icon("trash-can-outline", "Delete task", actions.onDelete, !actions.disabled, c.danger)}
        </View>
      ) : null}
    </View>
  );
}
