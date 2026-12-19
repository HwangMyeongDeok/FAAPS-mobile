/**
 * TermScores — one column per course of a term (0–10), like the web
 * CurriculumTermScores: passed = solid bar, failed = red outline, not graded
 * yet = dashed box ("Studying"). A dashed line marks the term GPA.
 */
import { useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/ui/Text";
import Svg, { G, Line, Rect, Text as SvgText } from "react-native-svg";

import { useThemeColors } from "@/theme/colors";
import type { TranscriptRow } from "@/types";
import { termCourseScores, weightedGpa } from "../format";

const H = 150;
const TOP = 14;
const BOTTOM = 30;
const LEFT = 18;

export function TermScores({ rows }: { rows: TranscriptRow[] }) {
  const c = useThemeColors();
  const orange = c.brandFill;
  const [width, setWidth] = useState(0);

  const scores = termCourseScores(rows);
  const gpa = weightedGpa(rows);
  const graded = scores.filter((s) => s.score != null);
  const highest = graded[0] ?? null;
  const lowest = graded.length >= 2 ? graded[graded.length - 1] : null;

  if (scores.length === 0) {
    return (
      <Text className="py-3 text-center text-[12px] text-ink-faint dark:text-ink-faint-dark">
        No courses in this term yet.
      </Text>
    );
  }

  const plotH = H - TOP - BOTTOM;
  const yAt = (v: number) => TOP + (1 - v / 10) * plotH;
  const slot = width > 0 ? (width - LEFT) / scores.length : 0;
  const bw = Math.min(26, slot * 0.6);
  const hasFailed = scores.some((s) => s.state === "FAILED");

  return (
    <View className="py-3">
      <Text accessibilityRole="header" className="text-label text-ink-muted dark:text-ink-muted-dark">
        Course scores
      </Text>
      <View className="mt-2 flex-row gap-2">
        <Figure label="Term GPA" value={gpa != null ? gpa.toFixed(2) : "—"} />
        {highest ? (
          <Figure label="Highest" value={(highest.score as number).toFixed(1)} meta={highest.code} />
        ) : null}
        {lowest ? (
          <Figure label="Lowest" value={(lowest.score as number).toFixed(1)} meta={lowest.code} />
        ) : null}
      </View>

      <View
        className="mt-3"
        accessible
        accessibilityLabel={`Bar chart of course scores this term. ${hasFailed ? "Outlined bars are courses not passed. " : ""}Dashed boxes are courses not graded yet.`}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        {width > 0 ? (
          <Svg width={width} height={H}>
            {[0, 2, 4, 6, 8, 10].map((t) => (
              <G key={t}>
                <Line x1={LEFT} x2={width} y1={yAt(t)} y2={yAt(t)} stroke={c.line} strokeWidth={1} />
                <SvgText x={0} y={yAt(t) + 4} fontSize={12} fill={c.inkFaint}>
                  {t}
                </SvgText>
              </G>
            ))}
            {scores.map((s, i) => {
              const cx = LEFT + slot * i + slot / 2;
              const x = cx - bw / 2;
              const label = (
                <G>
                  <SvgText x={cx} y={H - BOTTOM + 13} fontSize={12} fill={c.inkMuted} textAnchor="middle">
                    {s.code}
                  </SvgText>
                  <SvgText x={cx} y={H - BOTTOM + 26} fontSize={12} fill={c.inkFaint} textAnchor="middle">
                    {`${s.credits}cr`}
                  </SvgText>
                </G>
              );
              if (s.score == null) {
                return (
                  <G key={s.key}>
                    <Rect
                      x={x}
                      y={yAt(10)}
                      width={bw}
                      height={plotH}
                      rx={4}
                      fill="none"
                      stroke={c.inkFaint}
                      strokeDasharray="3 3"
                    />
                    <SvgText
                      x={cx}
                      y={yAt(5)}
                      fontSize={12}
                      fill={c.inkFaint}
                      textAnchor="middle"
                      rotation={-90}
                      origin={`${cx}, ${yAt(5)}`}
                    >
                      {s.state === "STUDYING" ? "Studying" : "Not taken"}
                    </SvgText>
                    {label}
                  </G>
                );
              }
              const failed = s.state === "FAILED";
              const h = Math.max(2, (s.score / 10) * plotH);
              return (
                <G key={s.key}>
                  <Rect
                    x={x}
                    y={TOP + plotH - h}
                    width={bw}
                    height={h}
                    rx={4}
                    fill={failed ? c.dangerTint : orange}
                    stroke={failed ? c.danger : "none"}
                    strokeWidth={failed ? 1.5 : 0}
                  />
                  <SvgText
                    x={cx}
                    y={TOP + plotH - h - 4}
                    fontSize={12}
                    fontWeight="bold"
                    fill={failed ? c.danger : c.ink}
                    textAnchor="middle"
                  >
                    {failed ? `${s.score.toFixed(1)} ✕` : s.score.toFixed(1)}
                  </SvgText>
                  {label}
                </G>
              );
            })}
            {gpa != null ? (
              <Line
                x1={LEFT}
                x2={width}
                y1={yAt(gpa)}
                y2={yAt(gpa)}
                stroke={c.ink}
                strokeWidth={1}
                strokeDasharray="5 4"
              />
            ) : null}
          </Svg>
        ) : null}
      </View>
      <View className="mt-1 flex-row flex-wrap gap-x-3 gap-y-1">
        {gpa != null ? (
          <Text className="text-label text-ink-faint dark:text-ink-faint-dark">
            Dashed line: term GPA
          </Text>
        ) : null}
        {hasFailed ? (
          <Text className="text-label text-danger dark:text-danger-dark">✕ outlined: not passed</Text>
        ) : null}
        <Text className="text-label text-ink-faint dark:text-ink-faint-dark">
          Dashed box: not graded yet
        </Text>
      </View>
    </View>
  );
}

function Figure({ label, value, meta }: { label: string; value: string; meta?: string }) {
  return (
    <View className="flex-1 rounded-sm bg-raised px-2.5 py-2 dark:bg-raised-dark">
      <Text className="text-label text-ink dark:text-ink-dark">{label}</Text>
      <Text className="mt-0.5 text-callout font-semibold tabular-nums text-ink dark:text-ink-dark" numberOfLines={1}>
        {value}
      </Text>
      {meta ? (
        <Text className="text-label text-ink dark:text-ink-dark" numberOfLines={1}>
          {meta}
        </Text>
      ) : null}
    </View>
  );
}
