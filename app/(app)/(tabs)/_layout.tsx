import { Tabs } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
export default function TabsLayout() {
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: "#F37021",
      tabBarInactiveTintColor: "#6B7280",
      tabBarStyle: { height: 66, paddingTop: 7, paddingBottom: 8, borderTopColor: "#E5E7EB", backgroundColor: "#FFFFFF" },
      tabBarLabelStyle: { fontSize: 10, fontWeight: "600" },
    }}>
      <Tabs.Screen name="index" options={{ title: "Dashboard", tabBarIcon: ({ color }) => <MaterialCommunityIcons name="view-dashboard-outline" size={22} color={String(color)} /> }} />
      <Tabs.Screen name="study" options={{ title: "Study", tabBarIcon: ({ color }) => <MaterialCommunityIcons name="book-open-page-variant-outline" size={22} color={String(color)} /> }} />
      <Tabs.Screen name="appointments" options={{ title: "Appointments", tabBarIcon: ({ color }) => <MaterialCommunityIcons name="calendar-clock-outline" size={22} color={String(color)} /> }} />
      <Tabs.Screen name="ai" options={{ title: "AI Assistant", tabBarIcon: ({ color }) => <MaterialCommunityIcons name="robot-outline" size={22} color={String(color)} /> }} />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: ({ color }) => <MaterialCommunityIcons name="account-circle-outline" size={22} color={String(color)} /> }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen name="curriculum" options={{ href: null }} />
      <Tabs.Screen name="courses" options={{ href: null }} />
    </Tabs>
  );
}
