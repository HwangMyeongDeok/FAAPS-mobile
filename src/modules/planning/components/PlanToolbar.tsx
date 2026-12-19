/**
 * The board's action bar: Validate, Save, Send to advisor, Export, Reset.
 *
 * Web renders these as a toolbar above the columns; on a phone they are a
 * compact row of icon buttons with a label, plus a "more" row for the
 * destructive/secondary ones (Export, Reset). Every action is disabled while
 * another one is running, so a double tap cannot save twice.
 */
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { ORANGE } from "../format";

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

interface ActionButtonProps {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  primary?: boolean;
  isDark: boolean;
}

function ActionButton({ icon, label, onPress, disabled, busy, primary, isDark }: ActionButtonProps) {
  const blocked = disabled || busy;
  return (
    <Pressable
      onPress={onPress}
      disabled={blocked}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!blocked, busy: !!busy }}
      className="flex-1 items-center justify-center gap-1 rounded-2xl px-1 py-2.5 active:opacity-70"
      style={{
        backgroundColor: primary
          ? ORANGE
          : isDark
            ? "#1B1815"
            : "#F6F5F4",
        opacity: blocked ? 0.5 : 1,
      }}
    >
      {busy ? (
        <ActivityIndicator size="small" color={primary ? "#fff" : isDark ? "#FFA371" : ORANGE} />
      ) : (
        <MaterialCommunityIcons
          name={icon}
          size={19}
          color={primary ? "#fff" : isDark ? "#FFA371" : ORANGE}
        />
      )}
      <Text
        className="text-[10px] font-bold"
        numberOfLines={1}
        style={{ color: primary ? "#fff" : isDark ? "#E8E1DA" : "#3F3A34" }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

interface PlanToolbarProps {
  onValidate: () => void;
  onSave: () => void;
  onSubmit: () => void;
  onExport: () => void;
  onReset: () => void;
  /** True while any board action is running. */
  busy: boolean;
  validating: boolean;
  saving: boolean;
  submitting: boolean;
  exporting: boolean;
  /** Disables Validate/Save/Send when the board has no placed courses. */
  hasCourses: boolean;
  isDark: boolean;
}

export function PlanToolbar({
  onValidate,
  onSave,
  onSubmit,
  onExport,
  onReset,
  busy,
  validating,
  saving,
  submitting,
  exporting,
  hasCourses,
  isDark,
}: PlanToolbarProps) {
  return (
    <View className="gap-2">
      <View className="flex-row gap-2">
        <ActionButton
          icon="shield-check-outline"
          label="Validate"
          onPress={onValidate}
          disabled={!hasCourses || busy}
          busy={validating}
          isDark={isDark}
        />
        <ActionButton
          icon="content-save-outline"
          label="Save"
          onPress={onSave}
          disabled={!hasCourses || busy}
          busy={saving}
          isDark={isDark}
        />
        <ActionButton
          icon="send-outline"
          label="To advisor"
          onPress={onSubmit}
          disabled={!hasCourses || busy}
          busy={submitting}
          primary
          isDark={isDark}
        />
      </View>
      <View className="flex-row gap-2">
        <ActionButton
          icon="file-excel-outline"
          label="Export XLSX"
          onPress={onExport}
          disabled={busy}
          busy={exporting}
          isDark={isDark}
        />
        <ActionButton
          icon="backup-restore"
          label="Reset draft"
          onPress={onReset}
          disabled={busy}
          isDark={isDark}
        />
      </View>
    </View>
  );
}
