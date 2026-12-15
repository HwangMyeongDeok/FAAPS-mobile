/**
 * Toaster host — renders the single active toast.
 *
 * Mounted once in `app/_layout.tsx`, above the router so it survives
 * navigation. Positioned at the TOP of the screen and animated downwards,
 * matching the platform convention for network/system banners (iOS and
 * Android both drop them in from the top edge).
 *
 * Themed with the semantic tokens (no inline hex) so it stays readable in
 * dark mode.
 */
import { useEffect, useMemo, useState } from "react";
import { Animated, Easing, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AlertCircle, CheckCircle2, Info } from "lucide-react-native";

import { useToastStore, type ToastMessage } from "@/lib/toast";
import { useThemeColors } from "@/theme/colors";

/** How far above the top edge the banner starts (its own height + margin). */
const HIDDEN_OFFSET = -96;

export function Toaster() {
  const message = useToastStore((s) => s.current);
  const insets = useSafeAreaInsets();
  const c = useThemeColors();

  // `useState` (not `useRef`) so the Animated.Value is a plain value rather
  // than a ref — reading it during render is then legal (react-hooks/refs).
  const [progress] = useState(() => new Animated.Value(0));

  // The last message stays mounted while the exit animation runs, so the
  // banner slides back up instead of disappearing instantly.
  const [shown, setShown] = useState<ToastMessage | null>(null);

  // Adjusting state during render (React's documented pattern for derived
  // state) keeps `shown` in sync with the store without an extra effect.
  if (message && message !== shown) setShown(message);

  useEffect(() => {
    Animated.timing(progress, {
      toValue: message ? 1 : 0,
      duration: message ? 260 : 180,
      easing: message ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      // Unmount only once the banner has slid back out of view.
      if (finished && !message) setShown(null);
    });
  }, [message, progress]);

  // Slides DOWN from above the top edge into place.
  const translateY = useMemo(
    () =>
      progress.interpolate({
        inputRange: [0, 1],
        outputRange: [HIDDEN_OFFSET, 0],
      }),
    [progress],
  );

  if (!shown) return null;

  const icon =
    shown.kind === "error" ? (
      <AlertCircle size={18} color={c.danger} />
    ) : shown.kind === "success" ? (
      <CheckCircle2 size={18} color={c.success} />
    ) : (
      <Info size={18} color={c.brand} />
    );

  return (
    <Animated.View
      pointerEvents="none"
      // Inline on purpose: NativeWind ignores className on Animated.View, which
      // left the toast in the layout flow, pushing the screen up.
      style={{
        position: "absolute",
        left: 16,
        right: 16,
        top: insets.top + 12,
        transform: [{ translateY }],
        opacity: progress,
      }}
    >
      <View className="flex-row items-center gap-2.5 rounded-md border border-line bg-surface px-4 py-3 shadow-sm dark:border-line-dark dark:bg-surface-dark">
        {icon}
        <Text className="flex-1 text-caption text-ink dark:text-ink-dark">
          {shown.message}
        </Text>
      </View>
    </Animated.View>
  );
}
