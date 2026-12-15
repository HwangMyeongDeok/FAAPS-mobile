import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { Calendar } from "lucide-react-native";
import { createElement, useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { AppButton } from "@/components/ui/AppButton";
import { useThemeColors } from "@/theme/colors";
import { useThemeScheme } from "@/stores/theme";

/** `yyyy-MM-dd` in local time, the shape the backend `LocalDate` expects. */
function toIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function fromIsoDate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const fallback = new Date();
  fallback.setFullYear(fallback.getFullYear() - 18);
  return fallback;
}

/** "2004-03-09" → "09/03/2004" */
export function formatIsoDate(value: string | null | undefined): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "Not provided";
}

/** A date of birth field: native picker on phones, a date input in the browser. */
export function DateField({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const c = useThemeColors();
  const scheme = useThemeScheme();
  const [open, setOpen] = useState(false);

  return (
    <View className="py-2">
      <Text className="mb-1.5 text-xs text-ink-muted dark:text-ink-muted-dark">{label}</Text>
      {Platform.OS === "web" ? (
        createElement("input", {
          type: "date",
          value,
          max: toIsoDate(new Date()),
          "aria-label": label,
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
          },
        })
      ) : (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={() => setOpen(true)}
            className="flex-row items-center gap-2.5 rounded-xl px-3 active:opacity-80"
            style={{
              minHeight: 44,
              borderWidth: 1,
              borderColor: error ? c.danger : c.line,
              backgroundColor: c.raised,
            }}
          >
            <Calendar size={16} color={c.inkMuted} />
            <Text className="text-sm" style={{ color: value ? c.ink : c.inkFaint }}>
              {value ? formatIsoDate(value) : "Select your date of birth"}
            </Text>
          </Pressable>
          {open ? (
            <View className="mt-2">
              <DateTimePicker
                value={fromIsoDate(value)}
                mode="date"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                themeVariant={scheme}
                maximumDate={new Date()}
                minimumDate={new Date(1900, 0, 1)}
                onChange={(event: DateTimePickerEvent, selected?: Date) => {
                  if (Platform.OS !== "ios") setOpen(false);
                  if (event.type === "set" && selected) onChange(toIsoDate(selected));
                }}
              />
              {Platform.OS === "ios" ? (
                <AppButton label="Done" className="mt-2" onPress={() => setOpen(false)} />
              ) : null}
            </View>
          ) : null}
        </>
      )}
      {error ? <Text className="mt-1 text-xs text-red-500">{error}</Text> : null}
    </View>
  );
}
