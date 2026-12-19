/**
 * AuthField — the auth screens' labelled field.
 *
 * Kept as a named export so existing call sites stay readable, but it is now
 * a thin wrapper over the one shared `Input`: same focus ring, same error
 * state, same accessibility wiring, no second implementation to drift.
 */
import { Input } from "@/components/ui/input";
import type { ReactNode } from "react";

interface AuthFieldProps {
  label: string;
  icon: ReactNode;
  error?: string;
  hint?: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: "default" | "email-address" | "numeric" | "phone-pad";
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  autoCorrect?: boolean;
  editable?: boolean;
  onBlur?: () => void;
  onSubmitEditing?: () => void;
  returnKeyType?: "next" | "go" | "send";
}

export function AuthField({
  label,
  icon,
  error,
  hint,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType = "default",
  autoCapitalize = "none",
  autoCorrect = false,
  editable = true,
  onBlur,
  onSubmitEditing,
  returnKeyType,
}: AuthFieldProps) {
  return (
    <Input
      label={label}
      leftElement={icon}
      error={error}
      hint={hint}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      secureTextEntry={secureTextEntry}
      keyboardType={keyboardType}
      autoCapitalize={autoCapitalize}
      autoCorrect={autoCorrect}
      editable={editable}
      onBlur={onBlur}
      onSubmitEditing={onSubmitEditing}
      returnKeyType={returnKeyType}
    />
  );
}
