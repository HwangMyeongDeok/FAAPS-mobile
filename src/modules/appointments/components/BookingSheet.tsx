/**
 * Inner content of the booking sheet: summary, meeting format, reason, CTA.
 *
 * Ported from web `ConsultationModePicker` + `BookingAgendaField` +
 * `BookingSummaryHeader`. The backend requires `consultationMode`
 * (`@NotBlank`) and `preferredLocation` when it is OFFLINE, so both are
 * enforced here before the request leaves the device.
 */
import { Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/ui/Text";
import { CalendarClock, CheckCircle2, MapPin, MessageSquare, UserRound, Video } from "lucide-react-native";

import type { AvailableSlot, ConsultationMode } from "@/types";
import { AppButton } from "@/components/ui/AppButton";
import { useThemeColors } from "@/theme/colors";
import { hapticMedium } from "@/lib/haptics";
import { QUICK_REASONS, longDate, dateOf, wallClockTime } from "../format";

export const MAX_REASON = 500;

/** Each mode keeps its own icon, from lucide, named once here. */
const MODES: { id: ConsultationMode; title: string; subtitle: string; icon: typeof Video }[] = [
  { id: "CHAT", title: "Chat", subtitle: "Text-based", icon: MessageSquare },
  { id: "MEET", title: "Google Meet", subtitle: "Video call", icon: Video },
  { id: "OFFLINE", title: "In person", subtitle: "On campus", icon: MapPin },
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
        <View className="h-12 w-12 items-center justify-center rounded-md bg-brand-tint dark:bg-brand-tint-dark">
          <CalendarClock size={22} color={c.brandInk} />
        </View>
        <View className="flex-1">
          <Text accessibilityRole="header" className="text-headline text-ink dark:text-ink-dark">
            Confirm the booking
          </Text>
          <Text className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark">
            {longDate(dateOf(startSlot.startTime))} · {wallClockTime(startSlot.startTime)}–
            {wallClockTime(endSlot.endTime)} · {slotCount * 30} min
          </Text>
        </View>
      </View>

      <View className="mt-4 flex-row items-center gap-3 rounded-md bg-brand-tint p-3 dark:bg-brand-tint-dark">
        <View className="h-10 w-10 items-center justify-center rounded-full bg-surface dark:bg-surface-dark">
          <UserRound size={20} color={c.brandInk} />
        </View>
        <View className="flex-1">
          <Text className="text-callout font-semibold text-ink dark:text-ink-dark" numberOfLines={1}>
            {advisorName}
          </Text>
          <Text className="text-label text-ink-muted dark:text-ink-muted-dark">
            {slotCount} slot{slotCount === 1 ? "" : "s"} · {slotCount * 30} minutes
          </Text>
        </View>
      </View>

      {/* Meeting format */}
      <Text className="mb-2 mt-4 text-callout font-semibold text-ink dark:text-ink-dark">
        Meeting format
      </Text>
      <View className="flex-row gap-2">
        {MODES.map(({ id, title, subtitle, icon: Icon }) => {
          const active = consultationMode === id;
          return (
            <Pressable
              key={id}
              onPress={() => onModeChange(id)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${title}: ${subtitle}`}
              className="min-h-[44px] flex-1 items-center rounded-sm px-2 py-2.5 active:opacity-80"
              style={{
                backgroundColor: active ? c.brandTint : c.surface,
                borderWidth: active ? 1.5 : 1,
                borderColor: active ? c.brand : c.line,
              }}
            >
              <Icon size={18} color={active ? c.brandInk : c.inkMuted} />
              <Text
                className="mt-1 text-label"
                style={{ color: active ? c.brandInk : c.ink }}
                numberOfLines={1}
              >
                {title}
              </Text>
              <Text
                className="text-label"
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
          <Text className="mb-1.5 text-caption font-semibold text-ink dark:text-ink-dark">
            Preferred location <Text className="text-danger dark:text-danger-dark">*</Text>
          </Text>
          <TextInput
            value={preferredLocation}
            onChangeText={onLocationChange}
            maxLength={255}
            placeholder="Building, room, or campus location"
            placeholderTextColor={c.inkFaint}
            accessibilityLabel="Preferred location"
            className="min-h-[44px] rounded-sm border px-4 py-3 text-body text-ink dark:text-ink-dark"
            style={{
              borderColor: locationMissing ? c.danger : c.line,
              backgroundColor: c.ground,
            }}
          />
          {locationMissing ? (
            <Text className="mt-1 text-caption text-danger dark:text-danger-dark">
              Tell your advisor where to meet you.
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* Reason */}
      <Text className="mb-1.5 mt-4 text-callout font-semibold text-ink dark:text-ink-dark">
        Reason for the session <Text className="text-brand dark:text-brand">{`*`}</Text>
      </Text>
      <View className="mb-2 flex-row flex-wrap gap-2">
        {QUICK_REASONS.map((q) => (
          <Pressable
            key={q}
            onPress={() => onQuickPick(q)}
            accessibilityRole="button"
            accessibilityLabel={q}
            className="min-h-[44px] justify-center rounded-full border px-3 active:opacity-70"
            style={{ borderColor: c.line, backgroundColor: c.surface }}
          >
            <Text className="text-caption font-semibold text-ink-muted dark:text-ink-muted-dark">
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
        accessibilityLabel="Reason for the session"
        className="min-h-[110px] rounded-md border px-4 py-3 text-body text-ink dark:text-ink-dark"
        style={{
          borderColor: reasonMissing ? c.danger : c.line,
          backgroundColor: c.ground,
        }}
      />
      {reasonMissing ? (
        <Text className="mt-1.5 text-caption font-semibold text-danger dark:text-danger-dark">
          Describe the reason so your advisor can prepare.
        </Text>
      ) : (
        <Text className="mt-1.5 text-label text-ink-faint dark:text-ink-faint-dark">
          {reason.trim().length}/{MAX_REASON} characters · the more specific, the better your
          advisor can prepare
        </Text>
      )}

      {errorMessage ? (
        <View
          accessibilityRole="alert"
          className="mt-3 rounded-md bg-danger-tint px-4 py-3 dark:bg-danger-tint-dark"
        >
          <Text className="text-caption text-danger dark:text-danger-dark">{errorMessage}</Text>
        </View>
      ) : null}

      <View className="mt-4">
        <AppButton
          label="Confirm booking"
          loading={pending}
          disabled={!canConfirm}
          icon={<CheckCircle2 size={19} color={canConfirm ? c.onBrandFill : c.inkFaint} />}
          onPress={() => {
            if (!canConfirm) return;
            hapticMedium();
            onConfirm();
          }}
        />
      </View>
      <Pressable
        onPress={onPickAnother}
        disabled={pending}
        className="mt-1 min-h-[44px] items-center justify-center active:opacity-70"
        accessibilityRole="button"
        accessibilityLabel="Pick another slot"
        accessibilityState={{ disabled: pending }}
      >
        <Text className="text-callout font-semibold text-ink-muted dark:text-ink-muted-dark">
          Pick another slot
        </Text>
      </Pressable>
    </View>
  );
}
