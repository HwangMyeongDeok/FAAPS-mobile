/**
 * The Goals form: graduation term, career direction, target role and target
 * GPA, with the progress they are measured against, and the actions that turn
 * them into a roadmap (Generate / Improve with AI / Save only).
 *
 * Ported from faaps-fe `StudyJourneyGoalCards.tsx` + `StudyJourneyGoalActions.tsx`.
 * Web uses a native `<select>` and a range input; mobile uses a horizontal chip
 * strip for the terms and +/− steps plus presets for the GPA, because a phone
 * has no select and a slider is awkward to hit precisely.
 */
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/ui/Text";
import {
  Briefcase,
  FlaskConical,
  GraduationCap,
  Rocket,
  Sparkles,
  TriangleAlert,
  CheckCircle2,
} from "lucide-react-native";

import { AppButton } from "@/components/ui/AppButton";
import { useThemeColors } from "@/theme/colors";
import type { AiRoadmapOrientation } from "@/types/ai";
import type { GraduationTermOption, GpaFeasibility } from "../helpers/graduationTerms";
import { GPA_PRESETS, MAX_TARGET_GPA, MIN_TARGET_GPA, ORIENTATION_OPTIONS } from "../helpers/graduationTerms";

const ORIENTATION_ICONS: Record<AiRoadmapOrientation, typeof Briefcase> = {
  JOB: Briefcase,
  ACADEMIC: GraduationCap,
  RESEARCH: FlaskConical,
  ENTREPRENEURIAL: Rocket,
};

const FEASIBILITY_TONE: Record<GpaFeasibility["status"], { bg: string; fg: string }> = {
  DONE: { bg: "bg-emerald-50", fg: "#047857" },
  ON_TRACK: { bg: "bg-emerald-50", fg: "#047857" },
  AMBITIOUS: { bg: "bg-amber-50", fg: "#B45309" },
  UNREALISTIC: { bg: "bg-red-50", fg: "#B91C1C" },
  NO_DATA: { bg: "bg-slate-100", fg: "#6B7280" },
};

/** Credits per term above 18 get heavy; above 21 they break the usual registration limit. */
function paceOf(creditsPerTerm: number): { label: string; tone: "ok" | "heavy" | "overload" } {
  if (creditsPerTerm > 21) return { label: "Overload", tone: "overload" };
  if (creditsPerTerm > 18) return { label: "Heavy", tone: "heavy" };
  return { label: "Comfortable", tone: "ok" };
}

interface GoalsSheetProps {
  open: boolean;
  onClose: () => void;
  termOptions: GraduationTermOption[];
  activeTermCode: string;
  onSelectTerm: (code: string) => void;
  orientation: AiRoadmapOrientation;
  onSelectOrientation: (value: AiRoadmapOrientation) => void;
  targetJobRole: string;
  roleOptions: string[];
  onChangeRole: (value: string) => void;
  targetGpa: number;
  onChangeGpa: (value: number) => void;
  gpaInRange: boolean;
  feasibility: GpaFeasibility;
  currentGpa: number | null;
  passedCredits: number;
  totalCredits: number;
  remainingCredits: number;
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  isGeneratingSystem: boolean;
  isGeneratingAi: boolean;
  onSave: () => void;
  onGenerateSystem: () => void;
  onGenerateAi: () => void;
}

