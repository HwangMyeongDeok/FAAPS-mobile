import { View } from "react-native";
import { Text } from "@/components/ui/Text";
import { ArrowUp, CheckCircle2, GraduationCap } from "lucide-react-native";

import { router } from "expo-router";

import { AppButton } from "@/components/ui/AppButton";
import { Badge, Separator, Sheet } from "@/components/ui";
import { ErrorState } from "@/components/ui/states";
import { SkeletonBlock } from "@/components/ui/SkeletonBlock";
import { useCourseDetail } from "@/lib/queries/course";
import type { CoursePrerequisite } from "@/types/course";
import { useThemeColors } from "@/theme/colors";
import { categoryBadgeVariant, courseCategoryVisual } from "./CourseTypeIcon";

/**
 * The curriculum-only facts about a course.
 *
 * These live on the curriculum row, not on the course record, so they are
 * passed in separately and rendered above the API detail.
 */
export interface CourseCurriculumMeta {
  /** The semester this course belongs to inside the curriculum. */
  semester: number;
  /** Whether the course is mandatory for the curriculum. */
  mandatory: boolean;
  /** The elective group, when the course belongs to one. */
  groupName: string | null;
  /** Whether the student has already completed the course. */
  completed: boolean;
  /** Whether the student is taking it this term. */
  studying?: boolean;
}

interface CourseDetailSheetProps {
  /** The course id (UUID) — `null` closes the sheet. */
  courseId: string | null;
  onClose: () => void;
  /** Curriculum facts, when the sheet is opened from the curriculum tab. */
  curriculumMeta?: CourseCurriculumMeta;
}

/**
 * Course detail — one sheet, one source of truth.
 *
 * The sheet fetches the full record from `GET /api/student/courses/{id}`,
 * so the description, the objectives, the learning outcomes and the
 * prerequisites are the real ones from the backend. The course catalogue
 * tab and the curriculum tab both open this, so a course reads the same
 * wherever the student meets it.
 */
export function CourseDetailSheet({
  courseId,
  onClose,
  curriculumMeta,
}: CourseDetailSheetProps) {
  const { data: detail, isLoading, isError, refetch } = useCourseDetail(courseId);

  return (
    <Sheet open={!!courseId} onClose={onClose}>
      {isLoading ? (
        <View accessibilityRole="progressbar" accessibilityLabel="Loading the course">
          <View className="flex-row items-start gap-3">
            <SkeletonBlock height={48} width={48} radius={8} />
            <View className="flex-1 gap-2">
              <SkeletonBlock height={20} width="70%" />
              <SkeletonBlock height={14} width="45%" />
            </View>
          </View>
          <View className="mt-5 gap-2">
            <SkeletonBlock height={14} />
            <SkeletonBlock height={14} width="90%" />
            <SkeletonBlock height={14} width="80%" />
          </View>
        </View>
      ) : isError ? (
        <View className="py-4">
          <ErrorState
            title="Could not load this course"
            message="The details could not be fetched from the server."
            onRetry={() => void refetch()}
          />
        </View>
      ) : detail ? (
        <CourseDetailContent
          detail={detail}
          curriculumMeta={curriculumMeta}
          onOpenPlan={() => {
            onClose();
            router.push({ pathname: "/(app)/course-plan", params: { courseId: detail.course.id } });
          }}
        />
      ) : (
        <View className="items-center py-8">
          <Text className="text-callout text-ink-muted dark:text-ink-muted-dark">
            Course information not found.
          </Text>
        </View>
      )}
    </Sheet>
  );
}

/* ── The detail body ───────────────────────────────────────────────────── */

