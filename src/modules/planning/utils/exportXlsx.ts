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
import { Platform } from "react-native";

import { XLSX_MIME } from "./studyPlanXlsx";

export interface ExportOutcome {
  uri: string;
  shared: boolean;
}

/** Writes `bytes` as `fileName` in the cache and opens the share sheet. */
export async function exportXlsx(fileName: string, bytes: Uint8Array): Promise<ExportOutcome> {
  const base = fileName.replace(/[^A-Za-z0-9._-]+/g, "-");
  const safeName = base.endsWith(".xlsx") ? base : `${base}.xlsx`;
  if (Platform.OS === "web") {
    // The browser preview has no cache folder or share sheet: download it.
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: XLSX_MIME }));
    const link = document.createElement("a");
    link.href = url;
    link.download = safeName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return { uri: safeName, shared: true };
  }
  const dest = new File(Paths.cache, safeName);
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
