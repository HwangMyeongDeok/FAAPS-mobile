/**
 * The result of checking the board: prerequisite-order issues, the backend's
 * own issues, or a green "ready" line.
 *
 * The two sources are shown separately because they check different things:
 * the local check looks at the order of the terms, the backend at the
 * student's records (see `validateBoard`).
 */
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import type { BoardIssue } from "../utils/validateBoard";

interface ValidationBannerProps {
  /** Issues found by the local order check. */
  localIssues: BoardIssue[];
  /** Issues returned by `GET /study-plans/{id}/validate`, when it was run. */
  backendIssues: string[];
  backendLoading: boolean;
  backendError: string | null;
  /** Validate ran before anything was saved: show the next step, not an error. */
  needsSave?: boolean;
  /** True when the last check ran and found nothing at all. */
  checked: boolean;
  onDismiss: () => void;
}

export function ValidationBanner({
  localIssues,
  backendIssues,
  backendLoading,
  backendError,
  needsSave = false,
  checked,
  onDismiss,
}: ValidationBannerProps) {
  const total = localIssues.length + backendIssues.length;
  if (!checked && !backendLoading && !backendError) return null;

  const clean = total === 0 && !backendError && !backendLoading && !needsSave;

  return (
    <View
      className="rounded-3xl px-4 py-3"
      style={{ backgroundColor: clean ? "#ECFDF5" : "#FFF7ED" }}
      accessibilityLiveRegion="polite"
    >
      <View className="flex-row items-center gap-2">
        <MaterialCommunityIcons
          name={clean ? "check-circle-outline" : needsSave ? "content-save-outline" : backendError ? "cloud-off-outline" : "alert-circle-outline"}
          size={17}
          color={clean ? "#15803D" : backendError ? "#B91C1C" : "#B45309"}
        />
        <Text className="flex-1 text-[13px] font-bold" style={{ color: clean ? "#15803D" : "#7C2D12" }}>
          {backendLoading
            ? "Checking with the university…"
            : needsSave
              ? "Save the plan first"
              : backendError
              ? "Could not reach the university's check"
              : clean
                ? "No problems found"
                : `${total} ${total === 1 ? "issue" : "issues"} to fix`}
        </Text>
        <Pressable onPress={onDismiss} accessibilityRole="button" accessibilityLabel="Dismiss the check result">
          <MaterialCommunityIcons name="close" size={16} color="#9A3412" />
        </Pressable>
      </View>

      {localIssues.length > 0 ? (
        <View className="mt-2 gap-1">
          <Text className="text-[10px] font-bold uppercase tracking-wide text-[#9A3412]">Order of terms</Text>
          {localIssues.slice(0, 6).map((issue, i) => (
            <Text key={`${issue.courseId}-${i}`} className="text-[11px] leading-[16px] text-[#7C2D12]">
              • {issue.message}
            </Text>
          ))}
          {localIssues.length > 6 ? (
            <Text className="text-[11px] text-[#7C2D12]">• and {localIssues.length - 6} more…</Text>
          ) : null}
        </View>
      ) : null}

      {backendIssues.length > 0 ? (
        <View className="mt-2 gap-1">
          <Text className="text-[10px] font-bold uppercase tracking-wide text-[#9A3412]">From the university</Text>
          {backendIssues.slice(0, 6).map((issue, i) => (
            <Text key={i} className="text-[11px] leading-[16px] text-[#7C2D12]">
              • {issue}
            </Text>
          ))}
          {backendIssues.length > 6 ? (
            <Text className="text-[11px] text-[#7C2D12]">• and {backendIssues.length - 6} more…</Text>
          ) : null}
        </View>
      ) : null}

      {needsSave ? (
        <Text className="mt-2 text-[11px] leading-[16px] text-[#7C2D12]">
          The university{"\u2019"}s check runs on saved plans. Tap Save, then Validate again.
        </Text>
      ) : null}

      {backendError ? (
        <Text className="mt-2 text-[11px] leading-[16px] text-[#7C2D12]">{backendError}</Text>
      ) : null}

      {clean ? (
        <Text className="mt-1 text-[11px] leading-[16px] text-[#15803D]">
          Every prerequisite is in an earlier term and the university raised no issue.
        </Text>
      ) : null}
    </View>
  );
}
