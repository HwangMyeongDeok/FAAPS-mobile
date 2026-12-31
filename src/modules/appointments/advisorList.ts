import type { AdvisorOption } from "@/types";

/** "Vũ Tuấn Lan" and "vu tuan lan" must match, and "đ" has no accent to strip. */
const plain = (text: string | null | undefined) =>
  (text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();

/** The advisors to offer: the assigned one, then those free that day, then the rest. */
export function rankAdvisors(
  advisors: AdvisorOption[],
  slotCounts: Record<string, number>,
  query: string,
): AdvisorOption[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  const rank = (a: AdvisorOption) => (a.assigned ? 0 : (slotCounts[a.id] ?? 0) > 0 ? 1 : 2);
  return advisors
    .filter((a) => {
      const text = `${plain(a.fullName)} ${plain(a.email)}`;
      return words.every((w) => text.includes(w));
    })
    .sort((a, b) => rank(a) - rank(b));
}
