import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScreenHeader } from "@/components/ScreenHeader";

export default function AiAssistantScreen() {
  return <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
    <ScreenHeader title="AI Assistant" subtitle="Trợ lý học tập FAAPS" />
    <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8 }}>
      <View className="rounded-2xl border border-line bg-surface p-5 dark:border-line-dark dark:bg-surface-dark">
        <View className="h-12 w-12 items-center justify-center rounded-2xl bg-brand-tint dark:bg-brand-tint-dark"><MaterialCommunityIcons name="robot-outline" size={26} color="#F37021" /></View>
        <Text className="mt-4 text-xl font-bold text-ink dark:text-ink-dark">Bạn cần hỗ trợ gì?</Text>
        <Text className="mt-2 text-sm leading-5 text-ink-muted dark:text-ink-muted-dark">Trao đổi với trợ lý AI về việc học hoặc khám phá lộ trình cá nhân hóa.</Text>
        <Pressable accessibilityRole="button" onPress={() => router.push("/(app)/ai-chat")} className="mt-5 flex-row items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 active:opacity-80"><MaterialCommunityIcons name="message-text-outline" size={19} color="#FFFFFF" /><Text className="font-bold text-white">Bắt đầu trò chuyện</Text></Pressable>
      </View>
    </ScrollView>
  </SafeAreaView>;
}
