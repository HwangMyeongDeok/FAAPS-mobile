/**
 * Transcript import service — preview → confirm flow for the student.
 *
 * Backend (FAAPS-backend, TranscriptImportController):
 *   POST /api/student/transcript/imports/preview       (multipart `file`)
 *   POST /api/student/transcript/imports/{id}/confirm
 *   GET  /api/student/transcript/imports
 *   GET  /api/student/transcript/imports/{id}
 *   GET  /api/student/transcript/imports/{id}/errors.xlsx
 *   POST /api/student/transcript/imports/{id}/activate
 *   DELETE /api/student/transcript/imports/{id}
 *   GET  /api/student/transcript/imports/template.xlsx
 *
 * Only .xlsx files are accepted. A preview with invalid rows is only confirmed
 * with `skipErrors`, which imports the valid rows and leaves the others out.
 */
import { Platform } from "react-native";

import { http } from "@/lib/http";

export interface TranscriptImportRow {
  rowNumber: number;
  courseCode: string;
  semesterCode: string;
  finalScore: number | null;
  status: string;
  attemptNumber: number;
  error: string | null;
}

export interface TranscriptImportPreview {
  importId: string;
  rowCount: number;
  errorCount: number;
  rows: TranscriptImportRow[];
}

export interface TranscriptImportResult {
  importId: string;
  importedCount: number;
  status: string;
}

export interface TranscriptImportHistoryEntry {
  id: string;
  fileName: string;
  status: string;
  rowCount: number;
  errorCount: number;
  createdAt: string;
  confirmedAt: string | null;
}

export interface PickedXlsx {
  uri: string;
  name: string;
  mimeType: string;
}

/** `POST /api/student/transcript/imports/preview` — multipart upload. */
export async function previewImport(
  file: PickedXlsx,
): Promise<TranscriptImportPreview> {
  const body = new FormData();
  const type =
    file.mimeType || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  // Never set Content-Type manually — `send()` in http.ts drops it so
  // fetch generates the multipart boundary automatically.
  if (Platform.OS === "web") {
    // A browser needs real bytes; the native object below would be sent as
    // the text "[object Object]".
    const blob = await (await fetch(file.uri)).blob();
    body.append("file", new File([blob], file.name, { type }));
  } else {
    // React Native FormData: the part must carry uri + name + type.
    body.append("file", { uri: file.uri, name: file.name, type } as unknown as Blob);
  }
  return http.post<TranscriptImportPreview>("/api/student/transcript/imports/preview", body);
}

/** `POST /api/student/transcript/imports/{id}/confirm` */
export async function confirmImport(
  importId: string,
  skipErrors = false,
): Promise<TranscriptImportResult> {
  return http.post<TranscriptImportResult>(
    `/api/student/transcript/imports/${importId}/confirm?skipErrors=${skipErrors}`,
  );
}

/** `POST /api/student/transcript/imports/{id}/activate` — the whole transcript becomes this file's rows. */
export async function activateImport(importId: string): Promise<TranscriptImportResult> {
  return http.post<TranscriptImportResult>(`/api/student/transcript/imports/${importId}/activate`);
}

/** `DELETE /api/student/transcript/imports/{id}` — forgets the file; results already imported stay. */
export async function deleteImport(importId: string): Promise<void> {
  await http.delete<void>(`/api/student/transcript/imports/${importId}`);
}

/** The file whose rows make up the transcript now: the last one confirmed (same rule as web). */
export function activeImportId(entries: TranscriptImportHistoryEntry[] | undefined): string | null {
  let best: TranscriptImportHistoryEntry | null = null;
  for (const e of entries ?? []) {
    if (e.status === "CONFIRMED" && e.confirmedAt && (!best || e.confirmedAt > best.confirmedAt!)) best = e;
  }
  return best?.id ?? null;
}

/** `GET /api/student/transcript/imports/template.xlsx` — an empty workbook with the right columns. */
export async function downloadTemplate(): Promise<Blob> {
  return http.get<Blob>("/api/student/transcript/imports/template.xlsx", {
    response: "binary",
    headers: { Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  });
}

/** `GET /api/student/transcript/imports` — newest first (backend order). */
export async function getImportHistory(): Promise<TranscriptImportHistoryEntry[]> {
  return http.get<TranscriptImportHistoryEntry[]>("/api/student/transcript/imports");
}

/** `GET /api/student/transcript/imports/{id}` — re-open a past preview. */
export async function getImportDetail(
  importId: string,
): Promise<TranscriptImportPreview> {
  return http.get<TranscriptImportPreview>(`/api/student/transcript/imports/${importId}`);
}

/**
 * `GET /api/student/transcript/imports/{id}/errors.xlsx`
 * Returns the raw workbook bytes as a Blob. Callers decide how to
 * save/share it per platform (web anchor vs. native share sheet).
 */
export async function downloadErrorFile(importId: string): Promise<Blob> {
  return http.get<Blob>(`/api/student/transcript/imports/${importId}/errors.xlsx`, {
    response: "binary",
    headers: { Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  });
}
