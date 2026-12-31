/**
 * Transcript import — pick button + preview sheet + import history.
 *
 * Used by the "Import" view of the Profile tab. The pick button comes in two
 * shapes: `variant="card"` (inline card, the Profile tab) and
 * `variant="fab"` (floating button). Split into two mount points:
 *   · `TranscriptImportHistory` — renders INSIDE the ScrollView
 *     (history list + past-import detail sheet + error-file download).
 *   · `TranscriptImportFab` — renders OUTSIDE the ScrollView as an overlay
 *     (FAB + preview sheet + pick/confirm toasts) so the orange button
 *     stays pinned to the bottom-right corner.
 *
 * DESIGN RULES (FPT palette, flat — no gradients):
 *   · FPT orange #F37021 for the primary action / FAB
 *   · Cards rounded-2xl (16px), buttons rounded-xl (12px)
 *   · Preview sheet: header + FileSpreadsheet icon, 2-column KPI cards
 *     (valid = green, errors = red), scrollable error list with a red
 *     row-number badge, full-width orange confirm button.
 */
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { useThemeScheme } from "@/stores/theme";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { AlertCircle, Check, CheckCircle2, Download, FileSpreadsheet, FileUp, History } from "lucide-react-native";

import { useThemeColors } from "@/theme/colors";
import { AppButton } from "@/components/ui/AppButton";
import { Sheet } from "@/components/ui/sheet";
import { EmptyState, LoadingBlock } from "@/components/ui/states";
import { cardShadow, floatShadow } from "@/lib/shadow";
import { confirmAction } from "@/lib/confirm";
import {
  useActivateImport,
  useConfirmImport,
  useDeleteImport,
  useDownloadErrorFile,
  useImportDetail,
  useImportHistory,
  usePreviewImport,
} from "@/lib/queries/transcript-import";
import {
  activeImportId,
  downloadTemplate,
  type TranscriptImportHistoryEntry,
  type TranscriptImportPreview,
} from "@/lib/api/transcript-import";

/** Backend limit for a transcript workbook (TranscriptWorkbookParser). */
const MAX_XLSX_BYTES = 5_000_000;

/** The backend answer when an import was already confirmed (double tap, or confirmed elsewhere). */
const ALREADY_CONFIRMED = /already confirmed/i;

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function errorMessageOf(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

/**
 * Persist a workbook and hand it to the platform share sheet
 * (native) or trigger a browser download (web).
 */
async function saveAndShare(blob: Blob, fileName: string): Promise<void> {
  if (Platform.OS === "web") {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
    return;
  }
  const buffer = new Uint8Array(await blob.arrayBuffer());
  const dest = new File(Paths.cache, fileName);
  try {
    if (dest.exists) dest.delete();
  } catch {
    /* cache miss — create fresh below */
  }
  dest.create({ overwrite: true });
  await dest.write(buffer);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(dest.uri, {
      mimeType: XLSX_MIME,
      dialogTitle: fileName,
    });
  }
}

function useToast() {
  const [toast, setToast] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3_500);
    return () => clearTimeout(t);
  }, [toast]);
  return { toast, setToast };
}

function Toast({ toast }: { toast: { kind: "success" | "error"; message: string } }) {
  const c = useThemeColors();
  return (
    <View pointerEvents="none" className="absolute inset-x-0 bottom-24 items-center px-6">
      <View
        accessibilityRole="alert"
        className="w-full max-w-md flex-row items-center gap-2.5 rounded-sm bg-ink px-4 py-3 dark:bg-ink-dark"
        style={floatShadow()}
      >
        {toast.kind === "success" ? (
          <CheckCircle2 size={18} color={c.ground} />
        ) : (
          <AlertCircle size={18} color={c.ground} />
        )}
        <Text className="flex-1 text-caption text-ground dark:text-ground-dark">
          {toast.message}
        </Text>
      </View>
    </View>
  );
}

function StatusPill({ status, active }: { status: string; active: boolean }) {
  const confirmed = status === "CONFIRMED";
  return (
    <View
      className="rounded-full px-2.5 py-1"
      style={{ backgroundColor: active ? "#DCFCE7" : "#F1F5F9" }}
    >
      <Text
        className="text-[11px] font-bold"
        style={{ color: active ? "#047857" : "#475569" }}
      >
        {active ? "In use" : confirmed ? "Imported" : "Previewed"}
      </Text>
    </View>
  );
}

