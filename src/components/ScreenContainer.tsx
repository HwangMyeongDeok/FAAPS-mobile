/**
 * ScreenContainer — the frame every screen sits in.
 *
 * Solves the four things that were being re-done (or forgotten) per screen:
 *
 * 1. Safe area: top inset for the status bar, bottom inset for the home
 *    indicator / gesture bar. Edges are opt-out so a screen with its own
 *    header or tab bar does not double-pad.
 * 2. Tablet: content is capped at `layout.contentMaxWidth` and centred, so a
 *    layout designed for a 390pt phone does not stretch across an iPad.
 * 3. Keyboard: inputs stay visible (iOS `padding`, Android `height`), and
 *    tapping outside a field dismisses the keyboard.
 * 4. Scroll: `keyboardShouldPersistTaps="handled"` so the first tap on a
 *    button while the keyboard is open presses the button instead of only
 *    closing the keyboard.
 *
 * Use `scroll={false}` for screens that own their list (FlatList), which
 * need the padding/inset helpers but not a nested ScrollView.
 */
import { layout, useThemeColors } from "@/theme/colors";
import type { ReactNode } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets, type Edge } from "react-native-safe-area-context";

interface ScreenContainerProps {
  children: ReactNode;
  /** Which edges get a safe-area inset. Default: top and bottom. */
  edges?: readonly Edge[];
  /** Wrap the content in a ScrollView (default). Set false when the screen owns a list. */
  scroll?: boolean;
  /** Content padding. Defaults to the standard screen padding (20). */
  padded?: boolean;
  /** Extra bottom padding for content under a tab bar or a floating action. */
  bottomInset?: number;
  /** Background: the app ground by default. */
  background?: "ground" | "surface";
  refreshControl?: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  /** Dismiss the keyboard when the background is tapped (default true). */
  dismissKeyboardOnTap?: boolean;
}

export function ScreenContainer({
  children,
  edges = ["top", "bottom"],
  scroll = true,
  padded = true,
  bottomInset = 0,
  background = "ground",
  refreshControl,
  contentContainerStyle,
  style,
  dismissKeyboardOnTap = true,
}: ScreenContainerProps) {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();

  const padTop = edges.includes("top") ? insets.top : 0;
  const padBottom = edges.includes("bottom") ? insets.bottom : 0;
  const padLeft = edges.includes("left") ? insets.left : 0;
  const padRight = edges.includes("right") ? insets.right : 0;

  const horizontal = padded ? layout.screenPadding : 0;

  const body = scroll ? (
    <ScrollView
      className="flex-1"
      contentContainerStyle={[
        {
          paddingTop: padTop,
          paddingBottom: padBottom + bottomInset,
          paddingLeft: padLeft + horizontal,
          paddingRight: padRight + horizontal,
          flexGrow: 1,
        },
        contentContainerStyle,
      ]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl as never}
    >
      {children}
    </ScrollView>
  ) : (
    <View
      className="flex-1"
      style={[
        {
          paddingTop: padTop,
          paddingBottom: padBottom + bottomInset,
          paddingLeft: padLeft + horizontal,
          paddingRight: padRight + horizontal,
        },
        contentContainerStyle,
      ]}
    >
      {children}
    </View>
  );

  return (
    <KeyboardAvoidingView
      className="flex-1"
      style={[
        { backgroundColor: background === "surface" ? c.surface : c.ground },
        style,
      ]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      {/* Centred, width-capped column for tablets. */}
      <View className="flex-1 items-center">
        <View className="w-full flex-1" style={{ maxWidth: layout.contentMaxWidth }}>
          {dismissKeyboardOnTap ? (
            <Pressable className="flex-1" onPress={Keyboard.dismiss} accessible={false}>
              {body}
            </Pressable>
          ) : (
            body
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
