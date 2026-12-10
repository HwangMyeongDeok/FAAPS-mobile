/**
 * Register — create a student account, in three steps.
 *
 * WIZARD instead of one long form: the web page fits everything on one
 * screen, but a phone does not, and the native keyboard covers half of it.
 * Splitting into three short steps keeps every field visible while typing:
 *
 *   1. About you   → full name, date of birth, Student ID
 *   2. Contact     → email, phone
 *   3. Security    → password, confirm password
 *
 * Each step validates only its own fields (`trigger`) before advancing, so
 * the student is never asked to fix a field that is on another step.
 *
 * Fields and rules match the web client (`register.schema.ts`, ported from
 * faaps-fe) and the backend `StudentRegistrationController.RegisterRequest`:
 *   POST /api/auth/register → creates the account and the session
 *
 * The curriculum is NOT part of registration: the major is chosen later in
 * Profile, exactly like on web.
 */
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  IdCard,
  Lock,
  Mail,
  Phone,
  User,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { registerStudent } from "@/lib/api/registration";
import { apiErrorMessage } from "@/lib/apiError";
import { registerSchema, type RegisterInput } from "@/modules/auth/schemas";
import { useThemeColors } from "@/theme/colors";

const FPT_ORANGE = "#F37021";

/** The three steps, each with the fields it owns. */
const STEPS = [
  {
    key: "about",
    title: "About you",
    subtitle: "Tell us who you are. Use the details on your FPT record.",
    fields: ["fullName", "dateOfBirth", "studentCode"] as const,
  },
  {
    key: "contact",
    title: "Contact",
    subtitle: "We use these to reach you about your studies.",
    fields: ["email", "phone"] as const,
  },
  {
    key: "security",
    title: "Security",
    subtitle: "Choose a password you do not use anywhere else.",
    fields: ["password", "confirmPassword"] as const,
  },
] as const;

/** One labelled input with a leading icon and an inline error. */
function Field({
  label,
  icon,
  error,
  hint,
  rightElement,
  ...inputProps
}: {
  label: string;
  icon: React.ReactNode;
  error?: string;
  hint?: string;
  rightElement?: React.ReactNode;
} & React.ComponentProps<typeof TextInput>) {
  const c = useThemeColors();
  const [focused, setFocused] = useState(false);

  return (
    <View>
      <Text className="mb-1.5 text-[13px] text-ink dark:text-ink-dark" style={{ fontWeight: "600" }}>
        {label}
      </Text>
      <View
        className="flex-row items-center px-3.5"
        style={{
          minHeight: 48,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: error ? c.danger : focused ? FPT_ORANGE : c.line,
          backgroundColor: c.surface,
        }}
      >
        <View className="mr-2.5">{icon}</View>
        <TextInput
          {...inputProps}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholderTextColor={c.inkFaint}
          className="flex-1 py-3 text-[14px] text-ink dark:text-ink-dark"
        />
        {rightElement}
      </View>
      {error ? (
        <View className="mt-1 flex-row items-center gap-1.5">
          <AlertCircle size={13} color={c.danger} />
          <Text className="flex-1 text-[12px] leading-4" style={{ color: c.danger }}>
            {error}
          </Text>
        </View>
      ) : hint ? (
        <Text className="mt-1 text-[11px] leading-4 text-ink-muted dark:text-ink-muted-dark">{hint}</Text>
      ) : null}
    </View>
  );
}

/** Keeps a free-typed date readable: digits only, dashed as YYYY-MM-DD. */
function maskDate(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
}

