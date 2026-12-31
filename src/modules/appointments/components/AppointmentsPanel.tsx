/**
 * FE-S / F6 — Book a 1-on-1 session with your advisor.
 *
 * Rendered as the "Appointments" view of the Advising tab
 * (`app/(app)/(tabs)/appointments.tsx`). Keeps all data logic (React Query +
 * selection state); the visual blocks live next to it in this folder.
 *
 * Ported from web `modules/learning/pages/BookAppointment.tsx`:
 *   advisors  GET /student/appointments/advisors  (+ GET /student/advisor)
 *   slots     GET /appointments/available-slots?date=&advisorId=
 *   book      POST /student/appointments
 *
 * Times are never re-formatted before being sent: the slot strings come from
 * the backend in Vietnam wall-clock time, and sending them back unchanged is
 * what keeps the booking on the advisor's published slot when the device is
 * in another timezone.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { useFocusEffect, router } from "expo-router";

import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import { Sheet } from "@/components/ui/sheet";
import { apiErrorMessage, apiErrorStatus } from "@/lib/apiError";
import { confirmAction } from "@/lib/confirm";
import { toast } from "@/lib/toast";
import { hapticLight, hapticSuccess, hapticWarning } from "@/lib/haptics";
import { formatLongDay, todayKey } from "@/lib/date";
import { useMyAdvisor } from "@/lib/queries/profile";
import {
  useAvailability,
  useBookAppointment,
  useCancelAppointment,
  useDeleteAppointmentHistory,
  useMyAppointments,
} from "@/lib/queries/appointments";
import { useQueryClient } from "@tanstack/react-query";
import { advisorKeys } from "@/lib/queries/advisor";
import type { AdvisingRequest, BookedAppointment, ConsultationMode } from "@/types";
import { useThemeColors } from "@/theme/colors";
import { dateOf, wallClockTime } from "../format";
import {
  EMPTY_TIME_WINDOW,
  MAX_CONTIGUOUS_SLOTS,
  filterPastSlots,
  toggleContiguousSlot,
  type TimeWindow,
} from "../slotFilter";
import { useBookingAdvisor } from "../useBookingAdvisor";
import { splitAppointments } from "../status";
import { AdvisorStrip } from "./AdvisorStrip";
import { MonthCalendar } from "./MonthCalendar";
import { SlotsSection } from "./SlotsSection";
import { AppointmentToast, BookingSuccessBanner, SessionsPanel } from "./SessionsSection";
import { BookingSheetContent, MAX_REASON } from "./BookingSheet";
import { CancelSheetContent } from "./CancelSheet";
import { RescheduleSheet } from "./RescheduleSheet";

interface AppointmentsPanelProps {
  /** Reports how many sessions are still upcoming (shown on the tab switch). */
  onUpcomingCount?: (count: number) => void;
  /** Opens the Tickets view (used when booking cannot proceed). */
  onOpenTickets?: () => void;
  /** The ticket this booking is for; sent as `advisingRequestId`. */
  ticket?: AdvisingRequest | null;
  onClearTicket?: () => void;
}

