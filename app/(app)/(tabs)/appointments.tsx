/**
 * Advising tab — Appointments and Tickets in one place.
 *
 * · Appointments: book / cancel 1-on-1 sessions with the advisor.
 * · Tickets: written advising requests and their threads.
 *
 * `?view=tickets` opens the Tickets view, and `?conversation=<id>` opens a
 * ticket thread straight away (used by notification deep links and the old
 * `/(app)/advising` route, which now redirects here).
 */
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { View } from "react-native";

import { ScreenHeader } from "@/components/ScreenHeader";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { useAdvisingRequests } from "@/lib/queries/advisor";
import { useMyAdvisor } from "@/lib/queries/profile";
import { AppointmentsPanel } from "@/modules/appointments/components/AppointmentsPanel";
import { TicketsPanel } from "@/modules/advising/components/TicketsPanel";
import { isClosedTicket } from "@/modules/advising/format";
import type { AdvisingRequest } from "@/types";

type AdvisingView = "appointments" | "tickets";

const viewOf = (param: string | undefined, conversation: string | undefined): AdvisingView =>
  param === "tickets" || conversation ? "tickets" : "appointments";

export default function AdvisingTab() {
  const { view: viewParam, conversation } = useLocalSearchParams<{
    view?: string;
    conversation?: string;
  }>();

  const [view, setView] = useState<AdvisingView>(() => viewOf(viewParam, conversation));
  const [lastLink, setLastLink] = useState(`${viewParam}|${conversation}`);
  const link = `${viewParam}|${conversation}`;
  if (link !== lastLink) {
    setLastLink(link);
    setView(viewOf(viewParam, conversation));
  }

  const [upcomingCount, setUpcomingCount] = useState(0);
  const { data: advisor } = useMyAdvisor();
  const { data: tickets = [] } = useAdvisingRequests();
  const openTickets = tickets.filter((t) => !isClosedTicket(t.status)).length;
  // Ticket the next booking is attached to (web: `advisingRequestId`).
  const [bookingTicket, setBookingTicket] = useState<AdvisingRequest | null>(null);

  const header = (
    <>
      <ScreenHeader
        title="Advising"
        subtitle={
          advisor?.fullName
            ? `With ${advisor.fullName}${advisor.groupName ? ` · ${advisor.groupName}` : ""}`
            : "Sessions and tickets with your academic advisor"
        }
      />
      <View className="bg-surface px-5 pb-3 dark:bg-surface-dark">
        <SegmentedTabs
          value={view}
          onChange={setView}
          options={[
            { value: "appointments", label: "Appointments", count: upcomingCount },
            { value: "tickets", label: "Tickets", count: openTickets },
          ]}
        />
      </View>
    </>
  );

  if (view === "tickets") {
    return (
      <TicketsPanel
        header={header}
        conversation={conversation}
        onClearConversation={() => router.setParams({ conversation: undefined })}
        onBook={(ticket) => {
          setBookingTicket(ticket);
          router.setParams({ conversation: undefined, view: "appointments" });
          setView("appointments");
        }}
        onOpenAppointments={() => {
          router.setParams({ conversation: undefined, view: "appointments" });
          setView("appointments");
        }}
      />
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      {header}
      <AppointmentsPanel
        onUpcomingCount={setUpcomingCount}
        onOpenTickets={() => setView("tickets")}
        ticket={bookingTicket}
        onClearTicket={() => setBookingTicket(null)}
      />
    </SafeAreaView>
  );
}
