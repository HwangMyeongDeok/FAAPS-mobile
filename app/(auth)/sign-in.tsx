import { LogIn, Sparkles } from "lucide-react-native";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { Redirect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { Badge, Button } from "@/components/ui";
import {
  UNSUPPORTED_ROLE_ALERT_TITLE,
  UNSUPPORTED_ROLE_MESSAGE,
  isRoleSupportedByMobile,
} from "@/modules/auth";
import { useAuthStore } from "@/stores/auth";
import { loginErrorNotice, SESSION_EXPIRED_NOTICE, type LoginNotice } from "@/lib/authErrors";
import { useThemeColors } from "@/theme/colors";

export default function SignIn() {
  const signIn = useAuthStore((s) => s.signIn);
  const signOut = useAuthStore((s) => s.signOut);
  const status = useAuthStore((s) => s.status);
  const role = useAuthStore((s) => s.session?.role);
  const sessionExpired = useAuthStore((s) => s.sessionExpired);
  const loading = status === "authenticating";
  const c = useThemeColors();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<LoginNotice | null>(null);

  // A failed refresh lands here with an explanation, not silently.
  const notice: LoginNotice | null = error ?? (sessionExpired ? SESSION_EXPIRED_NOTICE : null);

  // Only a student session may leave this screen. The `(app)` guard sends
  // advisor/admin sessions back here (e.g. a web admin login shares the
  // backend cookie in the same browser), so redirecting them again would
  // bounce between the two screens forever ("Maximum update depth exceeded").
  if (status === "authenticated" && isRoleSupportedByMobile(role)) {
    return <Redirect href="/(app)" />;
  }

  const onSubmit = async () => {
    const mail = email.trim();
    if (!mail || !password) {
      setError({
        title: "Missing information",
        message: "Enter your email and password to continue.",
        tone: "error",
      });
      return;
    }
    setError(null);
    try {
      await signIn({ email: mail, password });

      // The mobile app only ships the student experience. If an advisor or
      // an admin signed in, the session is valid but every screen under
      // `app/(app)/` would be wrong (or empty). Refuse the session and
      // point them at the web client instead of showing a broken app.
      const signedInRole = useAuthStore.getState().session?.role;
      if (!isRoleSupportedByMobile(signedInRole)) {
        // Best-effort server logout: the local session is dropped either way.
        await signOut().catch(() => undefined);
        Alert.alert(UNSUPPORTED_ROLE_ALERT_TITLE, UNSUPPORTED_ROLE_MESSAGE);
        return;
      }
    } catch (err) {
      setError(loginErrorNotice(err));
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark">
      <View className="flex-1 px-6 py-8 justify-between">
        {/* Top — branding */}
        <View className="flex-1 items-center justify-center">
          <View className="h-20 w-20 rounded-2xl bg-primary items-center justify-center mb-6 shadow-lg">
            <Text className="text-3xl font-bold text-white">F</Text>
          </View>
          <Text className="text-3xl font-bold text-ink dark:text-ink-dark text-center">
            FAAPS
          </Text>
          <Text className="text-base text-ink-muted dark:text-ink-muted-dark text-center mt-2">
            FPT AI Academic Planning System
          </Text>
          <Text className="text-sm text-ink-muted dark:text-ink-muted-dark text-center mt-1">
            For FPT University HCMC students
          </Text>

          {/* Feature pills */}
          <View className="flex-row flex-wrap items-center justify-center gap-2 mt-6">
            <Badge variant="secondary">
              <View className="flex-row items-center gap-1">
                <Sparkles size={12} color={c.ink} />
                <Text>AI study planning</Text>
              </View>
            </Badge>
            <Badge variant="secondary">1-on-1 advising</Badge>
            <Badge variant="secondary">GPA tracking</Badge>
          </View>
        </View>

        {/* Bottom — sign-in card */}
        <View>
          <View className="rounded-2xl bg-surface dark:bg-surface-dark border border-line dark:border-line-dark p-5">
            <Text className="text-base font-semibold text-ink dark:text-ink-dark mb-2">
              Sign in
            </Text>
            <Text className="text-sm text-ink-muted dark:text-ink-muted-dark leading-5 mb-5">
              Use the FPT account issued to you. Your academic data stays in
              sync with the FAP portal.
            </Text>

            <Text className="text-xs font-semibold text-ink dark:text-ink-dark mb-1.5">
              Email
            </Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="student@fpt.edu.vn"
              placeholderTextColor={c.inkFaint}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              editable={!loading}
              className="rounded-xl border border-line dark:border-line-dark bg-ground dark:bg-ground-dark px-3 py-3 text-sm text-ink dark:text-ink-dark"
            />

            <Text className="text-xs font-semibold text-ink dark:text-ink-dark mb-1.5 mt-4">
              Password
            </Text>
            <View className="flex-row items-center justify-between">
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Your password"
                placeholderTextColor={c.inkFaint}
                secureTextEntry
                autoCapitalize="none"
                editable={!loading}
                onSubmitEditing={onSubmit}
                returnKeyType="go"
                className="flex-1 rounded-xl border border-line dark:border-line-dark bg-ground dark:bg-ground-dark px-3 py-3 text-sm text-ink dark:text-ink-dark"
              />
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Forgot password?"
                onPress={() => router.push("/(auth)/forgot-password")}
                hitSlop={8}
                className="ml-3 active:opacity-70"
              >
                <Text className="text-[13px] font-semibold text-brand-ink dark:text-brand-ink-dark">
                  Forgot password?
                </Text>
              </Pressable>
            </View>

            {notice ? (
              <View
                className={`mt-4 rounded-xl px-3 py-2.5 ${
                  notice.tone === "info"
                    ? "bg-brand-tint dark:bg-brand-tint-dark"
                    : "bg-red-50 dark:bg-red-950/40"
                }`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    notice.tone === "info"
                      ? "text-brand-ink dark:text-brand-ink-dark"
                      : "text-red-700 dark:text-red-300"
                  }`}
                >
                  {notice.title}
                </Text>
                <Text
                  className={`mt-0.5 text-xs leading-4 ${
                    notice.tone === "info"
                      ? "text-brand-ink dark:text-brand-ink-dark"
                      : "text-red-700 dark:text-red-300"
                  }`}
                >
                  {notice.message}
                </Text>
              </View>
            ) : null}

            <View className="mt-4">
              <Button
                label="Sign in"
                variant="primary"
                size="lg"
                loading={loading}
                leftIcon={<LogIn size={18} color="#fff" />}
                onPress={onSubmit}
              />
            </View>
          </View>

          {loading ? (
            <View className="mt-4 items-center">
              <ActivityIndicator color={c.brand} />
            </View>
          ) : null}

          <Text className="text-center text-xs text-ink-muted dark:text-ink-muted-dark mt-4">
            By continuing, you agree to the FAAPS terms of use.
          </Text>

          {/* Link sang màn hình đăng ký */}
          <View className="mt-4 flex-row items-center justify-center gap-1.5">
            <Text className="text-[13px] text-ink-muted dark:text-ink-muted-dark">
              Don{"\u2019"}t have an account?
            </Text>
            <Pressable
              accessibilityRole="link"
              onPress={() => router.replace("/(auth)/register")}
              hitSlop={8}
            >
              <Text className="text-[13px] font-semibold text-brand-ink dark:text-brand-ink-dark">
                Create account
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}
