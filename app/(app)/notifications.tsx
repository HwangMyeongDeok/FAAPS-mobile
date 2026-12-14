/**
 * FE-S-9 — In-app notification centre, pushed above the tab bar from the
 * dashboard bell. Container keeps data hooks; visuals live in
 * `src/modules/notifications/`.
 */

import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, useColorScheme, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ScreenHeader, goBack } from "@/components/ScreenHeader";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/feedback";
import { confirmAction } from "@/lib/confirm";
import {
  useClearAllNotifications,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationPages,
  useUnreadCount,
} from "@/lib/queries/notifications";
import { ORANGE, ORANGE_DEEP, type NotificationFilter } from "@/modules/notifications/format";
import { FilterChip } from "@/modules/notifications/components/FilterChip";
import { NotificationRow } from "@/modules/notifications/components/NotificationRow";
import type { AppNotification } from "@/types";

export default function NotificationsScreen() {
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
  const isDark = useColorScheme() === "dark";

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const tint = isDark ? "#2E1C0E" : "#FFF1E7";
  const tintInk = isDark ? "#FFA371" : ORANGE_DEEP;
  const dotRead = isDark ? "#4A423B" : "#D6CCC3";
  const chevron = isDark ? "#4A423B" : "#C3B8AD";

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
              hitSlop={8}
              className="rounded-full px-3 py-2 active:opacity-70"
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
            hitSlop={8}
            className="justify-center px-1 active:opacity-70"
          >
            <Text className="text-xs font-semibold text-ink-muted dark:text-ink-muted-dark">
              {clearAll.isPending ? "Clearing…" : "Clear all"}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {isLoading ? (
        <View className="flex-1 px-5 pt-4">
          <LoadingBlock message="Loading notifications…" />
        </View>
      ) : isError ? (
        <View className="flex-1 px-5 pt-4">
          <ErrorBlock
            title="Could not load notifications"
            message="Check your connection and try again."
            onRetry={() => refetch()}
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
              tintColor={ORANGE}
            />
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
          }}
          ListFooterComponent={
            isFetchingNextPage ? (
              <View className="py-4">
                <ActivityIndicator color={ORANGE} />
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <EmptyBlock
              icon="bell-check-outline"
              title={filter === "unread" ? "No unread notifications" : "No notifications yet"}
              message="When your advisor replies or a study plan is updated, it shows up here."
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
          <View className="rounded-full px-4 py-2.5" style={{ backgroundColor: isDark ? "#1B1815" : "#1A1A1A" }}>
            <Text className="text-xs font-semibold text-white">{toast}</Text>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}
