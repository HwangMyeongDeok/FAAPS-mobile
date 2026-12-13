import { useCallback } from "react";
import { AppState } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import {
  getChatMessages,
  getChatStatus,
  getRatings,
  getStudentReport,
  sendChatMessage,
  submitRating,
} from "@/lib/api/appointment-chat";
import type {
  AppointmentChatMessage,
  AppointmentRatingInput,
} from "@/types/appointment-chat";

export const appointmentChatKey = (id: string) => ["appointment-chat", id] as const;
export const appointmentRatingsKey = (id: string) => ["appointment-rating", id, "student"] as const;
export const appointmentReportKey = (id: string) => ["appointment-report", id, "student"] as const;

export function useAppointmentChat(id: string | null, enabled: boolean) {
  const query = useQuery({
    queryKey: appointmentChatKey(id ?? "none"),
    queryFn: () => getChatMessages(id as string),
    enabled: !!id && enabled,
    // STOMP is primary; refetch only as a safety net while focused.
    // refetchIntervalInBackground=false + AppState bridge pauses it in background.
    refetchInterval: enabled ? 15_000 : false,
    refetchIntervalInBackground: false,
    staleTime: 2_000,
  });

  // Refetch on screen focus (reconnect/history catch-up).
  useFocusEffect(
    useCallback(() => {
      if (id && enabled) void query.refetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id, enabled]),
  );

  return query;
}

/** Lightweight presence fallback used until STOMP connects (web parity). */
export function useChatStatus(id: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ["appointment-chat-status", id ?? "none", "student"],
    queryFn: () => getChatStatus(id as string),
    enabled: !!id && enabled,
    refetchInterval: enabled ? 1_000 : false,
    refetchIntervalInBackground: false,
    retry: false,
  });
}

export function useSendChatMessage(id: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (content: string) => sendChatMessage(id as string, content),
    onSuccess: (message) => {
      if (!id) return;
      qc.setQueryData<AppointmentChatMessage[]>(appointmentChatKey(id), (current = []) =>
        current.some((m) => m.id === message.id) ? current : [...current, message],
      );
    },
    onSettled: () => {
      if (id) void qc.invalidateQueries({ queryKey: appointmentChatKey(id) });
    },
  });
}

export function useMyRatings(id: string | null, enabled: boolean) {
  return useQuery({
    queryKey: appointmentRatingsKey(id ?? "none"),
    queryFn: () => getRatings(id as string),
    enabled: !!id && enabled,
    staleTime: 15_000,
  });
}

export function useStudentReport(id: string | null, enabled: boolean) {
  return useQuery({
    queryKey: appointmentReportKey(id ?? "none"),
    queryFn: () => getStudentReport(id as string),
    enabled: !!id && enabled,
    staleTime: 30_000,
  });
}

export function useSubmitRating(id: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AppointmentRatingInput) => submitRating(id as string, body),
    onSuccess: () => {
      if (id) void qc.invalidateQueries({ queryKey: appointmentRatingsKey(id) });
    },
    onSettled: () => {
      if (id) void qc.invalidateQueries({ queryKey: appointmentRatingsKey(id) });
    },
  });
}

/** True when the JS runtime is foregrounded — used to gate STOMP connect/disconnect. */
export function isAppActive(): boolean {
  return AppState.currentState === "active" || AppState.currentState == null;
}
