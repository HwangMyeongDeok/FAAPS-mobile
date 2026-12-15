import type { ReactNode } from "react";
import { View } from "react-native";
import { Text, TextInput } from "@/components/ui/Text";

import { useThemeColors } from "@/theme/colors";

/** Rounded card section with a title. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="mb-4 rounded-md border border-line bg-surface p-5 dark:border-line-dark dark:bg-surface-dark">
      <Text accessibilityRole="header" className="mb-4 text-headline text-ink dark:text-ink-dark">
        {title}
      </Text>
      {children}
    </View>
  );
}

interface RowProps {
  label: string;
  value: string;
  last?: boolean;
}

/** Read-only label/value row with hairline divider. */
export function Row({ label, value, last }: RowProps) {
  return (
    <View
      className={`flex-row items-center justify-between gap-3 py-2.5 ${
        last ? "" : "border-b border-rule dark:border-rule-dark"
      }`}
    >
      <Text className="flex-1 text-callout text-ink-muted dark:text-ink-muted-dark">{label}</Text>
      <Text className="text-callout font-semibold text-ink dark:text-ink-dark">{value}</Text>
    </View>
  );
}

interface FieldProps {
  label: string;
  value: string;
  editable: boolean;
  onChangeText: (s: string) => void;
  error?: string;
  note?: string;
  keyboardType?: "default" | "email-address" | "phone-pad";
  last?: boolean;
}

/** Editable text field with inline error + helper note. */
export function Field({
  label,
  value,
  editable,
  onChangeText,
  error,
  note,
  keyboardType,
  last,
}: FieldProps) {
  const c = useThemeColors();
  return (
    <View className={`py-2 ${last ? "" : "border-b border-rule dark:border-rule-dark"}`}>
      <Text className="mb-1.5 text-label text-ink-muted dark:text-ink-muted-dark">{label}</Text>
      <TextInput
        editable={editable}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType ?? "default"}
        autoCapitalize="none"
        placeholderTextColor={c.inkFaint}
        accessibilityLabel={label}
        className={`min-h-[44px] rounded-sm px-3 py-2.5 text-body ${
          editable
            ? "border border-line bg-raised text-ink dark:border-line-dark dark:bg-raised-dark dark:text-ink-dark"
            : "text-ink dark:text-ink-dark"
        }`}
      />
      {error ? <Text className="mt-1 text-caption text-danger dark:text-danger-dark">{error}</Text> : null}
      {note ? (
        <Text className="mt-1 text-caption text-ink-faint dark:text-ink-faint-dark">{note}</Text>
      ) : null}
    </View>
  );
}
