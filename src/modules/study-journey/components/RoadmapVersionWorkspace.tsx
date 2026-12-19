/**
 * The roadmap area of the Study Journey: the System / AI tabs, which version
 * the student follows, the Customize action and the generation state.
 *
 * Ported from faaps-fe `RoadmapVersionWorkspace.tsx`. Web keeps two tabs and
 * shows a custom plan inside the tab it was edited from; mobile does the same
 * with a segmented control. The generation card is mobile-only: it shows the
 * elapsed time of the (up to 300 s) AI run and a Cancel button wired to the
 * AbortSignal of the request.
 */
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { Pencil, Route } from "lucide-react-native";

import { AppButton } from "@/components/ui/AppButton";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { useThemeColors } from "@/theme/colors";
import type { AiRoadmap, AiRoadmapVersionKind, AiRoadmapVersions } from "@/types/ai";
import { activeRoadmap } from "@/lib/queries/study-journey";

export type JourneyTabKind = "SYSTEM" | "AI";

export const JOURNEY_TABS: { kind: JourneyTabKind; label: string; empty: string }[] = [
  {
    kind: "SYSTEM",
    label: "System",
    empty: "Open Goals, set your goals, then select “Generate roadmap” for a plan built from your curriculum.",
  },
  {
    kind: "AI",
    label: "AI",
    empty: "Open Goals and select “Improve with AI”. The AI reorders the system plan for your goals.",
  },
];

/** The roadmap of one version kind, or null. */
export function roadmapOf(versions: AiRoadmapVersions | undefined, kind: AiRoadmapVersionKind): AiRoadmap | null {
  if (!versions) return null;
  return kind === "SYSTEM" ? versions.system : kind === "AI" ? versions.ai : versions.custom;
}

/** The tab a custom plan belongs to. */
export function customTab(versions: AiRoadmapVersions | undefined): JourneyTabKind {
  return versions?.customBasedOn === "AI" ? "AI" : "SYSTEM";
}

/**
 * What a tab shows: the student's own edit of that version when it is newer
 * than the version itself (a fresh generate replaces an older edit), else the
 * version.
 */
export function shownVersion(
  versions: AiRoadmapVersions | undefined,
  tab: JourneyTabKind,
): AiRoadmapVersionKind | null {
  const base = roadmapOf(versions, tab);
  const custom = versions?.custom ?? null;
  if (custom && customTab(versions) === tab && (!base || new Date(custom.generatedAt) >= new Date(base.generatedAt))) {
    return "CUSTOM";
  }
  return base ? tab : null;
}

/** `m s` elapsed since a start time, ticking once a second. */
export function useElapsed(startedAt: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startedAt == null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);
  return startedAt == null ? 0 : Math.max(0, Math.floor((now - startedAt) / 1000));
}

