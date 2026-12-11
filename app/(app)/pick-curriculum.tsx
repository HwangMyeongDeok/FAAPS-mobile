import { router } from "expo-router";
import { CheckCircle2 } from "lucide-react-native";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ScreenHeader, goBack } from "@/components/ScreenHeader";
import { ErrorBlock, LoadingBlock } from "@/components/feedback";
import { apiErrorMessage } from "@/lib/apiError";
import { useChangeCurriculum, useCurriculumChoices, useMyProfile } from "@/lib/queries/profile";
import { toast } from "@/lib/toast";
import { useThemeColors } from "@/theme/colors";

export default function PickCurriculumScreen() {
  const c = useThemeColors();
  const { data: profile } = useMyProfile();
  const choices = useCurriculumChoices();
  const change = useChangeCurriculum();

  const pick = async (id: string) => {
    try {
      await change.mutateAsync(id);
      toast.success("Curriculum saved.");
      router.replace("/(app)/(tabs)");
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <ScreenHeader title="Choose your curriculum" subtitle="Pick your major and cohort. You can enter the app now — this reminder stays until you choose." onBack={goBack} />
      <ScrollView className="flex-1" contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        {choices.isLoading ? <LoadingBlock message="Loading curriculums…" /> : choices.isError ? (
          <ErrorBlock title="Could not load curriculums" message="Check your connection and try again." onRetry={() => void choices.refetch()} />
        ) : (choices.data ?? []).length === 0 ? (
          <ErrorBlock title="No curriculum available" message="No active curriculum is configured yet. Please contact an administrator." />
        ) : (
          <View className="gap-3">
            {(choices.data ?? []).map((item) => {
              const selected = profile?.curriculumVersionId === item.id;
              return (
                <Pressable key={item.id} disabled={change.isPending} onPress={() => void pick(item.id)} accessibilityRole="button" accessibilityLabel={`${item.majorName} ${item.version}`} className="flex-row items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3.5 active:opacity-70 dark:border-line-dark dark:bg-surface-dark" style={selected ? { borderColor: c.brand } : undefined}>
                  <View className="flex-1">
                    <Text className="font-semibold text-ink dark:text-ink-dark">{item.majorName} · {item.version}</Text>
                    <Text className="mt-0.5 text-xs text-ink-muted dark:text-ink-muted-dark">{item.majorCode} — {item.name}</Text>
                  </View>
                  {selected ? <CheckCircle2 size={20} color={c.brand} /> : null}
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
