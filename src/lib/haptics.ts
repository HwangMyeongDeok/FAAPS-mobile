/**
 * Haptics helper.
 *
 * Light feedback only, on actions that commit something: submit, book,
 * confirm, toggle, destructive confirm. It no-ops on web (where the module
 * does nothing anyway) and swallows failures, because a missing vibration
 * motor must never break an action that already succeeded.
 *
 * Haptics are never the only signal: every action that buzzes also changes
 * something visible.
 */
import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

const enabled = Platform.OS === "ios" || Platform.OS === "android";

async function run(fn: () => Promise<void>): Promise<void> {
  if (!enabled) return;
  try {
    await fn();
  } catch {
    // A device without a haptics engine is not an error worth surfacing.
  }
}

/** A soft tap: toggles, selections, opening a sheet. */
export function hapticLight(): void {
  void run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}

/** A firmer tap: submitting a form, booking, confirming. */
export function hapticMedium(): void {
  void run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
}

/** Success notification: the action went through. */
export function hapticSuccess(): void {
  void run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}

/** Warning notification: before a destructive confirm. */
export function hapticWarning(): void {
  void run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
}
