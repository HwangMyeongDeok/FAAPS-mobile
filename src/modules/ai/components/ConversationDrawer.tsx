/**
 * GAP-5 — ConversationDrawer: the student's AI conversations.
 *
 * Opened from the menu button in the `AiChatView` header. All data logic
 * (fetch / create / delete) stays in the container; this only renders props.
 *
 * DESIGN (bắt buộc):
 * - Nền #FAFAFA, text #1A1A1A / #6B7280, accent cam FPT #F37021.
 * - Card bo 16px, shadow 0 1px 3px rgba(0,0,0,0.05).
 * - Nút "Đoạn chat mới" bo 12px, cao 48px, font 600, viền cam.
 * - Icon lucide-react-native. Không gradient, không neon, nhiều whitespace.
 */
import { ActivityIndicator, FlatList, Modal, Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { MessageCircle, Plus, Trash2, X } from "lucide-react-native";

import type { AiConversation } from "@/types/ai";

import { useThemeColors } from "@/theme/colors";

/** "2h ago" / "3d ago" — short relative time. */
export function timeAgoShort(iso: string | null): string {
  if (!iso) return "No messages yet";
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "";
  const diff = Date.now() - time;
  if (diff < 0) return "Just now";
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-GB");
}

interface ConversationDrawerProps {
  open: boolean;
  onClose: () => void;
  conversations: AiConversation[];
  activeId: string | null;
  creating: boolean;
  /** Conversation currently being deleted (shows a spinner on its row). */
  deletingId?: string | null;
  onNew: () => void;
  onSelect: (id: string) => void;
  onDelete?: (conversation: AiConversation) => void;
}

export function ConversationDrawer({
  open,
  onClose,
  conversations,
  activeId,
  creating,
  deletingId,
  onNew,
  onSelect,
  onDelete,
}: ConversationDrawerProps) {
  const c = useThemeColors();
  return (
    <Modal
      visible={open}
      animationType="slide"
      transparent
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View className="flex-1 flex-row">
        {/* Left panel */}
        <View
          className="h-full w-[85%] max-w-[340px] bg-ground dark:bg-ground-dark"
          accessibilityViewIsModal
        >
          {/* Header */}
          <View className="flex-row items-center justify-between px-5 pb-3 pt-14">
            <Text
              accessibilityRole="header"
              className="text-[17px] font-bold text-ink dark:text-ink-dark"
            >
              Conversations
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close conversations"
              hitSlop={10}
              className="h-11 w-11 items-center justify-center rounded-full active:opacity-70"
              style={{ backgroundColor: c.raised }}
            >
              <X size={20} color={c.ink} />
            </Pressable>
          </View>

          {/* New conversation button */}
          <View className="px-5 pb-4">
            <Pressable
              onPress={onNew}
              disabled={creating}
              accessibilityRole="button"
              accessibilityLabel="Start a new conversation"
              accessibilityState={{ disabled: creating, busy: creating }}
              className="flex-row items-center justify-center gap-2 rounded-md active:opacity-80"
              style={{
                minHeight: 48,
                borderWidth: 1,
                borderColor: c.brand,
                backgroundColor: c.surface,
                opacity: creating ? 0.6 : 1,
              }}
            >
              {creating ? (
                <ActivityIndicator color={c.brand} size="small" />
              ) : (
                <Plus size={18} color={c.brand} />
              )}
              <Text className="text-[15px] font-semibold" style={{ color: c.brandInk }}>
                {creating ? "Creating…" : "New conversation"}
              </Text>
            </Pressable>
          </View>

          {/* List */}
          <FlatList
            data={conversations}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
            ItemSeparatorComponent={() => <View className="h-3" />}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View className="items-center px-6 pt-10">
                <View
                  className="h-14 w-14 items-center justify-center rounded-full"
                  style={{ backgroundColor: c.raised }}
                >
                  <MessageCircle size={24} color={c.inkMuted} />
                </View>
                <Text className="mt-3 text-center text-[14px] font-semibold text-ink dark:text-ink-dark">
                  No conversations yet
                </Text>
                <Text className="mt-1 text-center text-[13px] leading-5 text-ink-muted dark:text-ink-muted-dark">
                  Tap “New conversation” to start asking the AI assistant.
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const active = item.id === activeId;
              return (
                <Pressable
                  onPress={() => onSelect(item.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Open conversation ${item.title || "New conversation"}`}
                  accessibilityState={{ selected: active }}
                  className="active:opacity-80"
                  style={{
                    borderRadius: 12,
                    backgroundColor: c.surface,
                    padding: 16,
                    borderWidth: active ? 1.5 : 1,
                    borderColor: active ? c.brand : c.line,
                  }}
                >
                  <View className="flex-row items-start gap-3">
                    <View
                      className="mt-0.5 h-9 w-9 items-center justify-center rounded-full"
                      style={{ backgroundColor: active ? c.brandTint : c.raised }}
                    >
                      <MessageCircle size={17} color={active ? c.brandInk : c.inkMuted} />
                    </View>
                    <View className="flex-1">
                      <Text
                        className="text-[15px] font-semibold leading-5 text-ink dark:text-ink-dark"
                        numberOfLines={2}
                      >
                        {item.title || "New conversation"}
                      </Text>
                      <Text className="mt-1 text-[12px] text-ink-muted dark:text-ink-muted-dark">
                        {item.messageCount} message{item.messageCount === 1 ? "" : "s"} ·{" "}
                        {timeAgoShort(item.lastMessageAt)}
                      </Text>
                    </View>
                    {onDelete ? (
                      <Pressable
                        onPress={() => onDelete(item)}
                        disabled={deletingId === item.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Delete conversation ${item.title || "New conversation"}`}
                        accessibilityState={{ disabled: deletingId === item.id, busy: deletingId === item.id }}
                        hitSlop={8}
                        className="h-11 w-11 items-center justify-center rounded-full active:opacity-70"
                        style={{ backgroundColor: c.raised }}
                      >
                        {deletingId === item.id ? (
                          <ActivityIndicator size="small" color={c.inkMuted} />
                        ) : (
                          <Trash2 size={16} color={c.inkMuted} />
                        )}
                      </Pressable>
                    ) : null}
                  </View>
                </Pressable>
              );
            }}
          />
        </View>

        {/* Backdrop — tap outside to close */}
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close conversations"
          className="h-full flex-1 bg-black/40"
        />
      </View>
    </Modal>
  );
}
