/**
 * Change password — the mobile version of web `ChangePasswordCard`.
 *
 * Opened from Profile, only for accounts that sign in with a password. The
 * backend keeps the current session alive, so the user stays signed in.
 */
import { zodResolver } from "@hookform/resolvers/zod";
import { router } from "expo-router";
import { Eye, EyeOff, Lock } from "lucide-react-native";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { z } from "zod";

import { ScreenHeader } from "@/components/ScreenHeader";
import { AppButton } from "@/components/ui/AppButton";
import { apiErrorMessage } from "@/lib/apiError";
import { toast } from "@/lib/toast";
import { AuthField } from "@/modules/auth/components/AuthField";
import { passwordSchema } from "@/modules/auth/schemas/register.schema";
import { useAuthStore } from "@/stores/auth";
import { useThemeColors } from "@/theme/colors";

const schema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, "Repeat your new password"),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    path: ["newPassword"],
    message: "New password must be different from your current password",
  });

type ChangePasswordForm = z.infer<typeof schema>;

const FIELDS: { name: keyof ChangePasswordForm; label: string; placeholder: string }[] = [
  { name: "currentPassword", label: "Current password", placeholder: "Your current password" },
  { name: "newPassword", label: "New password", placeholder: "At least 8 characters" },
  { name: "confirmPassword", label: "Confirm new password", placeholder: "Repeat your new password" },
];

const leave = () => {
  if (router.canGoBack()) router.back();
  else router.replace("/(app)/(tabs)/profile");
};

/** Puts a backend rejection next to the field it is about. */
function fieldOf(message: string): keyof ChangePasswordForm | "root" {
  if (/^current password/i.test(message)) return "currentPassword";
  if (/^(new )?password/i.test(message)) return "newPassword";
  return "root";
}

export default function ChangePasswordScreen() {
  const c = useThemeColors();
  const changePassword = useAuthStore((s) => s.changePassword);
  const [show, setShow] = useState(false);
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordForm>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await changePassword(values.newPassword, values.currentPassword);
      toast.success("Password updated successfully");
      leave();
    } catch (error) {
      const message = apiErrorMessage(error);
      setError(fieldOf(message), { message });
    }
  });

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <ScreenHeader title="Change password" onBack={leave} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 48, gap: 16 }}
          keyboardShouldPersistTaps="handled"
        >
          {FIELDS.map(({ name, label, placeholder }) => (
            <Controller
              key={name}
              control={control}
              name={name}
              render={({ field }) => (
                <AuthField
                  label={label}
                  icon={<Lock size={17} color={c.inkMuted} />}
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  placeholder={placeholder}
                  secureTextEntry={!show}
                  editable={!isSubmitting}
                  error={errors[name]?.message}
                />
              )}
            />
          ))}
          <Pressable
            onPress={() => setShow((v) => !v)}
            accessibilityRole="button"
            hitSlop={8}
            className="flex-row items-center gap-2"
          >
            {show ? <EyeOff size={16} color={c.inkMuted} /> : <Eye size={16} color={c.inkMuted} />}
            <Text className="text-xs text-ink-muted dark:text-ink-muted-dark">
              {show ? "Hide passwords" : "Show passwords"}
            </Text>
          </Pressable>
          {errors.root?.message ? (
            <Text accessibilityRole="alert" className="text-xs" style={{ color: c.danger }}>
              {errors.root.message}
            </Text>
          ) : null}
          <AppButton label="Update password" loading={isSubmitting} onPress={() => void onSubmit()} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
