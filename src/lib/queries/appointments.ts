/**
 * React Query hooks for the appointment booking.
 *
 * Ported from faaps-fe `useAppointmentQueries.ts` + `useAppointmentMutations.ts`
 * (the student booking half). Query keys stay identical in shape to web so a
 * booking invalidates every cached view of the day's slots.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  bookAppointment,
  cancelAppointment,
  deleteAppointmentHistory,
  getAvailability,
  getBookableAdvisors,
  getMyAppointments,
  rescheduleAppointment,
} from "@/lib/api/appointments";
import type { BookAppointmentInput } from "@/types";

export const appointmentKeys = {
  all: ["appointments"] as const,
  mine: () => ["appointments", "mine"] as const,
  advisors: () => ["appointments", "bookable-advisors"] as const,
  slots: (date: string, advisorId?: string) =>
    ["appointments", "slots", date, advisorId ?? "assigned"] as const,
  messages: (id: string) => ["appointment-session", id, "messages"] as const,
  report: (id: string) => ["appointment-session", id, "report"] as const,
  rating: (id: string) => ["appointment-session", id, "rating"] as const,
};

/** `pollMs` keeps the list fresh while one session is on screen. */
export function useMyAppointments(pollMs?: number) {
  return useQuery({
    queryKey: appointmentKeys.mine(),
    queryFn: getMyAppointments,
    staleTime: 30_000,
    refetchInterval: pollMs ?? false,
  });
}

/**
 * The advisors a student can book with.
 *
 * Already sorted by the backend: the assigned advisor comes first, then the
 * rest by name. The client keeps that order.
 */
export function useBookableAdvisors() {
  return useQuery({
    queryKey: appointmentKeys.advisors(),
    queryFn: getBookableAdvisors,
    staleTime: 60_000,
  });
}

/**
 * The free slots of one day.
 *
 * The advisor is optional: without it the backend uses the student's
 * assigned advisor, exactly like web. So the query only needs a date.
 */
export function useAvailability(
  date: string | null,
  advisorId?: string,
  enabled = true,
) {
  return useQuery({
    queryKey: date
      ? appointmentKeys.slots(date, advisorId)
      : ["appointments", "slots", "none"],
    queryFn: () => getAvailability(date!, advisorId),
    enabled: enabled && !!date,
    staleTime: 30_000,
  });
}

export function useBookAppointment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: BookAppointmentInput) => bookAppointment(input),
    onSuccess: () => {
      // The chosen slot is no longer free, and the session shows up in the list.
      qc.invalidateQueries({ queryKey: appointmentKeys.all });
    },
  });
}

export function useRescheduleAppointment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, startTime, endTime }: { id: string; startTime: string; endTime: string }) =>
      rescheduleAppointment(id, startTime, endTime),
    // Also after a refusal: the slot was taken or the advisor has just confirmed.
    onSettled: () => qc.invalidateQueries({ queryKey: appointmentKeys.all }),
  });
}

export function useDeleteAppointmentHistory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteAppointmentHistory,
    onSettled: () => qc.invalidateQueries({ queryKey: appointmentKeys.mine() }),
  });
}

export function useCancelAppointment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      cancelAppointment(id, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: appointmentKeys.all });
    },
  });
}
