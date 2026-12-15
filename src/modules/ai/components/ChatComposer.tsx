/**
 * The AI chat input, ported from faaps-fe `ChatComposer.tsx`.
 *
 * · Grows with the text, capped at the web limit (`AI_MAX_MESSAGE`), with a
 *   counter that only appears near the limit.
 * · One attachment at a time: a document (.xlsx/.xls/.csv/.pdf/.txt/.md)
 *   or an image (.png/.jpg/.jpeg/.webp), checked here for type and the
 *   backend's 10 MB cap before anything is uploaded.
 * · Enter sends on web; on a phone the keyboard keeps its newline and the
 *   orange button sends.
 *
 * The picked file is handed to the caller as `AiAttachmentInput`, which is
 * what the service turns into a multipart part (`{ uri, name, type }` on
 * native, a real `File` on web) — never a plain object on web.
 */
import { useCallback, useState } from "react";
import { ActivityIndicator, Platform, Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/ui/Text";
import { FileText, Image as ImageIcon, Paperclip, SendHorizontal, X } from "lucide-react-native";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  AI_ALLOWED_EXTENSIONS,
  AI_IMAGE_EXTENSIONS,
  AI_MAX_ATTACHMENT_BYTES,
  AI_MAX_MESSAGE,
  extensionOf,
  validateAttachment,
  type AiAttachmentInput,
} from "@/lib/api/ai";
import { useThemeColors } from "@/theme/colors";

export interface PickedAttachment extends AiAttachmentInput {
  size: number | null;
}

export interface ChatComposerProps {
  value: string;
  onChangeText: (text: string) => void;
  onSend: (content: string, attachment: PickedAttachment | null) => void;
  /** A message is being sent: the field and the button are disabled. */
  sending?: boolean;
  /** The thread has no conversation yet; the first send creates it. */
  disabled?: boolean;
  /** Reports an attachment problem (size/type) to the screen's toast. */
  onError?: (message: string) => void;
  placeholder?: string;
}

