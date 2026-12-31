import { View } from "react-native";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/theme/colors";
import { AppCard } from "@/components/ui/AppCard";
import { useStudentReport } from "@/lib/queries/appointment-chat";

/** Read-only consultation report the advisor filed (web `StudentAppointmentReport`). */
export function ReportCard({ appointmentId, enabled }: { appointmentId: string; enabled: boolean }) {
  const c = useThemeColors();
  const report = useStudentReport(appointmentId, enabled);
  if (report.isLoading || !report.data?.summary) return null;
  return (
    <AppCard>
      <Text className="text-[10px] font-bold uppercase tracking-widest text-ink-faint dark:text-ink-faint-dark">
        Consultation report
      </Text>
      <Text className="mt-1 text-[13px] leading-5 text-ink dark:text-ink-dark">{report.data.summary}</Text>
      {report.data.actionItems?.length ? (
        <View className="mt-3 gap-1.5">
          {report.data.actionItems.map((item, i) => (
            <View key={item.id ?? i} className="flex-row items-start gap-2 rounded-xl px-2.5 py-2" style={{ backgroundColor: c.raised }}>
              <View className="mt-1.5 h-1.5 w-1.5 rounded-full" style={{ backgroundColor: c.brand }} />
              <Text className="flex-1 text-[12px] leading-4 text-ink dark:text-ink-dark">
                {item.content}
                {item.dueDate ? <Text className="text-ink-muted dark:text-ink-muted-dark"> · due {item.dueDate}</Text> : null}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </AppCard>
  );
}
