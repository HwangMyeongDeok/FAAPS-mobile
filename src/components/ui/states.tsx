/**
 * The three content states, once.
 *
 * Before this file the app had four near-copies of "empty" and three of
 * "error": `feedback.tsx` (ErrorBlock / EmptyBlock / LoadingBlock), the home
 * module's BlockError / BlockEmpty, and `ui/EmptyState`. They drifted: some
 * had a frame, some did not, one used 11px text, another 12px, and each had
 * its own icon treatment.
 *
 * One implementation each now, with the same frame, the same type scale and
 * the same accessibility wiring:
 *
 * · EmptyState   — nothing here yet, optionally with one action
 * · ErrorState   — something failed, always with a retry when we can retry
 * · LoadingBlock — a placeholder that keeps the block's shape
 *
 * The old exports stay as aliases until Phase 4 removes them.
 */
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { useThemeColors } from "@/theme/colors";
import { SkeletonBlock } from "./SkeletonBlock";

interface EmptyStateProps {
  /** A lucide icon element, e.g. `<CalendarClock size={24} />`. */
  icon: ReactNode;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Neutral icon circle, for states that need no emphasis. */
  muted?: boolean;
  /** Inside a card that already has a frame: no border, no fill. */
  bare?: boolean;
}

export function EmptyState({
  icon,
  title,
  message,
  actionLabel,
  onAction,
  muted = false,
  bare = false,
}: EmptyStateProps) {
  const c = useThemeColors();
  return (
    <View
      className={
        bare
          ? "items-center px-2 py-6"
          : "items-center rounded-md border border-line bg-surface px-6 py-6 dark:border-line-dark dark:bg-surface-dark"
      }
    >
      <View
        className="h-11 w-11 items-center justify-center rounded-full"
        style={{ backgroundColor: muted ? c.neutralTint : c.brandTint }}
      >
        {icon}
      </View>
      <Text className="mt-2.5 text-center text-callout font-semibold text-ink dark:text-ink-dark">
        {title}
      </Text>
      {message ? (
        <Text className="mt-1 text-center text-caption text-ink-muted dark:text-ink-muted-dark">
          {message}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          className="mt-4 min-h-[44px] justify-center rounded-full px-5 active:opacity-85"
          style={{ backgroundColor: c.brandFill }}
        >
          <Text className="text-label" style={{ color: c.onBrandFill }}>
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

interface ErrorStateProps {
  title: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  /** A retry is already in flight: show it and disable the button. */
  retrying?: boolean;
  /** Inside a card that already has a frame. */
  bare?: boolean;
}

export function ErrorState({
  title,
  message = "Check your connection and try again.",
  onRetry,
  retryLabel = "Try again",
  retrying = false,
  bare = false,
}: ErrorStateProps) {
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className={
        bare
          ? "px-2 py-4"
          : "items-center rounded-md border border-line bg-surface px-6 py-8 dark:border-line-dark dark:bg-surface-dark"
      }
    >
      <Text className="text-center text-body font-semibold text-ink dark:text-ink-dark">
        {title}
      </Text>
      <Text className="mt-1 text-center text-caption text-ink-muted dark:text-ink-muted-dark">
        {message}
      </Text>
      {onRetry ? (
        <Pressable
          onPress={onRetry}
          disabled={retrying}
          accessibilityRole="button"
          accessibilityLabel={retryLabel}
          accessibilityState={{ disabled: retrying, busy: retrying }}
          className="mt-4 min-h-[44px] justify-center rounded-full border border-line px-5 active:opacity-85 dark:border-line-dark"
        >
          <Text className="text-label text-brand-ink dark:text-brand-ink-dark">
            {retrying ? "Retrying…" : retryLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

interface LoadingBlockProps {
  message?: string;
  /** Number of skeleton rows to draw. 0 draws the spinner instead. */
  rows?: number;
}

export function LoadingBlock({ message, rows = 0 }: LoadingBlockProps) {
  const c = useThemeColors();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={message ?? "Loading"}
      className="rounded-md border border-line bg-surface p-4 dark:border-line-dark dark:bg-surface-dark"
    >
      {rows > 0 ? (
        <View className="gap-3">
          {Array.from({ length: rows }).map((_, i) => (
            <SkeletonBlock key={i} height={i === 0 ? 28 : 14} width={i === 0 ? "55%" : "100%"} />
          ))}
        </View>
      ) : (
        <View className="items-center py-4">
          <ActivityIndicator color={c.brand} />
        </View>
      )}
      {message ? (
        <Text className="mt-2 text-center text-caption text-ink-muted dark:text-ink-muted-dark">
          {message}
        </Text>
      ) : null}
    </View>
  );
}
