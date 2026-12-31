import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { Client } from "@stomp/stompjs";
import { useQueryClient } from "@tanstack/react-query";
import { config } from "@/config/api";
import { refreshSession } from "@/lib/http";
import { appointmentChatKey } from "@/lib/queries/appointment-chat";
import type { AppointmentChatMessage } from "@/types/appointment-chat";

export interface TypingParticipant {
  senderRole: "STUDENT" | "ADVISOR";
  senderName: string | null;
  senderAvatarUrl: string | null;
}

export interface StreamingAiMessage { id: string; content: string }

export interface AppointmentChannelState {
  connected: boolean;
  aiTyping: boolean;
  streamingAiMessage: StreamingAiMessage | null;
  typingUser: TypingParticipant | null;
  latestAiMessageId: string | null;
}

interface AppointmentSocketEvent {
  appointmentId?: string;
  type?: string;
  messageId?: string;
  delta?: string;
  message?: AppointmentChatMessage;
  typing?: boolean;
  senderRole?: "STUDENT" | "ADVISOR";
  senderName?: string | null;
  senderAvatarUrl?: string | null;
  status?: string;
}

const TYPING_TIMEOUT_MS = 5_000;
const AI_TYPING_TIMEOUT_MS = 60_000;
const RECONNECT_DELAYS_MS = [3_000, 6_000, 10_000, 15_000] as const;

function brokerUrl(): string {
  const base = config.apiBaseUrl.replace(/\/+$/, "");
  const wsBase = base.replace(/^https:/i, "wss:").replace(/^http:/i, "ws:");
  return `${wsBase}/ws`;
}

/**
 * Receive-only STOMP channel (BE rejects client SEND frames).
 * Subscribes to /user/queue/appointments, filters by appointmentId.
 * Disconnects on AppState background/unmount, reconnects on active (battery).
 * On reconnect, invalidates chat history to catch up missed messages.
 * Session guard mirrors web: refresh HTTP session once per failure streak.
 *
 * Native WebSocket sets no Origin header, so Spring's Origin-based CSRF check
 * passes; the platform cookie jar supplies JSESSIONID automatically.
 */
