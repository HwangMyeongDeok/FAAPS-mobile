/** Which roadmap version each tab of the Study Journey shows. */
import type { AiRoadmap, AiRoadmapVersionKind, AiRoadmapVersions } from "@/types/ai";

export type JourneyTabKind = "SYSTEM" | "AI";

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

/** The version a tab shows right now (used by the screen for the overview and submission). */
export function currentRoadmap(
  versions: AiRoadmapVersions | undefined,
  tab: JourneyTabKind,
): AiRoadmap | null {
  const kind = shownVersion(versions, tab);
  return kind ? roadmapOf(versions, kind) : null;
}
