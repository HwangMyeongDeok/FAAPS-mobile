import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, ScrollView, Text, View, useColorScheme } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScreenHeader } from "@/components/ScreenHeader";

const items = [
  { icon: "book-open-page-variant-outline" as const, title: "Curriculum", detail: "Khám phá môn học, học kỳ và tiến độ chương trình", href: "/(app)/(tabs)/curriculum" as const, tint: "#FFF1E7" },
  { icon: "map-marker-path" as const, title: "Study Journey", detail: "Theo dõi lộ trình học tập và mục tiêu tốt nghiệp", href: "/(app)/ai-roadmap" as const, tint: "#EEF2FF" },
  { icon: "clipboard-text-clock-outline" as const, title: "Study Plan", detail: "Xem và quản lý kế hoạch học tập theo kỳ", href: "/(app)/study-plan" as const, tint: "#ECFDF5" },
  { icon: "notebook-check-outline" as const, title: "Learning Plans", detail: "Theo dõi nhiệm vụ học tập theo từng môn", href: "/(app)/learning-plans" as const, tint: "#FFFBEB" },
];
export default function StudyScreen() {
  const dark = useColorScheme() === "dark";
  return <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
    <ScreenHeader title="Study" subtitle="Không gian học tập của bạn" />
    <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, paddingBottom: 36 }}>
      <View className="mb-5 rounded-2xl bg-primary p-5">
        <MaterialCommunityIcons name="school-outline" size={25} color="#FFFFFF" />
        <Text className="mt-3 text-xl font-bold text-white">Học tập, theo lộ trình của bạn</Text>
        <Text className="mt-1 text-sm leading-5 text-white/90">Tập trung khóa học, mục tiêu và kế hoạch ở một nơi.</Text>
      </View>
      {items.map((item) => <Pressable key={item.title} onPress={() => router.push(item.href)} className="mb-3 flex-row items-center gap-4 rounded-2xl border border-line bg-surface p-4 active:opacity-70 dark:border-line-dark dark:bg-surface-dark">
        <View className="h-12 w-12 items-center justify-center rounded-2xl" style={{ backgroundColor: dark ? "#30251E" : item.tint }}><MaterialCommunityIcons name={item.icon} size={22} color="#F37021" /></View>
        <View className="flex-1"><Text className="text-[15px] font-bold text-ink dark:text-ink-dark">{item.title}</Text><Text className="mt-1 text-xs leading-4 text-ink-muted dark:text-ink-muted-dark">{item.detail}</Text></View>
        <MaterialCommunityIcons name="chevron-right" size={22} color="#9CA3AF" />
      </Pressable>)}
    </ScrollView>
  </SafeAreaView>;
}
