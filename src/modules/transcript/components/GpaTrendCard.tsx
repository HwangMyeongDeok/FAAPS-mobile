/**
 * GpaTrendCard — "Semester Summary": GPA trend and credits per term.
 *
 * Mirrors the web SemesterSummaryChart / CurriculumGpaTrend, fed by
 * `GET /api/student/progress` (`semesters`, oldest first):
 *   · insight tiles: latest graded term (+/- vs the one before), best term,
 *     average credits earned per term, credits not earned;
 *   · line chart: semester GPA (blue) and cumulative GPA (orange);
 *     tap a term to read its numbers;
 *   · bars: credits earned against credits enrolled.
 * A term still in progress (GPA 0.00, nothing earned) is not plotted as 0.
 * With one graded term the chart is a single point.
 */
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from "react-native-svg";

import { useThemeColors } from "@/theme/colors";
import type { SemesterSummary } from "@/types";
import {
  gpaAxis,
  standingLabel,
  trendInsights,
  trendPoints,
  type TrendPoint,
} from "../format";

const RANGES = [
  { key: "all", label: "All terms", keep: Infinity },
  { key: "6", label: "Last 6", keep: 6 },
  { key: "3", label: "Last 3", keep: 3 },
] as const;

const CHART_H = 150;
const BAR_H = 70;
const PAD_X = 18;
const PAD_TOP = 14;
const PAD_BOTTOM = 8;

