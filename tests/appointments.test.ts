/** Slot choice and Vietnam time, whatever zone the device is in. */
import { formatDateTime, formatTime, monthCells, parseServerDate, toDateKey, toIsoLocal, weekDateKeys } from "@/lib/date";
import { dateOf, wallClockTime } from "@/modules/appointments/format";
import {
  classifySlotPeriod,
  filterPastSlots,
  filterSlotsByWindow,
  toggleContiguousShift,
  toggleContiguousSlot,
} from "@/modules/appointments/slotFilter";
import { getChatWindowState, getRatingWindowState } from "@/modules/appointments/chatWindow";
import { consultationActionLabel } from "@/modules/appointments/sessionAccess";
import { meetJoinState, meetingUrl } from "@/modules/appointments/session";
import { resolveServerRoute } from "@/lib/navigation";
import type { AvailableSlot } from "@/types";

const slot = (from: string, to: string) =>
  ({ startTime: `2026-12-28T${from}:00`, endTime: `2026-12-28T${to}:00` }) as AvailableSlot;
const day = [slot("09:00", "09:30"), slot("09:30", "10:00"), slot("10:00", "10:30"), slot("10:30", "11:00"), slot("11:00", "11:30"), slot("13:00", "13:30")];
const at = (i: number) => day[i].startTime;

test("consecutive slots join, up to four", () => {
  expect(toggleContiguousSlot([], at(0), day)).toEqual([at(0)]);
  expect(toggleContiguousSlot([at(0)], at(3), day)).toEqual([at(0), at(1), at(2), at(3)]);
  expect(toggleContiguousSlot([at(0)], at(4), day)).toEqual([at(0)]);
});

test("a gap starts over, an edge is dropped, the middle collapses", () => {
  expect(toggleContiguousSlot([at(4)], at(5), day)).toEqual([at(5)]);
  expect(toggleContiguousSlot([at(0), at(1), at(2)], at(2), day)).toEqual([at(0), at(1)]);
  expect(toggleContiguousSlot([at(0), at(1), at(2)], at(1), day)).toEqual([at(1)]);
  expect(toggleContiguousSlot([at(0)], at(0), day)).toEqual([]);
});

test("shifts stay contiguous and never empty", () => {
  expect(toggleContiguousShift(["morning"], "afternoon")).toEqual(["morning", "afternoon"]);
  expect(toggleContiguousShift(["morning"], "evening")).toEqual(["evening"]);
  expect(toggleContiguousShift(["morning"], "morning")).toEqual(["morning"]);
  expect(classifySlotPeriod("2026-12-28T11:59:00")).toBe("morning");
  expect(classifySlotPeriod("2026-12-28T12:00:00")).toBe("afternoon");
});

test("today's slots need 30 minutes of notice, in Vietnam time", () => {
  const now = new Date("2026-12-28T02:31:00Z"); // 09:31 in Vietnam
  expect(filterPastSlots(day, "2026-12-28", "2026-12-28", 30, now).map((s) => s.startTime)).toEqual([at(3), at(4), at(5)]);
  expect(filterPastSlots(day, "2026-12-29", "2026-12-28", 30, now)).toHaveLength(6);
});

test("the time window keeps overlapping slots", () => {
  expect(filterSlotsByWindow(day, { from: "09:15", to: "10:00" }).map((s) => s.startTime)).toEqual([at(0), at(1)]);
  expect(filterSlotsByWindow(day, { from: "", to: "" })).toHaveLength(6);
});

test("server times without a zone are Vietnam wall-clock times", () => {
  expect(formatTime("2026-10-25T09:00:00")).toBe("09:00");
  expect(wallClockTime("2026-10-25T09:00:00")).toBe("09:00");
  expect(dateOf("2026-10-25T09:00:00")).toBe("2026-10-25");
  expect(formatDateTime("2026-10-25T18:30:00Z")).toBe("01:30 26/10/2026");
  expect(toDateKey("2026-10-25")).toBe("2026-10-25");
  expect(toIsoLocal("2026-10-25T09:00:00")).toBe("2026-10-25T09:00:00");
  expect(parseServerDate("rubbish")).toBeNull();
  expect(formatTime(null)).toBe("—");
});

