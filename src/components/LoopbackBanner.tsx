/**
 * Blocking banner for an unreachable backend configuration.
 *
 * Shown when:
 *   · `EXPO_PUBLIC_API_BASE_URL` is missing, or
 *   · the URL points at a loopback host (`localhost`, `127.0.0.1`, `[::1]`)
 *     while the app runs on a physical device — the phone would be talking
 *     to itself.
 *
 * It is deliberately blocking (a full-screen overlay, not a toast): every
 * screen behind it would fail with the same network error, so letting the
 * user through would only produce a confusing empty app.
 */
import { Platform, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { isDevice } from "expo-device";
import { WifiOff } from "lucide-react-native";

import { apiBaseUrl, isApiBaseUrlConfigured, isLoopbackBaseUrl } from "@/config/api";
import { useThemeColors } from "@/theme/colors";

/** True when the current configuration cannot reach the backend from this device. */
export function isBackendUnreachable(): boolean {
  if (!isApiBaseUrlConfigured) return true;
  // An emulator shares the host's loopback; a physical phone does not.
   // 2. Nếu đang chạy trên Trình duyệt Web (--web), KHÔNG CHẶN localhost
   if (Platform.OS === "web") return false; 

   // An emulator shares the host's loopback; a physical phone does not,
   // unless `adb reverse` forwards the ports over the USB cable.
   return isLoopbackBaseUrl && isDevice && process.env.EXPO_PUBLIC_API_VIA_USB !== "1";
}

export function LoopbackBanner() {
  const c = useThemeColors();
  if (!isBackendUnreachable()) return null;

  const missing = !isApiBaseUrlConfigured;

  return (
    <SafeAreaView className="absolute inset-0 z-50 bg-ground dark:bg-ground-dark">
      <View className="flex-1 items-center justify-center px-8">
        <View
          className="h-16 w-16 items-center justify-center rounded-full"
          style={{ backgroundColor: c.brandTint }}
        >
          <WifiOff size={28} color={c.brand} />
        </View>
        <Text
          accessibilityRole="header"
          className="mt-5 text-center text-title text-ink dark:text-ink-dark"
        >
          {missing ? "Backend URL is not configured" : "Cannot reach the backend"}
        </Text>
        <Text className="mt-2 text-center text-body leading-6 text-ink-muted dark:text-ink-muted-dark">
          {missing
            ? "Set EXPO_PUBLIC_API_BASE_URL in your .env file, then restart the app."
            : `The app is pointing at ${apiBaseUrl}, which is this phone itself. Use your computer's LAN IP instead (for example http://192.168.1.10:8080).`}
        </Text>
        <Text className="mt-4 text-center text-caption text-ink-muted dark:text-ink-muted-dark">
          Physical device? Use the computer{"\u2019"}s LAN IP and make sure both are on the same Wi-Fi.
        </Text>
      </View>
    </SafeAreaView>
  );
}
