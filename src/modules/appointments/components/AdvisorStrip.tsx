/**
 * Who the student is booking with.
 *
 * Shows the currently picked advisor (or the assigned one), opens a sheet to
 * pick another from `GET /student/appointments/advisors`, and keeps the
 * loading / error / "no advisor" states visible.
 *
 * The backend sorts the list itself (assigned advisor first, then by name)
 * and exposes no "same major group" flag, so no recommendation badge is shown.
 */
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/ui/Text";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { Sheet } from "@/components/ui/sheet";
import { cardShadow } from "@/lib/shadow";
import { useThemeColors } from "@/theme/colors";
import type { AdvisorOption, StudentAdvisor } from "@/types";
import { rankAdvisors } from "../advisorList";
import { initials } from "../format";

/** The school has hundreds of advisors: search finds the ones past these. */
const SHOWN = 30;

interface AdvisorStripProps {
  /** The advisor currently picked for the booking. */
  selected: AdvisorOption | null;
  /** The student's assigned advisor (from /student/advisor), for the summary line. */
  assignedAdvisor?: StudentAdvisor | null;
  advisors: AdvisorOption[];
  slotCounts: Record<string, number>;
  loading: boolean;
  error: boolean;
  /** True only when the request succeeded and the student really has none. */
  hasNoAdvisor: boolean;
  /** The list failed and nothing is cached: booking still works without an id. */
  listUnavailable: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (advisorId: string) => void;
  onRetry: () => void;
}

