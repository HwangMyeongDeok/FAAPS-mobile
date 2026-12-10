/**
 * Drives TanStack Query's `onlineManager` from expo-network.
 *
 * Without this the query client assumes it is always online (there is no
 * `navigator.onLine` on native), so an offline request is retried and
 * finally shown as a server error. With it:
 *   · queries pause while offline and resume when the connection is back;
 *   · mutations are queued instead of failing hard;
 *   · the HTTP layer can tell "no connection" apart from "server error".
 *
 * Mounted once in `app/_layout.tsx`.
 */
import { useEffect } from "react";
import * as Network from "expo-network";
import { onlineManager } from "@tanstack/react-query";

export function useOnlineStatus(): boolean {
  useEffect(() => {
    onlineManager.setEventListener((setOnline) => {
      const subscription = Network.addNetworkStateListener((state) => {
        setOnline(state.isConnected !== false && state.isInternetReachable !== false);
      });
      Network.getNetworkStateAsync()
        .then((state) => setOnline(state.isConnected !== false && state.isInternetReachable !== false))
        .catch(() => undefined);
      return () => subscription.remove();
    });
  }, []);

  return onlineManager.isOnline();
}
