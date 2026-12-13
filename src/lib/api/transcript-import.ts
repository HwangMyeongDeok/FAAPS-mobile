/**
 * Transcript import service — preview → confirm flow for the student.
 *
 * Backend (FAAPS-backend, TranscriptImportController):
 *   POST /api/student/transcript/imports/preview       (multipart `file`)
 *   POST /api/student/transcript/imports/{id}/confirm
 *   GET  /api/student/transcript/imports
 *   GET  /api/student/transcript/imports/{id}
 *   GET  /api/student/transcript/imports/{id}/errors.xlsx
 *
 * Only .xlsx files are accepted. The backend refuses to confirm a preview
 * that still contains invalid rows, so the UI must force the user to fix
 * the file and preview again.
 */
import { http } from "@/lib/http";
import { Platform } from "react-native";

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
): Promise<TranscriptImportResult> {
  return http.post<TranscriptImportResult>(
    `/api/student/transcript/imports/${importId}/confirm`,
  );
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
