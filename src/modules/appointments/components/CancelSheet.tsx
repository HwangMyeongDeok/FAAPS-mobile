import { ActivityIndicator, Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/ui/Text";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import type { BookedAppointment } from "@/types";
import { useThemeColors } from "@/theme/colors";
import { CANCEL_REASONS, dateOf, longDate, timeOf } from "../format";

interface CancelSheetContentProps {
  cancelTarget: BookedAppointment;
  cancelReason: string;
  cancelCustom: string;
  pending: boolean;
  onPickReason: (r: string) => void;
  onCustomChange: (v: string) => void;
  onKeep: () => void;
  onConfirm: () => void;
}

/** Inner content of the cancel sheet — reason radio list + confirm. */
export function CancelSheetContent({
  cancelTarget,
  cancelReason,
  cancelCustom,
  pending,
  onPickReason,
  onCustomChange,
  onKeep,
  onConfirm,
}: CancelSheetContentProps) {
  const canConfirm = Boolean(cancelReason || cancelCustom.trim()) && !pending;
  const c = useThemeColors();

  return (
    <View>
      <View className="flex-row items-center gap-3">
        <View
          className="h-12 w-12 items-center justify-center rounded-2xl"
          style={{ backgroundColor: c.dangerTint, borderWidth: 1, borderColor: c.danger }}
        >
          <MaterialCommunityIcons name="calendar-remove-outline" size={22} color={c.danger} />
        </View>
        <View className="flex-1">
          <Text className="text-lg font-bold text-ink dark:text-ink-dark">
            Cancel this session?
          </Text>
          <Text className="mt-0.5 text-xs text-ink-muted dark:text-ink-muted-dark">
            {longDate(dateOf(cancelTarget.startTime))} · {timeOf(cancelTarget.startTime)}–
            {timeOf(cancelTarget.endTime)}
          </Text>
        </View>
      </View>

      <Text className="mb-2 mt-4 text-sm font-bold text-ink dark:text-ink-dark">
        Tell your advisor why{" "}
        <Text style={{ color: c.danger }}>*</Text>
      </Text>
      <View className="gap-2">
        {CANCEL_REASONS.map((r) => {
          const active = cancelReason === r && !cancelCustom.trim();
          return (
            <Pressable
              key={r}
              onPress={() => onPickReason(r)}
              className="flex-row items-center gap-3 rounded-2xl border px-4 py-3.5 active:opacity-70"
              style={{
                borderColor: active ? c.danger : c.line,
                backgroundColor: active ? c.dangerTint : c.surface,
              }}
            >
              <View
                className="h-5 w-5 items-center justify-center rounded-full border-2"
                style={{ borderColor: active ? c.danger : c.inkFaint }}
              >
                {active ? (
                  <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.danger }} />
                ) : null}
              </View>
              <Text
                className="flex-1 text-sm"
                style={{
                  color: active ? c.danger : c.ink,
                  fontWeight: active ? "700" : "500",
                }}
              >
                {r}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <TextInput
        value={cancelCustom}
        onChangeText={onCustomChange}
        placeholder="Or write another reason…"
        placeholderTextColor={c.inkMuted}
        className="mt-2 rounded-2xl border px-4 py-3 text-sm text-ink dark:text-ink-dark"
        style={{ borderColor: c.line, backgroundColor: c.ground }}
      />

      <View className="mt-4 flex-row gap-2.5">
        <Pressable
          onPress={onKeep}
          className="flex-1 items-center justify-center rounded-2xl border py-4 active:opacity-70"
          style={{ borderColor: c.line }}
        >
          <Text className="text-[15px] font-bold text-ink-muted dark:text-ink-muted-dark">
            Keep it
          </Text>
        </Pressable>
        <Pressable
          onPress={onConfirm}
          disabled={!canConfirm}
          className="flex-[1.4] items-center justify-center rounded-2xl py-4 active:opacity-85"
          style={{ backgroundColor: "#DC2626", opacity: canConfirm ? 1 : 0.45 }}
        >
          {pending ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text className="text-[15px] font-bold text-white">Confirm cancel</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}
