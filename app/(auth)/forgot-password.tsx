/**
 * Forgot password — ask the backend to email a reset link.
 *
 * Public endpoint (no session needed):
 *   POST /api/auth/forgot-password  → `{ success, message }`
 *
 * The backend answers with the same generic message whether or not the email
 * exists, so that message is shown verbatim — never a "this email is not
 * registered" hint.
 */
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { ArrowLeft, Mail, Send } from "lucide-react-native";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { ScreenContainer } from "@/components/ScreenContainer";
import { AppButton } from "@/components/ui/AppButton";
import { forgotPassword } from "@/lib/api/auth";
import { apiErrorMessage } from "@/lib/apiError";
import { AuthCard } from "@/modules/auth/components/AuthCard";
import { AuthField } from "@/modules/auth/components/AuthField";
import {
  forgotPasswordSchema,
  type ForgotPasswordInput,
} from "@/modules/auth/schemas";
import { useThemeColors } from "@/theme/colors";

export default function ForgotPasswordScreen() {
  const c = useThemeColors();
  const router = useRouter();

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(auth)/sign-in");
  };

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    setSentMessage(null);
    try {
      await forgotPassword(values.email);
      // F2/task wording: always this generic sentence on success — never
      // reveal whether the email exists (backend is generic too).
      setSentMessage("If the email exists, a link has been sent");
    } catch (error) {
      setSubmitError(apiErrorMessage(error, "Couldn't send the request. Please try again."));
    }
  });

  // `handleSubmit` trả về hàm nhận event của form; `Pressable.onPress` nhận
  // event của touch — bọc lại để hai kiểu event không lẫn vào nhau.
  const onPressSubmit = () => {
    void onSubmit();
  };

  return (
    <ScreenContainer>
      <View className="pb-10">
        <View className="pt-4">
          <Pressable
            onPress={goBack}
            accessibilityRole="button"
            accessibilityLabel="Back to sign in"
            hitSlop={10}
            className="h-11 w-11 items-center justify-center rounded-full bg-raised active:opacity-70 dark:bg-raised-dark"
          >
            <ArrowLeft size={20} color={c.ink} />
          </Pressable>

          <Text
            accessibilityRole="header"
            className="mt-4 text-title text-ink dark:text-ink-dark"
          >
            Forgot password
          </Text>
          <Text className="mt-1.5 text-callout text-ink-muted dark:text-ink-muted-dark">
            Enter your FPT email and we{"\u2019"}ll send you a link to reset your
            password.
          </Text>
        </View>

        <View className="mt-5">
          <AuthCard title="Send reset link">
            {sentMessage ? (
              <View
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                className="mb-4 rounded-md bg-success-tint px-3.5 py-3 dark:bg-success-tint-dark"
              >
                <Text className="text-caption text-success dark:text-success-dark">
                  {sentMessage}
                </Text>
                <Text className="mt-1 text-caption text-success dark:text-success-dark">
                  Check your inbox (and spam folder) for the link.
                </Text>
              </View>
            ) : null}

            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <AuthField
                  label="FPT email"
                  icon={<Mail size={17} color={c.inkMuted} />}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  onSubmitEditing={onPressSubmit}
                  placeholder="student@fpt.edu.vn"
                  keyboardType="email-address"
                  error={errors.email?.message}
                />
              )}
            />

            {submitError ? (
              <View
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                className="mt-4 rounded-md bg-danger-tint px-3.5 py-3 dark:bg-danger-tint-dark"
              >
                <Text className="text-caption text-danger dark:text-danger-dark">
                  {submitError}
                </Text>
              </View>
            ) : null}

            <View className="mt-5">
              <AppButton
                label="Send link"
                loading={isSubmitting}
                icon={<Send size={17} color={c.onBrandFill} />}
                onPress={onPressSubmit}
              />
            </View>
          </AuthCard>
        </View>

        <Pressable
          onPress={() => router.replace("/(auth)/sign-in")}
          accessibilityRole="link"
          accessibilityLabel="Back to sign in"
          hitSlop={8}
          className="mt-6 items-center"
        >
          <Text className="text-caption font-semibold text-brand-ink dark:text-brand-ink-dark">
            Back to sign in
          </Text>
        </Pressable>
      </View>
    </ScreenContainer>
  );
}
