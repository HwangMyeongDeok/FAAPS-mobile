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
 */
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, Check, KeyRound } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { ScreenContainer } from "@/components/ScreenContainer";
import { AppButton } from "@/components/ui/AppButton";
import { resetPassword, validateResetToken } from "@/lib/api/auth";
import { apiErrorMessage } from "@/lib/apiError";
import { AuthCard } from "@/modules/auth/components/AuthCard";
import { AuthField } from "@/modules/auth/components/AuthField";
import {
  resetPasswordSchema,
  type ResetPasswordInput,
} from "@/modules/auth/schemas";
import { useThemeColors } from "@/theme/colors";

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
            Reset password
          </Text>
          <Text className="mt-1.5 text-callout text-ink-muted dark:text-ink-muted-dark">
            Choose a new password for your FPT account.
          </Text>
        </View>

        <View className="mt-5">
          <AuthCard
            title="New password"
            description="Use 8–72 characters with an uppercase letter, a lowercase letter, a number and a special character."
          >
            {tokenState === "checking" && !done ? (
              <View
                accessibilityRole="progressbar"
                accessibilityLabel="Verifying your reset link"
                className="mb-4 flex-row items-center gap-2 rounded-md border border-line bg-surface px-3.5 py-3 dark:border-line-dark dark:bg-surface-dark"
              >
                <ActivityIndicator size="small" color={c.brand} />
                <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">
                  Verifying your reset link...
                </Text>
              </View>
            ) : null}

            {tokenState === "invalid" && !done ? (
              <View className="mb-4">
                <View
                  accessibilityRole="alert"
                  className="mb-3 rounded-md bg-danger-tint px-3.5 py-3 dark:bg-danger-tint-dark"
                >
                  <Text className="text-caption text-danger dark:text-danger-dark">
                    Reset link invalid or expired. This link is missing, has
                    already been used, or has expired. Request a new reset link
                    below.
                  </Text>
                </View>
                <AppButton
                  label="Request a new reset link"
                  onPress={() => router.replace("/(auth)/forgot-password")}
                />
              </View>
            ) : null}

            {done ? (
              <View
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                className="mb-4 flex-row items-start gap-2 rounded-md bg-success-tint px-3.5 py-3 dark:bg-success-tint-dark"
              >
                <Check size={16} color={c.success} style={{ marginTop: 1 }} />
                <Text className="flex-1 text-caption text-success dark:text-success-dark">
                  Your password has been reset. Sign in with your new password.
                </Text>
              </View>
            ) : null}

            {/* Token — chỉ hiện khi deep link không mang theo token. */}
            {!initialToken ? (
              <View className="mb-4">
                <AuthField
                  label="Reset code"
                  icon={<KeyRound size={17} color={c.inkMuted} />}
                  value={token}
                  onChangeText={setToken}
                  placeholder="Paste the code from the email link"
                  autoCapitalize="none"
                  autoCorrect={false}
                  hint="The code is the part after token= in the reset link."
                />
              </View>
            ) : null}

            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <AuthField
                  label="New password"
                  icon={<KeyRound size={17} color={c.inkMuted} />}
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
                    icon={<Check size={17} color={c.inkMuted} />}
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
              {done ? (
                <AppButton
                  label="Go to sign in"
                  onPress={() => router.replace("/(auth)/sign-in")}
                />
              ) : (
                <AppButton
                  label="Save new password"
                  loading={isSubmitting}
                  onPress={onPressSubmit}
                />
              )}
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
