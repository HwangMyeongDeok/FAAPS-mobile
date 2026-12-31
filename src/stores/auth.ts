// ============================================================
// Auth store — single source of truth for the signed-in student.

//
// The FAAPS backend is session based, so the client keeps no token: the
// session lives in the platform cookie jar. What we persist is only a
// snapshot of the signed-in account, used to render the UI before the first
// `/api/auth/me` round-trip resolves.
// ============================================================

import { Platform } from "react-native";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  bootstrapSessionDetailed,
  changePassword as changePasswordRequest,
  exchangeGoogleCode,
  signIn as signInRequest,
  signOut as signOutRequest,
} from "@/lib/api/auth";
import { clearSession, writeSession } from "@/lib/api/token";
import { ApiError } from "@/lib/http";
import { isRoleSupportedByMobile } from "@/modules/auth/role";
import type { AuthCredentials, AuthSession } from "@/types";

/** True only for a session this student-only app may actually use. */
export function isUsableStudentSession(session: AuthSession | null | undefined): boolean {
  if (!session) return false;
  if (!isRoleSupportedByMobile(session.role)) return false;
  return String(session.status ?? "").trim().toUpperCase() === "ACTIVE";
}

/**
 * A non-student role must look exactly like a wrong password: the mobile app
 * only ships the student experience, so an advisor/admin login is refused
 * with the generic INVALID_CREDENTIALS notice instead of revealing that the
 * email and password were in fact correct.
 */
function invalidCredentialsError(): ApiError {
  return new ApiError(401, "Invalid credentials", undefined, "INVALID_CREDENTIALS");
}

interface AuthState {
  session: AuthSession | null;
  status: "unknown" | "unauthenticated" | "authenticating" | "authenticated";
  /** Set when the refresh failed: sign-in shows "your session has ended". */
  sessionExpired: boolean;
  /**
   * Set when a valid login belonged to a non-student account. The mobile app
   * only ships the student experience, so this is surfaced as the generic
   * "invalid credentials" notice instead of a role-specific one.
   */
  credentialsRejected: boolean;
  /** Deep-link / notification target captured while signed out (F1). */
  pendingRoute: string | null;
  hydrate: () => Promise<void>;
  signIn: (credentials: AuthCredentials) => Promise<void>;
  /** Finish a Google sign-in with the code the backend sent back (F4). */
  signInWithGoogle: (code: string, verifier: string) => Promise<void>;
  /** Shared by password and Google sign-in: same role and status checks. */
  adoptLogin: (login: () => Promise<AuthSession>) => Promise<void>;
  /** Adopt an already-created server session (registration auto-login, like web). */
  setSession: (session: AuthSession) => Promise<void>;
  signOut: () => Promise<void>;
  /** Called by the HTTP layer when a refresh attempt failed for good. */
  markSessionExpired: () => void;
  clearExpiredNotice: () => void;
  clearCredentialsRejected: () => void;
  setPendingRoute: (route: string | null) => void;
  takePendingRoute: () => string | null;
  /** The user renamed themself in Profile: keep the snapshot in step. */
  setFullName: (fullName: string) => void;
  /** After a forced password change: clear the flag locally. */
  markPasswordChanged: () => void;
  changePassword: (newPassword: string, currentPassword?: string) => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      session: null,
      status: "unknown",
      sessionExpired: false,
      credentialsRejected: false,
      pendingRoute: null,

