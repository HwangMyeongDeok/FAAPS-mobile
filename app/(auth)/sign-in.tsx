import { LogIn, Sparkles } from "lucide-react-native";
import { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { Redirect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { Badge, Button } from "@/components/ui";
import { isRoleSupportedByMobile } from "@/modules/auth";
import { useAuthStore } from "@/stores/auth";
import {
  googleExchangeErrorNotice,
  googleRedirectErrorNotice,
  loginErrorNotice,
  INVALID_CREDENTIALS_NOTICE,
  SESSION_EXPIRED_NOTICE,
  type LoginNotice,
} from "@/lib/authErrors";
import { openGoogleSignIn } from "@/modules/auth/google";
import { useThemeColors } from "@/theme/colors";

export default function SignIn() {
  const signIn = useAuthStore((s) => s.signIn);
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const status = useAuthStore((s) => s.status);
  const role = useAuthStore((s) => s.session?.role);
  const sessionExpired = useAuthStore((s) => s.sessionExpired);
  const credentialsRejected = useAuthStore((s) => s.credentialsRejected);
  const pendingRoute = useAuthStore((s) => s.pendingRoute);
  // The browser step runs before the store is involved, so it has its own flag.
  const [googleOpen, setGoogleOpen] = useState(false);
  const loading = status === "authenticating" || googleOpen;
  const c = useThemeColors();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<LoginNotice | null>(null);

  // A failed refresh lands here with an explanation, not silently. A refused
  // non-student login is shown as a plain wrong-password notice.
  const notice: LoginNotice | null =
    error ??
    (sessionExpired
      ? SESSION_EXPIRED_NOTICE
      : credentialsRejected
        ? INVALID_CREDENTIALS_NOTICE
        : null);

  // Only a student session may leave this screen. The `(app)` guard sends
  // advisor/admin sessions back here (e.g. a web admin login shares the
  // backend cookie in the same browser), so redirecting them again would
  // bounce between the two screens forever ("Maximum update depth exceeded").
  //
  // Default landing is the Dashboard tab: `/(app)/(tabs)` resolves to its
  // `index` screen. A deep link captured while signed out wins.
  if (status === "authenticated" && isRoleSupportedByMobile(role)) {
    return <Redirect href={(pendingRoute ?? "/(app)/(tabs)") as never} />;
  }

  const onSubmit = async () => {
    if (loading) return;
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
      // A non-student role is already refused inside the store: it never
      // reaches "authenticated", so the dashboard is never shown.
      await signIn({ email: mail, password });
    } catch (err) {
      setError(loginErrorNotice(err));
    }
  };

  const onGoogle = async () => {
    if (loading) return;
    setError(null);
    setGoogleOpen(true);
    let result: Awaited<ReturnType<typeof openGoogleSignIn>>;
    try {
      result = await openGoogleSignIn();
    } catch {
      setGoogleOpen(false);
      setError(googleRedirectErrorNotice("google-sign-in-failed"));
      return;
    }
    setGoogleOpen(false);
    // Closing the browser is the user's choice, not an error.
    if (result.kind === "cancelled") return;
    if (result.kind === "error") {
      setError(googleRedirectErrorNotice(result.error));
      return;
    }
    try {
      // A first-time Google user has no student profile yet: the `(app)`
      // guard sends them to the setup wizard (F3), like a new registration.
      await signInWithGoogle(result.code, result.verifier);
    } catch (err) {
      setError(googleExchangeErrorNotice(err));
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

            {/* The backend returns to `faaps://`, which only the installed app can open. */}
            {Platform.OS !== "web" ? (
              <>
                <View className="my-4 flex-row items-center gap-3">
                  <View className="h-px flex-1 bg-line dark:bg-line-dark" />
                  <Text className="text-xs text-ink-muted dark:text-ink-muted-dark">or</Text>
                  <View className="h-px flex-1 bg-line dark:bg-line-dark" />
                </View>
                <Button
                  label="Continue with Google"
                  variant="outline"
                  size="lg"
                  disabled={loading}
                  leftIcon={<GoogleMark />}
                  onPress={onGoogle}
                />
              </>
            ) : null}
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

/** The multicolour "G", as Google's sign-in branding asks for. */
function GoogleMark() {
  return (
    <Svg width={18} height={18} viewBox="0 0 48 48">
      <Path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <Path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <Path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <Path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </Svg>
  );
}
