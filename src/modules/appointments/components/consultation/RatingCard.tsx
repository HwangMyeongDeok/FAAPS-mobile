import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/ui/Text";
import { Star, Lock } from "lucide-react-native";
import { useThemeColors } from "@/theme/colors";
import { AppCard } from "@/components/ui/AppCard";
import { useMyRatings, useSubmitRating } from "@/lib/queries/appointment-chat";
import { STUDENT_RATING_CRITERIA, type AppointmentRatingInput } from "@/types/appointment-chat";
import { apiErrorMessage } from "@/lib/apiError";
import { toast } from "@/lib/toast";

type Key = "overall" | "criterion1" | "criterion2" | "criterion3";

function Stars({ value, onPick, disabled }: { value: number; onPick?: (v: number) => void; disabled?: boolean }) {
  const c = useThemeColors();
  return (
    <View className="flex-row">
      {[1, 2, 3, 4, 5].map((s) => (
        <Pressable key={s} disabled={disabled || !onPick} onPress={() => onPick?.(s)} hitSlop={4} accessibilityRole="button" accessibilityLabel={`${s} stars`} accessibilityState={{ selected: value === s }}>
          <Star size={20} color={c.brand} fill={value >= s ? c.brand : "none"} />
        </Pressable>
      ))}
    </View>
  );
}

export function RatingCard({ appointmentId, disabled, disabledReason }: { appointmentId: string; disabled?: boolean; disabledReason?: string | null }) {
  const c = useThemeColors();
  const ratings = useMyRatings(appointmentId, true);
  const submit = useSubmitRating(appointmentId);
  const [values, setValues] = useState<AppointmentRatingInput>({ overall: 0, criterion1: 0, criterion2: 0, criterion3: 0, comment: "" });
  const [submittedLocal, setSubmittedLocal] = useState(false);

  const myRating = ratings.data?.myRating ?? (submittedLocal ? values : null);
  const counterpart = ratings.data?.counterpartRating;
  if (myRating || counterpart) {
    const rows: [string, number][] = myRating ? [["Overall", myRating.overall], [STUDENT_RATING_CRITERIA[0], myRating.criterion1], [STUDENT_RATING_CRITERIA[1], myRating.criterion2], [STUDENT_RATING_CRITERIA[2], myRating.criterion3]] : [];
    return (
      <AppCard>
        <Text className="text-[10px] font-bold uppercase tracking-widest text-ink-faint dark:text-ink-faint-dark">Feedback</Text>
        <Text className="mt-0.5 text-[15px] font-bold text-ink dark:text-ink-dark">
          {myRating ? "Thanks — already rated" : "Advisor feedback"}
        </Text>
        {myRating ? (
          <View className="mt-3 gap-2">
            {rows.map(([label, v]) => (
              <View key={label} className="flex-row items-center justify-between">
                <Text className="text-[13px] text-ink-muted dark:text-ink-muted-dark">{label}</Text>
                <Stars value={v} disabled />
              </View>
            ))}
            {!!myRating.comment ? <Text className="mt-3 text-[13px] leading-5 text-ink dark:text-ink-dark">{myRating.comment}</Text> : null}
          </View>
        ) : null}
        {counterpart ? (
          <View className="mt-3 gap-2 border-t border-line pt-3 dark:border-line-dark">
            <Text className="text-[11px] font-bold uppercase tracking-widest text-ink-faint dark:text-ink-faint-dark">
              Advisor’s rating of you
            </Text>
            {([["Overall", counterpart.overall], [STUDENT_RATING_CRITERIA[0], counterpart.criterion1], [STUDENT_RATING_CRITERIA[1], counterpart.criterion2], [STUDENT_RATING_CRITERIA[2], counterpart.criterion3]] as [string, number][]).map(([label, v]) => (
              <View key={label} className="flex-row items-center justify-between">
                <Text className="text-[13px] text-ink-muted dark:text-ink-muted-dark">{label}</Text>
                <Stars value={v} disabled />
              </View>
            ))}
            {!!counterpart.comment ? <Text className="mt-2 text-[13px] leading-5 text-ink dark:text-ink-dark">{counterpart.comment}</Text> : null}
          </View>
        ) : null}
      </AppCard>
    );
  }

  const rows: [Key, string][] = [["overall", "Overall"], ["criterion1", STUDENT_RATING_CRITERIA[0]], ["criterion2", STUDENT_RATING_CRITERIA[1]], ["criterion3", STUDENT_RATING_CRITERIA[2]]];
  const rated = [values.overall, values.criterion1, values.criterion2, values.criterion3].filter((v) => v >= 1).length;
  const allRated = rated === 4;

  const onSubmit = () => {
    if (disabled || !allRated || submit.isPending) return;
    submit.mutate(values, {
      onSuccess: () => { setSubmittedLocal(true); toast.success("Rating submitted."); },
      onError: (e) => toast.error(apiErrorMessage(e, "Rating could not be submitted. It may already have been sent.")),
    });
  };

  return (
    <AppCard>
      <View className="flex-row items-start justify-between gap-2">
        <View className="flex-1">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-ink-faint dark:text-ink-faint-dark">Feedback</Text>
          <Text className="mt-0.5 text-[15px] font-bold text-ink dark:text-ink-dark">Rate this appointment</Text>
          {disabled && disabledReason ? <Text className="mt-1 text-xs text-ink-muted dark:text-ink-muted-dark">{disabledReason}</Text> : null}
        </View>
        <View className="flex-row items-center gap-1 rounded-md border border-line px-1.5 py-0.5 dark:border-line-dark">
          {disabled ? <Lock size={11} color={c.inkMuted} /> : null}
          <Text className="text-[11px] font-semibold text-ink-muted dark:text-ink-muted-dark">{disabled ? "Locked" : `${rated}/4 required`}</Text>
        </View>
      </View>

      <View className="mt-3 gap-1" style={{ opacity: disabled ? 0.6 : 1 }}>
        {rows.map(([key, label]) => (
          <View key={key} className="flex-row items-center justify-between py-1.5">
            <Text className="text-[13px] font-medium text-ink dark:text-ink-dark">{label} <Text style={{ color: c.danger }}>*</Text></Text>
            <Stars value={values[key]} disabled={disabled} onPick={(v) => setValues((cur) => ({ ...cur, [key]: v }))} />
          </View>
        ))}
      </View>

      {!disabled ? (
        <>
          <Text className="mt-2 text-xs font-semibold text-ink-muted dark:text-ink-muted-dark">Comment</Text>
          <TextInput
            value={values.comment}
            onChangeText={(t) => setValues((cur) => ({ ...cur, comment: t }))}
            multiline maxLength={1000} placeholder="Share any additional feedback..."
            placeholderTextColor={c.inkFaint}
            className="mt-1 rounded-xl border border-line px-3 py-2.5 text-sm text-ink dark:border-line-dark dark:text-ink-dark"
            style={{ backgroundColor: c.surface, minHeight: 64 }}
          />
          <Pressable onPress={onSubmit} disabled={!allRated || submit.isPending} accessibilityRole="button" accessibilityLabel="Submit rating"
            className="mt-3 items-center rounded-xl py-3" style={{ backgroundColor: c.brand, opacity: !allRated || submit.isPending ? 0.5 : 1 }}>
            {submit.isPending ? <ActivityIndicator color={c.onBrand} size="small" /> : <Text className="text-sm font-bold" style={{ color: c.onBrand }}>Submit rating</Text>}
          </Pressable>
        </>
      ) : null}
    </AppCard>
  );
}
