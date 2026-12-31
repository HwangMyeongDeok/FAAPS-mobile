/**
 * Force-change password: the first sign-in with the default password.
 *
 * This screen is deliberately not dismissible: it has no back button and no
 * way into the app until the password is changed (Sign out is the only exit).
 * Keep it that way when restyling.
 */
import { zodResolver } from "@hookform/resolvers/zod";
import { router } from "expo-router";
import { Eye, EyeOff, Lock } from "lucide-react-native";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { z } from "zod";

import { ScreenHeader } from "@/components/ScreenHeader";
import { AppButton } from "@/components/ui/AppButton";
import { Input } from "@/components/ui/input";
import { apiErrorMessage } from "@/lib/apiError";
import { passwordSchema } from "@/modules/auth/schemas/register.schema";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/lib/toast";
import { useThemeColors } from "@/theme/colors";

const schema = z
  .object({
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, "Repeat your password"),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export default function ForceChangePasswordScreen() {
  const signOut = useAuthStore((s) => s.signOut);
  const changePassword = useAuthStore((s) => s.changePassword);
  const c = useThemeColors();
  const [show, setShow] = useState(false);
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<{ newPassword: string; confirmPassword: string }>({
    resolver: zodResolver(schema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });
  const [pending, setPending] = useState(false);

  const onSubmit = handleSubmit(async (values) => {
    setPending(true);
    try {
      await changePassword(values.newPassword);
      toast.success("Password updated. Welcome to FAAPS.");
      router.replace("/(app)/(tabs)");
    } catch (error) {
      setError("root", { message: apiErrorMessage(error) });
    } finally {
      setPending(false);
    }
  });

  const reveal = (
    <Pressable
      onPress={() => setShow((v) => !v)}
      accessibilityRole="button"
      accessibilityLabel={show ? "Hide password" : "Show password"}
      hitSlop={8}
      className="h-8 w-8 items-center justify-center active:opacity-70"
    >
      {show ? <EyeOff size={16} color={c.inkMuted} /> : <Eye size={16} color={c.inkMuted} />}
    </Pressable>
  );

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} className="flex-1">
        <ScrollView
          contentContainerStyle={{ paddingBottom: 32 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        >
          <ScreenHeader
            title="Choose a new password"
            subtitle="Set a personal password before using FAAPS for the first time."
          />
          <View className="gap-4 px-5 pt-4">
            <Controller
              control={control}
              name="newPassword"
              render={({ field }) => (
                <Input
                  label="New password"
                  leftElement={<Lock size={17} color={c.inkMuted} />}
                  rightElement={reveal}
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  placeholder="At least 8 characters"
                  secureTextEntry={!show}
                  autoCapitalize="none"
                  textContentType="newPassword"
                  autoComplete="new-password"
                  editable={!pending}
                  error={errors.newPassword?.message}
                  hint="8–72 characters with uppercase, lowercase, a number and a special character."
                />
              )}
            />
            <Controller
              control={control}
              name="confirmPassword"
              render={({ field }) => (
                <Input
                  label="Confirm password"
                  leftElement={<Lock size={17} color={c.inkMuted} />}
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  placeholder="Repeat your new password"
                  secureTextEntry={!show}
                  autoCapitalize="none"
                  textContentType="newPassword"
                  autoComplete="new-password"
                  editable={!pending}
                  error={errors.confirmPassword?.message}
                />
              )}
            />
            {errors.root?.message ? (
              <View
                accessibilityRole="alert"
                className="rounded-md bg-danger-tint px-3 py-2.5 dark:bg-danger-tint-dark"
              >
                <Text className="text-xs leading-4 text-danger dark:text-danger-dark">
                  {errors.root.message}
                </Text>
              </View>
            ) : null}
            <AppButton
              label="Update password"
              loading={pending}
              disabled={pending}
              onPress={() => void onSubmit()}
            />
            <Pressable
              onPress={() => void signOut().then(() => router.replace("/(auth)/sign-in"))}
              disabled={pending}
              accessibilityRole="button"
              accessibilityLabel="Sign out"
              accessibilityState={{ disabled: pending }}
              hitSlop={8}
              className="min-h-[44px] items-center justify-center active:opacity-70"
            >
              <Text className="text-sm font-semibold text-brand-ink dark:text-brand-ink-dark">
                Sign out
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
