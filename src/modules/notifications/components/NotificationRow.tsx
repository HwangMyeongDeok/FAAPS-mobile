import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { ChevronRight } from "lucide-react-native";
import { router } from "expo-router";

import { isSelfLink, notificationRoute } from "@/lib/navigation";
import type { AppNotification } from "@/types";
import { useThemeColors } from "@/theme/colors";
import { KIND_DOT, KIND_LABEL, timeAgo } from "../format";

interface NotificationRowProps {
  item: AppNotification;
  tint: string;
  tintInk: string;
  dotRead: string;
  chevron: string;
  onUnreadTap: (n: AppNotification) => void;
  onBadLink: () => void;
}

/**
 * One notification row: unread dot + title + message + kind/time.
 * A tap clears the unread state and follows the deep link when the link
 * points at a route this app actually has.
 */
export function NotificationRow({
  item,
  tint,
  tintInk,
  dotRead,
  chevron,
  onUnreadTap,
  onBadLink,
}: NotificationRowProps) {
  const c = useThemeColors();
  const onPress = () => {
    if (!item.isRead) onUnreadTap(item);

    const resolution = notificationRoute(item);
    if (!resolution.ok) {
      if (resolution.reason === "unsupported") {
        // A link this app has no route for: tell the student instead of
        // logging it, since nothing visible would happen otherwise.
        onBadLink();
      }
      return;
    }
    if (isSelfLink(resolution.href)) return;
    try {
      router.push(resolution.href);
    } catch {
      onBadLink();
    }
  };

  const navigable = (() => {
    const r = notificationRoute(item);
    if (!r.ok) return false;
    return !isSelfLink(r.href);
  })();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}. ${item.message}. ${item.isRead ? "Read" : "Unread"}${
        navigable ? ". Opens a related screen" : ""
      }`}
      className="min-h-[44px] flex-row items-start gap-3 py-4 active:opacity-70"
    >
      <View
        className="mt-1.5 h-2.5 w-2.5 rounded-full"
        style={{
          backgroundColor: item.isRead ? dotRead : (KIND_DOT[item.notificationType] ?? c.inkFaint),
        }}
      />
      <View className="flex-1">
        <View className="flex-row items-start justify-between gap-3">
          <Text
            className="flex-1 text-[15px] leading-5 text-ink dark:text-ink-dark"
            style={item.isRead ? { fontWeight: "400" } : { fontWeight: "700" }}
          >
            {item.title}
          </Text>
          {!item.isRead && (
            <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: tint }}>
              <Text className="text-label font-bold" style={{ color: tintInk }}>
                NEW
              </Text>
            </View>
          )}
        </View>
        <Text
          className="mt-1 text-[13px] leading-5 text-ink-muted dark:text-ink-muted-dark"
          style={item.isRead ? undefined : { fontWeight: "500" }}
        >
          {item.message}
        </Text>
        <Text className="mt-1.5 text-label text-ink-faint dark:text-ink-faint-dark">
          {KIND_LABEL[item.notificationType] ?? item.notificationType} · {timeAgo(item.createdAt)}
        </Text>
      </View>
      {navigable ? <ChevronRight size={20} color={chevron} style={{ marginTop: 2 }} /> : null}
    </Pressable>
  );
}

/** Shared tint for the empty icon — keeps dark/light in one place. */
export function emptyTint(isDark: boolean): string {
  return isDark ? "#241F1B" : "#F3F4F6";
}