export default function RegisterScreen() {
  const c = useThemeColors();
  const router = useRouter();

  const [step, setStep] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const {
    control,
    handleSubmit,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    mode: "onTouched",
    defaultValues: {
      fullName: "",
      studentCode: "",
      dateOfBirth: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
    },
  });

  const isLastStep = step === STEPS.length - 1;

  /** Back: previous step inside the wizard, otherwise leave the screen. */
  const goBack = () => {
    if (done) {
      router.replace("/(auth)/sign-in");
      return;
    }
    if (step > 0) {
      setStep((s) => s - 1);
      return;
    }
    // `router.back()` is a no-op when this screen was opened directly (deep
    // link, `replace` from sign-in, app restart) because there is no entry
    // to pop. Fall back to sign-in so the button always does something.
    if (router.canGoBack()) router.back();
    else router.replace("/(auth)/sign-in");
  };

  // Android hardware back follows the same rule as the header button.
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (step > 0 || done) {
        goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, done]);

  const next = async () => {
    const valid = await trigger(STEPS[step].fields as unknown as (keyof RegisterInput)[]);
    if (valid) setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await registerStudent({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        password: values.password,
        studentCode: values.studentCode.trim(),
        phone: values.phone.trim(),
        dateOfBirth: values.dateOfBirth,
      });
      setDone(true);
    } catch (error) {
      setSubmitError(apiErrorMessage(error, "Couldn't create your account. Please try again."));
    }
  });

  const current = STEPS[step];

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark">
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
          {/* Header + progress */}
          <View className="px-5 pb-2 pt-4">
            <View className="flex-row items-center justify-between">
              <Pressable
                onPress={goBack}
                accessibilityRole="button"
                accessibilityLabel={step > 0 ? "Previous step" : "Back to sign in"}
                hitSlop={10}
                className="h-10 w-10 items-center justify-center rounded-full active:opacity-70"
                style={{ backgroundColor: c.raised }}
              >
                <ArrowLeft size={20} color={c.ink} />
              </Pressable>

              {!done ? (
                <Text className="text-[12px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "600" }}>
                  Step {step + 1} of {STEPS.length}
                </Text>
              ) : null}
            </View>

            {/* Progress: one bar per step, filled up to the current one. */}
            {!done ? (
              <View className="mt-4 flex-row gap-1.5" accessibilityRole="progressbar">
                {STEPS.map((s, i) => (
                  <View
                    key={s.key}
                    className="h-1.5 flex-1 rounded-full"
                    style={{ backgroundColor: i <= step ? FPT_ORANGE : c.line }}
                  />
                ))}
              </View>
            ) : null}

            <Text
              accessibilityRole="header"
              className="mt-4 text-[26px] text-ink dark:text-ink-dark"
              style={{ fontWeight: "700" }}
            >
              {done ? "You're all set" : current.title}
            </Text>
            <Text className="mt-1.5 text-[14px] leading-5 text-ink-muted dark:text-ink-muted-dark">
              {done
                ? "Your account has been created. Sign in to start planning your studies."
                : current.subtitle}
            </Text>
          </View>

          {done ? (
            /* ---------------------------- Success ---------------------------- */
            <View
              className="mx-5 mt-5 items-center px-5 py-8"
              style={{ borderRadius: 16, backgroundColor: c.surface }}
            >
              <View
                className="h-16 w-16 items-center justify-center rounded-full"
                style={{ backgroundColor: c.successTint }}
              >
                <CheckCircle2 size={32} color={c.success} />
              </View>
              <Text className="mt-4 text-[15px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
                Account created
              </Text>
              <Text className="mt-1 text-center text-[13px] leading-5 text-ink-muted dark:text-ink-muted-dark">
                You can now sign in and choose your major in Profile.
              </Text>
              <Pressable
                onPress={() => router.replace("/(auth)/sign-in")}
                accessibilityRole="button"
                accessibilityLabel="Go to sign in"
                className="mt-6 w-full items-center justify-center active:opacity-85"
                style={{ height: 48, borderRadius: 12, backgroundColor: FPT_ORANGE }}
              >
                <Text className="text-[15px] text-white" style={{ fontWeight: "600" }}>
                  Sign in
                </Text>
              </Pressable>
            </View>
          ) : (
            /* ----------------------------- Form ----------------------------- */
            <View
              className="mx-5 mt-5 px-5 py-5"
              style={{
                borderRadius: 16,
                backgroundColor: c.surface,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.05,
                shadowRadius: 3,
                elevation: 1,
              }}
            >
              <View className="gap-4">
                {step === 0 ? (
                  <>
                    <Controller
                      control={control}
                      name="fullName"
                      render={({ field: { onChange, onBlur, value } }) => (
                        <Field
                          label="Full name"
                          icon={<User size={17} color={c.inkMuted} />}
                          value={value}
                          onBlur={onBlur}
                          onChangeText={onChange}
                          placeholder="Nguyen Van A"
                          autoCapitalize="words"
                          autoComplete="name"
                          error={errors.fullName?.message}
                        />
                      )}
                    />

                    <Controller
                      control={control}
                      name="dateOfBirth"
                      render={({ field: { onChange, onBlur, value } }) => (
                        <Field
                          label="Date of birth"
                          icon={<Calendar size={17} color={c.inkMuted} />}
                          value={value}
                          onBlur={onBlur}
                          onChangeText={(text) => onChange(maskDate(text))}
                          placeholder="YYYY-MM-DD"
                          keyboardType="number-pad"
                          maxLength={10}
                          hint="You must be at least 17 years old."
                          error={errors.dateOfBirth?.message}
                        />
                      )}
                    />

                    <Controller
                      control={control}
                      name="studentCode"
                      render={({ field: { onChange, onBlur, value } }) => (
                        <Field
                          label="Student ID"
                          icon={<IdCard size={17} color={c.inkMuted} />}
                          value={value}
                          onBlur={onBlur}
                          onChangeText={onChange}
                          placeholder="SE182965"
                          autoCapitalize="characters"
                          autoCorrect={false}
                          maxLength={8}
                          error={errors.studentCode?.message}
                        />
                      )}
                    />
                  </>
                ) : null}

                {step === 1 ? (
                  <>
                    <Controller
                      control={control}
                      name="email"
                      render={({ field: { onChange, onBlur, value } }) => (
                        <Field
                          label="Email"
                          icon={<Mail size={17} color={c.inkMuted} />}
                          value={value}
                          onBlur={onBlur}
                          onChangeText={onChange}
                          placeholder="name@fpt.edu.vn"
                          autoCapitalize="none"
                          autoCorrect={false}
                          autoComplete="email"
                          keyboardType="email-address"
                          error={errors.email?.message}
                        />
                      )}
                    />

                    <Controller
                      control={control}
                      name="phone"
                      render={({ field: { onChange, onBlur, value } }) => (
                        <Field
                          label="Phone"
                          icon={<Phone size={17} color={c.inkMuted} />}
                          value={value}
                          onBlur={onBlur}
                          onChangeText={onChange}
                          placeholder="0901234567"
                          keyboardType="phone-pad"
                          maxLength={10}
                          error={errors.phone?.message}
                        />
                      )}
                    />
                  </>
                ) : null}

                {step === 2 ? (
                  <>
                    <Controller
                      control={control}
                      name="password"
                      render={({ field: { onChange, onBlur, value } }) => (
                        <Field
                          label="Password"
                          icon={<Lock size={17} color={c.inkMuted} />}
                          value={value}
                          onBlur={onBlur}
                          onChangeText={onChange}
                          placeholder="Min 8 characters"
                          secureTextEntry={!showPassword}
                          autoCapitalize="none"
                          autoComplete="new-password"
                          error={errors.password?.message}
                          rightElement={
                            <Pressable
                              onPress={() => setShowPassword((v) => !v)}
                              accessibilityRole="button"
                              accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                              hitSlop={10}
                              className="ml-2"
                            >
                              {showPassword ? (
                                <EyeOff size={17} color={c.inkMuted} />
                              ) : (
                                <Eye size={17} color={c.inkMuted} />
                              )}
                            </Pressable>
                          }
                        />
                      )}
                    />

                    <Controller
                      control={control}
                      name="confirmPassword"
                      render={({ field: { onChange, onBlur, value } }) => (
                        <Field
                          label="Confirm password"
                          icon={<Check size={17} color={c.inkMuted} />}
                          value={value}
                          onBlur={onBlur}
                          onChangeText={onChange}
                          placeholder="Repeat your password"
                          secureTextEntry={!showConfirm}
                          autoCapitalize="none"
                          autoComplete="new-password"
                          error={errors.confirmPassword?.message}
                          rightElement={
                            <Pressable
                              onPress={() => setShowConfirm((v) => !v)}
                              accessibilityRole="button"
                              accessibilityLabel={
                                showConfirm ? "Hide password confirmation" : "Show password confirmation"
                              }
                              hitSlop={10}
                              className="ml-2"
                            >
                              {showConfirm ? (
                                <EyeOff size={17} color={c.inkMuted} />
                              ) : (
                                <Eye size={17} color={c.inkMuted} />
                              )}
                            </Pressable>
                          }
                        />
                      )}
                    />

                    <Text className="text-[11px] leading-4 text-ink-muted dark:text-ink-muted-dark">
                      At least 8 characters with an uppercase letter, a lowercase letter, a digit and
                      a special character. It must not contain your Student ID, name or email.
                    </Text>
                  </>
                ) : null}
              </View>

              {submitError ? (
                <View
                  className="mt-4 flex-row items-start gap-2 px-3.5 py-3"
                  style={{ borderRadius: 12, backgroundColor: c.dangerTint, borderWidth: 1, borderColor: c.danger }}
                >
                  <AlertCircle size={16} color={c.danger} style={{ marginTop: 1 }} />
                  <Text className="flex-1 text-[12px] leading-4" style={{ color: c.danger }}>
                    {submitError}
                  </Text>
                </View>
              ) : null}

              {/* Next / Create */}
              <Pressable
                onPress={() => {
                  if (isLastStep) void onSubmit();
                  else void next();
                }}
                disabled={isSubmitting}
                accessibilityRole="button"
                accessibilityLabel={isLastStep ? "Create account" : "Continue"}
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
                  <Text className="text-[15px] text-white" style={{ fontWeight: "600" }}>
                    {isLastStep ? "Create account" : "Continue"}
                  </Text>
                )}
              </Pressable>
            </View>
          )}

          {/* Link back to sign-in */}
          {!done ? (
            <View className="mt-6 flex-row items-center justify-center gap-1.5">
              <Text className="text-[13px] text-ink-muted dark:text-ink-muted-dark">
                Already have an account?
              </Text>
              <Pressable
                onPress={() => router.replace("/(auth)/sign-in")}
                accessibilityRole="link"
                accessibilityLabel="Sign in"
                hitSlop={8}
              >
                <Text className="text-[13px] text-brand-ink dark:text-brand-ink-dark" style={{ fontWeight: "600" }}>
                  Sign in
                </Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
