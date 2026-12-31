import { Tabs } from "expo-router";
import { Bot, CalendarClock, GraduationCap, LayoutDashboard, UserCircle, type LucideIcon } from "lucide-react-native";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { layout, useThemeColors } from "@/theme/colors";

/**
 * Tab bar sized from the real safe-area inset instead of a hardcoded 66/8.
 *
 * On an iPhone with a home indicator the bar grows by `insets.bottom`; on an
 * Android gesture-nav device by its gesture inset; on a device with hardware
 * buttons it stays at the base height. Each tab keeps a ≥44pt touch target.
 */
export default function TabsLayout() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();

  // Border (1) + top padding (8) + the navigator's own item padding (5 + 5)
  // + icon pill (32) + label (4 + 14) = 69. Any less cuts the label in half.
  const baseHeight = 70;
  const bottom = Math.max(insets.bottom, 10);

  const icon = (Icon: LucideIcon) =>
    function TabIcon({ color, focused }: { color: unknown; focused: boolean }) {
      return (
        <View
          className="h-8 w-14 items-center justify-center rounded-full"
          style={{ backgroundColor: focused ? c.brandTint : "transparent" }}
        >
          <Icon size={21} color={String(color)} strokeWidth={focused ? 2.4 : 2} />
        </View>
      );
    };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.brandInk,
        tabBarInactiveTintColor: c.inkMuted,
        tabBarStyle: {
          height: baseHeight + bottom,
          paddingTop: 8,
          paddingBottom: bottom,
          borderTopWidth: 1,
          borderTopColor: c.line,
          backgroundColor: c.surface,
          elevation: 0,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          lineHeight: 14,
          fontFamily: "BeVietnamPro_600SemiBold",
          marginTop: 4,
        },
        tabBarIconStyle: { height: 32 },
        tabBarItemStyle: {
          minHeight: layout.touchTarget,
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: icon(LayoutDashboard) }} />
      <Tabs.Screen name="study" options={{ title: "Study", tabBarIcon: icon(GraduationCap) }} />
      <Tabs.Screen name="appointments" options={{ title: "Advising", tabBarIcon: icon(CalendarClock) }} />
      <Tabs.Screen name="ai" options={{ title: "AI", tabBarIcon: icon(Bot) }} />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: icon(UserCircle) }} />
    </Tabs>
  );
}
