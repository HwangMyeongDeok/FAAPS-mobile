/**
 * FE-S-4 — Course catalogue.
 * Container keeps data hooks; rows live in `src/modules/courses/`.
 */

import { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Search, X } from "lucide-react-native";

import { ScreenHeader, goBack } from "@/components/ScreenHeader";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Input } from "@/components/ui/input";
import { SkeletonBlock } from "@/components/ui/SkeletonBlock";
import { useCourses } from "@/lib/queries/course";
import { CourseDetailSheet } from "@/modules/curriculum";
import { CourseListItem, useDebounce } from "@/modules/courses";
import type { Course } from "@/types/course";
import { useThemeColors } from "@/theme/colors";

/** Skeleton rows that keep the list's shape while the first page loads. */
function CourseListSkeleton() {
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Loading courses" className="gap-2">
      {[0, 1, 2, 3, 4].map((i) => (
        <SkeletonBlock key={i} height={76} radius={12} />
      ))}
    </View>
  );
}

export default function CoursesScreen() {
  const c = useThemeColors();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);

  const debouncedQuery = useDebounce(searchQuery, 300);
  const params = useMemo(
    () => ({ search: debouncedQuery || undefined, size: 20 }),
    [debouncedQuery],
  );

  const {
    data,
    isLoading,
    isError,
    refetch,
    isRefetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useCourses(params);

  const courses = useMemo(() => data?.pages.flatMap((p) => p) ?? [], [data]);

  const handleLoadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handleCoursePress = useCallback((course: Course) => {
    setSelectedCourseId(course.id);
  }, []);

  const clearSearch = useCallback(() => setSearchQuery(""), []);

  return (
    <SafeAreaView className="flex-1 bg-ground dark:bg-ground-dark" edges={["top"]}>
      <ScreenHeader
        title="Course catalogue"
        subtitle="Search and explore every course in the catalogue"
        onBack={goBack}
      />

      <View className="px-5 pb-3 pt-3">
        <Input
          accessibilityLabel="Search courses"
          placeholder="Search by course code or name…"
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          leftElement={<Search size={20} color={c.inkMuted} />}
          rightElement={
            searchQuery.length > 0 ? (
              <Pressable
                onPress={clearSearch}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Clear the search"
                className="active:opacity-60"
              >
                <X size={18} color={c.inkMuted} />
              </Pressable>
            ) : undefined
          }
        />
      </View>

      {isError && !isLoading ? (
        <View className="flex-1 px-5 pt-2">
          <ErrorState
            title="Could not load the course list"
            message="Check your connection and try again."
            onRetry={() => void refetch()}
            retrying={isRefetching}
          />
        </View>
      ) : (
        <FlatList
          data={courses}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
          ItemSeparatorComponent={() => <View className="h-2" />}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          initialNumToRender={8}
          windowSize={7}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
              tintColor={c.brand}
            />
          }
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            isFetchingNextPage ? (
              <View className="gap-2 pt-2">
                <SkeletonBlock height={76} radius={12} />
                <SkeletonBlock height={76} radius={12} />
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            isLoading ? (
              <CourseListSkeleton />
            ) : (
              <EmptyState
                icon={<Search size={24} color={c.inkMuted} />}
                muted
                title="No courses found"
                message={
                  searchQuery
                    ? `Nothing matches "${searchQuery}". Try another code or name.`
                    : "The catalogue is empty right now."
                }
                actionLabel={searchQuery ? "Clear search" : undefined}
                onAction={searchQuery ? clearSearch : undefined}
              />
            )
          }
          renderItem={({ item }) => <CourseListItem course={item} onPress={handleCoursePress} />}
        />
      )}

      <CourseDetailSheet courseId={selectedCourseId} onClose={() => setSelectedCourseId(null)} />
    </SafeAreaView>
  );
}
