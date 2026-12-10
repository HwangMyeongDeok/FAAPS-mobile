import { Tabs } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { useThemeColors } from "@/theme/colors";

export default function TabsLayout() {
  const c = useThemeColors();
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: c.brand,
      tabBarInactiveTintColor: c.inkMuted,
      tabBarStyle: { height: 66, paddingTop: 7, paddingBottom: 8, borderTopColor: c.line, backgroundColor: c.surface },
      tabBarLabelStyle: { fontSize: 10, fontWeight: "600" },
    }}>
      <Tabs.Screen name="index" options={{ title: "Dashboard", tabBarIcon: ({ color }) => <MaterialCommunityIcons name="view-dashboard-outline" size={22} color={String(color)} /> }} />
      <Tabs.Screen name="study" options={{ title: "Study", tabBarIcon: ({ color }) => <MaterialCommunityIcons name="book-open-page-variant-outline" size={22} color={String(color)} /> }} />
      <Tabs.Screen name="appointments" options={{ title: "Advising", tabBarIcon: ({ color }) => <MaterialCommunityIcons name="calendar-account-outline" size={22} color={String(color)} /> }} />
      <Tabs.Screen name="ai" options={{ title: "AI Assistant", tabBarIcon: ({ color }) => <MaterialCommunityIcons name="robot-outline" size={22} color={String(color)} /> }} />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: ({ color }) => <MaterialCommunityIcons name="account-circle-outline" size={22} color={String(color)} /> }} />
    </Tabs>
  );
}
