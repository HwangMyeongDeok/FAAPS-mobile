/**
 * FE-S-9 — In-app notification centre, pushed above the tab bar from the
 * dashboard bell. Container keeps data hooks; visuals live in
 * `src/modules/notifications/`.
 */

import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { BellOff } from "lucide-react-native";

import { ScreenHeader, goBack } from "@/components/ScreenHeader";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/ui/states";
import { useThemeColors } from "@/theme/colors";
import { confirmAction } from "@/lib/confirm";
import {
  useClearAllNotifications,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationPages,
  useUnreadCount,
} from "@/lib/queries/notifications";
import type { NotificationFilter } from "@/modules/notifications/format";
import { FilterChip } from "@/modules/notifications/components/FilterChip";
import { NotificationRow } from "@/modules/notifications/components/NotificationRow";
import type { AppNotification } from "@/types";

export default function NotificationsScreen() {
  const c = useThemeColors();
  const {
    data,
    isLoading,
    isError,
    isRefetching,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useNotificationPages();
  const { data: serverUnread, refetch: refetchUnread } = useUnreadCount();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const clearAll = useClearAllNotifications();
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const tint = c.brandTint;
  const tintInk = c.brandInk;
  const dotRead = c.line;
  const chevron = c.inkFaint;

  const notifications = useMemo(() => {
    // Pages can overlap when new notifications arrive between two loads.
    const seen = new Set<string>();
    return (data?.pages ?? []).flatMap((p) => p.items).filter((n) => {
      if (seen.has(n.id)) return false;
      seen.add(n.id);
      return true;
    });
  }, [data]);
  const total = data?.pages[0]?.totalElements ?? notifications.length;
  // The server count also covers pages that are not loaded yet.
  const unreadCount = serverUnread ?? notifications.filter((n) => !n.isRead).length;

  const onClearAll = async () => {
    const ok = await confirmAction(
      "Clear all notifications?",
      "This removes every notification, read or not. It cannot be undone.",
      "Clear all",
    );
    if (!ok) return;
    clearAll.mutate(undefined, {
      onError: () => setToast("Could not clear notifications. Please try again."),
    });
  };
  const visible = useMemo(
    () => (filter === "unread" ? notifications.filter((n) => !n.isRead) : notifications),
    [filter, notifications],
  );

  const onUnreadTap = (n: AppNotification) => markRead.mutate(n.id);

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <ScreenHeader
        title="Notifications"
        onBack={goBack}
        subtitle={
          unreadCount > 0 ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}` : "You are all caught up"
        }
        right={
          unreadCount > 0 ? (
            <Pressable
              onPress={() => markAllRead.mutate()}
              disabled={markAllRead.isPending}
              accessibilityRole="button"
              accessibilityLabel="Mark all notifications as read"
              accessibilityState={{ disabled: markAllRead.isPending, busy: markAllRead.isPending }}
              hitSlop={8}
              className="min-h-[44px] justify-center rounded-full px-3.5 active:opacity-70"
              style={{ backgroundColor: tint }}
            >
              <Text className="text-xs font-bold" style={{ color: tintInk }}>
                Mark all read
              </Text>
            </Pressable>
          ) : null
        }
      />

      <View className="flex-row gap-2 px-5 pt-4">
        <FilterChip label="All" count={total} active={filter === "all"} onPress={() => setFilter("all")} />
        <FilterChip label="Unread" count={unreadCount} active={filter === "unread"} onPress={() => setFilter("unread")} />
        <View className="flex-1" />
        {notifications.length > 0 ? (
          <Pressable
            onPress={() => void onClearAll()}
            disabled={clearAll.isPending}
            accessibilityRole="button"
            accessibilityLabel="Clear all notifications"
            accessibilityState={{ disabled: clearAll.isPending, busy: clearAll.isPending }}
            hitSlop={8}
            className="min-h-[44px] justify-center px-1 active:opacity-70"
          >
            <Text className="text-xs font-semibold text-ink-muted dark:text-ink-muted-dark">
              {clearAll.isPending ? "Clearing…" : "Clear all"}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {isLoading ? (
        <View className="flex-1 px-5 pt-4">
          <LoadingBlock message="Loading notifications…" rows={4} />
        </View>
      ) : isError ? (
        <View className="flex-1 px-5 pt-4">
          <ErrorState
            title="Could not load notifications"
            onRetry={() => void refetch()}
            retrying={isRefetching}
          />
        </View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(n) => n.id}
          contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
          ItemSeparatorComponent={() => <View className="h-px bg-rule dark:bg-rule-dark" />}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching && !isFetchingNextPage}
              onRefresh={() => {
                void refetch();
                void refetchUnread();
              }}
              tintColor={c.brand}
            />
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
          }}
          ListFooterComponent={
            isFetchingNextPage ? (
              <View className="py-4">
                <ActivityIndicator color={c.brand} accessibilityLabel="Loading more notifications" />
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <EmptyState
              muted
              bare
              icon={<BellOff size={22} color={c.inkMuted} />}
              title={filter === "unread" ? "No unread notifications" : "No notifications yet"}
              message={
                filter === "unread"
                  ? "Everything here has been read already."
                  : "When your advisor replies or a study plan is updated, it shows up here."
              }
            />
          }
          renderItem={({ item }) => (
            <NotificationRow
              item={item}
              tint={tint}
              tintInk={tintInk}
              dotRead={dotRead}
              chevron={chevron}
              onUnreadTap={onUnreadTap}
              onBadLink={() => setToast("That notification link is not available in the app.")}
            />
          )}
        />
      )}

      {toast ? (
        <View className="absolute bottom-6 left-5 right-5 items-center" pointerEvents="none">
          <View
            accessibilityLiveRegion="polite"
            className="rounded-full bg-ink px-4 py-2.5 dark:bg-ink-dark"
          >
            <Text className="text-xs font-semibold text-ground dark:text-ground-dark">{toast}</Text>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}