test("weeks and months start on Monday", () => {
  expect(weekDateKeys(parseServerDate("2027-01-03")!)).toEqual([
    "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03",
  ]);
  const cells = monthCells(parseServerDate("2027-01-15")!);
  expect(cells).toHaveLength(42);
  expect(toDateKey(cells[0])).toBe("2026-12-28");
});

describe("inside a session", () => {
  const session = (status: string) => ({ status, startTime: "2026-12-28T09:00:00", endTime: "2026-12-28T10:00:00" });
  const vn = (time: string, day = "2026-12-28") => Date.parse(`${day}T${time}:00+07:00`);

  test("the chat opens 5 minutes before and closes 15 minutes after", () => {
    const open = (time: string) => getChatWindowState(session("ACCEPTED"), vn(time)).enabled;
    expect([open("08:54"), open("08:55"), open("10:15"), open("10:16")]).toEqual([false, true, true, false]);
    expect(getChatWindowState(session("PENDING"), vn("09:10"))).toMatchObject({ enabled: false });
    expect(getChatWindowState(session("COMPLETED"), vn("09:10")).reason).toMatch(/read-only/);
  });

  test("Google Meet opens 15 minutes before and closes 15 minutes after", () => {
    const open = (time: string) => meetJoinState(session("ACCEPTED"), vn(time)).open;
    expect([open("08:44"), open("08:45"), open("10:15"), open("10:16")]).toEqual([false, true, true, false]);
    expect(meetJoinState(session("PENDING"), vn("08:50")).open).toBe(false);
    expect(meetJoinState(session("CANCELLED"), vn("08:50")).open).toBe(false);
  });

  test("report and rating follow the backend window", () => {
    expect(getRatingWindowState(session("ACCEPTED"), vn("08:59")).unlocked).toBe(false);
    expect(getRatingWindowState(session("ACCEPTED"), vn("09:00")).unlocked).toBe(true);
    expect(getRatingWindowState(session("CANCELLED"), vn("09:30")).unlocked).toBe(false);
    expect(getRatingWindowState(session("COMPLETED"), vn("09:59", "2027-01-04")).expired).toBe(false);
    expect(getRatingWindowState(session("COMPLETED"), vn("10:01", "2027-01-04")).expired).toBe(true);
  });

  test("the card offers Join only while the Meet room is open", () => {
    const meet = { ...session("ACCEPTED"), consultationMode: "MEET", meetingLink: "https://meet.google.com/abc" };
    expect(consultationActionLabel(meet, vn("08:44"))).toBeNull();
    expect(consultationActionLabel(meet, vn("08:45"))).toBe("Join meeting");
    expect(consultationActionLabel({ ...meet, meetingLink: null }, vn("08:45"))).toBeNull();
    expect(consultationActionLabel({ ...meet, status: "COMPLETED" }, vn("09:10"))).toBeNull();
    const chat = { ...session("ACCEPTED"), consultationMode: "CHAT" };
    expect(consultationActionLabel(chat, vn("09:10"))).toBe("Open chat");
    expect(consultationActionLabel({ ...chat, status: "COMPLETED" }, vn("09:10"))).toBe("View chat");
  });

  test("only web links open", () => {
    expect(meetingUrl(" https://meet.google.com/abc ")).toBe("https://meet.google.com/abc");
    expect(meetingUrl("javascript:alert(1)")).toBeNull();
    expect(meetingUrl(null)).toBeNull();
  });

  test("a notification opens the session it is about", () => {
    expect(resolveServerRoute("http://localhost:5174/student/appointments?appointment=ab-1")).toEqual({
      ok: true,
      href: "/(app)/appointment-detail?id=ab-1",
    });
    expect(resolveServerRoute("/student/appointments")).toEqual({ ok: true, href: "/(app)/(tabs)/appointments" });
    expect(resolveServerRoute("//evil.example.com").ok).toBe(false);
  });
});
