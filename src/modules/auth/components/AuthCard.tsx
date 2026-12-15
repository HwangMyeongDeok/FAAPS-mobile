/**
 * AuthCard — the surface an auth form sits on.
 *
 * A flat card: one surface tone, a hairline border, a token radius. No
 * shadow (the design system keeps cards flat) and no hardcoded colours.
 */
import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "@/components/ui/Text";

interface AuthCardProps {
  title: string;
  description?: string;
  children: ReactNode;
}

export function AuthCard({ title, description, children }: AuthCardProps) {
  return (
    <View className="rounded-md border border-line bg-surface px-5 py-5 dark:border-line-dark dark:bg-surface-dark">
      <Text
        accessibilityRole="header"
        className="text-headline text-ink dark:text-ink-dark"
      >
        {title}
      </Text>
      {description ? (
        <Text className="mt-1.5 text-caption text-ink-muted dark:text-ink-muted-dark">
          {description}
        </Text>
      ) : null}
      <View className="mt-4">{children}</View>
    </View>
  );
}
