/**
 * OfflineBanner — tells the student when the phone has no connection.
 *
 * `useOnlineStatus()` was already driving TanStack Query's `onlineManager`
 * (queries pause and resume correctly), but nothing in the UI ever read its
 * return value, so the app went quiet instead of explaining itself. This is
 * the missing surface: one quiet line, no colour alarm, gone the moment the
 * connection is back.
 *
 * Colour is not the only signal: the text says what happened, and the icon
 * is decorative (hidden from screen readers).
 */
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useThemeColors } from "@/theme/colors";
import { useEffect, useRef } from "react";
import { AccessibilityInfo, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { WifiOff } from "lucide-react-native";

export function OfflineBanner() {
  const online = useOnlineStatus();
  const c = useThemeColors();
  // A ref, not state: announcing must not re-render the tree.
  const announced = useRef(false);

  // Announce once per outage for screen-reader users; the banner is visual
  // only otherwise.
  useEffect(() => {
    if (!online && !announced.current) {
      announced.current = true;
      AccessibilityInfo.announceForAccessibility(
        "You are offline. Some content may be out of date.",
      );
    }
    if (online) announced.current = false;
  }, [online]);

  if (online) return null;

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className="flex-row items-center gap-2 bg-warning-tint px-5 py-2.5 dark:bg-warning-tint-dark"
    >
      <WifiOff
        size={16}
        color={c.warning}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
      <Text className="flex-1 text-caption text-warning dark:text-warning-dark">
        You are offline. Showing what was already loaded.
      </Text>
    </View>
  );
}