const MIME_BY_EXT: Record<string, string> = {
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".xls": "application/vnd.ms-excel",
  ".csv": "text/csv",
  ".pdf": "application/pdf",
  ".txt": "text/plain",
  ".md": "text/markdown",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

function mimeOf(name: string, fallback?: string | null): string {
  return MIME_BY_EXT[extensionOf(name)] ?? fallback ?? "application/octet-stream";
}

function prettySize(bytes: number | null): string {
  if (bytes == null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ChatComposer({
  value,
  onChangeText,
  onSend,
  sending = false,
  disabled = false,
  onError,
  placeholder = "Ask about your study programme…",
}: ChatComposerProps) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const [attachment, setAttachment] = useState<PickedAttachment | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const isImage = attachment ? (AI_IMAGE_EXTENSIONS as readonly string[]).includes(extensionOf(attachment.name)) : false;

  const locked = sending || disabled;
  const trimmed = value.trim();
  const overLimit = value.length > AI_MAX_MESSAGE;
  const canSend = !!trimmed && !locked && !overLimit;

  const submit = useCallback(() => {
    if (!canSend) return;
    onSend(trimmed, attachment);
    setAttachment(null);
  }, [attachment, canSend, onSend, trimmed]);

  const accept = useCallback(
    (picked: PickedAttachment) => {
      const problem = validateAttachment({ name: picked.name, size: picked.size });
      if (problem) {
        onError?.(problem);
        return false;
      }
      setAttachment(picked);
      return true;
    },
    [onError],
  );

  const pickDocument = useCallback(async () => {
    setPickerOpen(false);
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: Object.values(MIME_BY_EXT),
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      const name = asset.name ?? "attachment";
      accept({
        uri: asset.uri,
        name,
        type: asset.mimeType ?? mimeOf(name),
        size: asset.size ?? null,
        // Web: the picker already hands over a real `File`; native has none.
        file: asset.file ?? null,
      });
    } catch {
      onError?.("Could not read that file. Please try again.");
    }
  }, [accept, onError]);

  const pickImage = useCallback(async () => {
    setPickerOpen(false);
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      const name = asset.fileName ?? `image${extensionOf(asset.uri) || ".jpg"}`;
      if (!(AI_IMAGE_EXTENSIONS as readonly string[]).includes(extensionOf(name))) {
        onError?.(`Unsupported image type. Allowed: ${AI_IMAGE_EXTENSIONS.join(", ")}.`);
        return;
      }
      accept({
        uri: asset.uri,
        name,
        type: asset.mimeType ?? mimeOf(name),
        size: asset.fileSize ?? null,
        file: asset.file ?? null,
      });
    } catch {
      onError?.("FAAPS cannot open your photos. Allow photo access in your settings and try again.");
    }
  }, [accept, onError]);

  return (
    <View
      className="border-t border-line bg-surface px-4 pt-3 dark:border-line-dark dark:bg-surface-dark"
      style={{ paddingBottom: Math.max(insets.bottom, 12) }}
    >
      {attachment ? (
        <View className="mb-2 flex-row items-center gap-2 self-start rounded-md border border-line bg-raised px-2.5 py-1.5 dark:border-line-dark dark:bg-raised-dark">
          {isImage ? (
            <ImageIcon size={14} color={c.brandInk} />
          ) : (
            <FileText size={14} color={c.brandInk} />
          )}
          <Text className="max-w-[200px] text-label text-ink dark:text-ink-dark" numberOfLines={1}>
            {attachment.name}
          </Text>
          {attachment.size != null ? (
            <Text className="text-label text-ink-muted dark:text-ink-muted-dark">{prettySize(attachment.size)}</Text>
          ) : null}
          <Pressable
            onPress={() => setAttachment(null)}
            accessibilityRole="button"
            accessibilityLabel="Remove the attachment"
            hitSlop={8}
            className="h-6 w-6 items-center justify-center active:opacity-70"
          >
            <X size={15} color={c.inkMuted} />
          </Pressable>
        </View>
      ) : null}

      {pickerOpen ? (
        <View className="mb-2 flex-row gap-2">
          <Pressable
            onPress={() => void pickDocument()}
            accessibilityRole="button"
            accessibilityLabel="Attach a document"
            className="min-h-[44px] flex-row items-center gap-1.5 rounded-md border border-line bg-surface px-3 active:opacity-70 dark:border-line-dark dark:bg-surface-dark"
          >
            <FileText size={14} color={c.brandInk} />
            <Text className="text-label text-ink dark:text-ink-dark">Document</Text>
          </Pressable>
          <Pressable
            onPress={() => void pickImage()}
            accessibilityRole="button"
            accessibilityLabel="Attach an image"
            className="min-h-[44px] flex-row items-center gap-1.5 rounded-md border border-line bg-surface px-3 active:opacity-70 dark:border-line-dark dark:bg-surface-dark"
          >
            <ImageIcon size={14} color={c.brandInk} />
            <Text className="text-label text-ink dark:text-ink-dark">Image</Text>
          </Pressable>
        </View>
      ) : null}

      <View className="flex-row items-end gap-2">
        <Pressable
          onPress={() => setPickerOpen((open) => !open)}
          disabled={locked}
          accessibilityRole="button"
          accessibilityLabel="Attach a file"
          accessibilityState={{ disabled: locked, expanded: pickerOpen }}
          hitSlop={6}
          className="h-12 w-11 items-center justify-center active:opacity-70"
          style={{ opacity: locked ? 0.4 : 1 }}
        >
          <Paperclip size={20} color={c.inkMuted} />
        </Pressable>

        <View className="flex-1">
          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={c.inkFaint}
            multiline
            editable={!locked}
            onSubmitEditing={Platform.OS === "web" ? submit : undefined}
            blurOnSubmit={Platform.OS === "web"}
            returnKeyType={Platform.OS === "web" ? "send" : "default"}
            accessibilityLabel="Type a question for the AI assistant"
            className="max-h-[120px] px-4 py-3 text-callout text-ink dark:text-ink-dark"
            style={{
              borderRadius: 20,
              borderWidth: 1,
              borderColor: overLimit ? c.danger : c.line,
              backgroundColor: c.ground,
              minHeight: 48,
            }}
          />
          {value.length > AI_MAX_MESSAGE - 200 ? (
            <Text
              className="mt-1 self-end pr-2 text-label tabular-nums"
              style={{ color: overLimit ? c.danger : c.inkFaint }}
            >
              {value.length}/{AI_MAX_MESSAGE}
            </Text>
          ) : null}
        </View>

        <Pressable
          onPress={submit}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel={sending ? "Sending your question" : "Send question"}
          accessibilityState={{ disabled: !canSend, busy: sending }}
          className="items-center justify-center active:opacity-80"
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: canSend ? c.brandFill : c.raised,
          }}
        >
          {sending ? (
            <ActivityIndicator color={c.onBrandFill} size="small" />
          ) : (
            <SendHorizontal size={20} color={canSend ? c.onBrandFill : c.inkFaint} />
          )}
        </Pressable>
      </View>

      <Text className="mt-1.5 text-label text-ink-faint dark:text-ink-faint-dark">
        {AI_ALLOWED_EXTENSIONS.join(" · ")} · up to {AI_MAX_ATTACHMENT_BYTES / (1024 * 1024)} MB
      </Text>
    </View>
  );
}
