import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import {
  Animated,
  BackHandler,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useThemeColors } from "@/theme/colors";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  /** Max height of the sheet as a fraction of screen height. Default 0.8 */
  maxHeightRatio?: number;
}

export function Sheet({ open, onClose, children, className, maxHeightRatio = 0.8 }: SheetProps) {
  const { height: SCREEN_H } = useWindowDimensions();
  const c = useThemeColors();
  // The sheet floats over the tab bar, so it has to clear the home indicator
  // itself — the screen's own safe area does not extend into the modal.
  const insets = useSafeAreaInsets();
  // `useState` (not `useRef`) so the Animated.Value is a plain value rather than
  // a ref — reading it during render is then legal (react-hooks/refs).
  const [translateY] = useState(() => new Animated.Value(SCREEN_H));

  useEffect(() => {
    if (open) {
      Animated.spring(translateY, {
        toValue: 0,
        friction: 8,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(translateY, {
        toValue: SCREEN_H,
        duration: 250,
        useNativeDriver: true,
      }).start();
    }
  }, [open, translateY, SCREEN_H]);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [open, onClose]);

  return (
    <Modal transparent visible={open} animationType="none" onRequestClose={onClose}>
      {/* The keyboard would cover the fields of a sheet: padding lifts the sheet above it. */}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: "flex-end" }}>
        {/* Backdrop: a separate semi-transparent layer that swallows taps, so
            nothing behind the sheet stays interactive or visually confusing. */}
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
          className="absolute inset-0"
          style={{ backgroundColor: "rgba(0,0,0,0.55)" }}
        />
        <Animated.View
          style={{
            transform: [{ translateY }],
            maxHeight: SCREEN_H * maxHeightRatio,
            flexShrink: 1,
            // Solid surface painted inline: NativeWind's `bg-surface` does not
            // reliably apply on the web build, which let the screen behind bleed
            // through the sheet. An explicit colour guarantees opacity.
            backgroundColor: c.surface,
            borderTopColor: c.line,
            borderTopWidth: 1,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
          }}
          className={cn("rounded-t-2xl", className)}
        >
          {/* Drag handle — tapping it closes the sheet. */}
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close the sheet"
            accessibilityHint="You can also swipe back or use the back button"
            className="pb-1 pt-3"
            hitSlop={12}
          >
            <View className="h-1 w-10 self-center rounded-full bg-line dark:bg-line-dark" />
          </Pressable>
          {/* Scrollable body — keeps long content (course details, etc.) from
              overflowing the sheet on small screens. */}
          <ScrollView
            className="px-5"
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingBottom: 24 + insets.bottom }}
            showsVerticalScrollIndicator={false}
            bounces={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
