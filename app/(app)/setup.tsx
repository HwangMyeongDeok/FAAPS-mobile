/**
 * F3 — Finish your profile setup.
 *
 * The mobile equivalent of three web surfaces, merged into one full-screen
 * wizard instead of a blocking modal:
 *
 *   step 1  CompleteRegistration.tsx   PUT  /student/onboarding
 *   step 2  MajorCurriculumCard        PUT  /student/profile/curriculum
 *   step 3  FlmPreferencesCard         PUT  /student/profile/flm-preferences
 *   step 4  TranscriptImport           POST /student/transcript/imports/*
 *   step 5  StudentOnboardingModal     POST /student/profile/onboarding/complete
 *
 * The backend only accepts step 5 once curriculum + FLM preference +
 * transcript are saved, so every step is required. Which step is shown is
 * derived from server data (`/student/profile`), never from a local flag:
 * closing the app mid-way reopens on the first unfinished step.
 */
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { zodResolver } from "@hookform/resolvers/zod";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState, createElement } from "react";
import { Controller, useForm } from "react-hook-form";
import { ActivityIndicator, BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { Calendar, IdCard, LogOut, Phone, SlidersHorizontal } from "lucide-react-native";

import { ScreenHeader } from "@/components/ScreenHeader";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/ui/states";
import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import { apiErrorMessage, apiErrorStatus } from "@/lib/apiError";
import { confirmAction } from "@/lib/confirm";
import {
  useChangeCurriculum,
  useCompleteOnboarding,
  useCompleteProfileOnboarding,
  useCurriculumChoices,
  useFlmPreferences,
  useMyProfile,
  useSaveFlmPreferences,
} from "@/lib/queries/profile";
import { useTranscript } from "@/lib/queries/transcript";
import { toast } from "@/lib/toast";
import { AuthField } from "@/modules/auth/components/AuthField";
import {
  completeRegistrationSchema,
  type CompleteRegistrationInput,
} from "@/modules/auth/schemas/onboarding.schema";
import { parseStudentId } from "@/modules/auth/studentId";
import { OptionSheet, type SheetOption } from "@/modules/onboarding/components/OptionSheet";
import { StepError } from "@/modules/onboarding/components/StepError";
import { StepIndicator } from "@/modules/onboarding/components/StepIndicator";
import {
  formatComboLabels,
  formatEnglishLabel,
  formatInstrumentLabel,
  formatPeLabel,
} from "@/modules/onboarding/flmLabels";
import {
  firstIncompleteStep,
  isTerminalOnboardingError,
  setupStateOf,
  stepFromError,
  stepIndexOf,
  WIZARD_STEPS,
  type StepKey,
} from "@/modules/onboarding/steps";
import {
  TranscriptImportFab,
} from "@/modules/transcript/components/TranscriptImportSection";
import { useAuthStore } from "@/stores/auth";
import { useThemeColors } from "@/theme/colors";

/** `yyyy-MM-dd` in local time, the shape the backend `LocalDate` expects. */
function toIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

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

export default function SetupScreen() {
  const c = useThemeColors();
  const signOut = useAuthStore((s) => s.signOut);
  // `?step=curriculum` lets Profile re-open one step ("change curriculum")
  // without replaying the whole wizard.
  const { step: stepParam } = useLocalSearchParams<{ step?: string }>();
  const forcedStep = WIZARD_STEPS.find((s) => s.key === stepParam)?.key ?? null;

  const profileQuery = useMyProfile();
  const transcriptQuery = useTranscript();
  const flmQuery = useFlmPreferences(!!profileQuery.data?.studentCode);
  const choicesQuery = useCurriculumChoices(!!profileQuery.data?.studentCode);

  const completeProfile = useCompleteOnboarding();
  const saveCurriculum = useChangeCurriculum();
  const saveFlm = useSaveFlmPreferences();
  const finishSetup = useCompleteProfileOnboarding();

  const [step, setStep] = useState<StepKey | null>(null);
  const [stepError, setStepError] = useState<{ message: string; target: StepKey | null } | null>(null);
  const [showDobPicker, setShowDobPicker] = useState(false);

  const profile = profileQuery.data;

  const flmSaved = useMemo(() => {
    const d = flmQuery.data;
    if (!d) return false;
    return !!(d.comboCode || d.englishPrep || d.musicalInstrument || d.physicalEducation);
  }, [flmQuery.data]);

  const setupState = useMemo(
    () =>
      setupStateOf(profile, {
        // `undefined` while loading lets firstIncompleteStep wait instead of
        // guessing "not done" and flashing a later step.
        flmSaved: flmQuery.data ? flmSaved : undefined,
        transcriptRows: transcriptQuery.data ? transcriptQuery.data.length : undefined,
      }),
    [profile, flmSaved, flmQuery.data, transcriptQuery.data],
  );

  const doneSteps = useMemo(() => {
    const done = new Set<StepKey>();
    if (setupState.hasStudentCode) done.add("profile");
    if (setupState.hasCurriculum) done.add("curriculum");
    if (setupState.hasFlmPreference) done.add("flm");
    if (setupState.hasTranscript) done.add("transcript");
    return done;
  }, [setupState]);

  /* ── Which step is shown ────────────────────────────────────────────── */
  // Derived, never stored as a flag: the step is `step` when the student
  // moved (submitted, jumped, went back, hit a 409), otherwise the first
  // unfinished one from the server.
  const serverStep = forcedStep ?? firstIncompleteStep(setupState);
  const activeStep: StepKey = step ?? serverStep;

  const allLoaded = !!profile && !!flmQuery.data && !!transcriptQuery.data;

  /** Re-derive after a refetch (focus, retry, 409): never move the user backwards. */
  const resync = useCallback(() => {
    // Profile opened one step on purpose: stay on it.
    if (forcedStep) return;
    // Half-loaded data looks like "nothing done yet" and would pin the wizard
    // to step 1. Until all three answers are in, the derived step applies.
    if (!allLoaded) return;
    const target = firstIncompleteStep(setupState);
    setStep((current) => {
      if (!current) return target;
      // Only move forward, or jump when the current step is already done.
      if (doneSteps.has(current)) return target;
      return stepIndexOf(target) > stepIndexOf(current) ? target : current;
    });
  }, [setupState, doneSteps, forcedStep, allLoaded]);

  /* ── Refetch on focus: finishing on web while the app is open ───────── */
  // The callback runs with a stale closure, so it calls the latest
  // `resync` through a ref: after the refetch, if the step the student is
  // looking at is now done on the server, the wizard moves on by itself.
  const resyncRef = useRef(resync);
  useEffect(() => {
    resyncRef.current = resync;
  }, [resync]);
  useFocusEffect(
    useCallback(() => {
      void Promise.all([
        profileQuery.refetch(),
        flmQuery.refetch(),
        transcriptQuery.refetch(),
      ]).then(() => resyncRef.current());
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  /* ── Already done: leave the wizard ──────────────────────────────────── */
  useEffect(() => {
    // Not when Profile deliberately reopened one step to change it.
    if (forcedStep) return;
    if (profile?.onboardingCompleted) router.replace("/(app)/(tabs)");
  }, [profile?.onboardingCompleted, forcedStep]);

  /* ── Pickers: server value, overridable by the student ──────────────── */
  // `null` means "follow the server"; a string (even "") is the student's
  // own choice, so clearing an optional combo is possible.
  const [curriculumOverride, setCurriculumOverride] = useState<string | null>(null);
  const curriculumId = curriculumOverride ?? profile?.curriculumVersionId ?? "";

  const [comboOverride, setComboOverride] = useState<string | null>(null);
  const [englishOverride, setEnglishOverride] = useState<string | null>(null);
  const [instrumentOverride, setInstrumentOverride] = useState<string | null>(null);
  const [peOverride, setPeOverride] = useState<string | null>(null);
  const comboCode = comboOverride ?? flmQuery.data?.comboCode ?? "";
  const englishPrep = englishOverride ?? flmQuery.data?.englishPrep ?? "";
  const instrument = instrumentOverride ?? flmQuery.data?.musicalInstrument ?? "";
  const physicalEd = peOverride ?? flmQuery.data?.physicalEducation ?? "";

  /* ── Step 1 form ────────────────────────────────────────────────────── */
  // `useForm` runs before the early returns, so the profile may still be
  // undefined on the first render: seed the form once it arrives.
  const { control, handleSubmit, setError, reset, formState: { errors, dirtyFields } } =
    useForm<CompleteRegistrationInput>({
      resolver: zodResolver(completeRegistrationSchema),
      defaultValues: {
        studentCode: "",
        dateOfBirth: "",
        phone: "",
      },
    });

  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current || !profile) return;
    seeded.current = true;
    reset({
      studentCode: profile.studentCode ?? "",
      dateOfBirth: profile.dateOfBirth ?? "",
      phone: profile.phone ?? "",
    });
  }, [profile, reset]);

  /* ── Failure handling shared by every step ──────────────────────────── */
  const fail = useCallback(
    (error: unknown, fallbackTarget: StepKey | null) => {
      const status = apiErrorStatus(error);
      const message = apiErrorMessage(error);
      if (isTerminalOnboardingError(status, message)) {
        void profileQuery.refetch();
        setStepError({ message, target: null });
        return;
      }
      const target = stepFromError(status, message) ?? fallbackTarget;
      // A 409 means the server disagrees with what we thought was saved.
      if (status === 409 || status === 404 || status === 400) {
        void profileQuery.refetch();
        void flmQuery.refetch();
        void transcriptQuery.refetch();
      }
      setStepError({ message, target: target === activeStep ? null : target });
    },
    // `activeStep` is read for the "same step" check only.
    [profileQuery, flmQuery, transcriptQuery, activeStep],
  );

  /* ── Actions ────────────────────────────────────────────────────────── */
  const submitDetails = handleSubmit(async (values) => {
    setStepError(null);
    try {
      await completeProfile.mutateAsync({
        studentCode: values.studentCode.trim().toUpperCase(),
        dateOfBirth: values.dateOfBirth,
        phone: values.phone.trim(),
      });
      toast.success("Your details were saved.");
      setStep("curriculum");
    } catch (error) {
      const status = apiErrorStatus(error);
      if (status === 409) {
        // Student ID taken, or the profile already exists.
        setError("studentCode", { message: apiErrorMessage(error) });
        void profileQuery.refetch();
        return;
      }
      setError("root", { message: apiErrorMessage(error) });
    }
  });

  const submitCurriculum = async () => {
    if (!curriculumId) return;
    setStepError(null);
    try {
      // Skip the round-trip when the backend already stored this curriculum.
      if (curriculumId !== profile?.curriculumVersionId) {
        await saveCurriculum.mutateAsync(curriculumId);
        toast.success("Your major and curriculum were saved.");
      }
      if (forcedStep === "curriculum") {
        // Reached from Profile to change an existing curriculum: go back
        // instead of continuing the first-login wizard.
        if (router.canGoBack()) router.back();
        else router.replace("/(app)/(tabs)/profile");
        return;
      }
      setStep("flm");
    } catch (error) {
      fail(error, "curriculum");
    }
  };

  const submitFlm = async () => {
    if (!englishPrep && !instrument && !physicalEd && !comboCode) return;
    setStepError(null);
    try {
      await saveFlm.mutateAsync({
        comboCode: comboCode || null,
        englishPrep: englishPrep || null,
        musicalInstrument: instrument || null,
        physicalEducation: physicalEd || null,
      });
      toast.success("Your specialization and electives were saved.");
      setStep("transcript");
    } catch (error) {
      fail(error, "flm");
    }
  };

  const submitFinish = async () => {
    setStepError(null);
    try {
      await finishSetup.mutateAsync();
      toast.success("Your setup is complete. Welcome to FAAPS!");
      router.replace("/(app)/(tabs)");
    } catch (error) {
      fail(error, "finish");
    }
  };

  /* ── Android back: previous step inside the wizard, else leave ──────── */
  const index = stepIndexOf(activeStep);
  // Data typed but not saved yet: leaving the step would drop it silently.
  const hasUnsavedEntry =
    curriculumOverride !== null ||
    comboOverride !== null ||
    englishOverride !== null ||
    instrumentOverride !== null ||
    peOverride !== null ||
    Object.values(dirtyFields).some(Boolean);

  const goBack = useCallback(() => {
    if (showDobPicker) {
      setShowDobPicker(false);
      return;
    }
    if (index > 0 && !forcedStep) {
      const stepBack = () => {
        setStepError(null);
        setStep(WIZARD_STEPS[index - 1].key);
      };
      if (!hasUnsavedEntry) {
        stepBack();
        return;
      }
      void confirmAction(
        "Leave this step?",
        "What you entered here has not been saved yet and will be lost.",
        "Leave",
      ).then((ok) => {
        if (ok) stepBack();
      });
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace(forcedStep ? "/(app)/(tabs)/profile" : "/(app)/(tabs)");
  }, [index, showDobPicker, forcedStep, hasUnsavedEntry]);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (showDobPicker || (index > 0 && !forcedStep)) {
        goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [goBack, index, showDobPicker, forcedStep]);

  /* ── Loading / error shells ─────────────────────────────────────────── */
  if (profileQuery.isLoading && !profile) {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        <ScreenHeader title="Finish your setup" subtitle="Loading your account…" />
        <View className="flex-1 px-5 pt-6">
          <LoadingBlock message="Loading your account…" />
        </View>
      </SafeAreaView>
    );
  }

  if (profileQuery.isError || !profile) {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        <ScreenHeader title="Finish your setup" />
        <View className="flex-1 px-5 pt-6">
          <ErrorState
            title="Could not load your account"
            message="Check your connection and try again."
            onRetry={() => void profileQuery.refetch()}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (!activeStep) {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        <ScreenHeader title="Finish your setup" />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={c.brand} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  // The step is derived from FLM + transcript data: while they load, the
  // wizard could show a step the student already finished.
  const stillResolving =
    profile.studentCode != null &&
    (flmQuery.isLoading || transcriptQuery.isLoading) &&
    !step;
  if (stillResolving) {
    return (
      <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
        <ScreenHeader title="Finish your setup" subtitle="Checking what is already saved…" />
        <View className="flex-1 px-5 pt-6">
          <LoadingBlock message="Checking what is already saved…" />
        </View>
      </SafeAreaView>
    );
  }

  const current = WIZARD_STEPS[index];

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <ScreenHeader
        title={current.title}
        subtitle={forcedStep ? undefined : `Step ${index + 1} of ${WIZARD_STEPS.length}`}
        onBack={goBack}
      />
      {forcedStep ? null : <StepIndicator current={activeStep} done={doneSteps} />}

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
          contentContainerStyle={{ padding: 20, paddingBottom: 48, flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
        >
          {stepError ? (
            <View className="mb-4">
              <StepError
                message={stepError.message}
                actionLabel={
                  stepError.target
                    ? `Go to ${WIZARD_STEPS[stepIndexOf(stepError.target)].short}`
                    : undefined
                }
                onAction={
                  stepError.target
                    ? () => {
                        setStep(stepError.target);
                        setStepError(null);
                      }
                    : undefined
                }
                onRetry={() => {
                  setStepError(null);
                  void profileQuery.refetch();
                  void flmQuery.refetch();
                  void transcriptQuery.refetch();
                }}
              />
            </View>
          ) : null}

          {activeStep === "profile" ? (
            <DetailsStep
              control={control}
              errors={errors}
              showDobPicker={showDobPicker}
              setShowDobPicker={setShowDobPicker}
              pending={completeProfile.isPending}
              onSubmit={() => void submitDetails()}
              onSignOut={async () => {
                try {
                  await signOut();
                } finally {
                  router.replace("/(auth)/sign-in");
                }
              }}
            />
          ) : null}

          {activeStep === "curriculum" ? (
            <CurriculumStep
              studentCode={profile.studentCode}
              currentId={profile.curriculumVersionId}
              choices={choicesQuery.data ?? []}
              loading={choicesQuery.isLoading}
              loadError={choicesQuery.isError}
              onRetryLoad={() => void choicesQuery.refetch()}
              value={curriculumId}
              onChange={(id) => {
                setCurriculumOverride(id);
                setStepError(null);
              }}
              pending={saveCurriculum.isPending}
              onSubmit={() => void submitCurriculum()}
            />
          ) : null}

          {activeStep === "flm" ? (
            <FlmStep
              loading={flmQuery.isLoading}
              loadError={flmQuery.isError}
              onRetryLoad={() => void flmQuery.refetch()}
              data={flmQuery.data}
              comboCode={comboCode}
              englishPrep={englishPrep}
              instrument={instrument}
              physicalEd={physicalEd}
              onChangeCombo={setComboOverride}
              onChangeEnglish={setEnglishOverride}
              onChangeInstrument={setInstrumentOverride}
              onChangePe={setPeOverride}
              pending={saveFlm.isPending}
              onSubmit={() => void submitFlm()}
            />
          ) : null}

          {activeStep === "transcript" ? (
            <TranscriptStep
              rowCount={transcriptQuery.data?.length ?? 0}
              loading={transcriptQuery.isLoading}
              loadError={transcriptQuery.isError}
              onRetryLoad={() => void transcriptQuery.refetch()}
              onContinue={() => setStep("finish")}
            />
          ) : null}

          {activeStep === "finish" ? (
            <FinishStep
              state={setupState}
              pending={finishSetup.isPending}
              onSubmit={() => void submitFinish()}
              onJump={(target) => {
                setStepError(null);
                setStep(target);
              }}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ════════════════════════════════════════════════════════════════════════
 * Step 1 — student details
 * ════════════════════════════════════════════════════════════════════════ */

interface DetailsStepProps {
  control: ReturnType<typeof useForm<CompleteRegistrationInput>>["control"];
  errors: ReturnType<typeof useForm<CompleteRegistrationInput>>["formState"]["errors"];
  showDobPicker: boolean;
  setShowDobPicker: (open: boolean) => void;
  pending: boolean;
  onSubmit: () => void;
  onSignOut: () => Promise<void>;
}

function DetailsStep({
  control,
  errors,
  showDobPicker,
  setShowDobPicker,
  pending,
  onSubmit,
  onSignOut,
}: DetailsStepProps) {
  const c = useThemeColors();
  return (
    <View className="flex-1">
      <Text className="text-[13px] leading-5 text-ink-muted dark:text-ink-muted-dark">
        Add your Student ID, date of birth and phone number. They are checked against your FPT
        record, so use exactly what appears there.
      </Text>

      <View className="mt-4 gap-4">
        <Controller
          control={control}
          name="studentCode"
          render={({ field }) => (
            <AuthField
              label="Student ID"
              icon={<IdCard size={17} color={c.inkMuted} />}
              value={field.value ?? ""}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              placeholder="SE182965"
              autoCapitalize="characters"
              autoCorrect={false}
              error={errors.studentCode?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="dateOfBirth"
          render={({ field }) => (
            <View>
              <Text
                className="mb-1.5 text-[13px] text-ink dark:text-ink-dark"
                style={{ fontWeight: "600" }}
              >
                Date of birth
              </Text>
              {Platform.OS === "web" ? (
                /* Web has no native picker: use the browser's own date input. */
                <View
                  className="flex-row items-center px-3.5 bg-surface dark:bg-surface-dark"
                  style={{
                    minHeight: 48,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: errors.dateOfBirth ? c.danger : c.line,
                  }}
                >
                  <Calendar size={17} color={c.inkMuted} />
                  {createElement("input", {
                    type: "date",
                    value: field.value ?? "",
                    disabled: pending,
                    min: "1900-01-01",
                    max: toIsoDate(new Date()),
                    onChange: (event: { target: { value: string } }) =>
                      field.onChange(event.target.value),
                    onBlur: field.onBlur,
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
                      color: field.value ? c.ink : c.inkFaint,
                      colorScheme: c.surface === "#1B1815" ? "dark" : "light",
                    },
                  })}
                </View>
              ) : (
                <>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Select date of birth"
                    disabled={pending}
                    onPress={() => setShowDobPicker(true)}
                    onBlur={field.onBlur}
                    className="flex-row items-center px-3.5 active:opacity-80 bg-surface dark:bg-surface-dark"
                    style={{
                      minHeight: 48,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: errors.dateOfBirth ? c.danger : c.line,
                    }}
                  >
                    <Calendar size={17} color={c.inkMuted} />
                    <Text
                      className="ml-2.5 flex-1 py-3 text-[14px] text-ink dark:text-ink-dark"
                      style={{ color: field.value ? c.ink : c.inkFaint }}
                    >
                      {formatDobLabel(field.value ?? "")}
                    </Text>
                  </Pressable>
                  {showDobPicker ? (
                    <View className="mt-2">
                      <DateTimePicker
                        value={fromIsoDate(field.value ?? "")}
                        mode="date"
                        display={Platform.OS === "ios" ? "spinner" : "default"}
                        maximumDate={new Date()}
                        minimumDate={new Date(1900, 0, 1)}
                        onChange={(event: DateTimePickerEvent, selected?: Date) => {
                          if (Platform.OS !== "ios") setShowDobPicker(false);
                          if (event.type === "set" && selected)
                            field.onChange(toIsoDate(selected));
                        }}
                      />
                      {Platform.OS === "ios" ? (
                        <AppButton
                          label="Done"
                          className="mt-2"
                          onPress={() => setShowDobPicker(false)}
                        />
                      ) : null}
                    </View>
                  ) : null}
                </>
              )}
              {errors.dateOfBirth?.message ? (
                <Text className="mt-1 text-[12px]" style={{ color: c.danger }}>
                  {errors.dateOfBirth.message}
                </Text>
              ) : null}
            </View>
          )}
        />

        <Controller
          control={control}
          name="phone"
          render={({ field }) => (
            <AuthField
              label="Phone"
              icon={<Phone size={17} color={c.inkMuted} />}
              value={field.value ?? ""}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              placeholder="0901234567"
              keyboardType="phone-pad"
              error={errors.phone?.message}
            />
          )}
        />
      </View>

      {errors.root?.message ? (
        <View className="mt-4">
          <StepError message={errors.root.message} title="Could not save your details" />
        </View>
      ) : null}

      <View className="mt-auto pt-5">
        <AppButton label="Save and continue" loading={pending} disabled={pending} onPress={onSubmit} />
      </View>

      <Pressable
        onPress={() => void onSignOut()}
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        hitSlop={8}
        className="mt-4 flex-row items-center justify-center gap-1.5 active:opacity-70"
      >
        <LogOut size={14} color={c.brandInk} />
        <Text className="text-sm font-semibold text-brand-ink dark:text-brand-ink-dark">
          Sign out
        </Text>
      </Pressable>
    </View>
  );
}

/* ════════════════════════════════════════════════════════════════════════
 * Step 2 — major & curriculum
 * ════════════════════════════════════════════════════════════════════════ */

interface CurriculumStepProps {
  studentCode: string | null;
  currentId: string | null;
  choices: { id: string; version: string; name: string; majorCode: string; majorName: string }[];
  loading: boolean;
  loadError: boolean;
  onRetryLoad: () => void;
  value: string;
  onChange: (id: string) => void;
  pending: boolean;
  onSubmit: () => void;
}

function CurriculumStep({
  studentCode,
  currentId,
  choices,
  loading,
  loadError,
  onRetryLoad,
  value,
  onChange,
  pending,
  onSubmit,
}: CurriculumStepProps) {
  // Web MajorCurriculumCard: cohort from the Student ID filters the list, but
  // never to an empty list.
  const identity = useMemo(() => parseStudentId(studentCode), [studentCode]);
  const cohort = identity?.cohort ?? null;

  const filtered = useMemo(() => {
    if (!cohort) return choices;
    const matched = choices.filter(
      (item) => item.version.toUpperCase() === cohort.toUpperCase() || item.id === currentId,
    );
    return matched.length > 0 ? matched : choices;
  }, [choices, cohort, currentId]);

  const options = useMemo<SheetOption[]>(
    () =>
      filtered.map((item) => ({
        value: item.id,
        label: cohort ? item.name : `${item.name} (${item.version})`,
        hint: `${item.majorCode} · ${item.majorName} · ${item.version}`,
      })),
    [filtered, cohort],
  );

  const selected = choices.find((item) => item.id === value) ?? null;

  return (
    <View className="flex-1">
      <Text className="text-[13px] leading-5 text-ink-muted dark:text-ink-muted-dark">
        Pick the major and curriculum you are enrolled in. It drives your progress, your study plan
        and the courses FAAPS shows you.
      </Text>

      {identity ? (
        <View className="mt-3 flex-row items-center gap-2">
          <View className="rounded-full bg-brand-tint px-2.5 py-1 dark:bg-brand-tint-dark">
            <Text className="text-label font-bold text-brand-ink dark:text-brand-ink-dark">
              Cohort {identity.cohort} · {identity.code}
            </Text>
          </View>
        </View>
      ) : null}

      {loadError ? (
        <View className="mt-4">
          <ErrorState
            title="Could not load curriculums"
            message="Check your connection and try again."
            onRetry={onRetryLoad}
          />
        </View>
      ) : (
        <View className="mt-4">
          <OptionSheet
            label="Major / Curriculum"
            placeholder={loading ? "Loading…" : "Select major…"}
            value={value}
            options={options}
            onChange={onChange}
            loading={loading}
            disabled={pending}
            sheetTitle="Curriculum"
            sheetDescription={
              cohort
                ? `Filtered for cohort ${cohort} from your Student ID.`
                : "Choose the curriculum you are enrolled in."
            }
            emptyMessage="No active curriculum is configured yet. Please contact an administrator."
            hint={
              cohort
                ? `Filtered automatically for cohort ${cohort} from your Student ID. Editable until grades are recorded.`
                : "Editable until grades are recorded."
            }
          />

          {selected ? (
            <AppCard flat className="mt-3">
              <Text className="text-[13px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
                {selected.majorName}
              </Text>
              <Text className="mt-0.5 text-[12px] text-ink-muted dark:text-ink-muted-dark">
                {selected.majorCode} · {selected.version} · {selected.name}
              </Text>
            </AppCard>
          ) : null}
        </View>
      )}

      <View className="mt-auto pt-5">
        <AppButton
          // Already saved (e.g. derived from the Student ID in step 1): the
          // button only moves on, so it must stay enabled.
          label={
            value === currentId
              ? "Continue"
              : currentId
                ? "Update and continue"
                : "Save and continue"
          }
          loading={pending}
          disabled={pending || !value}
          onPress={onSubmit}
        />
      </View>
    </View>
  );
}

/* ════════════════════════════════════════════════════════════════════════
 * Step 3 — specialization & electives (FLM)
 * ════════════════════════════════════════════════════════════════════════ */

interface FlmStepProps {
  loading: boolean;
  loadError: boolean;
  onRetryLoad: () => void;
  data: ReturnType<typeof useFlmPreferences>["data"];
  comboCode: string;
  englishPrep: string;
  instrument: string;
  physicalEd: string;
  onChangeCombo: (v: string) => void;
  onChangeEnglish: (v: string) => void;
  onChangeInstrument: (v: string) => void;
  onChangePe: (v: string) => void;
  pending: boolean;
  onSubmit: () => void;
}

function FlmStep({
  loading,
  loadError,
  onRetryLoad,
  data,
  comboCode,
  englishPrep,
  instrument,
  physicalEd,
  onChangeCombo,
  onChangeEnglish,
  onChangeInstrument,
  onChangePe,
  pending,
  onSubmit,
}: FlmStepProps) {
  const c = useThemeColors();
  const comboLabels = useMemo(() => formatComboLabels(data?.combos ?? []), [data?.combos]);
  const comboOptions = useMemo<SheetOption[]>(
    () =>
      (data?.combos ?? []).map((combo) => ({
        value: combo.code,
        label: comboLabels.get(combo.code) ?? combo.code,
        hint: combo.courses.map((course) => course.code).join(" · ") || undefined,
      })),
    [data?.combos, comboLabels],
  );
  const englishOptions = useMemo<SheetOption[]>(
    () =>
      (data?.englishOptions ?? []).map((opt) => ({
        value: opt.code,
        label: formatEnglishLabel(opt),
      })),
    [data?.englishOptions],
  );
  const instrumentOptions = useMemo<SheetOption[]>(
    () =>
      (data?.instrumentOptions ?? []).map((opt) => ({
        value: opt.code,
        label: formatInstrumentLabel(opt),
      })),
    [data?.instrumentOptions],
  );
  const peOptions = useMemo<SheetOption[]>(
    () =>
      (data?.physicalEducationOptions ?? []).map((opt) => ({
        value: opt.code,
        label: formatPeLabel(opt),
      })),
    [data?.physicalEducationOptions],
  );

  const anySelected = !!(englishPrep || instrument || physicalEd || comboCode);
  const selectedCombo = (data?.combos ?? []).find((combo) => combo.code === comboCode);

  if (loadError) {
    return (
      <ErrorState
        title="Could not load your options"
        message="Your specialization and elective options could not be loaded."
        onRetry={onRetryLoad}
      />
    );
  }

  /**
   * The backend builds these four lists from FLM catalogue tables that are
   * populated by the admin import. When the import has not run (a fresh local
   * database) every list is empty, and the wizard would otherwise be a screen
   * of blank pickers that can never be satisfied — the student is stuck on
   * this step forever. Say so plainly instead of silently showing nothing.
   */
  const noCatalogue =
    !loading &&
    (data?.combos?.length ?? 0) === 0 &&
    (data?.englishOptions?.length ?? 0) === 0 &&
    (data?.instrumentOptions?.length ?? 0) === 0 &&
    (data?.physicalEducationOptions?.length ?? 0) === 0;

  if (noCatalogue && !anySelected) {
    return (
      <View>
        <Text className="text-[13px] leading-5 text-ink-muted dark:text-ink-muted-dark">
          These choices fill the FLM placeholders in your curriculum (Semester 0 and Semester 5+).
        </Text>
        <AppCard flat className="mt-4">
          <EmptyState
            icon={<SlidersHorizontal size={22} color={c.inkMuted} />}
            title="No electives are available yet"
            message="Your specialization, English level, Physical Education and Instrument options have not been set up for your major. Ask your advisor or the academic office to import the FLM catalogue, then try again."
          />
          <AppButton
            label={loading ? "Checking…" : "Check again"}
            variant="outline"
            loading={loading}
            onPress={onRetryLoad}
          />
        </AppCard>
      </View>
    );
  }

  return (
    <View className="flex-1">
      <Text className="text-[13px] leading-5 text-ink-muted dark:text-ink-muted-dark">
        These choices fill the FLM placeholders in your curriculum (Semester 0 and Semester 5+).
        The specialization combo is optional, but choose at least one of English level, Physical
        Education or Instrument.
      </Text>

      <View className="mt-4 gap-4">
        <OptionSheet
          label="Specialization combo (Sem 5–8) · optional"
          placeholder="Select specialization…"
          value={comboCode}
          options={comboOptions}
          onChange={onChangeCombo}
          loading={loading}
          disabled={pending}
          clearable
          clearLabel="No combo"
          sheetTitle="Specialization combo"
          emptyMessage="No combo is available for your major yet."
        />

        {selectedCombo && selectedCombo.courses.length > 0 ? (
          <View className="flex-row flex-wrap gap-1.5">
            {selectedCombo.courses.map((course) => (
              <View
                key={course.code}
                className="rounded-full bg-brand-tint px-2.5 py-1 dark:bg-brand-tint-dark"
              >
                <Text className="text-label font-bold text-brand-ink dark:text-brand-ink-dark">
                  {course.code}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <OptionSheet
          label="Starting English level (PEN)"
          placeholder="Select level…"
          value={englishPrep}
          options={englishOptions}
          onChange={onChangeEnglish}
          loading={loading}
          disabled={pending}
          sheetTitle="English level"
          emptyMessage="Not available for your major."
        />
        <OptionSheet
          label="Physical Education"
          placeholder="Select sport…"
          value={physicalEd}
          options={peOptions}
          onChange={onChangePe}
          loading={loading}
          disabled={pending}
          sheetTitle="Physical education"
          emptyMessage="Not available for your major."
        />
        <OptionSheet
          label="Instrument"
          placeholder="Select instrument…"
          value={instrument}
          options={instrumentOptions}
          onChange={onChangeInstrument}
          loading={loading}
          disabled={pending}
          sheetTitle="Instrument"
          emptyMessage="Not available for your major."
        />
      </View>

      <View className="mt-auto pt-5">
        <AppButton
          label="Save and continue"
          loading={pending}
          disabled={pending || !anySelected}
          onPress={onSubmit}
        />
      </View>
      {!anySelected ? (
        <Text className="mt-2 text-center text-label leading-4 text-ink-muted dark:text-ink-muted-dark">
          Choose at least one option to continue.
        </Text>
      ) : null}
    </View>
  );
}

/* ════════════════════════════════════════════════════════════════════════
 * Step 4 — transcript import
 * ════════════════════════════════════════════════════════════════════════ */

interface TranscriptStepProps {
  rowCount: number;
  loading: boolean;
  loadError: boolean;
  onRetryLoad: () => void;
  onContinue: () => void;
}

function TranscriptStep({
  rowCount,
  loading,
  loadError,
  onRetryLoad,
  onContinue,
}: TranscriptStepProps) {
  const c = useThemeColors();
  const imported = rowCount > 0;
  return (
    <View className="flex-1">
      <Text className="text-[13px] leading-5 text-ink-muted dark:text-ink-muted-dark">
        Import your FPTU transcript from an .xlsx file so FAAPS can compute your GPA, credits and
        current semester. You will see a preview before anything is saved.
      </Text>

      <View
        className="mt-4 flex-row items-center gap-2.5 rounded-2xl px-4 py-3"
        style={{ backgroundColor: imported ? c.successTint : c.warningTint }}
      >
        <View
          className="h-6 w-6 items-center justify-center rounded-full"
          style={{ backgroundColor: imported ? c.success : c.warning }}
        >
          <Text className="text-label font-bold text-white">{imported ? "✓" : "!"}</Text>
        </View>
        <Text
          className="flex-1 text-[12px] font-semibold leading-4"
          style={{ color: imported ? c.success : c.warning }}
        >
          {imported
            ? `${rowCount} course records are already imported. You can import more or continue.`
            : "No transcript yet. Import your .xlsx file to continue."}
        </Text>
      </View>

      {/* The pick button + preview sheet, reused as-is from the Profile tab. */}
      <View className="-mx-5">
        <TranscriptImportFab variant="card" />
      </View>

      {loading ? (
        <View className="mt-4 items-center">
          <ActivityIndicator color={c.brand} />
        </View>
      ) : loadError ? (
        <View className="mt-4">
          <ErrorState
            title="Could not check your transcript"
            message="Check your connection and try again."
            onRetry={onRetryLoad}
          />
        </View>
      ) : null}

      <View className="mt-auto pt-5">
        <AppButton label="Continue" disabled={!imported || loading} onPress={onContinue} />
      </View>
      {!imported && !loading ? (
        <Text className="mt-2 text-center text-label leading-4 text-ink-muted dark:text-ink-muted-dark">
          The next step unlocks once your transcript is imported.
        </Text>
      ) : null}
    </View>
  );
}

/* ════════════════════════════════════════════════════════════════════════
 * Step 5 — finish
 * ════════════════════════════════════════════════════════════════════════ */

interface FinishStepProps {
  state: ReturnType<typeof setupStateOf>;
  pending: boolean;
  onSubmit: () => void;
  onJump: (step: StepKey) => void;
}

function FinishStep({ state, pending, onSubmit, onJump }: FinishStepProps) {
  const c = useThemeColors();
  const items: { key: StepKey; label: string; done: boolean }[] = [
    { key: "profile", label: "Student details", done: state.hasStudentCode },
    { key: "curriculum", label: "Major & curriculum", done: state.hasCurriculum },
    { key: "flm", label: "Specialization & electives", done: state.hasFlmPreference },
    { key: "transcript", label: "Transcript imported", done: state.hasTranscript },
  ];
  const ready = items.every((item) => item.done);

  return (
    <View className="flex-1">
      <Text className="text-[13px] leading-5 text-ink-muted dark:text-ink-muted-dark">
        Check everything below, then finish. The same setup is required on the web portal, so once
        this is done you will not be asked again there either.
      </Text>

      <AppCard flat className="mt-4">
        {items.map((item, i) => (
          <View
            key={item.key}
            className={`flex-row items-center gap-3 py-3 ${
              i < items.length - 1 ? "border-b border-rule dark:border-rule-dark" : ""
            }`}
          >
            <View
              className="h-6 w-6 items-center justify-center rounded-full"
              style={{ backgroundColor: item.done ? c.successTint : c.warningTint }}
            >
              <Text
                className="text-label font-bold"
                style={{ color: item.done ? c.success : c.warning }}
              >
                {item.done ? "✓" : "!"}
              </Text>
            </View>
            <Text className="flex-1 text-[13px] text-ink dark:text-ink-dark">{item.label}</Text>
            {item.done ? (
              <Text className="text-label font-bold" style={{ color: c.success }}>
                Ready
              </Text>
            ) : (
              <Pressable
                onPress={() => onJump(item.key)}
                accessibilityRole="button"
                accessibilityLabel={`Go to ${item.label}`}
                hitSlop={8}
                className="rounded-full px-3 py-1 active:opacity-70"
                style={{ backgroundColor: c.brandTint }}
              >
                <Text className="text-label font-bold" style={{ color: c.brandInk }}>
                  Complete
                </Text>
              </Pressable>
            )}
          </View>
        ))}
      </AppCard>

      <View className="mt-auto pt-5">
        <AppButton
          label="Finish setup"
          loading={pending}
          disabled={pending || !ready}
          onPress={onSubmit}
        />
      </View>
      {!ready ? (
        <Text className="mt-2 text-center text-label leading-4 text-ink-muted dark:text-ink-muted-dark">
          Complete every step to unlock FAAPS.
        </Text>
      ) : null}
    </View>
  );
}