export function GpaTrendCard({ semesters }: { semesters: SemesterSummary[] }) {
  const c = useThemeColors();
  // The two series are told apart by line style, not hue alone: the semester
  // GPA is a dashed ink line, the cumulative GPA a solid brand line, and both
  // are named in the legend.
  const semesterLine = c.ink;
  const orange = c.brandFill;

  const all = useMemo(() => trendPoints(semesters), [semesters]);
  const [range, setRange] = useState<(typeof RANGES)[number]["key"]>("all");
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);

  const keep = RANGES.find((r) => r.key === range)?.keep ?? Infinity;
  const points = keep === Infinity ? all : all.slice(-keep);
  const insights = useMemo(() => trendInsights(all), [all]);

  if (all.length === 0) {
    return (
      <Card>
        <Header subtitle="Credits earned, semester GPA, and academic standing." />
        <Text className="mt-4 text-center text-callout font-semibold text-ink dark:text-ink-dark">
          No semester results yet
        </Text>
        <Text className="mt-1 text-center text-caption text-ink-muted dark:text-ink-muted-dark">
          Import your transcript in Profile to see your semester breakdown.
        </Text>
      </Card>
    );
  }

  const values = points.flatMap((p) => [p.gpa, p.cumulative]).filter((v): v is number => v != null);
  const axis = gpaAxis(values);
  const innerW = Math.max(0, width - PAD_X * 2);
  const step = points.length > 1 ? innerW / (points.length - 1) : 0;
  const xAt = (i: number) => (points.length > 1 ? PAD_X + i * step : width / 2);
  const yAt = (v: number) =>
    PAD_TOP + (1 - (v - axis.min) / (axis.max - axis.min)) * (CHART_H - PAD_TOP - PAD_BOTTOM);

  const line = (pick: (p: TrendPoint) => number | null) =>
    points
      .map((p, i) => {
        const v = pick(p);
        return v == null ? null : `${xAt(i)},${yAt(v)}`;
      })
      .filter(Boolean)
      .join(" ");

  const focus = points.find((p) => p.code === selected) ?? null;
  const maxCredits = Math.max(1, ...points.map((p) => p.enrolled));
  const ticks = Array.from({ length: axis.max - axis.min + 1 }, (_, i) => axis.min + i).filter(
    (t, _, arr) => arr.length <= 6 || (t - axis.min) % 2 === 0,
  );

  return (
    <Card>
      <View className="flex-row items-start justify-between">
        <Header subtitle="Credits earned, semester GPA, and academic standing." />
        <Text className="text-label font-semibold text-ink-muted dark:text-ink-muted-dark">
          {points.length === all.length
            ? `${all.length} ${all.length === 1 ? "term" : "terms"}`
            : `${points.length} of ${all.length} terms`}
        </Text>
      </View>

      {/* Insight tiles */}
      <View className="mt-3 flex-row flex-wrap gap-2">
        <Tile
          label={insights.latest ? `Latest graded term · ${insights.latest.label}` : "Latest graded term"}
          value={insights.latest?.gpa != null ? insights.latest.gpa.toFixed(2) : "—"}
          meta={
            insights.delta != null && insights.previous
              ? `${insights.delta >= 0 ? "+" : ""}${insights.delta.toFixed(2)} vs ${insights.previous.label}`
              : "No earlier term to compare"
          }
          metaColor={insights.delta == null ? undefined : insights.delta >= 0 ? c.success : c.danger}
        />
        <Tile
          label="Best term"
          value={insights.best?.gpa != null ? insights.best.gpa.toFixed(2) : "—"}
          meta={insights.best?.label ?? "No graded term yet"}
        />
        <Tile
          label="Avg credits earned / term"
          value={String(insights.avgEarned)}
          meta={`${insights.termCount} term${insights.termCount === 1 ? "" : "s"}`}
        />
        <Tile
          label="Credits not earned"
          value={String(insights.notEarned)}
          meta={
            insights.notEarned === 0
              ? "Every enrolled credit earned"
              : `In ${insights.termsNotEarned} term${insights.termsNotEarned === 1 ? "" : "s"}`
          }
          metaColor={insights.notEarned > 0 ? c.danger : undefined}
        />
      </View>

      {/* Range */}
      {all.length > 3 ? (
        <View className="mt-4 flex-row gap-2">
          {RANGES.filter((r) => r.keep === Infinity || all.length > r.keep).map((r) => {
            const active = r.key === range;
            return (
              <Pressable
                key={r.key}
                onPress={() => setRange(r.key)}
                accessibilityRole="button"
                accessibilityLabel={`Show ${r.label}`}
                accessibilityState={{ selected: active }}
                className={`min-h-[44px] justify-center rounded-full border px-3 active:opacity-70 ${
                  active ? "bg-brand-tint dark:bg-brand-tint-dark" : ""
                }`}
                style={{ borderColor: active ? c.brand : c.line }}
              >
                <Text
                  className={`text-label ${active ? "text-brand-ink dark:text-brand-ink-dark" : "text-ink-muted dark:text-ink-muted-dark"}`}
                >
                  {r.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {/* GPA chart */}
      <View className="mt-4 flex-row flex-wrap items-center justify-between gap-2">
        <Text accessibilityRole="header" className="text-caption font-semibold text-ink dark:text-ink-dark">
          GPA by term
        </Text>
        <View className="flex-row items-center gap-3">
          <Legend color={semesterLine} label="Semester GPA" dashed />
          <Legend color={orange} label="Cumulative" />
        </View>
      </View>
      <View className="mt-2" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? (
          <View>
            <Svg width={width} height={CHART_H}>
              {ticks.map((t) => (
                <Line
                  key={t}
                  x1={0}
                  x2={width}
                  y1={yAt(t)}
                  y2={yAt(t)}
                  stroke={c.line}
                  strokeWidth={1}
                  strokeDasharray="3 4"
                />
              ))}
              {ticks.map((t) => (
                <SvgText key={`l${t}`} x={2} y={yAt(t) - 4} fontSize={12} fill={c.inkFaint}>
                  {t}
                </SvgText>
              ))}
              {focus ? (
                <Line
                  x1={xAt(points.indexOf(focus))}
                  x2={xAt(points.indexOf(focus))}
                  y1={PAD_TOP - 6}
                  y2={CHART_H - PAD_BOTTOM}
                  stroke={c.inkFaint}
                  strokeWidth={1}
                />
              ) : null}
              <Polyline points={line((p) => p.cumulative)} fill="none" stroke={orange} strokeWidth={2.5} />
              <Polyline
                points={line((p) => p.gpa)}
                fill="none"
                stroke={semesterLine}
                strokeWidth={2.5}
                strokeDasharray="6 4"
              />
              {points.map((p, i) =>
                p.cumulative != null ? (
                  <Circle key={`c${p.code}`} cx={xAt(i)} cy={yAt(p.cumulative)} r={3.5} fill={orange} />
                ) : null,
              )}
              {points.map((p, i) =>
                p.gpa != null ? (
                  <Circle
                    key={`g${p.code}`}
                    cx={xAt(i)}
                    cy={yAt(p.gpa)}
                    r={p.code === selected ? 6 : 4}
                    fill={semesterLine}
                    stroke={c.surface}
                    strokeWidth={1.5}
                  />
                ) : null,
              )}
            </Svg>
            {/* Tap targets: one column per term. */}
            <View className="absolute inset-0 flex-row">
              {points.map((p, i) => {
                const left = points.length > 1 ? xAt(i) - step / 2 : 0;
                const w = points.length > 1 ? step : width;
                return (
                  <Pressable
                    key={p.code}
                    onPress={() => setSelected((cur) => (cur === p.code ? null : p.code))}
                    accessibilityRole="button"
                    accessibilityLabel={`${p.name} details`}
                    style={{ position: "absolute", left, width: w, top: 0, bottom: 0 }}
                  />
                );
              })}
            </View>
          </View>
        ) : null}
        <AxisLabels points={points} xAt={xAt} width={width} selected={selected} />
      </View>

      {focus ? (
        <View className="mt-2 rounded-sm bg-raised px-3.5 py-2.5 dark:bg-raised-dark">
          <Text className="text-caption font-semibold text-ink dark:text-ink-dark">{focus.name}</Text>
          <Text className="mt-0.5 text-label text-ink dark:text-ink-dark">
            Semester GPA {focus.gpa != null ? focus.gpa.toFixed(2) : "not graded yet"} · Cumulative{" "}
            {focus.cumulative != null ? focus.cumulative.toFixed(2) : "—"} · Credits earned {focus.earned} /{" "}
            {focus.enrolled}
            {standingLabel(focus.standing) ? ` · ${standingLabel(focus.standing)}` : ""}
          </Text>
        </View>
      ) : null}

      {/* Credits chart */}
      <View className="mt-4 flex-row flex-wrap items-center justify-between gap-2">
        <Text accessibilityRole="header" className="text-caption font-semibold text-ink dark:text-ink-dark">
          Credits by term
        </Text>
        <View className="flex-row items-center gap-3">
          <Legend color={orange} label="Earned" />
          <Legend color={c.line} label="Enrolled" />
        </View>
      </View>
      {width > 0 ? (
        <Svg width={width} height={BAR_H} style={{ marginTop: 8 }}>
          {points.map((p, i) => {
            const bw = Math.min(18, Math.max(8, (points.length > 1 ? step : width) * 0.4));
            const x = xAt(i) - bw / 2;
            const hEnrolled = (p.enrolled / maxCredits) * (BAR_H - 4);
            const hEarned = (p.earned / maxCredits) * (BAR_H - 4);
            return (
              <G key={p.code}>
                <Rect x={x} y={BAR_H - hEnrolled} width={bw} height={hEnrolled} rx={3} fill={c.line} />
                <Rect x={x} y={BAR_H - hEarned} width={bw} height={hEarned} rx={3} fill={orange} />
              </G>
            );
          })}
        </Svg>
      ) : null}
      <AxisLabels points={points} xAt={xAt} width={width} selected={selected} />
    </Card>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <View className="px-5 pt-4">
      <View className="rounded-md border border-line bg-surface p-4 dark:border-line-dark dark:bg-surface-dark">
        {children}
      </View>
    </View>
  );
}

function Header({ subtitle }: { subtitle: string }) {
  return (
    <View className="flex-1 pr-2">
      <Text accessibilityRole="header" className="text-headline text-ink dark:text-ink-dark">
        Semester summary
      </Text>
      <Text className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark">{subtitle}</Text>
    </View>
  );
}

function Tile({ label, value, meta, metaColor }: { label: string; value: string; meta: string; metaColor?: string }) {
  return (
    <View className="min-w-[46%] flex-1 rounded-sm bg-raised px-3 py-2.5 dark:bg-raised-dark">
      <Text className="text-label text-ink dark:text-ink-dark" numberOfLines={1}>
        {label}
      </Text>
      <Text className="mt-0.5 text-headline tabular-nums text-ink dark:text-ink-dark">{value}</Text>
      <Text
        className="text-label text-ink dark:text-ink-dark"
        style={metaColor ? { color: metaColor } : undefined}
        numberOfLines={1}
      >
        {meta}
      </Text>
    </View>
  );
}

function Legend({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <View className="flex-row items-center gap-1">
      <View
        className="rounded-full"
        style={{
          backgroundColor: dashed ? "transparent" : color,
          borderColor: color,
          borderWidth: dashed ? 1.5 : 0,
          width: dashed ? 10 : 8,
          height: dashed ? 3 : 8,
        }}
      />
      <Text className="text-label text-ink-muted dark:text-ink-muted-dark">{label}</Text>
    </View>
  );
}

function AxisLabels({
  points,
  xAt,
  width,
  selected,
}: {
  points: TrendPoint[];
  xAt: (i: number) => number;
  width: number;
  selected: string | null;
}) {
  if (width === 0) return null;
  // Skip labels when they would overlap.
  const every = Math.max(1, Math.ceil((points.length * 44) / width));
  return (
    <View style={{ height: 18, width }}>
      {points.map((p, i) =>
        i % every === 0 || i === points.length - 1 ? (
          <Text
            key={p.code}
            className="text-label tabular-nums text-ink-muted dark:text-ink-muted-dark"
            style={{
              position: "absolute",
              left: xAt(i) - 24,
              width: 48,
              textAlign: "center",
              fontWeight: p.code === selected ? "700" : "400",
            }}
            numberOfLines={1}
          >
            {p.label}
          </Text>
        ) : null,
      )}
    </View>
  );
}
