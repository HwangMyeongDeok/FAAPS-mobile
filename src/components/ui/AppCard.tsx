/**
 * AppCard — the standard surface of the app.
 *
 * Surface background, 16px radius, hairline border and a soft shadow, in
 * both light and dark mode.
 */
import { cn } from "@/lib/utils";
import { useThemeScheme } from "@/stores/theme";
import { CARD_SHADOW } from "@/theme/colors";
import { View, type ViewProps } from "react-native";

export { CARD_SHADOW };
export const CARD_RADIUS = 16;

interface AppCardProps extends ViewProps {
  /** Drop the shadow when cards sit flush (e.g. inside a list). */
  flat?: boolean;
  padded?: boolean;
}

export function AppCard({
  flat = false,
  padded = true,
  className,
  style,
  children,
  ...props
}: AppCardProps) {
  const isDark = useThemeScheme() === "dark";
  return (
    <View
      {...props}
      className={cn(
        "rounded-2xl border border-line bg-surface dark:border-line-dark dark:bg-surface-dark",
        padded && "px-4 py-4",
        className,
      )}
      style={[flat || isDark ? null : CARD_SHADOW, style]}
    >
      {children}
    </View>
  );
}
