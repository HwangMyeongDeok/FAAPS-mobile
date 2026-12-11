import { zodResolver } from "@hookform/resolvers/zod";
import { router } from "expo-router";
import { Eye, EyeOff, Lock } from "lucide-react-native";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { z } from "zod";

import { ScreenHeader } from "@/components/ScreenHeader";
import { Button } from "@/components/ui";
import { apiErrorMessage } from "@/lib/apiError";
import { AuthField } from "@/modules/auth/components/AuthField";
import { passwordSchema } from "@/modules/auth/schemas/register.schema";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/lib/toast";
import { useThemeColors } from "@/theme/colors";

const schema = z.object({ newPassword: passwordSchema, confirmPassword: z.string().min(1, "Repeat your password") })
  .refine((v) => v.newPassword === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match" });

export default function ForceChangePasswordScreen() {
  const signOut = useAuthStore((s) => s.signOut);
  const changePassword = useAuthStore((s) => s.changePassword);
  const c = useThemeColors();
  const [show, setShow] = useState(false);
  const { control, handleSubmit, setError, formState: { errors } } = useForm<{ newPassword: string; confirmPassword: string }>({
    resolver: zodResolver(schema), defaultValues: { newPassword: "", confirmPassword: "" },
  });
  const [pending, setPending] = useState(false);

  const onSubmit = handleSubmit(async (values) => {
    setPending(true);
    try {
      await changePassword(values.newPassword);
      toast.success("Password updated. Welcome to FAAPS.");
      router.replace("/(app)/(tabs)");
    } catch (error) {
      setError("root", { message: apiErrorMessage(error) });
    } finally { setPending(false); }
  });

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <ScrollView contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
          <ScreenHeader title="Change your default password" subtitle="Set a personal password before using FAAPS for the first time." />
          <View className="px-5 pt-4 gap-4">
            <Controller control={control} name="newPassword" render={({ field }) => (<AuthField label="New password" icon={<Lock size={17} color={c.inkMuted} />} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} placeholder="At least 8 characters" secureTextEntry={!show} autoCapitalize="none" editable={!pending} error={errors.newPassword?.message} />)} />
            <Controller control={control} name="confirmPassword" render={({ field }) => (<AuthField label="Confirm password" icon={<Lock size={17} color={c.inkMuted} />} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} placeholder="Repeat your new password" secureTextEntry={!show} autoCapitalize="none" editable={!pending} error={errors.confirmPassword?.message} />)} />
            <Pressable onPress={() => setShow((v) => !v)} hitSlop={8} className="flex-row items-center gap-2">
              {show ? <EyeOff size={16} color={c.inkMuted} /> : <Eye size={16} color={c.inkMuted} />}
              <Text className="text-xs text-ink-muted dark:text-ink-muted-dark">{show ? "Hide password" : "Show password"}</Text>
            </Pressable>
            {errors.root?.message ? (<View className="rounded-xl bg-red-50 px-3 py-2.5 dark:bg-red-950/40"><Text className="text-xs leading-4 text-red-700 dark:text-red-300">{errors.root.message}</Text></View>) : null}
            <Button label="Update password" variant="primary" size="lg" loading={pending} disabled={pending} onPress={() => void onSubmit()} />
            <Pressable onPress={() => void signOut().then(() => router.replace("/(auth)/sign-in"))} disabled={pending} hitSlop={8} className="items-center"><Text className="text-sm font-semibold text-brand-ink dark:text-brand-ink-dark">Sign out</Text></Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
