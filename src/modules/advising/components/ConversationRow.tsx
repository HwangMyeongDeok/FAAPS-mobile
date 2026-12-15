import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { MessageCircle } from "lucide-react-native";

import { AppCard } from "@/components/ui/AppCard";
import { StatusBadge } from "@/components/ui/status";
import type { AdvisingRequest } from "@/types";
import { useThemeColors } from "@/theme/colors";
import { timeAgo } from "../format";

interface ConversationRowProps {
  conversation: AdvisingRequest;
  onPress: () => void;
}

/** One inbox card: icon, title, status badge + relative time. */
export function ConversationRow({ conversation, onPress }: ConversationRowProps) {
  const c = useThemeColors();
  const open =
    conversation.status === "PENDING" ||
    conversation.status === "OPEN" ||
    conversation.status === "IN_PROGRESS";

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${conversation.title}, ${conversation.status}`}
      className="active:opacity-80"
    >
      <AppCard flat className="min-h-[44px] flex-row items-center gap-3">
        <View
          className={
            open
              ? "h-11 w-11 items-center justify-center rounded-full bg-brand-tint dark:bg-brand-tint-dark"
              : "h-11 w-11 items-center justify-center rounded-full bg-raised dark:bg-raised-dark"
          }
        >
          <MessageCircle size={19} color={open ? c.brandInk : c.inkMuted} />
        </View>
        <View className="flex-1">
          <Text
            className="text-body text-ink dark:text-ink-dark"
            style={{ fontWeight: open ? "700" : "600" }}
            numberOfLines={1}
          >
            {conversation.title}
          </Text>
          <View className="mt-1.5 flex-row items-center gap-2">
            <StatusBadge status={conversation.status} />
            <Text className="text-label text-ink-muted dark:text-ink-muted-dark">
              {timeAgo(conversation.updatedAt)}
            </Text>
          </View>
        </View>
      </AppCard>
    </Pressable>
  );
}
