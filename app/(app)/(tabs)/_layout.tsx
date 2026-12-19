import { Tabs } from "expo-router";
import { Bot, CalendarClock, GraduationCap, LayoutDashboard, UserCircle } from "lucide-react-native";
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

  const baseHeight = 56;
  const bottom = Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.brandInk,
        tabBarInactiveTintColor: c.inkMuted,
        tabBarStyle: {
          height: baseHeight + bottom,
          paddingTop: 6,
          paddingBottom: bottom,
          borderTopColor: c.line,
          backgroundColor: c.surface,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontFamily: "BeVietnamPro_600SemiBold",
          marginTop: 2,
        },
        tabBarItemStyle: {
          minHeight: layout.touchTarget,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color }) => <LayoutDashboard size={22} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="study"
        options={{
          title: "Study",
          tabBarIcon: ({ color }) => <GraduationCap size={22} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="appointments"
        options={{
          title: "Advising",
          tabBarIcon: ({ color }) => <CalendarClock size={22} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="ai"
        options={{
          title: "AI",
          tabBarIcon: ({ color }) => <Bot size={22} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color }) => <UserCircle size={22} color={String(color)} />,
        }}
      />
    </Tabs>
  );
}
