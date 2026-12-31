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
  /**
   * The browser `File` expo-document-picker hands back on web.
   *
   * On web the picker builds a hidden `<input type="file">` and resolves each
   * entry of `event.target.files` — so this IS the platform `File` object.
   * Native picks return a `content://` / `file://` URI and no `File`.
   */
  file?: File | null;
}

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** True only for a real browser `File` (the global is absent on native). */
function isBrowserFile(value: unknown): value is File {
  return typeof File !== "undefined" && value instanceof File;
}

/**
 * Attaches the picked workbook to `body.file`, in the shape the *current*
 * platform's FormData actually understands.
 *
 * The two shapes are not interchangeable. React Native's FormData accepts a
 * `{ uri, name, type }` descriptor and streams the file from disk; the browser
 * FormData does not — it stringifies any non-Blob value, so the same call
 * sends the literal text `[object Object]` as the part body and Spring answers
 * `400 MissingServletRequestPartException`.
 */
async function appendWorkbook(body: FormData, file: PickedXlsx): Promise<void> {
  const type = file.mimeType || XLSX_MIME;

  // Web, straight from the <input type="file">: append the File untouched.
  // Anything else here would make the browser coerce it.
  if (isBrowserFile(file.file)) {
    body.append("file", file.file, file.name || file.file.name);
    return;
  }

  if (Platform.OS === "web") {
    // Web without a File handle (a stored object URL, a data: URI). Pull the
    // bytes back out of the URI and hand over a Blob, which FormData accepts;
    // the filename has to be passed separately because a Blob has no name.
    const response = await fetch(file.uri);
    if (!response.ok) {
      throw new Error("Could not read the selected file. Please choose it again.");
    }
    body.append("file", await response.blob(), file.name);
    return;
  }

  // Native: the React Native descriptor.
  body.append("file", { uri: file.uri, name: file.name, type } as unknown as Blob);
}

/**
 * `POST /api/student/transcript/imports/preview` — multipart upload.
 *
 * The `Content-Type` header is deliberately never set: the platform has to
 * generate it so the `boundary` parameter matches the body. `send()` in
 * `http.ts` also strips any explicit value before the request goes out.
 */
export async function previewImport(
  file: PickedXlsx,
): Promise<TranscriptImportPreview> {
  const body = new FormData();
  await appendWorkbook(body, file);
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
