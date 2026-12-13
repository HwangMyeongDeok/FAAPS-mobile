/**
 * Writing and sharing the exported board.
 *
 * Web builds a Blob and clicks a download link. React Native has neither, so
 * the bytes go to a cache file and the OS share sheet takes over. When sharing
 * is unavailable (web, or a device without a share sheet), the saved path is
 * returned so the screen can show it instead of losing the file silently.
 */
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

import { XLSX_MIME } from "./studyPlanXlsx";

export interface ExportOutcome {
  uri: string;
  shared: boolean;
}

/** Writes `bytes` as `fileName` in the cache and opens the share sheet. */
export async function exportXlsx(fileName: string, bytes: Uint8Array): Promise<ExportOutcome> {
  const safeName = fileName.replace(/[^A-Za-z0-9._-]+/g, "-");
  const dest = new File(Paths.cache, safeName.endsWith(".xlsx") ? safeName : `${safeName}.xlsx`);
  try {
    if (dest.exists) dest.delete();
  } catch {
    /* cache miss — create fresh below */
  }
  dest.create({ overwrite: true });
  await dest.write(bytes);

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(dest.uri, { mimeType: XLSX_MIME, dialogTitle: "Export study plan" });
    return { uri: dest.uri, shared: true };
  }
  return { uri: dest.uri, shared: false };
}
