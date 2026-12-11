/**
 * Forgot password — ask the backend to email a reset link.
 *
 * Public endpoint (no session needed):
 *   POST /api/auth/forgot-password  → `{ success, message }`
 *
 * The backend answers with the same generic message whether or not the email
 * exists, so that message is shown verbatim — never a "this email is not
 * registered" hint.
 *
 * DESIGN:
 * - Nền #FAFAFA, text #1A1A1A / #6B7280, accent cam FPT #F37021.
 * - Card trắng bo góc 16px, input bo góc 12px, button bo góc 12px cao 48px.
 * - Icon lucide-react-native. Không gradient, nhiều whitespace.
 */
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { AlertCircle, ArrowLeft, Mail, Send } from "lucide-react-native";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { forgotPassword } from "@/lib/api/auth";
import { apiErrorMessage } from "@/lib/apiError";
import { AuthCard } from "@/modules/auth/components/AuthCard";
import { AuthField } from "@/modules/auth/components/AuthField";
import {
  forgotPasswordSchema,
  type ForgotPasswordInput,
} from "@/modules/auth/schemas";

import { useThemeColors } from "@/theme/colors";
const FPT_ORANGE = "#F37021";
const MUTED = "#6B7280";
const SUCCESS = "#10B981";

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
    <SafeAreaView className="flex-1" style={{ backgroundColor: c.ground }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View className="px-5 pb-2 pt-4">
            <Pressable
              onPress={goBack}
              accessibilityRole="button"
              accessibilityLabel="Back to sign in"
              hitSlop={10}
              className="h-10 w-10 items-center justify-center rounded-full active:opacity-70"
              style={{ backgroundColor: c.raised }}
            >
              <ArrowLeft size={20} color={c.ink} />
            </Pressable>

            <Text
              accessibilityRole="header"
              className="mt-4 text-[26px] text-ink dark:text-ink-dark"
              style={{ fontWeight: "700" }}
            >
              Forgot password
            </Text>
            <Text className="mt-1.5 text-[14px] leading-5 text-ink-muted dark:text-ink-muted-dark">
              Enter your FPT email and we{"\u2019"}ll send you a link to reset your
              password.
            </Text>
          </View>

          <AuthCard title="Send reset link">
            {sentMessage ? (
              <View className="mb-4 flex-row items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 dark:border-emerald-800 dark:bg-emerald-950">
                <Text className="flex-1 text-[12px] leading-4 text-emerald-700 dark:text-emerald-300">
                  {sentMessage}
                </Text>
              </View>
            ) : null}

            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <AuthField
                  label="FPT email"
                  icon={<Mail size={17} color={MUTED} />}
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
              <View className="mt-4 flex-row items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 dark:border-red-800 dark:bg-red-950">
                <AlertCircle size={16} className="text-red-600 dark:text-red-300" color={c.danger} style={{ marginTop: 1 }} />
                <Text className="flex-1 text-[12px] leading-4 text-red-700 dark:text-red-300">
                  {submitError}
                </Text>
              </View>
            ) : null}

            <Pressable
              onPress={onPressSubmit}
              disabled={isSubmitting}
              accessibilityRole="button"
              accessibilityLabel="Send reset link"
              className="mt-5 flex-row items-center justify-center gap-2 active:opacity-85"
              style={{
                height: 48,
                borderRadius: 12,
                backgroundColor: FPT_ORANGE,
                opacity: isSubmitting ? 0.6 : 1,
              }}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Send size={17} color="#FFFFFF" />
                  <Text className="text-[15px]" style={{ color: "#FFFFFF", fontWeight: "600" }}>
                    Send link
                  </Text>
                </>
              )}
            </Pressable>
          </AuthCard>

          {/* Link về sign-in */}
          <Pressable
            onPress={() => router.replace("/(auth)/sign-in")}
            accessibilityRole="link"
            accessibilityLabel="Back to sign in"
            hitSlop={8}
            className="mt-6 items-center"
          >
            <Text className="text-[13px]" style={{ color: FPT_ORANGE, fontWeight: "600" }}>
              Back to sign in
            </Text>
          </Pressable>

          {sentMessage ? (
            <Text
              className="mt-4 text-center text-[12px]"
              style={{ color: SUCCESS, fontWeight: "600" }}
            >
              Check your inbox (and spam folder) for the link.
            </Text>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
