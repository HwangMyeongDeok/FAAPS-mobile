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
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import {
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
import { createElement, useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { BackHandler, Platform, Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { ScreenContainer } from "@/components/ScreenContainer";
import { AppButton } from "@/components/ui/AppButton";
import { Input } from "@/components/ui/input";
import { registerStudent } from "@/lib/api/registration";
import { apiErrorMessage } from "@/lib/apiError";
import { PasswordChecklist } from "@/modules/auth/components/PasswordChecklist";
import { registerSchema, type RegisterInput } from "@/modules/auth/schemas";
import { useAuthStore } from "@/stores/auth";
import { useThemeColors } from "@/theme/colors";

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

/** `yyyy-MM-dd` in local time, the shape the backend `LocalDate` expects. */
function toIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Parse a stored `yyyy-MM-dd` for the picker; default to 18 years ago when empty. */
function fromIsoDate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const fallback = new Date();
  fallback.setFullYear(fallback.getFullYear() - 18);
  return fallback;
}

function formatDobLabel(value: string): string {
  return value
    ? fromIsoDate(value).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
    : "Select your date of birth";
}

export default function RegisterScreen() {
  const c = useThemeColors();
  const router = useRouter();

  const setSession = useAuthStore((s) => s.setSession);
  const [step, setStep] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done] = useState(false);
  const [showDobPicker, setShowDobPicker] = useState(false);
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
    if (showDobPicker) {
      setShowDobPicker(false);
      return;
    }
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
      if (step > 0 || showDobPicker || done) {
        goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, showDobPicker, done]);

  const next = async () => {
    const valid = await trigger(STEPS[step].fields as unknown as (keyof RegisterInput)[]);
    if (valid) setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      const session = await registerStudent({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        password: values.password,
        studentCode: values.studentCode.trim(),
        phone: values.phone.trim(),
        dateOfBirth: values.dateOfBirth,
      });
      await setSession(session);
      router.replace("/(app)/(tabs)");
    } catch (error) {
      setSubmitError(apiErrorMessage(error, "Couldn't create your account. Please try again."));
    }
  });

  const current = STEPS[step];

  return (
    <ScreenContainer>
      <View className="pb-10">
        {/* Header + progress */}
        <View className="pt-4">
          <View className="flex-row items-center justify-between">
            <Pressable
              onPress={goBack}
              accessibilityRole="button"
              accessibilityLabel={step > 0 ? "Previous step" : "Back to sign in"}
              hitSlop={10}
              className="h-11 w-11 items-center justify-center rounded-full bg-raised active:opacity-70 dark:bg-raised-dark"
            >
              <ArrowLeft size={20} color={c.ink} />
            </Pressable>

            {!done ? (
              <Text className="text-caption font-semibold text-ink-muted dark:text-ink-muted-dark">
                Step {step + 1} of {STEPS.length}
              </Text>
            ) : null}
          </View>

          {/* Progress: one bar per step, filled up to the current one. */}
          {!done ? (
            <View
              className="mt-4 flex-row gap-1.5"
              accessibilityRole="progressbar"
              accessibilityLabel={`Step ${step + 1} of ${STEPS.length}`}
            >
              {STEPS.map((s, i) => (
                <View
                  key={s.key}
                  className="h-1.5 flex-1 rounded-full"
                  style={{ backgroundColor: i <= step ? c.brand : c.line }}
                />
              ))}
            </View>
          ) : null}

          <Text accessibilityRole="header" className="mt-4 text-title text-ink dark:text-ink-dark">
            {done ? "You're all set" : current.title}
          </Text>
          <Text className="mt-1.5 text-callout text-ink-muted dark:text-ink-muted-dark">
            {done
              ? "Your account has been created. Sign in to start planning your studies."
              : current.subtitle}
          </Text>
        </View>

        {done ? (
          /* ---------------------------- Success ---------------------------- */
          <View className="mt-5 items-center rounded-md border border-line bg-surface px-5 py-8 dark:border-line-dark dark:bg-surface-dark">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-success-tint dark:bg-success-tint-dark">
              <CheckCircle2 size={32} color={c.success} />
            </View>
            <Text className="mt-4 text-body font-semibold text-ink dark:text-ink-dark">
              Account created
            </Text>
            <Text className="mt-1 text-center text-caption text-ink-muted dark:text-ink-muted-dark">
              You can now sign in and choose your major in Profile.
            </Text>
            <View className="mt-6 w-full">
              <AppButton label="Sign in" onPress={() => router.replace("/(auth)/sign-in")} />
            </View>
          </View>
        ) : (
          /* ----------------------------- Form ----------------------------- */
          <View className="mt-5 rounded-md border border-line bg-surface px-5 py-5 dark:border-line-dark dark:bg-surface-dark">
            <View className="gap-4">
              {step === 0 ? (
                <>
                  <Controller
                    control={control}
                    name="fullName"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <Input
                        label="Full name"
                        leftElement={<User size={17} color={c.inkMuted} />}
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
                      <View>
                        <Text className="mb-2 text-label text-ink dark:text-ink-dark">
                          Date of birth
                        </Text>
                        {Platform.OS === "web" ? (
                          /* Web has no native picker: use the browser's own date input. */
                          <View
                            className="min-h-[48px] flex-row items-center rounded-md border bg-ground px-3 dark:bg-ground-dark"
                            style={{
                              borderColor: errors.dateOfBirth ? c.danger : c.line,
                            }}
                          >
                            <Calendar size={17} color={c.inkMuted} />
                            {createElement("input", {
                              type: "date",
                              value: value ?? "",
                              disabled: isSubmitting,
                              min: "1900-01-01",
                              max: toIsoDate(new Date()),
                              onChange: (event: { target: { value: string } }) =>
                                onChange(event.target.value),
                              onBlur,
                              "aria-label": "Select date of birth",
                              style: {
                                flex: 1,
                                minWidth: 0,
                                marginLeft: 10,
                                padding: "10px 0",
                                border: "none",
                                outline: "none",
                                background: "transparent",
                                fontSize: 14,
                                fontFamily: "inherit",
                                color: value ? c.ink : c.inkFaint,
                                colorScheme: c.surface === "#1B1815" ? "dark" : "light",
                              },
                            })}
                          </View>
                        ) : (
                          <>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Select date of birth"
                              disabled={isSubmitting}
                              onPress={() => setShowDobPicker(true)}
                              onBlur={onBlur}
                              className="min-h-[48px] flex-row items-center rounded-md border bg-ground px-3 active:opacity-80 dark:bg-ground-dark"
                              style={{
                                borderColor: errors.dateOfBirth ? c.danger : c.line,
                              }}
                            >
                              <Calendar size={17} color={c.inkMuted} />
                              <Text
                                className="ml-2.5 flex-1 py-3 text-body"
                                style={{ color: value ? c.ink : c.inkFaint }}
                              >
                                {formatDobLabel(value)}
                              </Text>
                            </Pressable>
                            {showDobPicker ? (
                              <View className="mt-2">
                                <DateTimePicker
                                  value={fromIsoDate(value)}
                                  mode="date"
                                  display={Platform.OS === "ios" ? "spinner" : "default"}
                                  maximumDate={new Date()}
                                  minimumDate={new Date(1900, 0, 1)}
                                  onChange={(event: DateTimePickerEvent, selected?: Date) => {
                                    if (Platform.OS !== "ios") setShowDobPicker(false);
                                    if (event.type === "set" && selected) onChange(toIsoDate(selected));
                                  }}
                                />
                                {Platform.OS === "ios" ? (
                                  <AppButton
                                    label="Done"
                                    className="mt-2"
                                    accessibilityHint="Confirms the selected date of birth"
                                    onPress={() => setShowDobPicker(false)}
                                  />
                                ) : null}
                              </View>
                            ) : null}
                          </>
                        )}
                        {errors.dateOfBirth?.message ? (
                          <Text className="mt-1.5 text-caption text-danger dark:text-danger-dark">
                            {errors.dateOfBirth.message}
                          </Text>
                        ) : (
                          <Text className="mt-1.5 text-caption text-ink-muted dark:text-ink-muted-dark">
                            You must be at least 17 years old.
                          </Text>
                        )}
                      </View>
                    )}
                  />

                  <Controller
                    control={control}
                    name="studentCode"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <Input
                        label="Student ID"
                        leftElement={<IdCard size={17} color={c.inkMuted} />}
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
                      <Input
                        label="Email"
                        leftElement={<Mail size={17} color={c.inkMuted} />}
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
                      <Input
                        label="Phone"
                        leftElement={<Phone size={17} color={c.inkMuted} />}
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
                      <Input
                        label="Password"
                        leftElement={<Lock size={17} color={c.inkMuted} />}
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
                      <Input
                        label="Confirm password"
                        leftElement={<Check size={17} color={c.inkMuted} />}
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

                  <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">
                    At least 8 characters with an uppercase letter, a lowercase letter, a digit and
                    a special character. It must not contain your Student ID, name or email.
                  </Text>
                  <PasswordChecklist control={control} />
                </>
              ) : null}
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

            {/* Next / Create */}
            <View className="mt-5">
              <AppButton
                label={isLastStep ? "Create account" : "Continue"}
                loading={isSubmitting}
                onPress={() => {
                  if (isLastStep) void onSubmit();
                  else void next();
                }}
              />
            </View>
          </View>
        )}

        {/* Link back to sign-in */}
        {!done ? (
          <View className="mt-6 flex-row items-center justify-center gap-1.5">
            <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">
              Already have an account?
            </Text>
            <Pressable
              onPress={() => router.replace("/(auth)/sign-in")}
              accessibilityRole="link"
              accessibilityLabel="Sign in"
              hitSlop={8}
            >
              <Text className="text-caption font-semibold text-brand-ink dark:text-brand-ink-dark">
                Sign in
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </ScreenContainer>
  );
}
