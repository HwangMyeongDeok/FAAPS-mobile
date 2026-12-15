import { cn } from "@/lib/utils";
import { useThemeColors } from "@/theme/colors";
import { useEffect, useMemo, useState } from "react";
import { Animated, View } from "react-native";

interface ProgressProps {
  value: number;
  max?: number;
  className?: string;
  color?: "primary" | "success" | "warning" | "destructive";
}

export function Progress({ value = 0, max = 100, className, color = "primary" }: ProgressProps) {
  const c = useThemeColors();
  const clamped = Math.min(100, Math.max(0, (value / max) * 100));

  // Inline styles: an Animated.View does not reliably pick up className
  // (height / background), which left the fill invisible. Colours come from
  // the theme tokens so light and dark mode both stay correct.
  const colorMap = {
    primary: c.brand,
    success: c.success,
    warning: c.warning,
    destructive: c.danger,
  };
  // `useState` (not `useRef`) so the Animated.Value is a plain value rather than
  // a ref — reading it during render is then legal (react-hooks/refs).
  const [widthAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(widthAnim, {
      toValue: clamped,
      duration: 600,
      useNativeDriver: false,
    }).start();
  }, [clamped, widthAnim]);

  // Interpolate outside of render so no ref is accessed while rendering.
  const width = useMemo(
    () =>
      widthAnim.interpolate({
        inputRange: [0, 100],
        outputRange: ["0%", "100%"],
      }),
    [widthAnim],
  );

  return (
    <View className={cn("h-2 w-full overflow-hidden rounded-full bg-raised dark:bg-raised-dark", className)}>
      <Animated.View
        style={{ width, height: "100%", borderRadius: 999, backgroundColor: colorMap[color] }}
      />
    </View>
  );
}
