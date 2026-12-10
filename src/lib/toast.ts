/**
 * Minimal toast system for native (the web client uses `sonner`).
 *
 * A single message is shown at the bottom of the screen for a few seconds.
 * It exists so shared code ported from web (`apiError`, the global error
 * handler) can report a failure without knowing anything about the UI.
 */
import { create } from "zustand";

export interface ToastMessage {
  id: number;
  kind: "error" | "success" | "info";
  message: string;
}

interface ToastState {
  current: ToastMessage | null;
  show: (kind: ToastMessage["kind"], message: string, durationMs?: number) => void;
  dismiss: () => void;
}

let nextId = 1;
let timer: ReturnType<typeof setTimeout> | null = null;

export const useToastStore = create<ToastState>()((set) => ({
  current: null,
  show: (kind, message, durationMs = 3500) => {
    if (timer) clearTimeout(timer);
    set({ current: { id: nextId++, kind, message } });
    timer = setTimeout(() => set({ current: null }), durationMs);
  },
  dismiss: () => {
    if (timer) clearTimeout(timer);
    set({ current: null });
  },
}));

/** Imperative helpers, usable outside React (e.g. from the HTTP layer). */
export const toast = {
  error: (message: string) => useToastStore.getState().show("error", message),
  success: (message: string) => useToastStore.getState().show("success", message),
  info: (message: string) => useToastStore.getState().show("info", message),
};