export function GoalsSheet(props: GoalsSheetProps) {
  const c = useThemeColors();
  const {
    open,
    onClose,
    termOptions,
    activeTermCode,
    onSelectTerm,
    orientation,
    onSelectOrientation,
    targetJobRole,
    roleOptions,
    onChangeRole,
    targetGpa,
    onChangeGpa,
    gpaInRange,
    feasibility,
    currentGpa,
    passedCredits,
    totalCredits,
    remainingCredits,
    hasUnsavedChanges,
    isSaving,
    isGeneratingSystem,
    isGeneratingAi,
    onSave,
    onGenerateSystem,
    onGenerateAi,
  } = props;

  const activeTerm = termOptions.find((t) => t.code === activeTermCode) ?? null;
  const termsLeft = Math.max(1, activeTerm?.termsFromNow ?? 1);
  const creditsPerTerm = remainingCredits > 0 ? Math.ceil(remainingCredits / termsLeft) : 0;
  const pace = paceOf(creditsPerTerm);
  const progressPct = totalCredits > 0 ? Math.min(100, Math.round((passedCredits / totalCredits) * 100)) : 0;
  const busy = isSaving || isGeneratingSystem || isGeneratingAi;
  const tone = FEASIBILITY_TONE[feasibility.status];

  const step = (delta: number) => {
    const next = Math.round((targetGpa + delta) * 10) / 10;
    onChangeGpa(Math.max(MIN_TARGET_GPA, Math.min(MAX_TARGET_GPA, next)));
  };

  return (
    <Modal visible={open} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" }}
      >
        <View
          className="max-h-[92%] rounded-t-3xl border-t border-line bg-surface dark:border-line-dark dark:bg-surface-dark"
          style={{ height: "92%" }}
        >
          <View className="flex-row items-center justify-between border-b border-line px-5 pb-3 pt-3 dark:border-line-dark">
            <View>
              <Text className="text-[17px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
                Study Journey goals
              </Text>
              <Text className="mt-0.5 text-[11px] text-ink-muted dark:text-ink-muted-dark">
                They drive the roadmap the AI builds for you
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close goals"
              className="h-9 w-9 items-center justify-center rounded-full bg-raised active:opacity-70 dark:bg-raised-dark"
            >
              <Text className="text-[16px] text-ink dark:text-ink-dark">×</Text>
            </Pressable>
          </View>

          <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
            {/* Where the student stands. */}
            <View className="border-b border-line px-5 py-3 dark:border-line-dark">
              <View className="flex-row items-baseline justify-between">
                <Text className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-faint dark:text-ink-faint-dark">
                  Your progress
                </Text>
                <Text className="text-[12px] tabular-nums text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
                  {passedCredits}
                  <Text className="text-ink-faint dark:text-ink-faint-dark" style={{ fontWeight: "400" }}>
                    /{totalCredits} cr · {progressPct}%
                  </Text>
                </Text>
              </View>
              <View className="mt-2 h-2 overflow-hidden rounded-full" style={{ backgroundColor: c.line }}>
                <View className="h-full rounded-full" style={{ width: `${progressPct}%`, backgroundColor: c.brand }} />
              </View>
            </View>

            {/* 1 · Graduation term */}
            <Section step={1} title="Graduate in" value={activeTermCode || undefined}>
              {termOptions.length === 0 ? (
                <Text className="text-[12px] text-ink-muted dark:text-ink-muted-dark">
                  Import your transcript and curriculum to get graduation term suggestions.
                </Text>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {termOptions.map((opt) => {
                    const active = opt.code === activeTermCode;
                    return (
                      <Pressable
                        key={opt.code}
                        onPress={() => onSelectTerm(opt.code)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`${opt.label}${opt.recommended ? ", best fit" : ""}`}
                        className="rounded-xl border px-3 py-2"
                        style={{
                          borderColor: active ? c.brand : c.line,
                          backgroundColor: active ? c.brandTint : c.surface,
                        }}
                      >
                        <Text
                          className="text-[12px] tabular-nums"
                          style={{ color: active ? c.brandInk : c.ink, fontWeight: "700" }}
                        >
                          {opt.code}
                        </Text>
                        <Text className="text-[9px]" style={{ color: active ? c.brandInk : c.inkMuted }}>
                          {opt.recommended ? "best fit" : opt.isDeadline ? "last allowed" : opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
              <View className="mt-2 flex-row items-center justify-between gap-2">
                <Text className="flex-1 text-[11px] text-ink-muted dark:text-ink-muted-dark">
                  {termsLeft} {termsLeft === 1 ? "term" : "terms"} · ~{creditsPerTerm} cr/term
                </Text>
                <View
                  className="rounded-full px-2 py-0.5"
                  style={{
                    backgroundColor:
                      pace.tone === "overload" ? "#FEF2F2" : pace.tone === "heavy" ? "#FEF3E2" : "#ECFDF5",
                  }}
                >
                  <Text
                    className="text-[10px]"
                    style={{
                      fontWeight: "700",
                      color: pace.tone === "overload" ? "#B91C1C" : pace.tone === "heavy" ? "#B45309" : "#047857",
                    }}
                  >
                    {pace.label}
                  </Text>
                </View>
              </View>
            </Section>

            {/* 2 · Career direction */}
            <Section step={2} title="Career direction">
              <View className="flex-row flex-wrap gap-1.5">
                {ORIENTATION_OPTIONS.map((opt) => {
                  const Icon = ORIENTATION_ICONS[opt.value];
                  const active = orientation === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() => onSelectOrientation(opt.value)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={opt.label}
                      className="min-w-[47%] flex-1 flex-row items-center gap-1.5 rounded-xl border px-2.5 py-2"
                      style={{
                        borderColor: active ? c.brand : c.line,
                        backgroundColor: active ? c.brandTint : c.surface,
                      }}
                    >
                      <Icon size={14} color={active ? c.brand : c.inkFaint} />
                      <Text
                        className="flex-1 text-[11px]"
                        style={{ color: active ? c.brandInk : c.ink, fontWeight: "600" }}
                        numberOfLines={1}
                      >
                        {opt.short}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text className="mt-3 text-[11px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "600" }}>
                Target job role
              </Text>
              <TextInput
                value={targetJobRole}
                onChangeText={onChangeRole}
                placeholder="Type or pick a role, e.g. Backend Engineer"
                placeholderTextColor={c.inkFaint}
                accessibilityLabel="Target job role"
                className="mt-1 rounded-xl border border-line bg-surface px-3 py-2.5 text-[13px] text-ink dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark"
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 6 }}>
                {roleOptions.slice(0, 10).map((role) => (
                  <Pressable
                    key={role}
                    onPress={() => onChangeRole(role)}
                    accessibilityRole="button"
                    accessibilityLabel={`Use ${role}`}
                    className="rounded-full border border-line px-2.5 py-1 active:opacity-70 dark:border-line-dark"
                  >
                    <Text className="text-[10px] text-ink-muted dark:text-ink-muted-dark">{role}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </Section>

            {/* 3 · Target GPA */}
            <Section
              step={3}
              title="Target GPA"
              value={`${currentGpa != null ? `${currentGpa.toFixed(2)} → ` : ""}${targetGpa.toFixed(1)}`}
            >
              <View className="flex-row items-center gap-2">
                <Pressable
                  onPress={() => step(-0.1)}
                  accessibilityRole="button"
                  accessibilityLabel="Lower target GPA"
                  className="h-10 w-10 items-center justify-center rounded-xl border border-line active:opacity-70 dark:border-line-dark"
                >
                  <Text className="text-[18px] text-ink dark:text-ink-dark">−</Text>
                </Pressable>
                <View className="flex-1 items-center">
                  <Text
                    className="text-[24px] tabular-nums text-ink dark:text-ink-dark"
                    style={{ fontWeight: "700" }}
                  >
                    {targetGpa.toFixed(1)}
                  </Text>
                  <Text className="text-[10px] text-ink-faint dark:text-ink-faint-dark">
                    {MIN_TARGET_GPA.toFixed(1)} – {MAX_TARGET_GPA.toFixed(1)}
                  </Text>
                </View>
                <Pressable
                  onPress={() => step(0.1)}
                  accessibilityRole="button"
                  accessibilityLabel="Raise target GPA"
                  className="h-10 w-10 items-center justify-center rounded-xl border border-line active:opacity-70 dark:border-line-dark"
                >
                  <Text className="text-[18px] text-ink dark:text-ink-dark">+</Text>
                </Pressable>
              </View>

              <View className="mt-2.5 flex-row gap-1.5">
                {GPA_PRESETS.map((preset) => {
                  const active = Math.abs(targetGpa - preset.value) < 0.05;
                  return (
                    <Pressable
                      key={preset.label}
                      onPress={() => onChangeGpa(preset.value)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`Target GPA ${preset.label}`}
                      className="flex-1 items-center rounded-xl border px-2 py-1.5"
                      style={{
                        borderColor: active ? c.brand : c.line,
                        backgroundColor: active ? c.brandTint : c.surface,
                      }}
                    >
                      <Text
                        className="text-[12px] tabular-nums"
                        style={{ color: active ? c.brandInk : c.ink, fontWeight: "700" }}
                      >
                        ≥ {preset.label}
                      </Text>
                      <Text className="text-[9px] text-ink-faint dark:text-ink-faint-dark">{preset.rank}</Text>
                    </Pressable>
                  );
                })}
              </View>

              {!gpaInRange ? (
                <View className="mt-2.5 flex-row items-start gap-1.5 rounded-xl bg-red-50 px-2.5 py-2">
                  <TriangleAlert size={13} color="#B91C1C" style={{ marginTop: 1 }} />
                  <Text className="flex-1 text-[11px] leading-4" style={{ color: "#B91C1C", fontWeight: "600" }}>
                    Target GPA must be between {MIN_TARGET_GPA.toFixed(1)} and {MAX_TARGET_GPA.toFixed(1)}.
                  </Text>
                </View>
              ) : (
                <View className={`mt-2.5 flex-row items-start gap-1.5 rounded-xl px-2.5 py-2 ${tone.bg}`}>
                  {feasibility.status === "UNREALISTIC" ? (
                    <TriangleAlert size={13} color={tone.fg} style={{ marginTop: 1 }} />
                  ) : (
                    <CheckCircle2 size={13} color={tone.fg} style={{ marginTop: 1 }} />
                  )}
                  <Text className="flex-1 text-[11px] leading-4" style={{ color: tone.fg, fontWeight: "600" }}>
                    {feasibility.message}
                  </Text>
                </View>
              )}
            </Section>
          </ScrollView>

          {/* Footer actions. */}
          <View className="gap-2 border-t border-line px-5 pb-6 pt-3 dark:border-line-dark">
            <View className="flex-row gap-2">
              <View className="flex-1">
                <AppButton
                  label={isGeneratingSystem ? "Generating…" : "Generate roadmap"}
                  onPress={onGenerateSystem}
                  disabled={busy || !gpaInRange}
                  loading={isGeneratingSystem}
                />
              </View>
              <View className="flex-1">
                <AppButton
                  label={isGeneratingAi ? "Improving…" : "Improve with AI"}
                  variant="accentOutline"
                  onPress={onGenerateAi}
                  disabled={busy || !gpaInRange}
                  loading={isGeneratingAi}
                  icon={<Sparkles size={14} color={c.brand} />}
                />
              </View>
            </View>
            {isGeneratingAi ? (
              <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark">
                AI is arranging your terms and writing a study guide for each course. This takes 1–3 minutes.
              </Text>
            ) : null}
            <View className="flex-row items-center justify-between">
              <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark">
                {hasUnsavedChanges ? "Unsaved changes" : "Goals saved"}
              </Text>
              <Pressable
                onPress={onSave}
                disabled={busy || !hasUnsavedChanges || !gpaInRange}
                accessibilityRole="button"
                accessibilityLabel="Save goals only"
                className="active:opacity-60"
                style={{ opacity: busy || !hasUnsavedChanges || !gpaInRange ? 0.45 : 1 }}
              >
                <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "600" }}>
                  {isSaving ? "Saving goals…" : "Save goals only"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Section({
  step,
  title,
  value,
  children,
}: {
  step: number;
  title: string;
  value?: string;
  children: React.ReactNode;
}) {
  return (
    <View className="border-b border-line px-5 py-3.5 dark:border-line-dark">
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-2">
          <View className="h-5 w-5 items-center justify-center rounded bg-ink dark:bg-ink-dark">
            <Text className="text-[10px]" style={{ color: "#FAFAFA", fontWeight: "700" }}>
              {step}
            </Text>
          </View>
          <Text className="text-[13px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
            {title}
          </Text>
        </View>
        {value ? (
          <Text className="text-[12px]" style={{ color: "#B45309", fontWeight: "700" }} numberOfLines={1}>
            {value}
          </Text>
        ) : null}
      </View>
      <View className="mt-2.5">{children}</View>
    </View>
  );
}
