/**
 * Reset password — set a new password with the token from the reset link.
 *
 * Public endpoint (no session needed):
 *   POST /api/auth/reset-password  → `{ success, message }`
 *
 * The token arrives as a deep-link query parameter (`?token=…`) — the same
 * link the backend emails points at the web app, but the mobile app is
 * registered under the `faaps://` scheme, so an emailed `faaps://` link (or a
 * manual paste of the token) both land here.
 *
 * DESIGN:
 * - Nền #FAFAFA, text #1A1A1A / #6B7280, accent cam FPT #F37021.
 * - Card trắng bo góc 16px, input bo góc 12px, button bo góc 12px cao 48px.
 */
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AlertCircle, ArrowLeft, Check, KeyRound } from "lucide-react-native";
import { useEffect, useState } from "react";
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

import { resetPassword, validateResetToken } from "@/lib/api/auth";
import { apiErrorMessage } from "@/lib/apiError";
import { AuthCard } from "@/modules/auth/components/AuthCard";
import { AuthField } from "@/modules/auth/components/AuthField";
import {
  resetPasswordSchema,
  type ResetPasswordInput,
} from "@/modules/auth/schemas";

import { useThemeColors } from "@/theme/colors";
const FPT_ORANGE = "#F37021";
const MUTED = "#6B7280";
const DANGER = "#EF4444";
const SUCCESS = "#10B981";

