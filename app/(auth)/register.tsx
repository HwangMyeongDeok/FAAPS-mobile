/**
 * Register — create a student account.
 *
 * Uses the Zod schema `registerSchema` (src/modules/auth/schemas) and the
 * public backend endpoints:
 *   GET  /api/auth/register/curriculums  → the dropdown options
 *   POST /api/auth/register               → creates the account + session
 *
 * On success the app returns to sign-in with a toast.
 *
 * DESIGN:
 * - Nền #FAFAFA, text #1A1A1A / #6B7280, accent cam FPT #F37021.
 * - Card trắng bo góc 16px, shadow 0 1px 3px rgba(0,0,0,0.05).
 * - Input bo góc 12px, button bo góc 12px cao 48px font 600 full-width.
 * - Icon lucide-react-native. Không gradient, không neon, nhiều whitespace.
 */
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { AlertCircle, ArrowLeft, Check, Mail, Phone, User } from "lucide-react-native";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getRegisterCurriculums, registerStudent } from "@/lib/api/registration";
import { registerSchema, type RegisterInput } from "@/modules/auth/schemas";
import { CurriculumSelect } from "@/modules/auth/components/CurriculumSelect";

import { useThemeColors } from "@/theme/colors";
const FPT_ORANGE = "#F37021";
const MUTED = "#6B7280";
const DANGER = "#EF4444";
const SUCCESS = "#10B981";

type RegisterForm = RegisterInput;

/** One text field with a leading icon and an inline error message. */
function Field({
  label,
  icon,
  error,
  ...inputProps
}: {
  label: string;
  icon: React.ReactNode;
  error?: string;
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
          borderColor: error ? DANGER : focused ? FPT_ORANGE : c.line,
          backgroundColor: c.surface,
        }}
      >
        <View className="mr-2.5">{icon}</View>
        <TextInput
          {...inputProps}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholderTextColor={MUTED}
          className="flex-1 text-[14px] text-ink dark:text-ink-dark"
        />
      </View>
      {error ? (
        <View className="mt-1 flex-row items-center gap-1.5">
          <AlertCircle size={13} color={DANGER} />
          <Text className="text-[12px]" style={{ color: DANGER }}>
            {error}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export default function RegisterScreen() {
  const c = useThemeColors();
  const router = useRouter();

  const { data: curriculums = [], isLoading: loadingCurriculums } = useQuery({
    queryKey: ["register", "curriculums"],
    queryFn: getRegisterCurriculums,
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
      studentCode: "",
      phone: "",
      dateOfBirth: "",
      curriculumVersionId: undefined,
    },
  });

  // `useWatch` thay cho `watch()`: `watch()` trả về hàm không memoizable nên
  // React Compiler bỏ qua memoization của component này.
  const curriculumVersionId = useWatch({
    control,
    name: "curriculumVersionId",
  });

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
        curriculumVersionId: values.curriculumVersionId,
      });

      setDone(true);
      Alert.alert(
        "Account created",
        "Your account has been created. Sign in to get started.",
        [{ text: "Sign in", onPress: () => router.replace("/(auth)/sign-in") }],
      );
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Couldn't create your account. Please try again.",
      );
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
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Back"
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
              Create account
            </Text>
            <Text className="mt-1.5 text-[14px] leading-5 text-ink-muted dark:text-ink-muted-dark">
              Use your FPT-issued account to register for courses and track
              your academic progress.
            </Text>
          </View>

          {/* Card */}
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
              <Controller
                control={control}
                name="fullName"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Field
                    label="Full name"
                    icon={<User size={17} color={MUTED} />}
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="Jane Doe"
                    autoCapitalize="words"
                    error={errors.fullName?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="email"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Field
                    label="FPT email"
                    icon={<Mail size={17} color={MUTED} />}
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="student@fpt.edu.vn"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    error={errors.email?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="studentCode"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Field
                    label="Student ID"
                    icon={<Check size={17} color={MUTED} />}
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="SE123456"
                    autoCapitalize="characters"
                    autoCorrect={false}
                    error={errors.studentCode?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="phone"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Field
                    label="Phone number"
                    icon={<Phone size={17} color={MUTED} />}
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="09xxxxxxxx"
                    keyboardType="phone-pad"
                    error={errors.phone?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="dateOfBirth"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Field
                    label="Date of birth"
                    icon={<Check size={17} color={MUTED} />}
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="YYYY-MM-DD"
                    autoCapitalize="none"
                    autoCorrect={false}
                    error={errors.dateOfBirth?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Field
                    label="Password"
                    icon={<Check size={17} color={MUTED} />}
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="At least 8 characters"
                    secureTextEntry
                    autoCapitalize="none"
                    error={errors.password?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="confirmPassword"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Field
                    label="Confirm password"
                    icon={<Check size={17} color={MUTED} />}
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="Re-enter your password"
                    secureTextEntry
                    autoCapitalize="none"
                    error={errors.confirmPassword?.message}
                  />
                )}
              />

              <View>
                <Text
                  className="mb-1.5 text-[13px] text-ink dark:text-ink-dark"
                  style={{ fontWeight: "600" }}
                >
                  Curriculum
                </Text>
                <Controller
                  control={control}
                  name="curriculumVersionId"
                  render={({ field: { onChange } }) => (
                    <CurriculumSelect
                      curriculums={curriculums}
                      value={curriculumVersionId ?? null}
                      onChange={onChange}
                      loading={loadingCurriculums}
                    />
                  )}
                />
              </View>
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

            {/* Nút submit — cam full-width, bo 12px, cao 48px, font 600 */}
            <Pressable
              onPress={onPressSubmit}
              disabled={isSubmitting || done}
              accessibilityRole="button"
              accessibilityLabel="Create account"
              className="mt-5 flex-row items-center justify-center gap-2 active:opacity-85"
              style={{
                height: 48,
                borderRadius: 12,
                backgroundColor: FPT_ORANGE,
                opacity: isSubmitting || done ? 0.6 : 1,
              }}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text className="text-[15px]" style={{ color: "#FFFFFF", fontWeight: "600" }}>
                  Create account
                </Text>
              )}
            </Pressable>

            {/* Google OAuth — chưa có backend, disable + ghi chú */}
            <Pressable
              disabled
              accessibilityRole="button"
              accessibilityLabel="Sign up with Google, coming soon"
              className="mt-3 flex-row items-center justify-center gap-2"
              style={{
                height: 48,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: c.line,
                backgroundColor: c.surface,
                opacity: 0.6,
              }}
            >
              <Text className="text-[15px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "600" }}>
                Sign up with Google
              </Text>
              <View
                className="rounded-full px-2 py-0.5"
                style={{ backgroundColor: c.raised }}
              >
                <Text className="text-[10px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "600" }}>
                  Coming soon
                </Text>
              </View>
            </Pressable>

            <Text
              className="mt-2 text-center text-[11px] text-ink-muted dark:text-ink-muted-dark"
            >
              Google sign-in will be available later.
            </Text>
          </View>

          {/* Link về sign-in */}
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
              <Text className="text-[13px]" style={{ color: FPT_ORANGE, fontWeight: "600" }}>
                Sign in
              </Text>
            </Pressable>
          </View>

          {done ? (
            <Text
              className="mt-4 text-center text-[12px]"
              style={{ color: SUCCESS, fontWeight: "600" }}
            >
              Account created — sign in to continue.
            </Text>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
