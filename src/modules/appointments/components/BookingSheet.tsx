/**
 * Inner content of the booking sheet: summary, meeting format, reason, CTA.
 *
 * Ported from web `ConsultationModePicker` + `BookingAgendaField` +
 * `BookingSummaryHeader`. The backend requires `consultationMode`
 * (`@NotBlank`) and `preferredLocation` when it is OFFLINE, so both are
 * enforced here before the request leaves the device.
 */
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import type { AvailableSlot, ConsultationMode } from "@/types";
import { useThemeColors } from "@/theme/colors";
import { QUICK_REASONS, longDate, dateOf, wallClockTime } from "../format";

export const MAX_REASON = 500;

const MODES: { id: ConsultationMode; title: string; subtitle: string; icon: string }[] = [
  { id: "CHAT", title: "Chat", subtitle: "Text-based", icon: "chat-outline" },
  { id: "MEET", title: "Google Meet", subtitle: "Video call", icon: "video-outline" },
  { id: "OFFLINE", title: "In person", subtitle: "On campus", icon: "map-marker-outline" },
];

interface BookingSheetContentProps {
  advisorName: string;
  /** First selected slot. */
  startSlot: AvailableSlot;
  /** Last selected slot (its endTime closes the session). */
  endSlot: AvailableSlot;
  slotCount: number;
  reason: string;
  reasonMissing: boolean;
  consultationMode: ConsultationMode;
  preferredLocation: string;
  locationMissing: boolean;
  pending: boolean;
  errorMessage: string | null;
  onReasonChange: (v: string) => void;
  onReasonBlur: () => void;
  onQuickPick: (q: string) => void;
  onModeChange: (mode: ConsultationMode) => void;
  onLocationChange: (v: string) => void;
  onConfirm: () => void;
  onPickAnother: () => void;
}

