// ============================================================
// React Query hooks for profile data.
// Every screen goes through these hooks — never call API functions
// directly inside a component, so refetch & caching stay central.
// ============================================================

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getMyAdvisor,
  getMyProfile,
  getMyProgress,
  updateMyProfile,
} from "@/lib/api/profile";
import {
  changeCurriculum,
  completeOnboarding,
  completeProfileOnboarding,
  getCurriculumChoices,
  getFlmPreferences,
  saveFlmPreferences,
  type CompleteOnboardingBody,
  type SaveFlmPreferencesBody,
} from "@/lib/api/onboarding";
import type { UpdateProfileInput } from "@/types";

export const profileKeys = {
  all: ["profile"] as const,
  me: () => ["profile", "me"] as const,
  advisor: () => ["profile", "advisor"] as const,
  progress: () => ["profile", "progress"] as const,
};

export function useMyProfile() {
  return useQuery({
    queryKey: profileKeys.me(),
    queryFn: getMyProfile,
    staleTime: 60_000,
  });
}

export function useMyAdvisor() {
  return useQuery({
    queryKey: profileKeys.advisor(),
    queryFn: getMyAdvisor,
    staleTime: 5 * 60_000,
  });
}

export function useMyProgress() {
  return useQuery({
    queryKey: profileKeys.progress(),
    queryFn: getMyProgress,
    staleTime: 60_000,
  });
}

export function useUpdateMyProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateProfileInput) => updateMyProfile(input),
    onSuccess: (data) => {
      qc.setQueryData(profileKeys.me(), data);
      qc.invalidateQueries({ queryKey: profileKeys.all });
    },
  });
}

export const onboardingKeys = {
  all: ["onboarding"] as const,
  curriculums: ["student", "registration", "curriculums"] as const,
  flm: () => ["onboarding", "flm-preferences"] as const,
};

/** Specialization/electives (FLM) of the signed-in student. */
export function useFlmPreferences(enabled = true) {
  return useQuery({
    queryKey: onboardingKeys.flm(),
    queryFn: getFlmPreferences,
    staleTime: 5 * 60_000,
    enabled,
  });
}

export function useSaveFlmPreferences() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: SaveFlmPreferencesBody) => saveFlmPreferences(body),
    onSuccess: (data) => {
      qc.setQueryData(onboardingKeys.flm(), data);
      // The saved combo can be overridden by the transcript, so the derived
      // curriculum courses are stale too.
      qc.invalidateQueries({ queryKey: ["curriculum"] });
    },
  });
}

/**
 * `POST /student/profile/onboarding/complete` — the end of the F3 wizard.
 * On success the profile carries `onboardingCompleted: true`, which is what
 * the app layout reads to stop gating the student.
 */
export function useCompleteProfileOnboarding() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => completeProfileOnboarding(),
    onSuccess: async (data) => {
      qc.setQueryData(profileKeys.me(), data);
      await qc.invalidateQueries({ queryKey: profileKeys.all });
    },
  });
}

export function useCurriculumChoices(enabled = true) {
  return useQuery({
    queryKey: onboardingKeys.curriculums,
    queryFn: getCurriculumChoices,
    staleTime: 5 * 60_000,
    enabled,
  });
}

export function useCompleteOnboarding() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CompleteOnboardingBody) => completeOnboarding(body),
    onSuccess: (data) => {
      qc.setQueryData(profileKeys.me(), data);
      qc.invalidateQueries({ queryKey: profileKeys.all });
    },
  });
}

export function useChangeCurriculum() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (curriculumVersionId: string) => changeCurriculum(curriculumVersionId),
    onSuccess: (data) => {
      qc.setQueryData(profileKeys.me(), data);
      qc.invalidateQueries({ queryKey: profileKeys.all });
    },
  });
}
