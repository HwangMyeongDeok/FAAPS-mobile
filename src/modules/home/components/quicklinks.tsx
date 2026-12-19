import type { LucideIcon } from "lucide-react-native";
import { memo } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { hapticLight } from "@/lib/haptics";
import { useThemeColors } from "@/theme/colors";
import { SectionTitle } from "./common";

export interface QuickLink {
  icon: LucideIcon;
  title: string;
  onPress: () => void;
}

/** A quick link: icon + label, tappable tile with a ≥44pt target. */
export const QuickLinkTile = memo(function QuickLinkTile({ icon: Icon, title, onPress }: QuickLink) {
  const c = useThemeColors();
  return (
    <Pressable
      onPress={() => {
        hapticLight();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={title}
      className="min-h-[44px] flex-1 flex-row items-center gap-2.5 rounded-md border border-line bg-surface px-3 py-3 active:opacity-80 dark:border-line-dark dark:bg-surface-dark"
    >
      <View className="h-8 w-8 items-center justify-center rounded-sm bg-brand-tint dark:bg-brand-tint-dark">
        <Icon size={17} color={c.brand} />
      </View>
      <Text
        className="flex-1 text-caption font-semibold text-ink dark:text-ink-dark"
        numberOfLines={2}
      >
        {title}
      </Text>
    </Pressable>
  );
});

/** Quick links, two columns of compact rows. */
export const QuickLinks = memo(function QuickLinks({
  links,
  title = "Quick links",
}: {
  links: QuickLink[];
  title?: string;
}) {
  const rows: QuickLink[][] = [];
  for (let i = 0; i < links.length; i += 2) rows.push(links.slice(i, i + 2));

  return (
    <View className="px-5 pt-6">
      <SectionTitle title={title} />
      <View className="mt-3 gap-2">
        {rows.map((row, i) => (
          <View key={i} className="flex-row gap-2">
            {row.map((l) => (
              <QuickLinkTile key={l.title} {...l} />
            ))}
            {row.length === 1 ? <View className="flex-1" /> : null}
          </View>
        ))}
      </View>
    </View>
  );
});