export function AppointmentsPanel({
  onUpcomingCount,
  onOpenTickets,
  ticket,
  onClearTicket,
}: AppointmentsPanelProps) {
  const qc = useQueryClient();
  const c = useThemeColors();

  const {
    data: assignedAdvisor,
    isLoading: advisorLoading,
    isError: advisorError,
    refetch: refetchAdvisor,
  } = useMyAdvisor();

  const todayISO = useMemo(() => todayKey(), []);
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [monthCursor, setMonthCursor] = useState(() => {
    // Vietnam "today", so the calendar opens on the same day the slots use.
    const [year, month] = todayISO.split("-").map(Number);
    return new Date(year, month - 1, 1);
  });

  const [selectedTimes, setSelectedTimes] = useState<string[]>([]);
  const [timeWindow, setTimeWindow] = useState<TimeWindow>(EMPTY_TIME_WINDOW);
  const [reason, setReason] = useState("");
  const [reasonTouched, setReasonTouched] = useState(false);
  const [consultationMode, setConsultationMode] = useState<ConsultationMode>("CHAT");
  const [preferredLocation, setPreferredLocation] = useState("");
  const [bookingOpen, setBookingOpen] = useState(false);
  const [advisorSheetOpen, setAdvisorSheetOpen] = useState(false);
  const [bookError, setBookError] = useState<string | null>(null);
  const [justBookedId, setJustBooked] = useState<string | null>(null);
  const [warning, setToast] = useState<string | null>(null);

  const [cancelTarget, setCancelTarget] = useState<BookedAppointment | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelCustom, setCancelCustom] = useState("");
  const [rescheduleTarget, setRescheduleTarget] = useState<BookedAppointment | null>(null);

  /* ── Advisor ────────────────────────────────────────────────────────── */
  const booking = useBookingAdvisor(selectedDate, timeWindow);
  const {
    advisors,
    advisorId,
    advisorsQuery,
    listUnavailable,
    slotCounts,
    pick,
  } = booking;
  const selectedAdvisor = advisors.find((a) => a.id === advisorId) ?? null;
  const hasNoAdvisor =
    !advisorLoading && !advisorError && !assignedAdvisor && advisors.length === 0;

  /* ── Slots ──────────────────────────────────────────────────────────── */
  const slotsQuery = useAvailability(selectedDate, advisorId ?? undefined);
  const slots = useMemo(() => slotsQuery.data ?? [], [slotsQuery.data]);
  const sortedSlots = useMemo(
    () =>
      filterPastSlots(
        [...slots].sort((a, b) => a.startTime.localeCompare(b.startTime)),
        selectedDate,
        todayISO,
      ),
    [slots, selectedDate, todayISO],
  );

  const chosenSlots = useMemo(() => {
    const set = new Set(selectedTimes);
    return sortedSlots.filter((s) => set.has(s.startTime));
  }, [sortedSlots, selectedTimes]);
  const startSlot = chosenSlots[0] ?? null;
  const endSlot = chosenSlots[chosenSlots.length - 1] ?? null;

  /* ── Appointments list ─────────────────────────────────────────────── */
  const {
    data: appointments = [],
    isLoading: apptsLoading,
    isError: apptsError,
    refetch: refetchAppts,
    isRefetching: apptsRefetching,
  } = useMyAppointments();

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const { upcoming } = useMemo(
    () => splitAppointments(appointments, nowMs),
    [appointments, nowMs],
  );

  useEffect(() => {
    onUpcomingCount?.(upcoming.length);
  }, [onUpcomingCount, upcoming.length]);

  const upcomingDates = useMemo(
    () => new Set(upcoming.map((a) => dateOf(a.startTime))),
    [upcoming],
  );

  /* ── Refetch on focus: a slot booked on web must disappear here ─────── */
  useFocusEffect(
    useCallback(() => {
      void refetchAdvisor();
      void refetchAppts();
      void slotsQuery.refetch();
      void advisorsQuery.refetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedDate, advisorId]),
  );

  /* ── Booking ───────────────────────────────────────────────────────── */
  const book = useBookAppointment();

  useEffect(() => {
    if (!warning) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [warning]);

  const pickDate = (iso: string) => {
    setSelectedDate(iso);
    setSelectedTimes([]);
    setBookError(null);
  };

  const toggleSlot = (startTime: string) => {
    const next = toggleContiguousSlot(
      selectedTimes,
      startTime,
      sortedSlots,
      MAX_CONTIGUOUS_SLOTS,
    );
    if (next.length === selectedTimes.length && !selectedTimes.includes(startTime)) {
      setToast(
        `You can select at most ${MAX_CONTIGUOUS_SLOTS} contiguous slots per appointment.`,
      );
      return;
    }
    setSelectedTimes(next);
    setBookError(null);
    hapticLight();
  };

  const openBooking = () => {
    if (!startSlot) return;
    // Booking from a ticket: start from its subject, like the web form.
    if (ticket && !reason.trim()) setReason(ticket.title.slice(0, MAX_REASON));
    setReasonTouched(false);
    setBookError(null);
    setBookingOpen(true);
  };

  const confirmBooking = () => {
    if (!startSlot || !endSlot) return;
    if (book.isPending) return; // double tap guard
    const trimmed = reason.trim();
    if (!trimmed) {
      setReasonTouched(true);
      return;
    }
    if (consultationMode === "OFFLINE" && !preferredLocation.trim()) {
      setReasonTouched(true); // also reveals the missing-location message
      return;
    }

    book.mutate(
      {
        ...(advisorId ? { advisorId } : {}),
        // Sent exactly as received: Vietnam wall-clock, no zone conversion.
        startTime: startSlot.startTime,
        endTime: endSlot.endTime,
        reason: trimmed,
        consultationMode,
        ...(consultationMode === "OFFLINE"
          ? { preferredLocation: preferredLocation.trim() }
          : {}),
        ...(ticket ? { advisingRequestId: ticket.id } : {}),
      },
      {
        onSuccess: (appt) => {
          if (ticket) {
            // The ticket now carries `linkedAppointmentId`.
            void qc.invalidateQueries({ queryKey: advisorKeys.all });
            onClearTicket?.();
          }
          setBookingOpen(false);
          setReason("");
          setPreferredLocation("");
          setReasonTouched(false);
          setSelectedTimes([]);
          setJustBooked(appt.id);
          toast.success("Session booked. Check your appointments below.");
          hapticSuccess();
          void slotsQuery.refetch();
          void refetchAppts();
        },
        onError: (error) => {
          const status = apiErrorStatus(error);
          const message = apiErrorMessage(error, "Could not book the appointment.");
          setBookError(message);
          hapticWarning();
          // 409 = someone took the slot between the list and the booking.
          if (status === 409) {
            void slotsQuery.refetch();
            setToast("That slot was just taken. The list has been refreshed.");
          }
        },
      },
    );
  };

  /* ── Cancel ────────────────────────────────────────────────────────── */
  const cancel = useCancelAppointment();
  const confirmCancel = () => {
    if (!cancelTarget) return;
    const r = (cancelCustom.trim() || cancelReason).trim();
    if (!r) return;
    cancel.mutate(
      { id: cancelTarget.id, reason: r },
      {
        onSuccess: () => {
          setCancelTarget(null);
          setCancelReason("");
          setCancelCustom("");
          void slotsQuery.refetch();
        },
        onError: (error) =>
          setToast(apiErrorMessage(error, "Could not cancel the appointment.")),
      },
    );
  };

  /* ── Another time, and a tidy history ───────────────────────────────── */
  const removeHistory = useDeleteAppointmentHistory();
  const deleteHistory = async (items: BookedAppointment[]) => {
    const one = items.length === 1;
    const ok = await confirmAction(
      one ? "Delete this appointment?" : `Delete ${items.length} past appointments?`,
      "It is removed from your history only. Your advisor keeps their own record.",
      "Delete",
    );
    if (!ok) return;
    removeHistory.mutate(items.map((a) => a.id), {
      onSuccess: ({ deletedCount }) =>
        toast.success(`${deletedCount} appointment${deletedCount === 1 ? "" : "s"} removed from your history.`),
      onError: (error) => setToast(apiErrorMessage(error, "Could not delete from your history.")),
    });
  };

  /* ── 409 / "no advisor": offer the advising ticket route ───────────── */
  const openTickets = () => {
    setBookingOpen(false);
    if (onOpenTickets) onOpenTickets();
    else setToast("Open the Tickets tab to create an advising request.");
  };

  /**
   * The backend rejects the booking with 400 "No advisor assigned" only when
   * there is not a single advisor account. Offer the ticket route then.
   */
  const bookBlockedByAdvisor =
    book.isError &&
    apiErrorStatus(book.error) === 400 &&
    /advisor/i.test(apiErrorMessage(book.error, ""));

  const canPickSlot = !slotsQuery.isLoading && !slotsQuery.isError;

  const refreshing = apptsRefetching || slotsQuery.isRefetching;
  const onRefresh = () => {
    void refetchAdvisor();
    void refetchAppts();
    void slotsQuery.refetch();
  };

  return (
    <View className="flex-1">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 48 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.brand} />
        }
      >
        <AdvisorStrip
          selected={selectedAdvisor}
          assignedAdvisor={assignedAdvisor}
          advisors={advisors}
          slotCounts={slotCounts}
          loading={advisorsQuery.isLoading}
          error={advisorsQuery.isError}
          hasNoAdvisor={hasNoAdvisor}
          listUnavailable={listUnavailable}
          open={advisorSheetOpen}
          onOpenChange={setAdvisorSheetOpen}
          onPick={pick}
          onRetry={() => void advisorsQuery.refetch()}
        />

        {justBookedId ? (
          <BookingSuccessBanner onDismiss={() => setJustBooked(null)} />
        ) : null}

        <MonthCalendar
          monthCursor={monthCursor}
          selectedDate={selectedDate}
          todayISO={todayISO}
          upcomingDates={upcomingDates}
          isDark={false}
          onShiftMonth={(delta) =>
            setMonthCursor((cur) => new Date(cur.getFullYear(), cur.getMonth() + delta, 1))
          }
          onPickDate={pickDate}
        />

        <SlotsSection
          slots={sortedSlots}
          loading={slotsQuery.isLoading}
          error={slotsQuery.isError}
          isToday={selectedDate === todayISO}
          selectedTimes={selectedTimes}
          timeWindow={timeWindow}
          onTimeWindowChange={(next) => {
            setTimeWindow(next);
            setSelectedTimes([]);
          }}
          onToggleSlot={toggleSlot}
          onRetry={() => void slotsQuery.refetch()}
        />

        {/* Summary + primary action */}
        <View className="px-5 pt-5">
          {ticket ? (
            <AppCard className="mb-3 flex-row items-center gap-3">
              <View className="flex-1">
                <Text className="text-[11px] font-semibold text-ink-muted dark:text-ink-muted-dark">
                  Booking for ticket
                </Text>
                <Text className="text-[13px] font-bold text-ink dark:text-ink-dark" numberOfLines={1}>
                  {ticket.title}
                </Text>
              </View>
              <Pressable
                onPress={onClearTicket}
                accessibilityRole="button"
                accessibilityLabel="Book without this ticket"
                hitSlop={8}
                className="active:opacity-70"
              >
                <Text className="text-xs font-bold text-brand-ink dark:text-brand-ink-dark">Remove</Text>
              </Pressable>
            </AppCard>
          ) : null}
          <AppCard>
            <Text className="text-[13px] font-bold text-ink dark:text-ink-dark">
              {startSlot && endSlot
                ? `${wallClockTime(startSlot.startTime)} – ${wallClockTime(endSlot.endTime)}`
                : "No slot selected"}
            </Text>
            <Text className="mt-0.5 text-[11px] leading-4 text-ink-muted dark:text-ink-muted-dark">
              {startSlot
                ? `${formatLongDay(dateOf(startSlot.startTime))} · ${chosenSlots.length} slot${
                    chosenSlots.length === 1 ? "" : "s"
                  } · ${chosenSlots.length * 30} minutes`
                : "Pick a date and one or more adjacent time slots above."}
            </Text>
            <View className="mt-3">
              <AppButton
                label="Book this session"
                disabled={!startSlot || !canPickSlot}
                onPress={openBooking}
              />
            </View>
            {bookBlockedByAdvisor ? (
              <View className="mt-2">
                <AppButton
                  label="Create an advising ticket instead"
                  variant="outline"
                  onPress={openTickets}
                />
              </View>
            ) : null}
          </AppCard>
        </View>

        <SessionsPanel
          appointments={appointments}
          loading={apptsLoading}
          error={apptsError}
          justBookedId={justBookedId}
          advisorName={selectedAdvisor?.fullName ?? assignedAdvisor?.fullName ?? "Advisor"}
          onRetry={() => void refetchAppts()}
          onViewDetails={(a) =>
            router.push({ pathname: "/(app)/appointment-detail", params: { id: a.id } })
          }
          onCancel={(a) => {
            setCancelTarget(a);
            setCancelReason("");
            setCancelCustom("");
          }}
          onReschedule={setRescheduleTarget}
          onDeleteHistory={(items) => void deleteHistory(items)}
          deleting={removeHistory.isPending}
          onOpenConsultation={(a) =>
            router.push({
              // The chat has its own room; a Meet session is joined from its details.
              pathname: a.consultationMode === "CHAT" ? "/(app)/consultation" : "/(app)/appointment-detail",
              params: { id: a.id },
            })
          }
        />
      </ScrollView>

      {/* Booking sheet */}
      <Sheet open={bookingOpen} onClose={() => setBookingOpen(false)} maxHeightRatio={0.9}>
        {startSlot && endSlot ? (
          <BookingSheetContent
            advisorName={
              selectedAdvisor?.fullName ?? assignedAdvisor?.fullName ?? "Your advisor"
            }
            startSlot={startSlot}
            endSlot={endSlot}
            slotCount={chosenSlots.length}
            reason={reason}
            reasonMissing={reasonTouched && reason.trim().length === 0}
            consultationMode={consultationMode}
            preferredLocation={preferredLocation}
            locationMissing={
              consultationMode === "OFFLINE" && reasonTouched && !preferredLocation.trim()
            }
            pending={book.isPending}
            errorMessage={bookError}
            onReasonChange={(v) => {
              setReason(v.slice(0, MAX_REASON));
              setBookError(null);
            }}
            onReasonBlur={() => setReasonTouched(true)}
            onQuickPick={(q) => {
              setReason((prev) => (prev ? prev : q));
              setBookError(null);
            }}
            onModeChange={(mode) => {
              setConsultationMode(mode);
              setBookError(null);
            }}
            onLocationChange={(v) => {
              setPreferredLocation(v);
              setBookError(null);
            }}
            onConfirm={confirmBooking}
            onPickAnother={() => setBookingOpen(false)}
          />
        ) : null}
      </Sheet>

      {/* Cancel sheet */}
      <Sheet open={!!cancelTarget} onClose={() => setCancelTarget(null)}>
        {cancelTarget ? (
          <CancelSheetContent
            cancelTarget={cancelTarget}
            cancelReason={cancelReason}
            cancelCustom={cancelCustom}
            pending={cancel.isPending}
            onPickReason={(r) => {
              setCancelReason(r);
              setCancelCustom("");
            }}
            onCustomChange={setCancelCustom}
            onKeep={() => setCancelTarget(null)}
            onConfirm={confirmCancel}
          />
        ) : null}
      </Sheet>

      {rescheduleTarget ? (
        <RescheduleSheet
          key={rescheduleTarget.id}
          item={rescheduleTarget}
          onClose={() => setRescheduleTarget(null)}
        />
      ) : null}

      {warning ? <AppointmentToast message={warning} /> : null}
    </View>
  );
}
