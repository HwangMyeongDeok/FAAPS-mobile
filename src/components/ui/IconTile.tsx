/**
 * IconTile — the one way an icon sits in a list row or a shortcut:
 * a rounded square in a soft tint with the icon in the matching ink.
 */
import type { LucideIcon } from "lucide-react-native";
import { View } from "react-native";

import { useThemeColors } from "@/theme/colors";

export type IconTone = "brand" | "success" | "warning" | "danger" | "neutral";

export function IconTile({
  icon: Icon,
  tone = "brand",
  size = 40,
}: {
  icon: LucideIcon;
  tone?: IconTone;
  size?: number;
}) {
  const c = useThemeColors();
  const pair = {
    brand: [c.brandTint, c.brandInk],
    success: [c.successTint, c.success],
    warning: [c.warningTint, c.warning],
    danger: [c.dangerTint, c.danger],
    neutral: [c.neutralTint, c.inkMuted],
  }[tone];
  return (
    <View
      className="items-center justify-center"
      style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: pair[0] }}
    >
      <Icon size={Math.round(size * 0.5)} color={pair[1]} />
    </View>
  );
}
