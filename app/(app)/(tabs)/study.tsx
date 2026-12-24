import { router } from "expo-router";
import {
  BookOpen,
  ChevronRight,
  ClipboardList,
  Map,
  NotebookPen,
  type LucideIcon,
} from "lucide-react-native";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { Reveal } from "@/components/Reveal";
import { ScreenContainer } from "@/components/ScreenContainer";
import { HeroStat, TabHero } from "@/components/TabHero";
import { IconTile } from "@/components/ui/IconTile";
import { useMyProgress } from "@/lib/queries/profile";
import { hapticLight } from "@/lib/haptics";
import { useThemeColors } from "@/theme/colors";

interface StudyEntry {
  icon: LucideIcon;
  title: string;
  detail: string;
  href: "/(app)/curriculum" | "/(app)/ai-roadmap" | "/(app)/study-plan" | "/(app)/learning-plans";
}

/**
 * The four study destinations, in the order a student meets them: what to
 * study (curriculum), where it leads (journey), the semester plan, then the
 * per-course tasks.
 */
const ENTRIES: StudyEntry[] = [
  {
    icon: BookOpen,
    title: "Curriculum",
    detail: "Courses by semester and your progress",
    href: "/(app)/curriculum",
  },
  { icon: Map, title: "Study journey", detail: "Your roadmap and graduation goals", href: "/(app)/ai-roadmap" },
  { icon: ClipboardList, title: "Study plan", detail: "Your plan, semester by semester", href: "/(app)/study-plan" },
  { icon: NotebookPen, title: "Learning plans", detail: "Study tasks for each course", href: "/(app)/learning-plans" },
];

/**
 * Study tab: the orange hero shows where the curriculum stands, then the four
 * destinations as equal cards in a 2×2 grid.
 */
export default function StudyScreen() {
  const c = useThemeColors();
  const progress = useMyProgress().data;

  const go = (href: StudyEntry["href"]) => {
    hapticLight();
    router.push(href);
  };

  const percent =
    progress && progress.requiredCredits > 0
      ? Math.min(100, Math.round((progress.earnedCredits / progress.requiredCredits) * 100))
      : null;

  return (
    <ScreenContainer edges={[]} padded={false} bottomInset={24}>
      <TabHero title="Study" subtitle="Your courses, goals and plans in one place.">
        {progress ? (
          <View className="flex-row gap-2">
            <HeroStat label="Programme" value={percent != null ? `${percent}%` : "—"} hint="complete" />
            <HeroStat
              label="Courses"
              value={`${progress.completedCourses}/${progress.curriculumCourses}`}
              hint="passed"
            />
            <HeroStat
              label="Credits"
              value={`${progress.earnedCredits}/${progress.requiredCredits}`}
              hint="earned"
            />
          </View>
        ) : null}
      </TabHero>

      <View className="px-5 pt-5">
        <Text accessibilityRole="header" className="text-headline text-ink dark:text-ink-dark">
          Explore
        </Text>
        <View className="mt-3 gap-3">
          {[ENTRIES.slice(0, 2), ENTRIES.slice(2, 4)].map((row, r) => (
            <Reveal key={r} index={r}>
              <View className="flex-row gap-3">
                {row.map((item) => (
                  <Pressable
                    key={item.title}
                    onPress={() => go(item.href)}
                    accessibilityRole="button"
                    accessibilityLabel={item.title}
                    accessibilityHint={item.detail}
                    className="min-h-[150px] flex-1 justify-between rounded-md border border-line bg-surface p-4 active:opacity-80 dark:border-line-dark dark:bg-surface-dark"
                  >
                    <View className="flex-row items-start justify-between">
                      <IconTile icon={item.icon} size={44} />
                      <ChevronRight size={18} color={c.inkFaint} />
                    </View>
                    <View className="mt-4">
                      <Text className="text-callout font-semibold text-ink dark:text-ink-dark">{item.title}</Text>
                      <Text className="mt-1 text-caption text-ink-muted dark:text-ink-muted-dark" numberOfLines={3}>
                        {item.detail}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </Reveal>
          ))}
        </View>
      </View>
    </ScreenContainer>
  );
}
