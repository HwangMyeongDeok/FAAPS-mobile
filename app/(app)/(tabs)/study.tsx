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
import { ScreenHeader } from "@/components/ScreenHeader";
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
    detail: "Explore courses, semesters and programme progress",
    href: "/(app)/curriculum",
  },
  { icon: Map, title: "Study journey", detail: "Your roadmap and graduation goals", href: "/(app)/ai-roadmap" },
  { icon: ClipboardList, title: "Study plan", detail: "Your plan, semester by semester", href: "/(app)/study-plan" },
  { icon: NotebookPen, title: "Learning plans", detail: "Study tasks for each course", href: "/(app)/learning-plans" },
];

/**
 * Study tab: a static directory of four destinations.
 *
 * The hero is a brand-tint surface with brand-ink text rather than white text
 * on orange (which fails at 2.93:1). The first entry is the emphasized one;
 * the rest are quiet rows in a single card, so the screen has one loud thing
 * instead of four identical tinted squares.
 */
export default function StudyScreen() {
  const c = useThemeColors();
  const [primary, ...rest] = ENTRIES;

  const go = (href: StudyEntry["href"]) => {
    hapticLight();
    router.push(href);
  };

  return (
    <ScreenContainer edges={["top"]}>
      <ScreenHeader title="Study" subtitle="Your study space" />

      <Reveal index={0}>
        <View className="mt-2 flex-row items-start gap-3 rounded-md bg-brand-tint px-4 py-4 dark:bg-brand-tint-dark">
          <View className="h-9 w-9 items-center justify-center rounded-full bg-surface dark:bg-surface-dark">
            <BookOpen size={18} color={c.brandInk} />
          </View>
          <View className="flex-1">
            <Text className="text-headline text-brand-ink dark:text-brand-ink-dark">
              Learning, on your own roadmap
            </Text>
            <Text className="mt-1 text-caption text-brand-ink dark:text-brand-ink-dark">
              Your courses, goals and plans in one place.
            </Text>
          </View>
        </View>
      </Reveal>

      {/* One primary entry point. */}
      <Reveal index={1}>
        <Pressable
          onPress={() => go(primary.href)}
          accessibilityRole="button"
          accessibilityLabel={primary.title}
          accessibilityHint={primary.detail}
          className="mt-4 min-h-[44px] flex-row items-center gap-3 rounded-md px-4 py-4 active:opacity-80"
          style={{ backgroundColor: c.brandFill }}
        >
          <primary.icon size={20} color={c.onBrandFill} />
          <View className="flex-1">
            <Text className="text-body font-semibold" style={{ color: c.onBrandFill }}>
              {primary.title}
            </Text>
            <Text className="mt-0.5 text-caption" style={{ color: c.onBrandFill }}>
              {primary.detail}
            </Text>
          </View>
          <ChevronRight size={20} color={c.onBrandFill} />
        </Pressable>
      </Reveal>

      {/* The rest: quiet rows, one card, hairlines between. */}
      <Reveal index={2}>
        <View className="mt-3 overflow-hidden rounded-md border border-line bg-surface dark:border-line-dark dark:bg-surface-dark">
          {rest.map((item, i) => (
            <Pressable
              key={item.title}
              onPress={() => go(item.href)}
              accessibilityRole="button"
              accessibilityLabel={item.title}
              accessibilityHint={item.detail}
              className={`min-h-[44px] flex-row items-center gap-3 px-4 py-3.5 active:opacity-70 ${
                i === rest.length - 1 ? "" : "border-b border-rule dark:border-rule-dark"
              }`}
            >
              <item.icon size={19} color={c.inkMuted} />
              <View className="flex-1">
                <Text className="text-callout font-semibold text-ink dark:text-ink-dark">
                  {item.title}
                </Text>
                <Text className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark">
                  {item.detail}
                </Text>
              </View>
              <ChevronRight size={18} color={c.inkFaint} />
            </Pressable>
          ))}
        </View>
      </Reveal>
    </ScreenContainer>
  );
}