export function AdvisorStrip({
  selected,
  assignedAdvisor,
  advisors,
  slotCounts,
  loading,
  error,
  hasNoAdvisor,
  listUnavailable,
  open,
  onOpenChange,
  onPick,
  onRetry,
}: AdvisorStripProps) {
  const c = useThemeColors();
  const [query, setQuery] = useState("");
  const ranked = useMemo(
    () => (open ? rankAdvisors(advisors, slotCounts, query) : []),
    [open, advisors, slotCounts, query],
  );
  const close = () => {
    setQuery("");
    onOpenChange(false);
  };
  const name = selected?.fullName ?? assignedAdvisor?.fullName ?? "Your advisor";
  const email = selected?.email ?? assignedAdvisor?.email ?? null;

  return (
    <View className="px-5 pt-4">
      <View
        className="rounded-3xl border border-line bg-surface p-4 dark:border-line-dark dark:bg-surface-dark"
        style={cardShadow(false)}
      >
        {error && advisors.length === 0 ? (
          <View className="flex-row items-center gap-3">
            <MaterialCommunityIcons name="cloud-off-outline" size={26} color={c.inkFaint} />
            <View className="flex-1">
              <Text className="text-[15px] font-bold text-ink dark:text-ink-dark">
                Could not load the advisor list
              </Text>
              <Text className="mt-0.5 text-xs text-ink-muted dark:text-ink-muted-dark">
                You can still book: your assigned advisor will receive it.
              </Text>
            </View>
            <Pressable
              onPress={onRetry}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Retry loading the advisor list"
              className="rounded-full px-3 py-1.5 active:opacity-80"
              style={{ backgroundColor: c.brandTint }}
            >
              <Text className="text-xs font-bold" style={{ color: c.brandInk }}>
                Try again
              </Text>
            </Pressable>
          </View>
        ) : loading ? (
          <View className="flex-row items-center gap-3">
            <ActivityIndicator color={c.brand} />
            <Text className="text-sm text-ink-muted dark:text-ink-muted-dark">
              Loading your advisor…
            </Text>
          </View>
        ) : (
          <View className="flex-row items-center gap-3">
            <View
              className="items-center justify-center rounded-full"
              style={{ width: 52, height: 52, backgroundColor: c.brandTint }}
            >
              <Text className="text-lg font-bold" style={{ color: c.brandInk }}>
                {initials(name)}
              </Text>
            </View>
            <View className="flex-1">
              <Text
                className="text-[15px] font-bold text-ink dark:text-ink-dark"
                numberOfLines={1}
              >
                {name}
              </Text>
              <Text
                className="mt-0.5 text-xs text-ink-muted dark:text-ink-muted-dark"
                numberOfLines={1}
              >
                {email ?? "Contact the Academic Office to get an advisor"}
              </Text>
              {selected?.majors?.length || selected?.cohorts?.length ? (
                <Text
                  className="mt-1 text-[11px] font-semibold text-ink-muted dark:text-ink-muted-dark"
                  numberOfLines={1}
                >
                  {[[...(selected?.majors ?? [])].join(", "), [...(selected?.cohorts ?? [])].join(", ")]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
              ) : null}
            </View>
            {advisors.length > 0 ? (
              <Pressable
                onPress={() => onOpenChange(true)}
                accessibilityRole="button"
                accessibilityLabel="Change advisor"
                className="rounded-full px-3 py-1.5 active:opacity-80"
                style={{ backgroundColor: c.raised }}
              >
                <Text className="text-xs font-bold text-ink dark:text-ink-dark">Change</Text>
              </Pressable>
            ) : null}
          </View>
        )}
      </View>

      {/* No advisor at all: booking still works, the backend uses whoever is assigned. */}
      {hasNoAdvisor || listUnavailable ? (
        <View
          className="mt-3 flex-row items-start gap-2.5 rounded-2xl px-3.5 py-3"
          style={{ backgroundColor: c.warningTint }}
        >
          <MaterialCommunityIcons name="account-alert-outline" size={18} color={c.warning} />
          <Text className="flex-1 text-xs leading-4" style={{ color: c.warning }}>
            No advisor is assigned to you yet. You can still book: your request goes to the
            advising office.
          </Text>
        </View>
      ) : null}

      <Sheet open={open} onClose={close} maxHeightRatio={0.75}>
        <Text className="text-[17px] font-bold text-ink dark:text-ink-dark">Choose an advisor</Text>
        <Text className="mt-1 text-[13px] leading-5 text-ink-muted dark:text-ink-muted-dark">
          Your advisor comes first, then the ones free on the day you picked.
        </Text>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search by name or email"
          placeholderTextColor={c.inkFaint}
          accessibilityLabel="Search advisors"
          autoCorrect={false}
          autoCapitalize="none"
          className="mt-3 h-11 rounded-md border px-3.5 text-body"
          style={{ borderColor: c.line, color: c.ink, backgroundColor: c.ground }}
        />
        <View className="mt-3 gap-2 pb-2">
          {advisors.length === 0 ? (
            <Text className="py-6 text-center text-[13px] text-ink-muted dark:text-ink-muted-dark">
              No advisors are available for booking right now.
            </Text>
          ) : (
            ranked.slice(0, SHOWN).map((advisor) => {
              const active = selected?.id === advisor.id;
              const free = slotCounts[advisor.id];
              return (
                <Pressable
                  key={advisor.id}
                  onPress={() => {
                    onPick(advisor.id);
                    close();
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={advisor.fullName}
                  className="flex-row items-center gap-3 rounded-2xl px-4 py-3.5 active:opacity-80"
                  style={{
                    backgroundColor: c.surface,
                    borderWidth: active ? 1.5 : 0,
                    borderColor: active ? c.brand : "transparent",
                  }}
                >
                  <View
                    className="h-9 w-9 items-center justify-center rounded-full"
                    style={{ backgroundColor: active ? c.brand : c.raised }}
                  >
                    <Text
                      className="text-xs font-semibold"
                      style={{ color: active ? c.onBrand : c.inkMuted }}
                    >
                      {initials(advisor.fullName)}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[14px] font-semibold text-ink dark:text-ink-dark">
                      {advisor.fullName}
                    </Text>
                    {advisor.email ? (
                      <Text
                        className="mt-0.5 text-[11px] text-ink-muted dark:text-ink-muted-dark"
                        numberOfLines={1}
                      >
                        {advisor.email}
                      </Text>
                    ) : null}
                  </View>
                  {advisor.assigned ? (
                    <View
                      className="rounded-full px-2 py-0.5"
                      style={{ backgroundColor: c.brandTint }}
                    >
                      <Text className="text-[10px] font-bold" style={{ color: c.brandInk }}>
                        YOURS
                      </Text>
                    </View>
                  ) : null}
                  {free != null ? (
                    <View
                      className="rounded-full px-2 py-0.5"
                      style={{
                        backgroundColor: free > 0 ? c.successTint : c.neutralTint,
                      }}
                    >
                      <Text
                        className="text-[10px] font-bold tabular-nums"
                        style={{ color: free > 0 ? c.success : c.inkMuted }}
                      >
                        {free > 0 ? `${free} free` : "Not free"}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })
          )}
          {advisors.length > 0 && ranked.length === 0 ? (
            <Text className="py-6 text-center text-[13px] text-ink-muted dark:text-ink-muted-dark">
              No advisor matches this search.
            </Text>
          ) : null}
          {ranked.length > SHOWN ? (
            <Text className="py-2 text-center text-[13px] text-ink-muted dark:text-ink-muted-dark">
              {ranked.length - SHOWN} more. Search by name to find them.
            </Text>
          ) : null}
        </View>
      </Sheet>
    </View>
  );
}