function KpiCard({
  value,
  label,
  tone,
}: {
  value: number;
  label: string;
  tone: "success" | "danger";
}) {
  const c = useThemeColors();
  const bg = tone === "success" ? c.successTint : c.dangerTint;
  const fg = tone === "success" ? c.success : c.danger;
  return (
    <View className="flex-1 items-center rounded-sm px-3 py-3.5" style={{ backgroundColor: bg }}>
      <Text className="text-title font-bold tabular-nums" style={{ color: fg }}>
        {value}
      </Text>
      <Text className="mt-1 text-label font-semibold" style={{ color: fg }}>
        {label}
      </Text>
    </View>
  );
}

/* ── History (mount INSIDE the ScrollView) ──────────────────────────────── */

export function TranscriptImportHistory() {
  const c = useThemeColors();
  const isDark = useThemeScheme() === "dark";
  const [detailId, setDetailId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const { toast, setToast } = useToast();

  const history = useImportHistory(true);
  const detail = useImportDetail(detailId);
  const downloadMut = useDownloadErrorFile();
  const confirmMut = useConfirmImport();
  const activateMut = useActivateImport();
  const deleteMut = useDeleteImport();
  const confirming = useRef(false);

  const activeId = activeImportId(history.data);
  const detailEntry = history.data?.find((e) => e.id === detailId) ?? null;
  // A preview the student left without confirming (closed the sheet, left
  // the app): it can still be confirmed from here.
  const resumable =
    !!detailEntry && detailEntry.status === "PREVIEW" && !!detail.data && detail.data.errorCount === 0;

  const confirmPending = async () => {
    if (!detailId || confirming.current) return;
    confirming.current = true;
    try {
      const result = await confirmMut.mutateAsync({ importId: detailId });
      setToast({ kind: "success", message: `Imported ${result.importedCount} courses.` });
      setDetailId(null);
    } catch (error) {
      const message = errorMessageOf(error, "Could not confirm the import. Please try again.");
      if (ALREADY_CONFIRMED.test(message)) {
        void history.refetch();
        setToast({ kind: "success", message: "This file was already imported." });
        setDetailId(null);
      } else {
        setToast({ kind: "error", message });
      }
    } finally {
      confirming.current = false;
    }
  };

  const switchVersion = async (entry: TranscriptImportHistoryEntry) => {
    const ok = await confirmAction(
      "Use this version?",
      `Your transcript will hold only the results of "${entry.fileName}". Results that are not in this file are removed.`,
      "Use this version",
    );
    if (!ok) return;
    try {
      const result = await activateMut.mutateAsync(entry.id);
      setDetailId(null);
      setToast({ kind: "success", message: `Your transcript now has the ${result.importedCount} results of this file.` });
    } catch (error) {
      setToast({ kind: "error", message: errorMessageOf(error, "Could not switch to this version.") });
    }
  };

  const removeVersion = async (entry: TranscriptImportHistoryEntry) => {
    const ok = await confirmAction(
      "Delete this import?",
      `"${entry.fileName}" leaves the list. Results already in your transcript stay.`,
      "Delete import",
    );
    if (!ok) return;
    try {
      await deleteMut.mutateAsync(entry.id);
      setDetailId(null);
      setToast({ kind: "success", message: "Import deleted." });
    } catch (error) {
      setToast({ kind: "error", message: errorMessageOf(error, "Could not delete this import.") });
    }
  };

  const downloadErrors = async (entry: TranscriptImportHistoryEntry) => {
    setDownloadingId(entry.id);
    try {
      const blob = await downloadMut.mutateAsync({ importId: entry.id });
      await saveAndShare(blob, `transcript-import-errors-${entry.id.slice(0, 8)}.xlsx`);
    } catch (error) {
      setToast({
        kind: "error",
        message: errorMessageOf(error, "Could not download the error file. Please try again."),
      });
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <View className="px-5 pt-6">
      <View className="flex-row items-end justify-between">
        <Text className="text-[15px] font-bold text-ink dark:text-ink-dark">
          Import history
        </Text>
        {history.data && history.data.length > 0 ? (
          <Text className="text-[11px] text-ink-faint dark:text-ink-faint-dark">
            {history.data.length} {history.data.length === 1 ? "import" : "imports"}
          </Text>
        ) : null}
      </View>

      <View className="mt-3">
        {history.isLoading ? (
          <LoadingBlock message="Loading import history…" rows={3} />
        ) : history.isError ? (
          <View
            className="rounded-md border border-line bg-surface p-5 dark:border-line-dark dark:bg-surface-dark"
            style={cardShadow(isDark)}
          >
            <Text className="text-center text-callout font-semibold text-ink dark:text-ink-dark">
              Could not load import history
            </Text>
            <Pressable
              onPress={() => history.refetch()}
              accessibilityRole="button"
              accessibilityLabel="Reload import history"
              className="mt-3 min-h-[44px] justify-center self-center rounded-sm border border-line px-4 dark:border-line-dark active:opacity-70"
            >
              <Text className="text-caption font-semibold text-ink-muted dark:text-ink-muted-dark">
                Try again
              </Text>
            </Pressable>
          </View>
        ) : !history.data?.length ? (
          <EmptyState
            muted
            icon={<FileUp size={24} color={c.inkMuted} />}
            title="No imports yet"
            message="Choose an .xlsx transcript file above to preview it before importing."
          />
        ) : (
          <View
            className="overflow-hidden rounded-2xl border border-line bg-surface dark:border-line-dark dark:bg-surface-dark"
            style={cardShadow(isDark)}
          >
            {history.data.map((entry, i) => (
              <View
                key={entry.id}
                className={`flex-row items-center gap-3 px-4 py-3 ${
                  i < history.data!.length - 1
                    ? "border-b border-rule dark:border-rule-dark"
                    : ""
                }`}
              >
                <View className="flex-1">
                  <Text
                    className="text-[13px] font-bold text-ink dark:text-ink-dark"
                    numberOfLines={1}
                  >
                    {entry.fileName}
                  </Text>
                  <Text className="mt-0.5 text-[11px] text-ink-muted tabular-nums dark:text-ink-muted-dark">
                    {formatDateTime(entry.createdAt)} · {entry.rowCount} rows ·{" "}
                    {entry.errorCount} errors
                  </Text>
                </View>
                <StatusPill status={entry.status} active={entry.id === activeId} />
                <Pressable
                  onPress={() => setDetailId(entry.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`View details of ${entry.fileName}`}
                  hitSlop={8}
                  className="active:opacity-70"
                >
                  <Text className="text-caption font-semibold" style={{ color: c.brandInk }}>
                    View
                  </Text>
                </Pressable>
                {entry.errorCount > 0 ? <Pressable
                  onPress={() => void downloadErrors(entry)}
                  disabled={downloadingId === entry.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Download error file for ${entry.fileName}`}
                  hitSlop={8}
                  className="active:opacity-70"
                >
                  {downloadingId === entry.id ? (
                    <ActivityIndicator size="small" color={c.brandInk} />
                  ) : (
                    <Download size={20} color={c.brandInk} />
                  )}
                </Pressable> : null}
              </View>
            ))}
          </View>
        )}
      </View>
      <Text className="mt-3 text-[11px] leading-4 text-ink-faint dark:text-ink-faint-dark">
        The file must have exactly 5 columns: CourseCode · SemesterCode · FinalScore ·
        Status · AttemptNumber. Only .xlsx files are accepted.
      </Text>

      {/* Past-import detail sheet */}
      <Sheet open={!!detailId} onClose={() => setDetailId(null)} maxHeightRatio={0.85}>
        <View>
          <View className="flex-row items-center gap-3">
            <View className="h-11 w-11 items-center justify-center rounded-full bg-brand-tint dark:bg-brand-tint-dark">
              <History size={22} color={c.brandInk} />
            </View>
            <View className="flex-1">
              <Text accessibilityRole="header" className="text-headline text-ink dark:text-ink-dark">
                Import details
              </Text>
              <Text className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark">
                {detail.data
                  ? `${detail.data.rowCount} rows · ${detail.data.errorCount} errors`
                  : "Loading…"}
              </Text>
            </View>
          </View>

          {detail.isLoading ? (
            <View className="py-8">
              <LoadingBlock message="Loading the import details…" rows={3} />
            </View>
          ) : detail.isError || !detail.data ? (
            <View className="items-center py-8">
              <Text className="text-callout font-semibold text-ink dark:text-ink-dark">
                Could not load details
              </Text>
              <Pressable
                onPress={() => detail.refetch()}
                accessibilityRole="button"
                accessibilityLabel="Reload the import details"
                className="mt-3 min-h-[44px] justify-center rounded-sm border border-line px-4 dark:border-line-dark active:opacity-70"
              >
                <Text className="text-caption font-semibold text-ink-muted dark:text-ink-muted-dark">
                  Try again
                </Text>
              </Pressable>
            </View>
          ) : (
            <View className="mt-4 gap-2">
              {detail.data.rows.map((row) => (
                <View
                  key={row.rowNumber}
                  className="flex-row items-start gap-2.5 rounded-2xl border border-line bg-surface px-3.5 py-2.5 dark:border-line-dark dark:bg-surface-dark"
                >
                  <View
                    className="mt-0.5 h-6 min-w-6 items-center justify-center rounded-full px-1.5"
                    style={{ backgroundColor: row.error ? "#EF4444" : "#047857" }}
                  >
                    <Text className="text-[11px] font-bold text-white tabular-nums">
                      {row.rowNumber}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-xs font-bold text-ink tabular-nums dark:text-ink-dark">
                      {row.courseCode || "—"} · {row.semesterCode || "—"} ·{" "}
                      {row.finalScore != null ? row.finalScore.toFixed(1) : "—"}
                    </Text>
                    {row.error ? (
                      <Text className="mt-0.5 text-xs leading-4" style={{ color: "#EF4444" }}>
                        {row.error}
                      </Text>
                    ) : (
                      <Text className="mt-0.5 text-xs text-ink-faint dark:text-ink-faint-dark">
                        {row.status} · attempt {row.attemptNumber}
                      </Text>
                    )}
                  </View>
                </View>
              ))}
            </View>
          )}

          {resumable ? (
            <View className="mt-4">
              <Text className="text-xs leading-4 text-ink-muted dark:text-ink-muted-dark">
                This preview was never confirmed. Confirm it now to add these results to your
                transcript.
              </Text>
              <Pressable
                onPress={() => void confirmPending()}
                disabled={confirmMut.isPending}
                accessibilityRole="button"
                accessibilityLabel="Confirm this import"
                style={{ backgroundColor: c.brandFill, opacity: confirmMut.isPending ? 0.55 : 1 }}
                className="mt-3 min-h-[44px] flex-row items-center justify-center gap-2 rounded-sm active:opacity-85"
              >
                {confirmMut.isPending ? (
                  <ActivityIndicator color={c.onBrandFill} />
                ) : (
                  <Text className="text-body font-semibold" style={{ color: c.onBrandFill }}>
                    Confirm import
                  </Text>
                )}
              </Pressable>
            </View>
          ) : null}

          {detailEntry && detailEntry.id !== activeId ? (
            <View className="mt-4 gap-2">
              {detailEntry.status === "CONFIRMED" && detailEntry.rowCount > detailEntry.errorCount ? (
                <AppButton
                  label="Use this version"
                  variant="accentOutline"
                  loading={activateMut.isPending}
                  disabled={deleteMut.isPending}
                  onPress={() => void switchVersion(detailEntry)}
                />
              ) : null}
              <AppButton
                label="Delete this import"
                variant="danger"
                loading={deleteMut.isPending}
                disabled={activateMut.isPending || confirmMut.isPending}
                onPress={() => void removeVersion(detailEntry)}
              />
            </View>
          ) : null}
        </View>
      </Sheet>

      {toast ? <Toast toast={toast} /> : null}
    </View>
  );
}

/* ── Pick button + preview ───────────────────────────────────────────────── */

interface TranscriptImportFabProps {
  /**
   * "fab" (default) — floating orange button; mount OUTSIDE the ScrollView.
   * "card" — card with a full-width button; mount as a direct child of the
   *   screen container (it carries its own margins), so its toast anchors to
   *   the screen bottom.
   */
  variant?: "fab" | "card";
}

export function TranscriptImportFab({ variant = "fab" }: TranscriptImportFabProps = {}) {
  const c = useThemeColors();
  const isDark = useThemeScheme() === "dark";
  const [preview, setPreview] = useState<TranscriptImportPreview | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const { toast, setToast } = useToast();

  const previewMut = usePreviewImport();
  const confirmMut = useConfirmImport();
  const validCount = preview ? preview.rowCount - preview.errorCount : 0;
  // A second tap before the button re-renders as disabled must not send a
  // second confirm.
  const confirming = useRef(false);

  const pickFile = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: [XLSX_MIME, "application/vnd.ms-excel"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      const name = asset.name ?? "transcript.xlsx";
      if (!/\.xlsx$/i.test(name)) {
        setToast({ kind: "error", message: "Only .xlsx files are accepted. Please choose another file." });
        return;
      }
      // Checked here too: a file over the server's upload limit is refused
      // before the backend can explain why.
      if (asset.size != null && asset.size > MAX_XLSX_BYTES) {
        setToast({ kind: "error", message: "Choose an .xlsx file up to 5 MB." });
        return;
      }
      setFileName(name);
      const data = await previewMut.mutateAsync({
        file: {
          uri: asset.uri,
          name,
          mimeType: asset.mimeType ?? XLSX_MIME,
          file: asset.file, 
        },
      });
      setPreview(data);
    } catch (error) {
      setToast({
        kind: "error",
        message: errorMessageOf(error, "Could not read the file. Please try again."),
      });
    }
  };

  const [templateBusy, setTemplateBusy] = useState(false);
  const getTemplate = async () => {
    setTemplateBusy(true);
    try {
      await saveAndShare(await downloadTemplate(), "faaps-transcript-template.xlsx");
    } catch (error) {
      setToast({ kind: "error", message: errorMessageOf(error, "Could not download the template.") });
    } finally {
      setTemplateBusy(false);
    }
  };

  const confirm = async () => {
    if (!preview || validCount === 0 || confirming.current) return;
    confirming.current = true;
    try {
      const result = await confirmMut.mutateAsync({ importId: preview.importId, skipErrors: preview.errorCount > 0 });
      setToast({
        kind: "success",
        message: `Imported ${result.importedCount} courses.`,
      });
      setPreview(null);
      setFileName(null);
    } catch (error) {
      const message = errorMessageOf(error, "Could not confirm the import. Please try again.");
      if (ALREADY_CONFIRMED.test(message)) {
        // The first tap (or another device) already saved it.
        setToast({ kind: "success", message: "This file was already imported." });
        setPreview(null);
        setFileName(null);
      } else {
        setToast({ kind: "error", message });
      }
    } finally {
      confirming.current = false;
    }
  };

  const errorRows = preview?.rows.filter((r) => r.error) ?? [];

  return (
    <>
      {variant === "card" ? (
        <View
          className="mx-5 mt-4 rounded-md border border-line bg-surface p-5 dark:border-line-dark dark:bg-surface-dark"
          style={cardShadow(isDark)}
        >
          <View className="flex-row items-center gap-3">
            <View className="h-11 w-11 items-center justify-center rounded-full bg-brand-tint dark:bg-brand-tint-dark">
              <FileSpreadsheet size={22} color={c.brandInk} />
            </View>
            <View className="flex-1">
              <Text accessibilityRole="header" className="text-headline text-ink dark:text-ink-dark">
                Import transcript
              </Text>
              <Text className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark">
                Upload your results from an .xlsx file. You will see a preview before anything is
                saved.
              </Text>
            </View>
          </View>
          <Pressable
            onPress={() => void pickFile()}
            disabled={previewMut.isPending}
            accessibilityRole="button"
            accessibilityLabel="Choose an xlsx transcript file"
            style={{ backgroundColor: c.brandFill, opacity: previewMut.isPending ? 0.7 : 1 }}
            className="mt-4 min-h-[44px] flex-row items-center justify-center gap-2 rounded-sm active:opacity-85"
          >
            {previewMut.isPending ? (
              <ActivityIndicator color={c.onBrandFill} />
            ) : (
              <>
                <FileUp size={18} color={c.onBrandFill} />
                <Text className="text-body font-semibold" style={{ color: c.onBrandFill }}>
                  Choose .xlsx file
                </Text>
              </>
            )}
          </Pressable>
          <View className="mt-2">
            <AppButton
              label="Download the template"
              variant="ghost"
              loading={templateBusy}
              onPress={() => void getTemplate()}
            />
          </View>
        </View>
      ) : (
        <Pressable
          onPress={() => void pickFile()}
          disabled={previewMut.isPending}
          accessibilityRole="button"
          accessibilityLabel="Import transcript from an xlsx file"
          style={[{ backgroundColor: c.brandFill }, floatShadow()]}
          className="absolute bottom-6 right-5 h-14 w-14 items-center justify-center rounded-full active:opacity-85"
        >
          {previewMut.isPending ? (
            <ActivityIndicator color={c.onBrandFill} />
          ) : (
            <FileUp size={24} color={c.onBrandFill} />
          )}
        </Pressable>
      )}

      <Sheet open={!!preview} onClose={() => setPreview(null)} maxHeightRatio={0.88}>
        {preview ? (
          <View>
            <View className="flex-row items-center gap-3">
              <View className="h-11 w-11 items-center justify-center rounded-full bg-brand-tint dark:bg-brand-tint-dark">
                <FileSpreadsheet size={22} color={c.brandInk} />
              </View>
              <View className="flex-1">
                <Text accessibilityRole="header" className="text-headline text-ink dark:text-ink-dark">
                  Data preview
                </Text>
                <Text
                  className="mt-0.5 text-xs text-ink-muted dark:text-ink-muted-dark"
                  numberOfLines={1}
                >
                  {fileName ?? "transcript.xlsx"} · {preview.rowCount} rows
                </Text>
              </View>
            </View>

            <View className="mt-4 flex-row gap-3">
              <KpiCard value={validCount} label="valid rows" tone="success" />
              <KpiCard value={preview.errorCount} label="error rows" tone="danger" />
            </View>

            {errorRows.length > 0 ? (
              <View className="mt-4">
                <Text accessibilityRole="header" className="text-callout font-semibold text-ink dark:text-ink-dark">
                  Error rows ({errorRows.length})
                </Text>
                <View className="mt-2 overflow-hidden rounded-sm border border-danger-tint dark:border-danger-tint-dark">
                  {errorRows.map((row) => (
                    <View
                      key={row.rowNumber}
                      className="flex-row items-start gap-2.5 border-b border-rule bg-surface px-3.5 py-2.5 last:border-b-0 dark:border-rule-dark dark:bg-surface-dark"
                    >
                      <View className="mt-0.5 h-6 min-w-6 items-center justify-center rounded-full bg-danger px-1.5 dark:bg-danger-dark">
                        <Text className="text-label font-semibold text-ground dark:text-ground-dark tabular-nums">
                          {row.rowNumber}
                        </Text>
                      </View>
                      <View className="flex-1">
                        <Text className="text-callout font-semibold text-ink tabular-nums dark:text-ink-dark">
                          {row.courseCode || "—"} · {row.semesterCode || "—"}
                        </Text>
                        <Text className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark">
                          {row.error}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
                <Text className="mt-2 text-caption text-danger dark:text-danger-dark">
                  Fix the red rows in the file and choose it again, or import only the {validCount} valid
                  rows and leave these out.
                </Text>
              </View>
            ) : (
              <View className="mt-4 flex-row items-center gap-2.5 rounded-sm bg-success-tint px-4 py-3 dark:bg-success-tint-dark">
                <CheckCircle2 size={20} color={c.success} />
                <Text
                  className="flex-1 text-caption font-semibold text-success dark:text-success-dark"
                >
                  All rows are valid. Tap confirm to add {preview.rowCount} courses to your
                  transcript. A row with the same course, term and attempt as a result you
                  already have updates that result instead of adding a copy.
                </Text>
              </View>
            )}

            <Pressable
              onPress={() => void confirm()}
              disabled={confirmMut.isPending || validCount === 0}
              accessibilityRole="button"
              accessibilityLabel="Confirm import"
              style={{
                backgroundColor: c.brandFill,
                opacity: confirmMut.isPending || validCount === 0 ? 0.55 : 1,
              }}
              className="mt-4 min-h-[44px] flex-row items-center justify-center gap-2 rounded-sm active:opacity-85"
            >
              {confirmMut.isPending ? (
                <ActivityIndicator color={c.onBrandFill} />
              ) : (
                <>
                  <Check size={18} color={c.onBrandFill} />
                  <Text className="text-body font-semibold" style={{ color: c.onBrandFill }}>
                    {preview.errorCount > 0 ? `Import ${validCount} valid rows` : "Confirm import"}
                  </Text>
                </>
              )}
            </Pressable>
            <Pressable
              onPress={() => setPreview(null)}
              className="mt-1 items-center py-3 active:opacity-70"
              hitSlop={10}
            >
              <Text className="text-sm font-semibold text-ink-muted dark:text-ink-muted-dark">
                Cancel
              </Text>
            </Pressable>
          </View>
        ) : null}
      </Sheet>

      {toast ? <Toast toast={toast} /> : null}
    </>
  );
}