export default function ResetPasswordScreen() {
  const c = useThemeColors();
  const router = useRouter();
  const params = useLocalSearchParams<{ token?: string | string[] }>();

  // The token may arrive as a query param (deep link) — a missing one means
  // the student opened the screen without a link, so it can be pasted in.
  const initialToken = Array.isArray(params.token) ? params.token[0] : params.token;

  const [token, setToken] = useState(initialToken ?? "");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [tokenState, setTokenState] = useState<"checking" | "valid" | "invalid" | "unchecked">(
    initialToken ? "checking" : "unchecked",
  );

  // Web parity: a deep-linked token is validated on entry; pasted tokens are
  // validated on submit (and again by POST /reset-password).
  useEffect(() => {
    const t = initialToken?.trim();
    if (!t) return;
    let active = true;
    validateResetToken(t)
      .then((res) => {
        if (active) setTokenState(res.valid ? "valid" : "invalid");
      })
      .catch(() => {
        if (active) setTokenState("invalid");
      });
    return () => {
      active = false;
    };
  }, [initialToken]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(auth)/sign-in");
  };

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    if (!token.trim()) {
      setSubmitError("Missing reset code. Please open the link in your email again.");
      return;
    }
    try {
      await resetPassword(token.trim(), values.password);
      setDone(true);
      setTokenState("valid");
    } catch (error) {
      const msg = apiErrorMessage(error, "Couldn't reset your password. Your link may have expired.");
      // Expired / already-used tokens get the dedicated invalid state.
      if (/invalid|expired/i.test(msg)) setTokenState("invalid");
      setSubmitError(msg);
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
              Reset password
            </Text>
            <Text className="mt-1.5 text-[14px] leading-5 text-ink-muted dark:text-ink-muted-dark">
              Choose a new password for your FPT account.
            </Text>
          </View>

          <AuthCard
            title="New password"
            description="Passwords need 8–72 characters, with at least one letter and one number."
          >
            {tokenState === "checking" && !done ? (
              <View className="mb-4 flex-row items-center gap-2 px-3.5 py-3" style={{ borderRadius: 12, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line }}>
                <ActivityIndicator size="small" color={FPT_ORANGE} />
                <Text className="text-[13px] text-ink-muted dark:text-ink-muted-dark">Verifying your reset link...</Text>
              </View>
            ) : null}

            {tokenState === "invalid" && !done ? (
              <View>
                <View className="mb-3 flex-row items-start gap-2 px-3.5 py-3" style={{ borderRadius: 12, backgroundColor: "#FEF2F2", borderWidth: 1, borderColor: "#FECACA" }}>
                  <AlertCircle size={16} color={DANGER} style={{ marginTop: 1 }} />
                  <Text className="flex-1 text-[12px] leading-4" style={{ color: DANGER }}>
                    Reset link invalid or expired. This link is missing, has already been used, or has expired. Request a new reset link below.
                  </Text>
                </View>
                <Pressable
                  onPress={() => router.replace("/(auth)/forgot-password")}
                  accessibilityRole="button"
                  accessibilityLabel="Request a new reset link"
                  className="mb-4 h-12 items-center justify-center rounded-xl active:opacity-85"
                  style={{ backgroundColor: FPT_ORANGE }}
                >
                  <Text className="text-[15px] text-white" style={{ fontWeight: "600" }}>Request a new reset link</Text>
                </Pressable>
              </View>
            ) : null}

            {done ? (
              <View
                className="mb-4 flex-row items-start gap-2 px-3.5 py-3"
                style={{
                  borderRadius: 12,
                  backgroundColor: "#ECFDF5",
                  borderWidth: 1,
                  borderColor: "#A7F3D0",
                }}
              >
                <Check size={16} color={SUCCESS} style={{ marginTop: 1 }} />
                <Text className="flex-1 text-[12px] leading-4" style={{ color: "#047857" }}>
                  Your password has been reset. Sign in with your new password.
                </Text>
              </View>
            ) : null}

            {/* Token — chỉ hiện khi deep link không mang theo token. */}
            {!initialToken ? (
              <View className="mb-4">
                <AuthField
                  label="Reset code"
                  icon={<KeyRound size={17} color={MUTED} />}
                  value={token}
                  onChangeText={setToken}
                  placeholder="Paste the code from the email link"
                  autoCapitalize="characters"
                  autoCorrect={false}
                />
                <Text className="mt-1.5 text-[11px] text-ink-muted dark:text-ink-muted-dark">
                  The code is the part after `token=` in the reset link.
                </Text>
              </View>
            ) : null}

            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <AuthField
                  label="New password"
                  icon={<KeyRound size={17} color={MUTED} />}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="At least 8 characters"
                  secureTextEntry
                  error={errors.password?.message}
                />
              )}
            />

            <View className="mt-4">
              <Controller
                control={control}
                name="confirmPassword"
                render={({ field: { onChange, onBlur, value } }) => (
                  <AuthField
                    label="Confirm password"
                    icon={<Check size={17} color={MUTED} />}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    placeholder="Re-enter your password"
                    secureTextEntry
                    error={errors.confirmPassword?.message}
                  />
                )}
              />
            </View>

            {submitError ? (
              <View
                className="mt-4 flex-row items-start gap-2 px-3.5 py-3"
                style={{
                  borderRadius: 12,
                  backgroundColor: "#FEF2F2",
                  borderWidth: 1,
                  borderColor: "#FECACA",
                }}
              >
                <AlertCircle size={16} color={DANGER} style={{ marginTop: 1 }} />
                <Text className="flex-1 text-[12px] leading-4" style={{ color: DANGER }}>
                  {submitError}
                </Text>
              </View>
            ) : null}

            {done ? (
              <Pressable
                onPress={() => router.replace("/(auth)/sign-in")}
                accessibilityRole="button"
                accessibilityLabel="Go to sign in"
                className="mt-5 flex-row items-center justify-center gap-2 active:opacity-85"
                style={{
                  height: 48,
                  borderRadius: 12,
                  backgroundColor: FPT_ORANGE,
                }}
              >
                <Text className="text-[15px]" style={{ color: "#FFFFFF", fontWeight: "600" }}>
                  Go to sign in
                </Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={onPressSubmit}
                disabled={isSubmitting}
                accessibilityRole="button"
                accessibilityLabel="Save new password"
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
                  <Text className="text-[15px]" style={{ color: "#FFFFFF", fontWeight: "600" }}>
                    Save new password
                  </Text>
                )}
              </Pressable>
            )}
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
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
