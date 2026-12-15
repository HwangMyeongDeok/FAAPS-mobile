/**
 * DeadlineField — a task deadline (`yyyy-MM-dd`), optional.
 *
 * Native date picker on phones, a date input in the browser. Past dates are
 * allowed (the web allows them too) but flagged, since the task will show
 * as overdue straight away.
 */
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { createElement, useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { AppButton } from "@/components/ui/AppButton";
import { toDateKey } from "@/lib/date";
import { useThemeScheme } from "@/stores/theme";
import { useThemeColors } from "@/theme/colors";
import { formatDueDate, isPastDate } from "../format";

/** A Date whose *device-local* calendar day is the given Vietnam day key. */
function keyToLocalDate(key: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return new Date();
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function localDateToKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function DeadlineField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const c = useThemeColors();
  const scheme = useThemeScheme();
  const [open, setOpen] = useState(false);
  const past = isPastDate(value);

  return (
    <View>
      <Text className="mb-1.5 text-[13px] font-bold text-ink dark:text-ink-dark">Deadline</Text>
      <View className="flex-row items-center gap-2">
        <View className="flex-1">
          {Platform.OS === "web" ? (
            createElement("input", {
              type: "date",
              value,
              "aria-label": "Deadline",
              onChange: (event: { target: { value: string } }) => onChange(event.target.value),
              style: {
                padding: "10px 12px",
                borderRadius: 12,
                border: `1px solid ${error ? c.danger : c.line}`,
                background: c.raised,
                color: c.ink,
                colorScheme: scheme,
                fontSize: 14,
                fontFamily: "inherit",
                width: "100%",
                boxSizing: "border-box",
              },
            })
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Deadline"
              onPress={() => setOpen(true)}
              className="flex-row items-center gap-2.5 rounded-xl px-3 active:opacity-80"
              style={{
                minHeight: 44,
                borderWidth: 1,
                borderColor: error ? c.danger : c.line,
                backgroundColor: c.raised,
              }}
            >
              <MaterialCommunityIcons name="calendar-blank-outline" size={16} color={c.inkMuted} />
              <Text className="text-sm" style={{ color: value ? c.ink : c.inkFaint }}>
                {value ? formatDueDate(value) : "No deadline"}
              </Text>
            </Pressable>
          )}
        </View>
        {value ? (
          <Pressable
            onPress={() => onChange("")}
            accessibilityRole="button"
            accessibilityLabel="Remove the deadline"
            hitSlop={8}
            className="active:opacity-60"
          >
            <MaterialCommunityIcons name="close-circle" size={18} color={c.inkFaint} />
          </Pressable>
        ) : null}
      </View>

      {open && Platform.OS !== "web" ? (
        <View className="mt-2">
          <DateTimePicker
            value={value ? keyToLocalDate(value) : keyToLocalDate(toDateKey(new Date()))}
            mode="date"
            display={Platform.OS === "ios" ? "inline" : "default"}
            themeVariant={scheme}
            onChange={(event: DateTimePickerEvent, selected?: Date) => {
              if (Platform.OS !== "ios") setOpen(false);
              if (event.type === "set" && selected) onChange(localDateToKey(selected));
            }}
          />
          {Platform.OS === "ios" ? (
            <AppButton label="Done" className="mt-2" onPress={() => setOpen(false)} />
          ) : null}
        </View>
      ) : null}

      {error ? (
        <Text className="mt-1 text-xs" style={{ color: c.danger }}>
          {error}
        </Text>
      ) : past ? (
        <Text className="mt-1 text-xs" style={{ color: c.warning }}>
          This date has already passed, so the task will show as overdue.
        </Text>
      ) : null}
    </View>
  );
}