export function useAppointmentChannel(
  id: string | null,
  onSessionEnded?: (status?: string) => void,
): AppointmentChannelState {
  const qc = useQueryClient();
  const onEndedRef = useRef(onSessionEnded);
  useEffect(() => {
    onEndedRef.current = onSessionEnded;
  }, [onSessionEnded]);
  const [connected, setConnected] = useState(false);
  const [aiTyping, setAiTyping] = useState(false);
  const [streamingAiMessage, setStreamingAiMessage] = useState<StreamingAiMessage | null>(null);
  const [typingUser, setTypingUser] = useState<TypingParticipant | null>(null);
  const [latestAiMessageId, setLatestAiMessageId] = useState<string | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const aiTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const streamedIdRef = useRef<string | null>(null);

  // State belongs to one appointment: resetting during render (React's documented
  // "adjust state when props change" pattern) avoids a cascading setState in an effect.
  const [trackedId, setTrackedId] = useState(id);
  if (trackedId !== id) {
    setTrackedId(id);
    setConnected(false);
    setAiTyping(false);
    setStreamingAiMessage(null);
    setTypingUser(null);
    setLatestAiMessageId(null);
  }

  useEffect(() => {
    streamedIdRef.current = null;
    if (!id || !config.apiBaseUrl) return;

    let disposed = false;
    let failures = 0;
    let failed = false;
    let renewed = false;

    const client = new Client({
      brokerURL: brokerUrl(),
      reconnectDelay: RECONNECT_DELAYS_MS[0],
      heartbeatIncoming: 10_000,
      heartbeatOutgoing: 10_000,
    });

    client.beforeConnect = async () => {
      if (!failed || renewed) return;
      renewed = true;
      if (!(await refreshSession())) await client.deactivate();
    };

    const clearTyping = () => { if (typingTimer.current) { clearTimeout(typingTimer.current); typingTimer.current = null; } };
    const clearAi = () => { if (aiTimer.current) { clearTimeout(aiTimer.current); aiTimer.current = null; } };
    const armAiTimeout = () => {
      clearAi();
      aiTimer.current = setTimeout(() => { setAiTyping(false); setStreamingAiMessage(null); }, AI_TYPING_TIMEOUT_MS);
    };

    client.onConnect = () => {
      failures = 0; failed = false; renewed = false;
      setConnected(true);
      void qc.invalidateQueries({ queryKey: appointmentChatKey(id) });
      client.subscribe("/user/queue/appointments", (frame) => {
        try {
          const event = JSON.parse(frame.body) as AppointmentSocketEvent;
          if (event.appointmentId && event.appointmentId !== id) return;
          switch (event.type) {
            case "ai_typing":
              setAiTyping(true); armAiTimeout(); return;
            case "ai_delta": {
              if (!event.delta) return;
              const msgId = event.messageId ?? "streaming-ai";
              streamedIdRef.current = msgId;
              setAiTyping(false);
              setStreamingAiMessage((cur) => cur && cur.id === msgId ? { id: msgId, content: cur.content + event.delta! } : { id: msgId, content: event.delta! });
              armAiTimeout(); return;
            }
            case "ai_reset":
              streamedIdRef.current = null; setStreamingAiMessage(null); setAiTyping(true); return;
            case "typing": {
              clearTyping();
              if (!event.typing) { setTypingUser(null); return; }
              setTypingUser({ senderRole: event.senderRole ?? "ADVISOR", senderName: event.senderName ?? null, senderAvatarUrl: event.senderAvatarUrl ?? null });
              typingTimer.current = setTimeout(() => setTypingUser(null), TYPING_TIMEOUT_MS);
              return;
            }
            case "session_ended":
              clearTyping(); clearAi(); setTypingUser(null); setAiTyping(false); setStreamingAiMessage(null);
              void qc.invalidateQueries({ queryKey: ["appointments"] });
              void qc.invalidateQueries({ queryKey: appointmentChatKey(id) });
              onEndedRef.current?.(event.status);
              return;
            default: break;
          }
          if (!event.message) return;
          if (event.message.senderRole === "AI") {
            clearAi(); setAiTyping(false);
            const already = streamedIdRef.current === event.message.id;
            streamedIdRef.current = null; setStreamingAiMessage(null);
            setLatestAiMessageId(already ? null : event.message.id);
          } else { clearTyping(); setTypingUser(null); }
          qc.setQueryData<AppointmentChatMessage[]>(appointmentChatKey(id), (current = []) =>
            current.some((m) => m.id === event.message!.id) ? current : [...current, event.message!]);
        } catch {
          void qc.invalidateQueries({ queryKey: appointmentChatKey(id) });
        }
      });
    };
    client.onDisconnect = () => setConnected(false);
    client.onWebSocketClose = () => {
      setConnected(false); failed = true;
      failures += 1;
      client.reconnectDelay = RECONNECT_DELAYS_MS[Math.min(failures - 1, RECONNECT_DELAYS_MS.length - 1)];
    };
    client.onStompError = () => setConnected(false);

    const ensureConnected = () => {
      if (disposed) return;
      if (!client.connected && !client.active) {
        failures = 0; client.reconnectDelay = RECONNECT_DELAYS_MS[0];
        client.activate();
      }
    };
    const appSub = AppState.addEventListener("change", (state) => {
      if (state === "active") { ensureConnected(); void qc.invalidateQueries({ queryKey: appointmentChatKey(id) }); }
      else { void client.deactivate(); setConnected(false); }
    });

    if (AppState.currentState === "active" || AppState.currentState == null) client.activate();
    return () => {
      disposed = true; appSub.remove(); clearTyping(); clearAi();
      void client.deactivate();
    };
  }, [id, qc]);

  return { connected, aiTyping, streamingAiMessage, typingUser, latestAiMessageId };
}
