/** Ported from faaps-fe `utils/chatAttendance.ts`: first student message proves attendance. */
import { parseServerDate } from "@/lib/date";

export interface StudentAttendance {
  joined: boolean;
  lateMinutes: number;
}

export function studentAttendance(
  messages: readonly { senderRole: string; createdAt: string }[],
  startIso: string,
): StudentAttendance {
  const startMs = parseServerDate(startIso)?.getTime() ?? Number.NaN;
  let firstMs: number | null = null;
  for (const msg of messages) {
    if (msg.senderRole !== "STUDENT") continue;
    const at = parseServerDate(msg.createdAt)?.getTime();
    if (at == null || Number.isNaN(at)) continue;
    if (firstMs === null || at < firstMs) firstMs = at;
  }
  if (firstMs === null) return { joined: false, lateMinutes: 0 };
  if (Number.isNaN(startMs)) return { joined: true, lateMinutes: 0 };
  return { joined: true, lateMinutes: Math.max(0, Math.floor((firstMs - startMs) / 60_000)) };
}
