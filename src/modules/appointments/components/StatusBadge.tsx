/**
 * The appointment status badge, ported from web `BookingStatusBadge`.
 *
 * Lives in `components/` because it renders; the status vocabulary, tones and
 * labels it reads are in `../status.ts`.
 */
import { useEffect, useState } from "react";

import { AppBadge } from "@/components/ui/AppBadge";
import {
  normalizeStatus,
  resolveAcceptedDisplay,
  statusLabelOf,
  statusToneOf,
} from "../status";

const STATUS_TICK_MS = 30_000;

/** One badge for any appointment status, ticking while an ACCEPTED one is live. */
export function BookingStatusBadge({
  status,
  startTime,
  endTime,
}: {
  status: string | null | undefined;
  startTime?: string | null;
  endTime?: string | null;
}) {
  const key = normalizeStatus(status);
  const trackTime = key === "ACCEPTED" && Boolean(startTime);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!trackTime) return;
    // Tick immediately (the mount value may be stale) and then every 30s.
    const tick = () => setNowMs(Date.now());
    const id = setInterval(tick, STATUS_TICK_MS);
    return () => clearInterval(id);
  }, [trackTime]);

  if (key === "ACCEPTED") {
    const display = resolveAcceptedDisplay(startTime, endTime, nowMs);
    return <AppBadge label={display.label} tone={display.tone} dot={display.live} />;
  }

  return <AppBadge label={statusLabelOf(status)} tone={statusToneOf(status)} />;
}
