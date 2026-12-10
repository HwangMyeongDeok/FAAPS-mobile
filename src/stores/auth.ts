// ============================================================
// Auth store — single source of truth for the signed-in student.
//
// The FAAPS backend is session based, so the client keeps no token: the
// session lives in the platform cookie jar. What we persist is only a
// snapshot of the signed-in account, used to render the UI before the first
// `/api/auth/me` round-trip resolves.
// ============================================================

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { bootstrapSession, signIn as signInRequest, signOut as signOutRequest } from "@/lib/api/auth";
import { clearSession, writeSession } from "@/lib/api/token";
import type { AuthCredentials, AuthSession } from "@/types";

interface AuthState {
  session: AuthSession | null;
  status: "unknown" | "unauthenticated" | "authenticating" | "authenticated";
  /** Set when the refresh failed: sign-in shows "your session has ended". */
  sessionExpired: boolean;
  hydrate: () => Promise<void>;
  signIn: (credentials: AuthCredentials) => Promise<void>;
  signOut: () => Promise<void>;
  /** Called by the HTTP layer when a refresh attempt failed for good. */
  markSessionExpired: () => void;
  clearExpiredNotice: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      session: null,
      status: "unknown",
      sessionExpired: false,

      hydrate: async () => {
        // `persist` restores the snapshot from storage; it is only a hint.
        // `/auth/me` first, refresh only on 401 (see bootstrapSession) so the
        // refresh token is not rotated on every launch.
        const current = await bootstrapSession();
        if (current) {
          await writeSession(current);
          set({ session: current, status: "authenticated", sessionExpired: false });
        } else {
          await clearSession();
          set({ session: null, status: "unauthenticated" });
        }
      },

      signIn: async (credentials) => {
        set({ status: "authenticating", sessionExpired: false });
        try {
          const session = await signInRequest(credentials);
          await writeSession(session);
          set({ session, status: "authenticated" });
        } catch (err) {
          set({ session: null, status: "unauthenticated" });
          throw err;
        }
      },

      signOut: async () => {
        // Local-first: the session must always be dropped locally, even if
        // the server call fails. The caller surfaces a server-side failure.
        try {
          await signOutRequest();
        } finally {
          await clearSession();
          set({ session: null, status: "unauthenticated", sessionExpired: false });
        }
      },

      markSessionExpired: () =>
        set({ session: null, status: "unauthenticated", sessionExpired: true }),

      clearExpiredNotice: () => set({ sessionExpired: false }),
    }),
    {
      name: "faaps.auth",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ session: state.session }),
    },
  ),
);

// Convenience selector
export const selectCurrentUser = (s: AuthState): AuthSession | null =>
  s.session ?? null;
