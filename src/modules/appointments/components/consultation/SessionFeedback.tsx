/** The advisor's report and the student's rating, once the backend accepts them. */
import type { BookedAppointment } from "@/types";
import { getRatingWindowState } from "../../chatWindow";
import { RatingCard } from "./RatingCard";
import { ReportCard } from "./ReportCard";

export function SessionFeedback({ appointment, nowMs }: { appointment: BookedAppointment; nowMs: number }) {
  const { unlocked, expired } = getRatingWindowState(appointment, nowMs);
  if (!unlocked) return null;
  return (
    <>
      <ReportCard appointmentId={appointment.id} enabled />
      <RatingCard
        appointmentId={appointment.id}
        disabled={expired}
        disabledReason="The rating window (7 days after the session) has closed."
      />
    </>
  );
}