export function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${String(s).padStart(2, "0")}s` : `${s}s`;
}

interface GenerationCardProps {
  kind: AiRoadmapVersionKind;
  seconds: number;
  onCancel: () => void;
}

/** Progress of a running generation with a way out. */
export function GenerationCard({ kind, seconds, onCancel }: GenerationCardProps) {
  const c = useThemeColors();
  return (
    <View className="rounded-2xl border border-line bg-surface px-4 py-4 dark:border-line-dark dark:bg-surface-dark">
      <View className="flex-row items-center gap-2">
        <ActivityIndicator color={c.brand} />
        <Text className="flex-1 text-[13px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
          {kind === "AI" ? "AI is arranging your roadmap…" : "Building your roadmap…"}
        </Text>
        <Text className="text-[11px] tabular-nums text-ink-muted dark:text-ink-muted-dark">{formatElapsed(seconds)}</Text>
      </View>
      <Text className="mt-2 text-[11px] leading-[16px] text-ink-muted dark:text-ink-muted-dark">
        {kind === "AI"
          ? "The AI reorders your terms and writes a study guide for each course. This takes 1–3 minutes; it keeps running if you leave this screen, and you can come back to the result."
          : "Your plan is built from your curriculum and goals. This usually takes a few seconds."}
      </Text>
      <Pressable
        onPress={onCancel}
        accessibilityRole="button"
        accessibilityLabel="Cancel roadmap generation"
        className="mt-3 self-start rounded-xl border border-line px-3.5 py-2 active:opacity-70 dark:border-line-dark"
      >
        <Text className="text-[12px] text-ink dark:text-ink-dark" style={{ fontWeight: "600" }}>
          Cancel
        </Text>
      </Pressable>
    </View>
  );
}

interface RoadmapVersionHeaderProps {
  versions: AiRoadmapVersions | undefined;
  tab: JourneyTabKind;
  onTab: (tab: JourneyTabKind) => void;
  shownKind: AiRoadmapVersionKind | null;
  generatingKind: AiRoadmapVersionKind | null;
  isSelecting: boolean;
  onUseVersion: (kind: AiRoadmapVersionKind) => void;
  onCustomize: (kind: AiRoadmapVersionKind) => void;
  disabled?: boolean;
}

/** Tabs + the "use journey" switch + Customize. */
export function RoadmapVersionHeader({
  versions,
  tab,
  onTab,
  shownKind,
  generatingKind,
  isSelecting,
  onUseVersion,
  onCustomize,
  disabled = false,
}: RoadmapVersionHeaderProps) {
  const c = useThemeColors();
  const active = versions?.activeKind ?? null;
  const inUse = !!shownKind && active === shownKind;
  const otherTab: JourneyTabKind = tab === "SYSTEM" ? "AI" : "SYSTEM";
  const otherKind = shownVersion(versions, otherTab);
  const busy = isSelecting || generatingKind != null;

  return (
    <View className="gap-2.5">
      <SegmentedTabs
        options={JOURNEY_TABS.map(({ kind, label }) => ({ value: kind, label }))}
        value={tab}
        onChange={onTab}
      />

      {shownKind && generatingKind == null ? (
        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={() => {
              if (!inUse) onUseVersion(shownKind);
              else if (otherKind) onUseVersion(otherKind);
            }}
            disabled={busy || (inUse && !otherKind)}
            accessibilityRole="switch"
            accessibilityState={{ checked: inUse, disabled: busy || (inUse && !otherKind) }}
            accessibilityLabel="Use this journey"
            className="flex-1 flex-row items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 active:opacity-80 dark:border-line-dark dark:bg-surface-dark"
            style={{ opacity: busy || (inUse && !otherKind) ? 0.6 : 1 }}
          >
            <View
              className="h-5 w-9 justify-center rounded-full px-0.5"
              style={{ backgroundColor: inUse ? c.brand : c.line }}
            >
              <View
                className="h-4 w-4 rounded-full bg-white"
                style={{ alignSelf: inUse ? "flex-end" : "flex-start" }}
              />
            </View>
            <Text className="text-[12px] text-ink dark:text-ink-dark" style={{ fontWeight: "600" }}>
              {inUse ? "You follow this journey" : "Use this journey"}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => onCustomize(shownKind)}
            disabled={disabled || busy}
            accessibilityRole="button"
            accessibilityLabel="Customize this roadmap"
            className="flex-row items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-2.5 active:opacity-80 dark:border-line-dark dark:bg-surface-dark"
          >
            <Pencil size={14} color={c.ink} />
            <Text className="text-[12px] text-ink dark:text-ink-dark" style={{ fontWeight: "600" }}>
              Customize
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

interface EmptyRoadmapProps {
  tab: JourneyTabKind;
  onOpenGoals: () => void;
}

/** No version of this tab yet. */
export function EmptyRoadmap({ tab, onOpenGoals }: EmptyRoadmapProps) {
  const c = useThemeColors();
  const meta = JOURNEY_TABS.find((t) => t.kind === tab) ?? JOURNEY_TABS[0];
  return (
    <View className="items-center rounded-2xl border border-line bg-surface px-6 py-8 dark:border-line-dark dark:bg-surface-dark">
      <View className="h-11 w-11 items-center justify-center rounded-xl" style={{ backgroundColor: c.neutralTint }}>
        <Route size={20} color={c.inkMuted} />
      </View>
      <Text className="mt-3 text-sm text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
        No {meta.label.toLowerCase()} roadmap yet
      </Text>
      <Text className="mt-1 text-center text-[12px] leading-4 text-ink-muted dark:text-ink-muted-dark">
        {meta.empty}
      </Text>
      <AppButton label="Open goals" variant="outline" onPress={onOpenGoals} className="mt-4" fullWidth={false} />
    </View>
  );
}

/** The version a tab shows right now (used by the screen for the overview and submission). */
export function currentRoadmap(
  versions: AiRoadmapVersions | undefined,
  tab: JourneyTabKind,
): AiRoadmap | null {
  const kind = shownVersion(versions, tab);
  return kind ? roadmapOf(versions, kind) : activeRoadmap(versions);
}
