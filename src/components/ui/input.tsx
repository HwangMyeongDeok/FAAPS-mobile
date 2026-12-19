/**
 * Input — the one text field of the app.
 *
 * Carries the full set of states a field needs on a phone:
 * · default / focused (brand focus ring) / error (danger border + message)
 * · disabled, with the reason still readable
 * · helper text under the field, replaced by the error when there is one
 * · an optional leading and trailing element (icons, a reveal toggle)
 *
 * Accessibility: the label names the field for a screen reader, the error is
 * announced through `accessibilityHint`, and the height is a minimum (not a
 * fixed box) so large system font sizes grow the field instead of clipping it.
 */
import { cn } from "@/lib/utils";
import { useThemeColors } from "@/theme/colors";
import { useState, type ComponentProps, type ReactNode } from "react";
import { View } from "react-native";
import { Text, TextInput } from "@/components/ui/Text";

export interface InputProps {
  /** Visible label above the field; also the field's accessible name. */
  label?: string;
  /** Error message: turns the field red and replaces the hint. */
  error?: string;
  /** Helper text under the field (hidden while an error is shown). */
  hint?: string;
  leftElement?: ReactNode;
  rightElement?: ReactNode;
  className?: string;
  editable?: boolean;
  value?: string;
  onChangeText?: ComponentProps<typeof TextInput>["onChangeText"];
  onFocus?: ComponentProps<typeof TextInput>["onFocus"];
  onBlur?: ComponentProps<typeof TextInput>["onBlur"];
  onSubmitEditing?: ComponentProps<typeof TextInput>["onSubmitEditing"];
  placeholder?: string;
  /** Overrides the accessible name when there is no visible label. */
  accessibilityLabel?: string;
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  autoCorrect?: boolean;
  keyboardType?: ComponentProps<typeof TextInput>["keyboardType"];
  secureTextEntry?: boolean;
  multiline?: boolean;
  numberOfLines?: number;
  returnKeyType?: ComponentProps<typeof TextInput>["returnKeyType"];
  maxLength?: number;
  /** Autofill hint (iOS) so the password manager can offer the right entry. */
  textContentType?: ComponentProps<typeof TextInput>["textContentType"];
  /** Autofill hint (Android / web) for the same purpose. */
  autoComplete?: ComponentProps<typeof TextInput>["autoComplete"];
}

export function Input({
  label,
  error,
  hint,
  leftElement,
  rightElement,
  className,
  editable = true,
  value,
  onChangeText,
  onFocus,
  onBlur,
  onSubmitEditing,
  placeholder,
  accessibilityLabel,
  autoCapitalize,
  autoCorrect,
  keyboardType,
  secureTextEntry,
  multiline,
  numberOfLines,
  returnKeyType,
  maxLength,
  textContentType,
  autoComplete,
}: InputProps) {
  const c = useThemeColors();
  const [focused, setFocused] = useState(false);
  const hasError = Boolean(error);

  const borderColor = hasError ? c.danger : focused ? c.brand : c.line;

  return (
    <View className="w-full">
      {label ? (
        <Text className="mb-2 text-label text-ink dark:text-ink-dark">{label}</Text>
      ) : null}

      <View
        className={cn(
          "flex-row items-center rounded-md border bg-ground px-3 dark:bg-ground-dark",
          multiline ? "min-h-[48px] items-start py-3" : "min-h-[48px]",
          !editable && "opacity-60",
        )}
        style={{
          borderColor,
          // 2px while focused or invalid so the state is visible, not just a
          // colour change (colour alone is not an accessible signal).
          borderWidth: focused || hasError ? 2 : 1,
        }}
      >
        {leftElement ? <View className="mr-2 shrink-0">{leftElement}</View> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          onSubmitEditing={onSubmitEditing}
          editable={editable}
          placeholder={placeholder}
          placeholderTextColor={c.inkFaint}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          keyboardType={keyboardType}
          secureTextEntry={secureTextEntry}
          multiline={multiline}
          numberOfLines={numberOfLines}
          returnKeyType={returnKeyType}
          maxLength={maxLength}
          textContentType={textContentType}
          autoComplete={autoComplete}
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityHint={error ?? hint}
          accessibilityState={{ disabled: !editable }}
          className={cn(
            "flex-1 py-3 text-body text-ink dark:text-ink-dark",
            multiline && "text-body",
            className,
          )}
        />
        {rightElement ? <View className="ml-2 shrink-0">{rightElement}</View> : null}
      </View>

      {hasError ? (
        <Text className="mt-1.5 text-caption text-danger dark:text-danger-dark">{error}</Text>
      ) : hint ? (
        <Text className="mt-1.5 text-caption text-ink-muted dark:text-ink-muted-dark">{hint}</Text>
      ) : null}
    </View>
  );
}
