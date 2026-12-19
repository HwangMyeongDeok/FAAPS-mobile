import { ChevronRight, type LucideIcon } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { AppCard } from "@/components/ui/AppCard";
import { useThemeColors } from "@/theme/colors";

/**
 * @deprecated Raw hex. Read `useThemeColors()` instead; kept only until the
 * remaining call sites are migrated in Phase 4.
 */
export const INK = "#1A1A1A";
/** @deprecated Use `useThemeColors().inkMuted`. */
export const MUTED = "#6B7280";

interface MenuRowProps {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  onPress: () => void;
  /** Red text + icon and no chevron — used by "Sign out". */
  destructive?: boolean;
  isLast?: boolean;
  /** Replaces the chevron with a pending spinner while an action runs. */
  busy?: boolean;
}

/**
 * A menu row: icon, title, optional subtitle, chevron.
 *
 * The icon sits in a tinted square only for the destructive row, so a normal
 * action reads as text and a dangerous one reads as dangerous. Divider is a
 * token border class, not an inline width.
 */
export function MenuRow({
  icon: Icon,
  title,
  subtitle,
  onPress,
  destructive,
  isLast,
  busy,
}: MenuRowProps) {
  const c = useThemeColors();
  const fg = destructive ? c.danger : c.brandInk;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      accessibilityState={{ disabled: busy, busy }}
      className={`min-h-[44px] flex-row items-center gap-3 px-4 py-3.5 active:opacity-70 ${
        isLast ? "" : "border-b border-rule dark:border-rule-dark"
      }`}
    >
      <View
        className={`h-9 w-9 items-center justify-center rounded-sm ${
          destructive
            ? "bg-danger-tint dark:bg-danger-tint-dark"
            : "bg-brand-tint dark:bg-brand-tint-dark"
        }`}
      >
        <Icon size={17} color={fg} />
      </View>
      <View className="flex-1">
        <Text
          className={`text-callout font-semibold ${
            destructive ? "text-danger dark:text-danger-dark" : "text-ink dark:text-ink-dark"
          }`}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark"
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {busy ? null : <ChevronRight size={18} color={destructive ? c.danger : c.inkFaint} />}
    </Pressable>
  );
}

/** Card-wrapped group of menu rows. */
export function MenuGroup({ children }: { children: React.ReactNode }) {
  return (
    <AppCard padded={false} flat className="overflow-hidden">
      {children}
    </AppCard>
  );
}