function CourseDetailContent({
  detail,
  curriculumMeta,
  onOpenPlan,
}: {
  detail: NonNullable<ReturnType<typeof useCourseDetail>["data"]>;
  curriculumMeta?: CourseCurriculumMeta;
  onOpenPlan: () => void;
}) {
  const { course, prerequisites } = detail;
  const cat = courseCategoryVisual(course.category);
  const c = useThemeColors();

  // The prerequisites come as a flat list; the group number tells us which
  // ones are alternatives of each other.
  const groups = groupPrerequisites(prerequisites);

  return (
    <View>
      {/* Header */}
      <View className="mb-4 flex-row items-start gap-3">
        <View className="h-12 w-12 items-center justify-center rounded-sm bg-brand-tint dark:bg-brand-tint-dark">
          <GraduationCap size={24} color={c.brandInk} />
        </View>
        <View className="flex-1">
          <Text accessibilityRole="header" className="text-headline text-ink dark:text-ink-dark" numberOfLines={2}>
            {course.name}
          </Text>
          <Text className="mt-0.5 text-caption text-ink-muted dark:text-ink-muted-dark">
            {course.code} · {course.credits} credits
          </Text>
        </View>
        <Badge variant={categoryBadgeVariant(course.category)}>{cat.label}</Badge>
      </View>

      {/* Curriculum facts — only present when opened from the curriculum. */}
      {curriculumMeta ? (
        <>
          <Separator className="my-3" />
          <View className="gap-3">
            <InfoRow
              label="Planned semester"
              value={`Semester ${curriculumMeta.semester}`}
            />
            <InfoRow
              label="Status"
              value={curriculumMeta.completed ? "Completed" : curriculumMeta.studying ? "In progress" : "Not completed"}
              tone={curriculumMeta.completed ? "success" : "muted"}
            />
            <InfoRow
              label="Type"
              value={curriculumMeta.mandatory ? "Required" : "Elective"}
            />
            {curriculumMeta.groupName ? (
              <InfoRow label="Elective group" value={curriculumMeta.groupName} />
            ) : null}
            <AppButton label="Tasks and marks" variant="accentOutline" onPress={onOpenPlan} />
          </View>
        </>
      ) : null}

      <Separator className="my-3" />

      {/* Description */}
      {course.description ? (
        <>
          <Text className="mb-1 text-callout font-semibold text-ink dark:text-ink-dark">
            Description
          </Text>
          <Text className="mb-3 text-callout text-ink-muted dark:text-ink-muted-dark">
            {course.description}
          </Text>
        </>
      ) : null}

      {/* Objectives */}
      {course.objectives ? (
        <>
          <Text className="mb-1 text-callout font-semibold text-ink dark:text-ink-dark">
            Objectives
          </Text>
          <Text className="mb-3 text-callout text-ink-muted dark:text-ink-muted-dark">
            {course.objectives}
          </Text>
        </>
      ) : null}

      {/* Learning outcomes */}
      {course.learningOutcomes ? (
        <>
          <Text className="mb-1 text-callout font-semibold text-ink dark:text-ink-dark">
            Learning outcomes
          </Text>
          <Text className="mb-3 text-callout text-ink-muted dark:text-ink-muted-dark">
            {course.learningOutcomes}
          </Text>
        </>
      ) : null}

      <Separator className="my-3" />

      {/* Prerequisites */}
      <Text className="mb-2 text-callout font-semibold text-ink dark:text-ink-dark">
        Prerequisites
      </Text>
      {prerequisites.length === 0 ? (
        <View className="mb-3 flex-row items-center gap-2">
          <CheckCircle2 size={16} color={c.success} />
          <Text className="text-callout text-success dark:text-success-dark">
            No prerequisites required.
          </Text>
        </View>
      ) : (
        <View className="mb-3 gap-2">
          {groups.map((group) => (
            <View key={group.groupNo} className="gap-2">
              {group.courses.map((prereq) => (
                <View
                  key={prereq.id}
                  className="flex-row items-center gap-2 rounded-sm bg-raised px-3 py-2 dark:bg-raised-dark"
                >
                  <ArrowUp size={14} color={c.inkMuted} />
                  <Text className="flex-1 text-callout text-ink dark:text-ink-dark">
                    {prereq.courseCode} – {prereq.courseName}
                  </Text>
                  {prereq.minimumScore != null ? (
                    <Badge variant="secondary" className="px-1.5 py-0">
                      ≥ {prereq.minimumScore}
                    </Badge>
                  ) : null}
                  {prereq.type === "CO_REQUISITE" ? (
                    <Badge variant="outline" className="px-1.5 py-0">
                      Co-req
                    </Badge>
                  ) : null}
                </View>
              ))}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/* ── Helpers ────────────────────────────────────────────────────────────── */

/**
 * Group the prerequisites by their group number.
 *
 * The backend documents the semantics: courses in the same group are
 * alternatives (the student needs one of them), while courses in different
 * groups are all required.
 */
function groupPrerequisites(
  prerequisites: CoursePrerequisite[],
): { groupNo: number; courses: CoursePrerequisite[] }[] {
  const map = new Map<number, CoursePrerequisite[]>();
  for (const p of prerequisites) {
    const list = map.get(p.groupNo) ?? [];
    list.push(p);
    map.set(p.groupNo, list);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a - b)
    .map(([groupNo, courses]) => ({ groupNo, courses }));
}

function InfoRow({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "success" | "muted";
}) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className="text-sm text-ink-muted dark:text-ink-muted-dark">
        {label}
      </Text>
      <Text
        className={
          tone === "success"
            ? "text-sm font-semibold text-emerald-600 dark:text-emerald-400"
            : tone === "muted"
              ? "text-sm text-ink-muted dark:text-ink-muted-dark"
              : "text-sm font-semibold text-ink dark:text-ink-dark"
        }
      >
        {value}
      </Text>
    </View>
  );
}
