/**
 * Compatibility shim for the old `/(app)/ai-chat` path.
 *
 * The chat now lives in the AI tab (`/(app)/(tabs)/ai`); server deep links
 * and older pushes to `/(app)/ai-chat` are forwarded there.
 */
import { Redirect } from "expo-router";

export default function AiChatRedirect() {
  return <Redirect href="/(app)/(tabs)/ai" />;
}
