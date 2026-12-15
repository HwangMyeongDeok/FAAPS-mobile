/**
 * CurriculumSelect — a lightweight dropdown for the register form.
 *
 * The register screen needs to pick one curriculum out of the list the
 * backend returns. React Native has no native `<select>`, so this is a
 * pressable that opens a bottom sheet with the options.
 *
 * DESIGN:
 * - Nền #FAFAFA, text #1A1A1A / #6B7280, accent cam FPT #F37021.
 * - Field bo góc 12px, option card bo góc 16px, shadow nhẹ.
 * - Icon lucide-react-native. Không gradient.
 */
import { useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { Check, ChevronDown } from "lucide-react-native";

import type { CurriculumChoice } from "@/lib/api/registration";

import { useThemeColors, BRAND } from "@/theme/colors";
const FPT_ORANGE = BRAND;
const MUTED = "#6B7280";

interface CurriculumSelectProps {
  curriculums: CurriculumChoice[];
  value: string | null;
  onChange: (id: string) => void;
  loading?: boolean;
  error?: string;
  disabled?: boolean;
}

export function CurriculumSelect({
  curriculums,
  value,
  onChange,
  loading = false,
  error,
  disabled = false,
}: CurriculumSelectProps) {
  const theme = useThemeColors();
  const [open, setOpen] = useState(false);

  const selected = curriculums.find((c) => c.id === value) ?? null;

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={disabled || loading}
        accessibilityRole="button"
        accessibilityLabel="Select a curriculum"
        className="flex-row items-center justify-between active:opacity-80"
        style={{
          minHeight: 48,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: error ? "#EF4444" : theme.line,
          backgroundColor: theme.surface,
          paddingHorizontal: 14,
        }}
      >
        <Text
          className="flex-1 text-[14px]"
          numberOfLines={1}
          style={{ color: selected ? theme.ink : MUTED }}
        >
          {loading
            ? "Loading curricula…"
            : (selected?.name ?? "Select a curriculum")}
        </Text>
        {loading ? (
          <ActivityIndicator size="small" color={MUTED} />
        ) : (
          <ChevronDown size={18} color={MUTED} />
        )}
      </Pressable>

      {error ? (
        <Text className="mt-1 text-[12px]" style={{ color: "#EF4444" }}>
          {error}
        </Text>
      ) : null}

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
        statusBarTranslucent
      >
        <View className="flex-1 justify-end">
          <Pressable
            onPress={() => setOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="Close"
            className="absolute inset-0"
            style={{ backgroundColor: "rgba(0,0,0,0.4)" }}
          />
          <View
            className="max-h-[70%] rounded-t-3xl px-5 pb-8 pt-4 bg-ground dark:bg-ground-dark"
          >
            <View className="mb-3 items-center">
              <View className="h-1 w-10 rounded-full" style={{ backgroundColor: theme.line }} />
            </View>
            <Text className="text-[17px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
              Curriculum
            </Text>
            <Text className="mt-1 text-[13px] text-ink-muted dark:text-ink-muted-dark">
              Choose the curriculum you{"\u2019"}re enrolled in.
            </Text>

            <ScrollView className="mt-4" showsVerticalScrollIndicator={false}>
              {curriculums.length === 0 ? (
                <Text
                  className="py-6 text-center text-[13px] text-ink-muted dark:text-ink-muted-dark"
                >
                  No curricula available.
                </Text>
              ) : (
                curriculums.map((c) => {
                  const active = c.id === value;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => {
                        onChange(c.id);
                        setOpen(false);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Select ${c.name}`}
                      className="mb-2 flex-row items-center gap-3 px-4 py-3.5 active:opacity-80"
                      style={{
                        borderRadius: 16,
                        backgroundColor: theme.surface,
                        borderWidth: active ? 1.5 : 0,
                        borderColor: active ? FPT_ORANGE : "transparent",
                        shadowColor: "#000",
                        shadowOffset: { width: 0, height: 1 },
                        shadowOpacity: 0.05,
                        shadowRadius: 3,
                        elevation: 1,
                      }}
                    >
                      <View className="flex-1">
                        <Text
                          className="text-[15px] leading-5 text-ink dark:text-ink-dark"
                          style={{ fontWeight: "600" }}
                        >
                          {c.name}
                        </Text>
                        <Text className="mt-0.5 text-[12px] text-ink-muted dark:text-ink-muted-dark">
                          {c.version}
                          {c.majorName ? ` · ${c.majorName}` : ""}
                        </Text>
                      </View>
                      {active ? (
                        <View
                          className="h-7 w-7 items-center justify-center rounded-full"
                          style={{ backgroundColor: FPT_ORANGE }}
                        >
                          <Check size={15} color="#FFFFFF" />
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}
