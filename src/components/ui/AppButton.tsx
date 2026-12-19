/**
 * AppButton — the standard action button.
 *
 * · primary       — brand orange fill (#F37021 in both schemes), #231205 label (6.16:1)
 * · outline       — surface fill, hairline border
 * · accentOutline — surface fill, brand border and label
 * · danger        — surface fill, red border and label
 * · ghost         — no fill, brand label
 *
 * The button has a minimum height rather than a fixed one, so a 130% font
 * scale grows the control instead of clipping the label.
 */
import { cn } from "@/lib/utils";
import { hapticLight } from "@/lib/haptics";
import { BRAND, layout, radii, useThemeColors, typeScale } from "@/theme/colors";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

export const FPT_ORANGE = BRAND;
export const BUTTON_RADIUS = radii.md;
export const BUTTON_HEIGHT = layout.controlHeight;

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
  accessibilityHint?: string;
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
  accessibilityHint,
}: AppButtonProps) {
  const c = useThemeColors();
  const isDisabled = disabled || loading;

  const surface = (() => {
    switch (variant) {
      case "primary":
        return { backgroundColor: c.brandFill, borderColor: c.brandFill, textColor: c.onBrandFill };
      case "accentOutline":
        return { backgroundColor: c.surface, borderColor: c.brand, textColor: c.brandInk };
      case "danger":
        return { backgroundColor: c.surface, borderColor: c.danger, textColor: c.danger };
      case "outline":
        return { backgroundColor: c.surface, borderColor: c.line, textColor: c.ink };
      default:
        return { backgroundColor: "transparent", borderColor: "transparent", textColor: c.brandInk };
    }
  })();

  return (
    <Pressable
      onPress={() => {
        if (isDisabled) return;
        hapticLight();
        onPress?.();
      }}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      className={cn(
        "flex-row items-center justify-center gap-2 px-4 active:opacity-80",
        fullWidth && "self-stretch",
        className,
      )}
      style={{
        minHeight: BUTTON_HEIGHT,
        paddingVertical: 12,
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
            style={{
              color: surface.textColor,
              fontSize: typeScale.body.fontSize,
              fontFamily: "BeVietnamPro_600SemiBold",
            }}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