export function BookingSheetContent({
  advisorName,
  startSlot,
  endSlot,
  slotCount,
  reason,
  reasonMissing,
  consultationMode,
  preferredLocation,
  locationMissing,
  pending,
  errorMessage,
  onReasonChange,
  onReasonBlur,
  onQuickPick,
  onModeChange,
  onLocationChange,
  onConfirm,
  onPickAnother,
}: BookingSheetContentProps) {
  const c = useThemeColors();
  const canConfirm =
    !pending &&
    reason.trim().length > 0 &&
    (consultationMode !== "OFFLINE" || preferredLocation.trim().length > 0);

  return (
    <View>
      <View className="flex-row items-center gap-3">
        <View
          className="h-12 w-12 items-center justify-center rounded-2xl"
          style={{ backgroundColor: c.brand }}
        >
          <MaterialCommunityIcons name="calendar-clock" size={22} color={c.onBrand} />
        </View>
        <View className="flex-1">
          <Text className="text-lg font-bold text-ink dark:text-ink-dark">
            Confirm the booking
          </Text>
          <Text className="mt-0.5 text-xs text-ink-muted dark:text-ink-muted-dark">
            {longDate(dateOf(startSlot.startTime))} · {wallClockTime(startSlot.startTime)}–
            {wallClockTime(endSlot.endTime)} · {slotCount * 30} min
          </Text>
        </View>
      </View>

      <View
        className="mt-4 flex-row items-center gap-3 rounded-2xl p-3"
        style={{ backgroundColor: c.brandTint }}
      >
        <View
          className="h-10 w-10 items-center justify-center rounded-full"
          style={{ backgroundColor: c.surface }}
        >
          <MaterialCommunityIcons name="account-tie-outline" size={20} color={c.brandInk} />
        </View>
        <View className="flex-1">
          <Text className="text-sm font-bold text-ink dark:text-ink-dark" numberOfLines={1}>
            {advisorName}
          </Text>
          <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark">
            {slotCount} slot{slotCount === 1 ? "" : "s"} · {slotCount * 30} minutes
          </Text>
        </View>
      </View>

      {/* Meeting format */}
      <Text className="mb-2 mt-4 text-sm font-bold text-ink dark:text-ink-dark">
        Meeting format
      </Text>
      <View className="flex-row gap-2">
        {MODES.map(({ id, title, subtitle, icon }) => {
          const active = consultationMode === id;
          return (
            <Pressable
              key={id}
              onPress={() => onModeChange(id)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${title}: ${subtitle}`}
              className="flex-1 items-center rounded-xl px-2 py-2.5 active:opacity-80"
              style={{
                backgroundColor: active ? c.brandTint : c.surface,
                borderWidth: active ? 1.5 : 1,
                borderColor: active ? c.brand : c.line,
              }}
            >
              <MaterialCommunityIcons
                name={icon as never}
                size={18}
                color={active ? c.brand : c.inkMuted}
              />
              <Text
                className="mt-1 text-[12px] font-bold"
                style={{ color: active ? c.brandInk : c.ink }}
                numberOfLines={1}
              >
                {title}
              </Text>
              <Text
                className="text-[10px]"
                style={{ color: active ? c.brandInk : c.inkMuted }}
                numberOfLines={1}
              >
                {subtitle}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {consultationMode === "OFFLINE" ? (
        <View className="mt-3">
          <Text className="mb-1.5 text-[13px] font-semibold text-ink dark:text-ink-dark">
            Preferred location <Text style={{ color: c.danger }}>*</Text>
          </Text>
          <TextInput
            value={preferredLocation}
            onChangeText={onLocationChange}
            maxLength={255}
            placeholder="Building, room, or campus location"
            placeholderTextColor={c.inkFaint}
            className="rounded-xl border px-4 py-3 text-sm text-ink dark:text-ink-dark"
            style={{
              borderColor: locationMissing ? c.danger : c.line,
              backgroundColor: c.ground,
            }}
          />
          {locationMissing ? (
            <Text className="mt-1 text-[12px]" style={{ color: c.danger }}>
              Tell your advisor where to meet you.
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* Reason */}
      <Text className="mb-1.5 mt-4 text-sm font-bold text-ink dark:text-ink-dark">
        Reason for the session <Text style={{ color: c.brand }}>*</Text>
      </Text>
      <View className="mb-2 flex-row flex-wrap gap-2">
        {QUICK_REASONS.map((q) => (
          <Pressable
            key={q}
            onPress={() => onQuickPick(q)}
            className="rounded-full border px-3 py-2 active:opacity-70"
            style={{ borderColor: c.line, backgroundColor: c.surface }}
          >
            <Text className="text-xs font-semibold text-ink-muted dark:text-ink-muted-dark">
              {q}
            </Text>
          </Pressable>
        ))}
      </View>
      <TextInput
        value={reason}
        onChangeText={onReasonChange}
        onBlur={onReasonBlur}
        maxLength={MAX_REASON}
        placeholder="e.g. I want advice on which courses to take next semester given my current GPA…"
        placeholderTextColor={c.inkFaint}
        multiline
        numberOfLines={4}
        textAlignVertical="top"
        className="min-h-[110px] rounded-2xl border px-4 py-3 text-sm leading-5 text-ink dark:text-ink-dark"
        style={{
          borderColor: reasonMissing ? c.danger : c.line,
          backgroundColor: c.ground,
        }}
      />
      {reasonMissing ? (
        <Text className="mt-1.5 text-xs font-semibold" style={{ color: c.danger }}>
          Describe the reason so your advisor can prepare.
        </Text>
      ) : (
        <Text className="mt-1.5 text-[11px] text-ink-faint dark:text-ink-faint-dark">
          {reason.trim().length}/{MAX_REASON} characters · the more specific, the better your
          advisor can prepare
        </Text>
      )}

      {errorMessage ? (
        <View
          className="mt-3 rounded-2xl px-4 py-3"
          style={{ backgroundColor: c.dangerTint, borderWidth: 1, borderColor: c.danger }}
        >
          <Text className="text-[12px] leading-4" style={{ color: c.danger }}>
            {errorMessage}
          </Text>
        </View>
      ) : null}

      <Pressable
        onPress={onConfirm}
        disabled={!canConfirm}
        accessibilityRole="button"
        accessibilityLabel="Confirm the booking"
        accessibilityState={{ disabled: !canConfirm, busy: pending }}
        className="mt-4 flex-row items-center justify-center gap-2 rounded-2xl py-4 active:opacity-85"
        style={{ backgroundColor: c.brand, opacity: canConfirm ? 1 : 0.5 }}
      >
        {pending ? (
          <ActivityIndicator color={c.onBrand} />
        ) : (
          <>
            <MaterialCommunityIcons name="check-circle-outline" size={19} color={c.onBrand} />
            <Text className="text-[15px] font-bold" style={{ color: c.onBrand }}>
              Confirm booking
            </Text>
          </>
        )}
      </Pressable>
      <Pressable
        onPress={onPickAnother}
        disabled={pending}
        className="mt-1 items-center py-3 active:opacity-70"
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Pick another slot"
      >
        <Text className="text-sm font-semibold text-ink-muted dark:text-ink-muted-dark">
          Pick another slot
        </Text>
      </Pressable>
    </View>
  );
}
