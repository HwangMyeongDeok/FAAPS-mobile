/**
 * AppBadge — a small status pill (10px uppercase, bold).
 *
 * Tones: primary (pending / open), success, warning, danger, neutral.
 * Colours come from the theme so the pill stays legible in dark mode.
 */
import { cn } from "@/lib/utils";
import { useThemeColors, type ThemeColors } from "@/theme/colors";
import { View } from "react-native";
import { Text } from "@/components/ui/Text";

export type BadgeTone = "primary" | "success" | "warning" | "danger" | "neutral";

function toneColors(c: ThemeColors, tone: BadgeTone) {
  switch (tone) {
    case "primary":
      return { bg: c.brandTint, fg: c.brandInk };
    case "success":
      return { bg: c.successTint, fg: c.success };
    case "warning":
      return { bg: c.warningTint, fg: c.warning };
    case "danger":
      return { bg: c.dangerTint, fg: c.danger };
    default:
      return { bg: c.neutralTint, fg: c.inkMuted };
  }
}

interface AppBadgeProps {
  label: string;
  tone?: BadgeTone;
  /** Leading dot before the label. */
  dot?: boolean;
  className?: string;
}

export function AppBadge({ label, tone = "neutral", dot = false, className }: AppBadgeProps) {
  const t = toneColors(useThemeColors(), tone);
  return (
    <View
      className={cn("flex-row items-center gap-1.5 self-start rounded-full px-2.5 py-1", className)}
      style={{ backgroundColor: t.bg }}
    >
      {dot ? (
        <View className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: t.fg }} />
      ) : null}
      <Text className="text-[10px] uppercase" style={{ color: t.fg, fontWeight: "700" }}>
        {label}
      </Text>
    </View>
  );
}
