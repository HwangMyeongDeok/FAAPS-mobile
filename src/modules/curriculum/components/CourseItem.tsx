import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { CheckCircle2, ChevronDown, Circle, Clock, Lock } from "lucide-react-native";

import { useThemeColors } from "@/theme/colors";

export type CourseStatus = "completed" | "in_progress" | "locked" | "available";

export interface CourseItemData {
  /** The course id (UUID) used by the backend. */
  id: string;
  code: string;
  name: string;
  credits: number;
  /** The semester this course belongs to inside the curriculum. */
  semester: number;
  /** Whether the course is mandatory for the curriculum. */
  mandatory: boolean;
  /** The elective group, when the course belongs to one. */
  groupName: string | null;
  completed: boolean;
  /** Being studied this term. */
  studying?: boolean;
}

interface CourseItemProps {
  course: CourseItemData;
  /** When provided the row becomes tappable and opens the course detail sheet. */
  onPress?: (course: CourseItemData) => void;
  /** Default: derived from `completed` and `studying` */
  status?: CourseStatus;
}

/**
 * Status is carried by a lucide icon *and* a written label, never by colour
 * alone: a check for completed, a clock for in progress, a lock for locked.
 */
type StatusVisual = {
  Icon: typeof CheckCircle2;
  tone: "success" | "warning" | "muted";
  label: string;
};

const statusVisuals: Record<CourseStatus, StatusVisual> = {
  completed: { Icon: CheckCircle2, tone: "success", label: "Completed" },
  in_progress: { Icon: Clock, tone: "warning", label: "In progress" },
  available: { Icon: Circle, tone: "muted", label: "Available" },
  locked: { Icon: Lock, tone: "muted", label: "Locked" },
};

function deriveStatus(c: CourseItemData): CourseStatus {
  if (c.completed) return "completed";
  if (c.studying) return "in_progress";
  return "available";
}

export function CourseItem({ course, onPress, status }: CourseItemProps) {
  const c = useThemeColors();
  const effectiveStatus = status ?? deriveStatus(course);
  const { Icon, tone, label } = statusVisuals[effectiveStatus];
  const iconColor = tone === "success" ? c.success : tone === "warning" ? c.warning : c.inkMuted;

  const content = (
    <>
      {/* Status icon + written label, so the state is not colour-only. */}
      <Icon size={18} color={iconColor} />

      {/* Title + meta */}
      <View className="flex-1">
        <Text className="text-callout font-semibold text-ink dark:text-ink-dark" numberOfLines={1}>
          {course.name}
        </Text>
        <View className="mt-1 flex-row flex-wrap items-center gap-1.5">
          <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">{course.code}</Text>
          <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">·</Text>
          <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">
            {course.credits} credits
          </Text>
          <Text className="text-caption text-ink-muted dark:text-ink-muted-dark">·</Text>
          <Text className="text-caption font-semibold text-ink-muted dark:text-ink-muted-dark">
            {course.mandatory ? "Required" : "Elective"}
          </Text>
        </View>
      </View>
    </>
  );

  if (!onPress) {
    return (
      <View
        accessibilityLabel={`${course.name}, ${label}`}
        className="min-h-[44px] flex-row items-center gap-3 py-3"
      >
        {content}
      </View>
    );
  }

  return (
    <Pressable
      onPress={() => onPress(course)}
      accessibilityRole="button"
      accessibilityLabel={`${course.code} ${course.name}`}
      accessibilityHint={`${label}. Opens the course details.`}
      className="min-h-[44px] flex-row items-center gap-3 py-3 active:opacity-70"
    >
      {content}
    </Pressable>
  );
}

/**
 * Chevron that turns with the block's open state. Hidden from screen readers:
 * the parent button already announces `expanded` through accessibilityState.
 */
export function ExpandChevron({ open, color }: { open: boolean; color: string }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}
    >
      <ChevronDown size={20} color={color} />
    </View>
  );
}
