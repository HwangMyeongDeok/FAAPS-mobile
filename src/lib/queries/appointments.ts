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
  getAvailability,
  getBookableAdvisors,
  getMyAppointments,
} from "@/lib/api/appointments";
import type { BookAppointmentInput } from "@/types";

export const appointmentKeys = {
  all: ["appointments"] as const,
  mine: () => ["appointments", "mine"] as const,
  advisors: () => ["appointments", "bookable-advisors"] as const,
  slots: (date: string, advisorId?: string) =>
    ["appointments", "slots", date, advisorId ?? "assigned"] as const,
};

export function useMyAppointments() {
  return useQuery({
    queryKey: appointmentKeys.mine(),
    queryFn: getMyAppointments,
    staleTime: 30_000,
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
