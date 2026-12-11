import { zodResolver } from "@hookform/resolvers/zod";
import { router } from "expo-router";
import { Calendar, IdCard, Phone } from "lucide-react-native";
import { Controller, useForm } from "react-hook-form";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ScreenHeader } from "@/components/ScreenHeader";
import { ErrorBlock, LoadingBlock } from "@/components/feedback";
import { Button } from "@/components/ui";
import { apiErrorMessage } from "@/lib/apiError";
import { useCompleteOnboarding, useMyProfile } from "@/lib/queries/profile";
import { completeRegistrationSchema, type CompleteRegistrationInput } from "@/modules/auth/schemas/onboarding.schema";
import { AuthField } from "@/modules/auth/components/AuthField";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/lib/toast";
import { useThemeColors } from "@/theme/colors";

export default function CompleteProfileScreen() {
  const session = useAuthStore((s) => s.session);
  const signOut = useAuthStore((s) => s.signOut);
  const c = useThemeColors();
  const { data: profile, isLoading, isError, refetch } = useMyProfile();
  const complete = useCompleteOnboarding();
  const { control, handleSubmit, setError, formState: { errors } } = useForm<CompleteRegistrationInput>({
    resolver: zodResolver(completeRegistrationSchema),
    defaultValues: { studentCode: "", dateOfBirth: profile?.dateOfBirth ?? "", phone: profile?.phone ?? "" },
  });

  if (isLoading) {
    return (<SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}><ScreenHeader title="Complete your registration" subtitle="Add your student details to continue." /><View className="flex-1 px-5 pt-4"><LoadingBlock message="Loading your account…" /></View></SafeAreaView>);
  }
  if (isError || !profile) {
    return (<SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}><ScreenHeader title="Complete your registration" /><View className="flex-1 px-5 pt-4"><ErrorBlock title="Could not load your account" message="Check your connection and try again." onRetry={() => void refetch()} /></View></SafeAreaView>);
  }
  if (profile.studentCode) {
    router.replace("/(app)/(tabs)");
    return null;
  }

  const onSubmit = handleSubmit(async (values) => {
    try {
      await complete.mutateAsync({ studentCode: values.studentCode.trim().toUpperCase(), dateOfBirth: values.dateOfBirth, phone: values.phone.trim() });
      toast.success("Registration complete. Welcome to FAAPS!");
      router.replace("/(app)/(tabs)");
    } catch (error) {
      setError("root", { message: apiErrorMessage(error) });
    }
  });

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <ScrollView contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
          <ScreenHeader title="Complete your registration" subtitle="Add your student details. You can choose your major in Profile after signing in." />
          <View className="px-5 pt-4">
            <View className="mb-4 flex-row items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3.5 dark:border-line-dark dark:bg-surface-dark">
              <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: c.brand }}>
                <Text className="text-sm font-semibold text-white">{session?.fullName?.trim().charAt(0).toUpperCase() || "?"}</Text>
              </View>
              <View className="min-w-0 flex-1">
                <Text className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted dark:text-ink-muted-dark">Signed in as</Text>
                <Text className="truncate font-semibold text-ink dark:text-ink-dark">{session?.fullName}</Text>
                <Text className="truncate text-sm text-ink-muted dark:text-ink-muted-dark">{session?.email}</Text>
              </View>
            </View>
            <View className="gap-4">
              <Controller control={control} name="studentCode" render={({ field }) => (<AuthField label="Student ID" icon={<IdCard size={17} color={c.inkMuted} />} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} placeholder="SE190001" autoCapitalize="characters" autoCorrect={false} error={errors.studentCode?.message} />)} />
              <Controller control={control} name="dateOfBirth" render={({ field }) => (<AuthField label="Date of birth" icon={<Calendar size={17} color={c.inkMuted} />} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} placeholder="YYYY-MM-DD" keyboardType="numeric" error={errors.dateOfBirth?.message} />)} />
              <Controller control={control} name="phone" render={({ field }) => (<AuthField label="Phone" icon={<Phone size={17} color={c.inkMuted} />} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} placeholder="0901234567" keyboardType="phone-pad" error={errors.phone?.message} />)} />
            </View>
            {errors.root?.message ? (<View className="mt-4 rounded-xl bg-red-50 px-3 py-2.5 dark:bg-red-950/40"><Text className="text-xs leading-4 text-red-700 dark:text-red-300">{errors.root.message}</Text></View>) : null}
            <View className="mt-5"><Button label="Complete registration" variant="primary" size="lg" loading={complete.isPending} disabled={complete.isPending} onPress={() => void onSubmit()} /></View>
            <Pressable onPress={() => void signOut().then(() => router.replace("/(auth)/sign-in"))} hitSlop={8} className="mt-4 items-center"><Text className="text-sm font-semibold text-brand-ink dark:text-brand-ink-dark">Not you? Sign out</Text></Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
