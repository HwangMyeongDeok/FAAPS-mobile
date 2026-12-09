import { Text, View } from "react-native";
import { CalendarX2, Clock, UserX } from "lucide-react-native";

import { AppCard } from "@/components/ui/AppCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonBlock } from "@/components/ui/SkeletonBlock";
import type { AvailableSlot } from "@/types";
import { ErrorBlock } from "@/components/feedback";
import { SlotGroup } from "./SlotGroup";

interface SlotsSectionProps {
  advisorLoading: boolean;
  slotsLoading: boolean;
  advisorError: boolean;
  slotsError: boolean;
  hasNoAdvisor: boolean;
  slots: AvailableSlot[];
  morning: AvailableSlot[];
  afternoon: AvailableSlot[];
  selectedStart: string | null;
  isDark: boolean;
  onPick: (s: AvailableSlot) => void;
  onRetryAdvisor: () => void;
  onRetrySlots: () => void;
}

const MUTED = "#6B7280";
const ORANGE = "#F37021";

/** Free-slot picker: header count + loading / error / empty + morning/afternoon grids. */
export function SlotsSection({
  advisorLoading,
  slotsLoading,
  advisorError,
  slotsError,
  hasNoAdvisor,
  slots,
  morning,
  afternoon,
  selectedStart,
  onPick,
  onRetryAdvisor,
  onRetrySlots,
}: SlotsSectionProps) {
  const headerCount =
    advisorLoading || slotsLoading
      ? "Loading…"
      : advisorError || hasNoAdvisor
        ? "Unavailable"
        : `${slots.length} open slots`;

  return (
    <View className="px-5 pt-5">
      <View className="flex-row items-end justify-between">
        <Text className="text-[15px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
          Available slots
        </Text>
        <Text className="text-[12px]" style={{ color: ORANGE, fontWeight: "700" }}>
          {headerCount}
        </Text>
      </View>
      <Text className="mt-1 text-[12px] text-ink-muted dark:text-ink-muted-dark">
        Each session lasts 30 min · tap a time to select
      </Text>

      {advisorLoading || slotsLoading ? (
        <View className="mt-3">
          <SkeletonBlock height={64} radius={12} />
          <View className="mt-2 flex-row gap-2.5">
            <SkeletonBlock height={60} radius={12} className="flex-1" />
            <SkeletonBlock height={60} radius={12} className="flex-1" />
            <SkeletonBlock height={60} radius={12} className="flex-1" />
          </View>
          <View className="mt-2 flex-row gap-2.5">
            <SkeletonBlock height={60} radius={12} className="flex-1" />
            <SkeletonBlock height={60} radius={12} className="flex-1" />
            <SkeletonBlock height={60} radius={12} className="flex-1" />
          </View>
        </View>
      ) : advisorError ? (
        <View className="mt-3">
          <ErrorBlock
            title="Couldn't load availability"
            message="Check your connection and try again."
            onRetry={onRetryAdvisor}
          />
        </View>
      ) : slotsError ? (
        <View className="mt-3">
          <ErrorBlock
            title="Couldn't load availability"
            message="Unable to view availability for this day."
            onRetry={onRetrySlots}
          />
        </View>
      ) : hasNoAdvisor ? (
        <AppCard className="mt-3" padded={false}>
          <EmptyState
            muted
            icon={<UserX size={24} color={MUTED} />}
            title="No advisor yet"
            message="You haven't been assigned an advisor yet. Please contact an administrator."
          />
        </AppCard>
      ) : slots.length === 0 ? (
        <AppCard className="mt-3" padded={false}>
          <EmptyState
            muted
            icon={<CalendarX2 size={24} color={MUTED} />}
            title="No open slots left today"
            message="Pick another day to see available slots."
          />
        </AppCard>
      ) : (
        <AppCard className="mt-3">
          <View className="flex-row items-center gap-1.5">
            <Clock size={13} color={MUTED} />
            <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark" style={{ fontWeight: "600" }}>
              Pick a time slot below
            </Text>
          </View>
          <SlotGroup
            title="Morning"
            icon="sun"
            slots={morning}
            selectedStart={selectedStart}
            onPick={onPick}
            isDark={false}
          />
          <SlotGroup
            title="Afternoon"
            icon="cloud"
            slots={afternoon}
            selectedStart={selectedStart}
            onPick={onPick}
            isDark={false}
          />
        </AppCard>
      )}
    </View>
  );
}
