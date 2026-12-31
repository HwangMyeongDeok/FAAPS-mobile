/**
 * TaskFormSheet — add or edit one task of a course plan.
 *
 * Same fields, limits and messages as the web task form. Saving posts the
 * whole plan (a new version), which the caller does in `onSubmit`.
 */
import { useState } from "react";
import { View } from "react-native";
import { Text, TextInput } from "@/components/ui/Text";

import { AppButton } from "@/components/ui/AppButton";
import { Sheet } from "@/components/ui";
import { useThemeColors } from "@/theme/colors";
import {
  DESCRIPTION_MAX,
  EMPTY_DRAFT,
  TITLE_MAX,
  URL_MAX,
  validateTaskDraft,
  type TaskDraft,
  type TaskDraftErrors,
} from "../format";
import { DeadlineField } from "./DeadlineField";

interface TaskFormSheetProps {
  open: boolean;
  mode: "add" | "edit";
  courseLabel: string;
  initial?: TaskDraft;
  saving: boolean;
  /** Server error from the last save, shown above the buttons. */
  serverError?: string | null;
  onClose: () => void;
  onSubmit: (draft: TaskDraft) => void;
}

export function TaskFormSheet(props: TaskFormSheetProps) {
  // Remount per opening so the fields start from `initial`.
  if (!props.open) return <Sheet open={false} onClose={props.onClose}>{null}</Sheet>;
  return <TaskForm {...props} />;
}

function TaskForm({ open, mode, courseLabel, initial, saving, serverError, onClose, onSubmit }: TaskFormSheetProps) {
  const c = useThemeColors();
  const [draft, setDraft] = useState<TaskDraft>(initial ?? EMPTY_DRAFT);
  const [errors, setErrors] = useState<TaskDraftErrors>({});

  const set = (key: keyof TaskDraft) => (value: string) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = () => {
    const found = validateTaskDraft(draft);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    onSubmit(draft);
  };

  const input =
    "rounded-xl border bg-surface px-3 py-2.5 text-[14px] text-ink dark:bg-surface-dark dark:text-ink-dark";

  const field = (
    key: "title" | "description" | "resourceUrl",
    label: string,
    placeholder: string,
    max: number,
    extra: object = {},
  ) => (
    <View className="mt-4">
      <View className="mb-1.5 flex-row items-center justify-between">
        <Text className="text-[13px] font-bold text-ink dark:text-ink-dark">{label}</Text>
        <Text className="text-[11px] tabular-nums text-ink-faint dark:text-ink-faint-dark">
          {draft[key].length}/{max}
        </Text>
      </View>
      <TextInput
        accessibilityLabel={label}
        className={input}
        style={{ borderColor: errors[key] ? c.danger : c.line }}
        placeholder={placeholder}
        placeholderTextColor={c.inkFaint}
        value={draft[key]}
        onChangeText={set(key)}
        maxLength={max}
        {...extra}
      />
      {errors[key] ? (
        <Text className="mt-1 text-xs" style={{ color: c.danger }}>
          {errors[key]}
        </Text>
      ) : null}
    </View>
  );

  return (
    <Sheet open={open} onClose={onClose} maxHeightRatio={0.92}>
      <Text className="mt-1 text-[18px] font-bold text-ink dark:text-ink-dark">
        {mode === "add" ? "New task" : "Edit task"}
      </Text>
      <Text className="mt-0.5 text-[12px] text-ink-muted dark:text-ink-muted-dark">{courseLabel}</Text>

      {field("title", "Title *", "Example: Summarize chapter 4 key terms", TITLE_MAX)}
      {field("description", "Description", "What exactly needs to be done?", DESCRIPTION_MAX, {
        multiline: true,
        style: { borderColor: errors.description ? c.danger : c.line, minHeight: 84, textAlignVertical: "top" },
      })}
      <View className="mt-4">
        <DeadlineField value={draft.dueDate} onChange={set("dueDate")} error={errors.dueDate} />
      </View>
      {field("resourceUrl", "Resource link", "https://example.com/notes", URL_MAX, {
        autoCapitalize: "none",
        autoCorrect: false,
        keyboardType: "url",
      })}

      {serverError ? (
        <Text className="mt-4 text-[12px]" style={{ color: c.danger }}>
          {serverError}
        </Text>
      ) : null}

      <View className="mt-6 flex-row gap-3">
        <View className="flex-1">
          <AppButton label="Cancel" variant="outline" onPress={onClose} disabled={saving} />
        </View>
        <View className="flex-1">
          <AppButton
            label={saving ? "Saving..." : mode === "add" ? "Add task" : "Save changes"}
            onPress={submit}
            loading={saving}
          />
        </View>
      </View>
    </Sheet>
  );
}
