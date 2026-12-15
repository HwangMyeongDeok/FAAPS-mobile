/**
 * OptionSheet — the mobile replacement for web's `<select>` dropdowns.
 *
 * A pressable field (label + current value + chevron) that opens a bottom
 * sheet listing the options. Long lists (curriculum, combo, English level)
 * scroll; the selected option carries a check and the brand border.
 */
import { Check, ChevronDown } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";

import { Sheet } from "@/components/ui/sheet";
import { useThemeColors } from "@/theme/colors";

export interface SheetOption {
  value: string;
  label: string;
  /** Second line under the label (cohort, major name, course codes…). */
  hint?: string;
}

interface OptionSheetProps {
  label: string;
  placeholder: string;
  value: string;
  options: SheetOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  loading?: boolean;
  /** Allow clearing the field ("None" row) — used by the optional combo. */
  clearable?: boolean;
  clearLabel?: string;
  error?: string;
  hint?: string;
  sheetTitle?: string;
  sheetDescription?: string;
  emptyMessage?: string;
}

export function OptionSheet({
  label,
  placeholder,
  value,
  options,
  onChange,
  disabled = false,
  loading = false,
  clearable = false,
  clearLabel = "None",
  error,
  hint,
  sheetTitle,
  sheetDescription,
  emptyMessage = "Nothing available.",
}: OptionSheetProps) {
  const c = useThemeColors();
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value) ?? null;

  const choose = (next: string) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <View>
      <Text className="mb-1.5 text-[13px] text-ink dark:text-ink-dark" style={{ fontWeight: "600" }}>
        {label}
      </Text>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={disabled || loading}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? placeholder}`}
        className="flex-row items-center justify-between px-3.5 active:opacity-80 bg-surface dark:bg-surface-dark"
        style={{
          minHeight: 48,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: error ? c.danger : c.line,
          opacity: disabled ? 0.55 : 1,
        }}
      >
        <View className="flex-1 pr-2">
          <Text
            className="py-3 text-[14px] text-ink dark:text-ink-dark"
            numberOfLines={1}
            style={{ color: selected ? c.ink : c.inkFaint }}
          >
            {loading ? "Loading…" : (selected?.label ?? placeholder)}
          </Text>
        </View>
        <ChevronDown size={18} color={c.inkMuted} />
      </Pressable>
      {error ? (
        <Text className="mt-1 text-[12px] leading-4" style={{ color: c.danger }}>
          {error}
        </Text>
      ) : hint ? (
        <Text className="mt-1 text-[11px] leading-4 text-ink-muted dark:text-ink-muted-dark">
          {hint}
        </Text>
      ) : null}

      <Sheet open={open} onClose={() => setOpen(false)} maxHeightRatio={0.8}>
        <Text className="text-[17px] text-ink dark:text-ink-dark" style={{ fontWeight: "700" }}>
          {sheetTitle ?? label}
        </Text>
        {sheetDescription ? (
          <Text className="mt-1 text-[13px] leading-5 text-ink-muted dark:text-ink-muted-dark">
            {sheetDescription}
          </Text>
        ) : null}

        <View className="mt-3 gap-2 pb-2">
          {clearable ? (
            <Pressable
              onPress={() => choose("")}
              accessibilityRole="button"
              accessibilityLabel={clearLabel}
              className="flex-row items-center gap-3 rounded-2xl px-4 py-3.5 active:opacity-80"
              style={{
                backgroundColor: c.surface,
                borderWidth: value === "" ? 1.5 : 0,
                borderColor: value === "" ? c.brand : "transparent",
              }}
            >
              <Text className="flex-1 text-[15px] text-ink-muted dark:text-ink-muted-dark">
                {clearLabel}
              </Text>
              {value === "" ? <Check size={16} color={c.brand} /> : null}
            </Pressable>
          ) : null}

          {options.length === 0 ? (
            <Text className="py-6 text-center text-[13px] text-ink-muted dark:text-ink-muted-dark">
              {emptyMessage}
            </Text>
          ) : (
            options.map((opt) => {
              const active = opt.value === value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => choose(opt.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={opt.label}
                  className="flex-row items-center gap-3 rounded-2xl px-4 py-3.5 active:opacity-80"
                  style={{
                    backgroundColor: c.surface,
                    borderWidth: active ? 1.5 : 0,
                    borderColor: active ? c.brand : "transparent",
                  }}
                >
                  <View className="flex-1">
                    <Text
                      className="text-[15px] leading-5 text-ink dark:text-ink-dark"
                      style={{ fontWeight: "600" }}
                    >
                      {opt.label}
                    </Text>
                    {opt.hint ? (
                      <Text className="mt-0.5 text-[12px] text-ink-muted dark:text-ink-muted-dark">
                        {opt.hint}
                      </Text>
                    ) : null}
                  </View>
                  {active ? (
                    <View
                      className="h-7 w-7 items-center justify-center rounded-full"
                      style={{ backgroundColor: c.brand }}
                    >
                      <Check size={15} color={c.onBrand} />
                    </View>
                  ) : null}
                </Pressable>
              );
            })
          )}
        </View>
      </Sheet>
    </View>
  );
}
