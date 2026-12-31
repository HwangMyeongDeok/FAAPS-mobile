/**
 * Advisor choice for the booking screen: the bookable advisors, their free
 * slots on a day, and the pick.
 *
 * Ported from faaps-fe `src/modules/learning/hooks/useBookingAdvisor.ts` with
 * one correction: the web hook defaults to "same major group" first, but
 * `AppointmentService.listAdvisorsForStudent` has no such information (its
 * `AdvisorOptionDto` carries no same-group flag, and it sorts by assigned
 * advisor then name). The default here is therefore the assigned advisor,
 * then the first in the backend's order.
 */
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { getAvailabilityByAdvisor } from "@/lib/api/appointments";
import { appointmentKeys, useBookableAdvisors } from "@/lib/queries/appointments";
import { filterSlotsByWindow, type TimeWindow } from "@/modules/appointments/slotFilter";

export function useBookingAdvisor(date: string, timeWindow?: TimeWindow) {
  const advisorsQuery = useBookableAdvisors();
  const advisors = useMemo(() => advisorsQuery.data ?? [], [advisorsQuery.data]);
  const [picked, setPicked] = useState<string | null>(null);

  // Everyone's free slots in one request, so the picker can show who is free that day.
  const { data: slotsByAdvisor } = useQuery({
    queryKey: appointmentKeys.slots(date, "by-advisor"),
    queryFn: () => getAvailabilityByAdvisor(date),
    enabled: !!date,
    staleTime: 1000 * 30,
  });

  const slotCounts = useMemo(() => {
    if (!slotsByAdvisor) return {};
    return Object.fromEntries(
      advisors.map((a) => [a.id, filterSlotsByWindow(slotsByAdvisor[a.id] ?? [], timeWindow).length]),
    );
  }, [advisors, slotsByAdvisor, timeWindow]);

  /** The backend puts the assigned advisor first; keep that as the default. */
  const recommended = useMemo(
    () => advisors.find((a) => a.assigned) ?? advisors[0] ?? null,
    [advisors],
  );

  const advisorId = picked ?? recommended?.id ?? null;
  return {
    advisorsQuery,
    advisors,
    slotCounts,
    advisorId,
    advisorName: advisors.find((a) => a.id === advisorId)?.fullName ?? null,
    /** The advisor list failed and nothing is cached: booking still works without an id. */
    listUnavailable: advisorsQuery.isError && advisors.length === 0,
    pick: setPicked,
  };
}
