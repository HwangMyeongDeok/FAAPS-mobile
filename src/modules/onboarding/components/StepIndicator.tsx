/**
 * StepIndicator — where the student is in the F3 wizard.
 *
 * A row of five pills: done steps show a check, the current one is filled
 * with the brand colour, the rest stay muted. It is deliberately compact
 * (numbers + short labels) because it sits above a keyboard-safe form.
 */
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ScrollView, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { useThemeColors } from "@/theme/colors";
import { WIZARD_STEPS, type StepKey } from "@/modules/onboarding/steps";

interface StepIndicatorProps {
  current: StepKey;
  /** Steps whose data is already saved on the server. */
  done: Set<StepKey>;
}

export function StepIndicator({ current, done }: StepIndicatorProps) {
  const c = useThemeColors();
  const index = WIZARD_STEPS.findIndex((step) => step.key === current);
  const percent = ((index + 1) / WIZARD_STEPS.length) * 100;

  return (
    <View className="border-b border-line bg-surface px-5 pb-3.5 dark:border-line-dark dark:bg-surface-dark">
      {/* Progress bar: the step count is also written out by the header. */}
      <View
        className="mb-3 h-1.5 overflow-hidden rounded-full bg-raised dark:bg-raised-dark"
        accessibilityRole="progressbar"
        accessibilityLabel={`Step ${index + 1} of ${WIZARD_STEPS.length}`}
        accessibilityValue={{ min: 0, max: WIZARD_STEPS.length, now: index + 1 }}
      >
        <View
          className="h-full rounded-full"
          style={{ width: `${percent}%`, backgroundColor: c.brand }}
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 6, paddingRight: 4 }}
        accessibilityRole="tablist"
        accessibilityLabel="Setup steps"
      >
        {WIZARD_STEPS.map((step, index) => {
          const isCurrent = step.key === current;
          const isDone = done.has(step.key);
          const bg = isCurrent ? c.brandFill : isDone ? c.brandTint : c.raised;
          const fg = isCurrent ? c.onBrandFill : isDone ? c.brandInk : c.inkMuted;
          return (
            <View
              key={step.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: isCurrent }}
              accessibilityLabel={`Step ${index + 1}: ${step.title}${isDone ? ", done" : ""}`}
              className="flex-row items-center gap-1.5 rounded-full px-3 py-1.5"
              style={{ backgroundColor: bg }}
            >
              {isDone && !isCurrent ? (
                <MaterialCommunityIcons name="check" size={13} color={fg} />
              ) : (
                <Text className="text-label tabular-nums" style={{ color: fg, fontWeight: "700" }}>
                  {index + 1}
                </Text>
              )}
              <Text className="text-label" style={{ color: fg, fontWeight: "700" }}>
                {step.short}
              </Text>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}
