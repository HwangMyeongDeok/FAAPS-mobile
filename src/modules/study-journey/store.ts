/**
 * Which roadmap the Study Journey shows and which one is being generated.
 *
 * Ported from faaps-fe `useJourneyView`, plus the abort handle of the running
 * generation. It lives in a store, not in the screen, on purpose: a
 * generation can run for minutes, so it has to survive the screen being
 * unmounted (the student switching tabs or leaving the app) and still be
 * reflected when they come back. The controller lives here too, so "Cancel"
 * keeps working from whichever screen is mounted.
 */
import { create } from "zustand";

import type { AiRoadmapVersionKind } from "@/types/ai";

interface StudyJourneyViewState {
  viewKind: AiRoadmapVersionKind | null;
  generatingKind: AiRoadmapVersionKind | null;
  /** When the running generation started (ms), for the elapsed time. */
  startedAt: number | null;
  /** Aborts the running generation request, if any. */
  controller: AbortController | null;
  setViewKind: (kind: AiRoadmapVersionKind | null) => void;
  /** Starts a generation: remembers the kind and a fresh abort controller. */
  beginGeneration: (kind: AiRoadmapVersionKind) => AbortController;
  /** Ends it (finished, failed or cancelled) and clears the controller. */
  endGeneration: () => void;
  /** Cancels the running generation; no-op when nothing runs. */
  cancelGeneration: () => void;
}

export const useStudyJourneyView = create<StudyJourneyViewState>((set, get) => ({
  viewKind: null,
  generatingKind: null,
  startedAt: null,
  controller: null,
  setViewKind: (viewKind) => set({ viewKind }),
  beginGeneration: (kind) => {
    const controller = new AbortController();
    set({ generatingKind: kind, controller, startedAt: Date.now() });
    return controller;
  },
  endGeneration: () => set({ generatingKind: null, controller: null, startedAt: null }),
  cancelGeneration: () => {
    get().controller?.abort();
  },
}));
