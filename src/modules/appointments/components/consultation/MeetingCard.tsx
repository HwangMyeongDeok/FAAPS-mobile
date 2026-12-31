/**
 * Google Meet entry of a session. The link stays hidden until the room opens,
 * 15 minutes before the start, exactly like web.
 */
import * as WebBrowser from "expo-web-browser";
import { Video } from "lucide-react-native";
import { View } from "react-native";

import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import { Text } from "@/components/ui/Text";
import { toast } from "@/lib/toast";
import { useThemeColors } from "@/theme/colors";
import type { BookedAppointment } from "@/types";
import { meetJoinState, meetingUrl } from "../../session";

export function MeetingCard({ appointment, nowMs }: { appointment: BookedAppointment; nowMs: number }) {
  const c = useThemeColors();
  const link = meetingUrl(appointment.meetingLink);
  const join = meetJoinState(appointment, nowMs);

  const open = async () => {
    try {
      await WebBrowser.openBrowserAsync(link!);
    } catch {
      toast.error("Could not open the meeting link.");
    }
  };

  return (
    <AppCard className="gap-3">
      <View className="flex-row items-center gap-2">
        <Video size={16} color={c.brand} />
        <Text className="text-[13px] font-bold text-ink dark:text-ink-dark">Google Meet</Text>
      </View>
      {link && join.open ? (
        <AppButton label="Join Google Meet" onPress={() => void open()} />
      ) : (
        <Text className="text-[13px] leading-5 text-ink-muted dark:text-ink-muted-dark">
          {join.note ?? "Your advisor has not shared the meeting link yet."}
        </Text>
      )}
    </AppCard>
  );
}
