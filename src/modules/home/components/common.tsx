import { Bell } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { SkeletonBlock } from "@/components/ui/SkeletonBlock";
import { useThemeColors } from "@/theme/colors";

/**
 * Top bar: the product's mark and name on the left, the bell on the right.
 *
 * The mark is drawn from the name rather than being a letter in a coloured
 * square: a small monogram set in the brand ink, with the wordmark beside it
 * at label size so it identifies the app without competing with the greeting.
 */
export function DashboardTopBar({ unreadCount, onNotif }: { unreadCount: number; onNotif: () => void }) {
  const c = useThemeColors();
  return (
    <View className="flex-row items-center justify-between px-5 pt-4">
      <View className="flex-row items-center gap-2.5" accessibilityRole="header">
        <View
          accessibilityElementsHidden
          importantForAccessibility="no"
          className="h-8 w-8 items-center justify-center rounded-md"
          style={{ backgroundColor: c.brandTint }}
        >
          <Text className="text-label" style={{ color: c.brandInk }}>
            FA
          </Text>
        </View>
        <Text className="text-callout font-semibold text-ink dark:text-ink-dark">FAAPS</Text>
      </View>
      <NotifBell unread={unreadCount} onPress={onNotif} />
    </View>
  );
}

/** Small section heading with an optional action link. */
export function SectionTitle({
  title,
  action,
  onPress,
}: {
  title: string;
  action?: string;
  onPress?: () => void;
}) {
  const c = useThemeColors();
  return (
    <View className="flex-row items-center justify-between">
      <Text accessibilityRole="header" className="text-headline text-ink dark:text-ink-dark">
        {title}
      </Text>
      {action ? (
        <Pressable
          onPress={onPress}
          hitSlop={10}
          accessibilityRole="link"
          accessibilityLabel={action}
          className="active:opacity-70"
        >
          <Text className="text-caption font-semibold" style={{ color: c.brandInk }}>
            {action}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Bell with unread badge. 44pt target, count announced. */
export function NotifBell({ unread, onPress }: { unread: number; onPress: () => void }) {
  const c = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
      hitSlop={8}
      className="relative h-11 w-11 items-center justify-center rounded-full border border-line bg-surface active:opacity-70 dark:border-line-dark dark:bg-surface-dark"
    >
      <Bell size={20} color={c.ink} />
      {unread > 0 ? (
        <View
          className="absolute -right-0.5 -top-0.5 min-h-[20px] min-w-[20px] items-center justify-center rounded-full border-2 border-surface px-1 dark:border-surface-dark"
          style={{ backgroundColor: c.brandFill }}
        >
          <Text className="text-label tabular-nums" style={{ color: c.onBrandFill }}>
            {unread > 9 ? "9+" : unread}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Loading skeleton that mirrors the dashboard layout. */
export function HomeSkeleton() {
  return (
    <View className="px-5 pt-4">
      <View className="flex-row items-center justify-between">
        <SkeletonBlock width={110} height={32} radius={12} />
        <SkeletonBlock width={44} height={44} radius={22} />
      </View>
      <SkeletonBlock height={72} radius={12} className="mt-5" />
      <SkeletonBlock height={104} radius={12} className="mt-4" />
      <SkeletonBlock height={56} radius={12} className="mt-3" />
      <SkeletonBlock width="45%" height={22} radius={8} className="mt-6" />
      <SkeletonBlock height={112} radius={12} className="mt-3" />
      <SkeletonBlock width="35%" height={22} radius={8} className="mt-6" />
      <SkeletonBlock height={88} radius={12} className="mt-3" />
    </View>
  );
}
