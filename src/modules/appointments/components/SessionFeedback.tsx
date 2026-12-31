/** After the session: the advisor's report and the student's one rating. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import { Text, TextInput } from "@/components/ui/Text";
import { ErrorState, LoadingBlock } from "@/components/ui/states";
import {
  getAppointmentReport,
  getMyAppointmentRating,
  rateAppointment,
  type AppointmentRating,
} from "@/lib/api/appointments";
import { apiErrorMessage } from "@/lib/apiError";
import { formatLongDay } from "@/lib/date";
import { appointmentKeys } from "@/lib/queries/appointments";
import { toast } from "@/lib/toast";
import { useThemeColors } from "@/theme/colors";

type Criterion = "overall" | "criterion1" | "criterion2" | "criterion3";
const CRITERIA: [Criterion, string][] = [
  ["overall", "Overall"],
  ["criterion1", "Helpfulness"],
  ["criterion2", "Punctuality"],
  ["criterion3", "Attitude"],
];
const EMPTY: AppointmentRating = { overall: 0, criterion1: 0, criterion2: 0, criterion3: 0, comment: "" };

const TITLE = "text-body font-semibold text-ink dark:text-ink-dark";

export function SessionReport({ appointmentId }: { appointmentId: string }) {
  const report = useQuery({
    queryKey: appointmentKeys.report(appointmentId),
    queryFn: () => getAppointmentReport(appointmentId),
  });
  if (report.isLoading) return <LoadingBlock message="Loading the report…" />;
  if (report.isError) return <ErrorState title="Could not load the report" onRetry={() => void report.refetch()} />;
  return (
    <AppCard>
      <Text className={TITLE}>Advisor&apos;s report</Text>
      <Text className="mt-2 text-callout text-ink-muted dark:text-ink-muted-dark">
        {report.data?.summary || "Your advisor has not filed the report yet."}
      </Text>
      {(report.data?.actionItems ?? []).map((item) => (
        <Text key={item.id} className="mt-2 text-callout text-ink dark:text-ink-dark">
          • {item.content}
          {item.dueDate ? ` (due ${formatLongDay(item.dueDate)})` : ""}
        </Text>
      ))}
    </AppCard>
  );
}

export function SessionRating({ appointmentId, canRate }: { appointmentId: string; canRate: boolean }) {
  const c = useThemeColors();
  const qc = useQueryClient();
  const [draft, setDraft] = useState(EMPTY);
  const mine = useQuery({
    queryKey: appointmentKeys.rating(appointmentId),
    queryFn: () => getMyAppointmentRating(appointmentId),
  });
  const submit = useMutation({
    mutationFn: () => rateAppointment(appointmentId, { ...draft, comment: draft.comment.trim() }),
    onSuccess: () => toast.success("Thank you for your feedback."),
    onError: (e) => toast.error(apiErrorMessage(e, "Could not send your rating. Please try again.")),
    onSettled: () => qc.invalidateQueries({ queryKey: appointmentKeys.rating(appointmentId) }),
  });

  if (mine.isLoading) return null;
  if (mine.isError) return <ErrorState title="Could not load your rating" onRetry={() => void mine.refetch()} />;
  const sent = mine.data ?? null;
  if (!sent && !canRate) return null;
  const shown = sent ?? draft;

  return (
    <AppCard>
      <Text className={TITLE}>{sent ? "Your rating" : "Rate this session"}</Text>
      {CRITERIA.map(([key, label]) => (
        <View key={key} className="mt-2 flex-row items-center justify-between">
          <Text className="text-callout text-ink dark:text-ink-dark">{label}</Text>
          <View
            className="flex-row"
            accessible={!!sent}
            accessibilityLabel={sent ? `${label}: ${shown[key]} of 5 stars` : undefined}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable
                key={n}
                disabled={!!sent}
                onPress={() => setDraft((d) => ({ ...d, [key]: n }))}
                accessibilityRole="button"
                accessibilityLabel={`${label}: ${n} ${n === 1 ? "star" : "stars"}`}
                accessibilityState={{ selected: shown[key] === n, disabled: !!sent }}
                className="h-11 w-10 items-center justify-center active:opacity-70"
              >
                <Star size={22} color={c.brand} fill={shown[key] >= n ? c.brand : "transparent"} />
              </Pressable>
            ))}
          </View>
        </View>
      ))}
      {sent ? (
        sent.comment ? (
          <Text className="mt-3 text-callout text-ink-muted dark:text-ink-muted-dark">{sent.comment}</Text>
        ) : null
      ) : (
        <>
          <TextInput
            value={draft.comment}
            onChangeText={(comment) => setDraft((d) => ({ ...d, comment }))}
            placeholder="Anything else to share? (optional)"
            placeholderTextColor={c.inkMuted}
            accessibilityLabel="Comment"
            maxLength={1000}
            multiline
            className="my-3 min-h-[72px] rounded-md border border-line bg-ground px-3 py-2.5 text-callout text-ink dark:border-line-dark dark:bg-ground-dark dark:text-ink-dark"
            style={{ textAlignVertical: "top" }}
          />
          <AppButton
            label="Submit rating"
            loading={submit.isPending}
            disabled={CRITERIA.some(([key]) => draft[key] === 0)}
            onPress={() => submit.mutate()}
          />
        </>
      )}
    </AppCard>
  );
}
