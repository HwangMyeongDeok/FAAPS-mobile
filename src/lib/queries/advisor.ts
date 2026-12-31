/**
 * React Query hooks for the advising requests and their conversations.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  cancelAdvisingRequest,
  createAdvisingRequest,
  getAdvisingRequestDetail,
  getAdvisingRequests,
  getAdvisorAssignment,
  requestAdvisorAssignment,
  sendAdvisingRequestMessage,
} from "@/lib/api/advisor";
import type { AdvisingRequest } from "@/types";

export const advisorKeys = {
  all: ["advisor"] as const,
  requests: () => ["advisor", "requests"] as const,
  detail: (requestId: string) => ["advisor", "requests", requestId] as const,
  assignment: () => ["advisor", "assignment"] as const,
};

/** How often an open ticket thread checks for advisor replies. */
export const THREAD_POLL_INTERVAL = 10_000;

/** Newest activity first, like the web ticket table. */
function byLatestActivity(a: AdvisingRequest, b: AdvisingRequest): number {
  return (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt);
}

export function useAdvisingRequests() {
  return useQuery({
    queryKey: advisorKeys.requests(),
    queryFn: async () => (await getAdvisingRequests()).slice().sort(byLatestActivity),
    staleTime: 60_000,
  });
}

/**
 * One ticket with its messages. Polls while the thread is on screen; the
 * focus manager pauses it when the app goes to the background.
 */
export function useAdvisingRequestDetail(requestId: string | null) {
  return useQuery({
    queryKey: requestId ? advisorKeys.detail(requestId) : ["advisor", "requests", "none"],
    queryFn: () => getAdvisingRequestDetail(requestId!),
    enabled: !!requestId,
    staleTime: 0,
    refetchInterval: THREAD_POLL_INTERVAL,
    refetchIntervalInBackground: false,
  });
}

export function useCancelAdvisingRequest(requestId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => cancelAdvisingRequest(requestId),
    onSuccess: (data) => {
      qc.setQueryData(advisorKeys.detail(requestId), data);
      qc.invalidateQueries({ queryKey: advisorKeys.requests() });
    },
    onError: () => {
      qc.invalidateQueries({ queryKey: advisorKeys.detail(requestId) });
      qc.invalidateQueries({ queryKey: advisorKeys.requests() });
    },
  });
}

/**
 * Create a new advising request. The backend assigns it to the student's own
 * advisor, so the request only carries a title and a description.
 */
export function useCreateAdvisingRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { title: string; description: string }) =>
      createAdvisingRequest(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: advisorKeys.requests() });
    },
  });
}

/** Send a written reply in an open advising ticket. */
export function useSendAdvisingRequestMessage(requestId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (content: string) => sendAdvisingRequestMessage(requestId, content),
    onSuccess: (data) => {
      qc.setQueryData(advisorKeys.detail(requestId), data);
      qc.invalidateQueries({ queryKey: advisorKeys.detail(requestId) });
      qc.invalidateQueries({ queryKey: advisorKeys.requests() });
    },
    onError: () => {
      qc.invalidateQueries({ queryKey: advisorKeys.detail(requestId) });
    },
  });
}

/**
 * The student's advisor assignment state — has an advisor, or is a request
 * still waiting for the admins.
 */
export function useAdvisorAssignment() {
  return useQuery({
    queryKey: advisorKeys.assignment(),
    queryFn: getAdvisorAssignment,
    staleTime: 60_000,
  });
}

/**
 * Ask the admins to assign an advisor. The backend call is idempotent, so a
 * double tap only produces one request.
 */
export function useRequestAdvisorAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: requestAdvisorAssignment,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: advisorKeys.assignment() });
    },
  });
}
