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
import { ActivityIndicator, FlatList, Modal, Pressable, Text, View } from "react-native";
import { MessageCircle, Plus, Trash2, X } from "lucide-react-native";

import type { AiConversation } from "@/types/ai";

import { useThemeColors } from "@/theme/colors";
export const DRAWER_FPT_ORANGE = "#F37021";
const FPT_ORANGE = DRAWER_FPT_ORANGE;
const MUTED = "#6B7280";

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
        >
          {/* Header */}
          <View className="flex-row items-center justify-between px-5 pb-3 pt-14">
            <Text
              accessibilityRole="header"
              className="text-[17px] text-ink dark:text-ink-dark"
              style={{ fontWeight: "700" }}
            >
              Conversations
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close conversations"
              hitSlop={10}
              className="h-10 w-10 items-center justify-center rounded-full active:opacity-70"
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
              className="flex-row items-center justify-center gap-2 active:opacity-80"
              style={{
                height: 48,
                borderRadius: 12,
                borderWidth: 1.5,
                borderColor: FPT_ORANGE,
                backgroundColor: c.surface,
              }}
            >
              {creating ? (
                <ActivityIndicator color={FPT_ORANGE} size="small" />
              ) : (
                <Plus size={18} color={FPT_ORANGE} />
              )}
              <Text
                className="text-[15px]"
                style={{ color: FPT_ORANGE, fontWeight: "600" }}
              >
                {creating ? "Creating…" : "New conversation"}
              </Text>
            </Pressable>
          </View>

          {/* List */}
          <FlatList
            data={conversations}
            keyExtractor={(c) => c.id}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
            ItemSeparatorComponent={() => <View className="h-3" />}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View className="items-center px-6 pt-10">
                <View
                  className="h-14 w-14 items-center justify-center rounded-full"
                  style={{ backgroundColor: c.raised }}
                >
                  <MessageCircle size={24} color={MUTED} />
                </View>
                <Text
                  className="mt-3 text-center text-[14px] text-ink dark:text-ink-dark"
                  style={{ fontWeight: "600" }}
                >
                  No conversations yet
                </Text>
                <Text
                  className="mt-1 text-center text-[13px] leading-5 text-ink-muted dark:text-ink-muted-dark"
                >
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
                  accessibilityLabel={`Open conversation ${item.title}`}
                  className="active:opacity-80"
                  style={{
                    borderRadius: 16,
                    backgroundColor: c.surface,
                    padding: 16,
                    borderWidth: active ? 1.5 : 0,
                    borderColor: active ? FPT_ORANGE : "transparent",
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: 0.05,
                    shadowRadius: 3,
                    elevation: 1,
                  }}
                >
                  <View className="flex-row items-start gap-3">
                    <View
                      className="mt-0.5 h-9 w-9 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: active ? FPT_ORANGE : c.raised,
                      }}
                    >
                      <MessageCircle
                        size={17}
                        color={active ? "#FFFFFF" : MUTED}
                      />
                    </View>
                    <View className="flex-1">
                      <Text
                        className="text-[15px] leading-5"
                        numberOfLines={2}
                        style={{ color: c.ink, fontWeight: "600" }}
                      >
                        {item.title || "New conversation"}
                      </Text>
                      <Text
                        className="mt-1 text-[12px] text-ink-muted dark:text-ink-muted-dark"
                      >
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
                        hitSlop={8}
                        className="h-8 w-8 items-center justify-center rounded-full active:opacity-70"
                        style={{ backgroundColor: c.raised }}
                      >
                        {deletingId === item.id ? (
                          <ActivityIndicator size="small" color={MUTED} />
                        ) : (
                          <Trash2 size={15} color={MUTED} />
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
          accessibilityLabel="Close"
          className="h-full flex-1"
          style={{ backgroundColor: "rgba(0,0,0,0.35)" }}
        />
      </View>
    </Modal>
  );
}