      hydrate: async () => {
        // `persist` restores the snapshot from storage; it is only a hint.
        // `/auth/me` first, refresh only on 401 (see bootstrapSessionDetailed)
        // so the refresh token is not rotated on every launch.
        const result = await bootstrapSessionDetailed();
        if (result.kind === "authenticated") {
          if (!isUsableStudentSession(result.session)) {
            // In a browser this is the cookie of an advisor or admin signed in
            // to the web app on the same host: leave that session alone. Nobody
            // typed a password here either, so there is no notice to show.
            const webAppSession = Platform.OS === "web" && !isRoleSupportedByMobile(result.session.role);
            if (!webAppSession) await signOutRequest().catch(() => undefined);
            await clearSession();
            set({ session: null, status: "unauthenticated", sessionExpired: false, credentialsRejected: false });
            return;
          }
          await writeSession(result.session);
          set({ session: result.session, status: "authenticated", sessionExpired: false, credentialsRejected: false });
          return;
        }
        if (result.kind === "unreachable") {
          // Offline / 5xx cold start: keep a usable persisted snapshot and
          // let queries surface their own retry states (web behaves the
          // same: only a 401 clears the user).
          const snapshot = get().session;
          if (isUsableStudentSession(snapshot)) {
            set({ status: "authenticated", sessionExpired: false });
          } else {
            set({ session: null, status: "unauthenticated" });
          }
          return;
        }
        await clearSession();
        set({ session: null, status: "unauthenticated" });
      },

      signIn: (credentials) => get().adoptLogin(() => signInRequest(credentials)),

      signInWithGoogle: (code, verifier) => get().adoptLogin(() => exchangeGoogleCode(code, verifier)),

      adoptLogin: async (login) => {
        set({ status: "authenticating", sessionExpired: false, credentialsRejected: false });
        try {
          const session = await login();
          if (!isRoleSupportedByMobile(session.role)) {
            // Look exactly like a wrong password: no session, no dashboard.
            await signOutRequest().catch(() => undefined);
            await clearSession();
            set({ session: null, status: "unauthenticated", credentialsRejected: true });
            throw invalidCredentialsError();
          }
          if (!isUsableStudentSession(session)) {
            await signOutRequest().catch(() => undefined);
            await clearSession();
            set({ session: null, status: "unauthenticated" });
            throw new ApiError(403, "Account is not active", undefined, "ACCOUNT_INACTIVE");
          }
          await writeSession(session);
          set({ session, status: "authenticated", credentialsRejected: false });
        } catch (err) {
          if (get().status === "authenticating") {
            set({ session: null, status: "unauthenticated" });
          }
          throw err;
        }
      },

      setSession: async (session) => {
        if (!isUsableStudentSession(session)) return;
        await writeSession(session);
        set({ session, status: "authenticated", sessionExpired: false });
      },

      signOut: async () => {
        // Local-first: the session must always be dropped locally, even if
        // the server call fails. The caller surfaces a server-side failure.
        try {
          await signOutRequest();
        } finally {
          await clearSession();
          set({
            session: null,
            status: "unauthenticated",
            sessionExpired: false,
            credentialsRejected: false,
          });
        }
      },

      markSessionExpired: () =>
        set({
          session: null,
          status: "unauthenticated",
          sessionExpired: true,
          credentialsRejected: false,
        }),

      clearExpiredNotice: () => set({ sessionExpired: false }),

      clearCredentialsRejected: () => set({ credentialsRejected: false }),

      setPendingRoute: (route) => {
        if (route && get().pendingRoute !== route) set({ pendingRoute: route });
      },

      takePendingRoute: () => {
        const route = get().pendingRoute;
        if (route) set({ pendingRoute: null });
        return route;
      },

      setFullName: (fullName) => {
        const session = get().session;
        if (!session || session.fullName === fullName) return;
        const next = { ...session, fullName };
        void writeSession(next);
        set({ session: next });
      },

      markPasswordChanged: () => {
        const session = get().session;
        if (!session) return;
        const next = { ...session, mustChangePassword: false };
        void writeSession(next);
        set({ session: next });
      },

      changePassword: async (newPassword, currentPassword) => {
        await changePasswordRequest(newPassword, currentPassword);
        // The backend re-issues the session on change-password; refresh
        // the snapshot so mustChangePassword clears.
        get().markPasswordChanged();
      },
    }),
    {
      name: "faaps.auth",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        // The avatar is a base64 image that can outgrow AsyncStorage's
        // Android row limit; screens read it from `/api/profile` instead.
        session: state.session ? { ...state.session, avatarUrl: null } : null,
        pendingRoute: state.pendingRoute,
      }),
    },
  ),
);

// Convenience selector
export const selectCurrentUser = (s: AuthState): AuthSession | null =>
  s.session ?? null;
