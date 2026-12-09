/**
 * AppButton — the standard action button.
 *
 * 48px tall, 12px radius, semibold label.
 * · primary       — brand fill, white label
 * · outline       — surface fill, hairline border
 * · accentOutline — surface fill, brand border and label
 * · danger        — surface fill, red border and label
 * · ghost         — no fill, brand label
 */
import { cn } from "@/lib/utils";
import { BRAND, useThemeColors } from "@/theme/colors";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

export const FPT_ORANGE = BRAND;
export const BUTTON_RADIUS = 12;
export const BUTTON_HEIGHT = 48;

type Variant = "primary" | "outline" | "accentOutline" | "ghost" | "danger";

interface AppButtonProps {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  fullWidth?: boolean;
  className?: string;
}

export function AppButton({
  label,
  onPress,
  variant = "primary",
  disabled = false,
  loading = false,
  icon,
  fullWidth = true,
  className,
}: AppButtonProps) {
  const c = useThemeColors();
  const isDisabled = disabled || loading;

  const surface = (() => {
    switch (variant) {
      case "primary":
        return { backgroundColor: c.brand, borderColor: c.brand, textColor: c.onBrand };
      case "accentOutline":
        return { backgroundColor: c.surface, borderColor: c.brand, textColor: c.brand };
      case "danger":
        return { backgroundColor: c.surface, borderColor: c.danger, textColor: c.danger };
      case "outline":
        return { backgroundColor: c.surface, borderColor: c.line, textColor: c.ink };
      default:
        return { backgroundColor: "transparent", borderColor: "transparent", textColor: c.brand };
    }
  })();

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      className={cn(
        "flex-row items-center justify-center gap-2 active:opacity-80",
        fullWidth && "self-stretch",
        className,
      )}
      style={{
        height: BUTTON_HEIGHT,
        borderRadius: BUTTON_RADIUS,
        backgroundColor: surface.backgroundColor,
        borderWidth: variant === "ghost" ? 0 : 1.5,
        borderColor: surface.borderColor,
        opacity: isDisabled ? 0.5 : 1,
      }}
    >
      {loading ? (
        <ActivityIndicator size="small" color={surface.textColor} />
      ) : (
        <View className="flex-row items-center gap-2">
          {icon ? <View className="shrink-0">{icon}</View> : null}
          <Text
            className="text-[15px]"
            style={{ color: surface.textColor, fontWeight: "600" }}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
