/**
 * The plan's headline figures: size and date, where the student stands, and
 * the goal check (graduation term, on track or behind, average needed).
 *
 * Ported from faaps-fe `RoadmapOverview` (`RoadmapTimeline.tsx`). Web lays the
 * cells out in a responsive grid; mobile scrolls them horizontally so every
 * figure stays readable on a phone.
 */
import { ScrollView, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { useThemeColors } from "@/theme/colors";
import type { AiRoadmap } from "@/types/ai";
import { formatGenerated, plural } from "../format";
import type { JourneyProgress } from "../helpers/customRoadmapPreview";

interface Cell {
  label: string;
  value: string;
  meta?: string;
  tone?: "success" | "danger";
}

interface RoadmapOverviewProps {
  roadmap: AiRoadmap;
  /** Where this version comes from (AI model, own edit); omitted for the system plan. */
  source?: string | null;
  progress?: JourneyProgress;
}

/**
 * Plan size and date, where the student stands (GPA, credits left), then the
 * goal check. `progress` is the live state; without it the plan's own figures
 * are used.
 */
export function RoadmapOverview({ roadmap, source, progress }: RoadmapOverviewProps) {
  const c = useThemeColors();
  const check = roadmap.goalCheck;
  const gpa = progress?.currentGpa ?? check?.currentGpa ?? null;
  const left = progress?.remainingCredits ?? check?.remainingCredits ?? null;

  const cells: Cell[] = [
    {
      label: source ?? "Plan",
      value: `${plural(roadmap.totalSemesters, "term")} · ${roadmap.totalCredits} cr`,
      meta: formatGenerated(roadmap.generatedAt),
    },
    {
      label: "GPA",
      value: gpa == null ? "—" : gpa.toFixed(2),
      meta: check?.targetGpa != null ? `Target ${check.targetGpa.toFixed(2)}` : undefined,
    },
    {
      label: "Credits left",
      value: left == null ? "—" : String(left),
      meta: progress ? `${progress.passedCredits}/${progress.totalCredits} done` : undefined,
    },
  ];

  if (check) {
    // Target and projected graduation share one cell; the projection only shows when it differs.
    const projected = check.projectedGraduationTerm;
    const differs = projected != null && projected !== check.targetGraduationTerm;
    cells.push({
      label: "Graduation",
      value: check.targetGraduationTerm ?? projected ?? "—",
      meta:
        check.onTrack == null
          ? undefined
          : check.onTrack
            ? "On track"
            : differs
              ? `Behind · ${projected}`
              : "Behind target",
      tone: check.onTrack == null ? undefined : check.onTrack ? "success" : "danger",
    });
    cells.push({
      label: "Needed avg",
      value:
        check.requiredAverageScore == null
          ? "—"
          : check.requiredAverageScore > 10
            ? "> 10"
            : check.requiredAverageScore.toFixed(2),
      meta: `~${check.recommendedCreditsPerTerm} cr/term`,
      tone: check.requiredAverageScore != null && check.requiredAverageScore > 10 ? "danger" : undefined,
    });
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingVertical: 4 }}
      accessibilityLabel="Plan overview"
    >
      {cells.map((cell) => (
        <View
          key={cell.label}
          className="min-w-[124px] rounded-2xl border border-line bg-surface px-3.5 py-2.5 dark:border-line-dark dark:bg-surface-dark"
        >
          <Text className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-faint dark:text-ink-faint-dark">
            {cell.label}
          </Text>
          <Text
            className="mt-0.5 text-base tabular-nums text-ink dark:text-ink-dark"
            style={{ fontWeight: "700" }}
            numberOfLines={1}
          >
            {cell.value}
          </Text>
          {cell.meta ? (
            <Text
              className="mt-0.5 text-[11px]"
              style={{
                fontWeight: "500",
                color: cell.tone === "success" ? c.success : cell.tone === "danger" ? c.danger : c.inkMuted,
              }}
              numberOfLines={1}
            >
              {cell.meta}
            </Text>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}
