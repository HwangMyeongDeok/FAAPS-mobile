import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Animated, Easing, Linking, Pressable, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import { resolveServerRoute } from "@/lib/navigation";
import type {
  AiChatAttachment,
  AiChatMessage,
  AiChatSource,
  AiPlanProposal,
  AiProposalKind,
} from "@/types/ai";
import { ORANGE, ORANGE_DEEP } from "../format";

/**
 * DESIGN (AI Chat polish):
 * - User bubble: FPT orange #F37021, white text, right-aligned.
 * - AI bubble: light grey #F3F4F6, ink #1A1A1A, left-aligned.
 * - No gradients / neon. Roomy spacing (mb-3/4, px-4 py-3).
 */
export const FPT_ORANGE = "#F37021";
const AI_BG = "#F3F4F6";
const INK = "#1A1A1A";

export function EmptyChatState() {
  return (
    <View className="items-center px-4 pt-12">
      <View className="h-16 w-16 items-center justify-center rounded-full bg-brand-tint dark:bg-brand-tint-dark">
        <MaterialCommunityIcons name="robot-happy-outline" size={30} color={ORANGE_DEEP} />
      </View>
      <Text className="mt-4 text-center text-[15px] font-bold text-ink dark:text-ink-dark">
        Start a new conversation with the AI
      </Text>
      <Text className="mt-1.5 text-center text-[13px] leading-5 text-ink-muted dark:text-ink-muted-dark">
        The assistant reads your curriculum, academic regulations and course
        syllabi, then answers with cited sources you can check.
      </Text>
    </View>
  );
}

interface MessageBlockProps {
  message: AiChatMessage;
  isDark: boolean;
  sourcesOpen: boolean;
  onToggleSources: () => void;
  onRate: (messageId: string, wasHelpful: boolean) => void;
  /** Proposal whose apply/dismiss request is in flight. */
  decidingProposalId?: string | null;
  onDecideProposal?: (messageId: string, proposalId: string, decision: "apply" | "dismiss") => void;
}

export function MessageBlock({
  message,
  isDark,
  sourcesOpen,
  onToggleSources,
  onRate,
  decidingProposalId,
  onDecideProposal,
}: MessageBlockProps) {
  const mine = message.sender === "USER";
  if (mine) {
    return (
      <View className="mb-3 flex-row justify-end">
        <View
          className="max-w-[84%] px-4 py-3"
          style={{
            backgroundColor: FPT_ORANGE,
            borderRadius: 16,
            borderBottomRightRadius: 6,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.05,
            shadowRadius: 3,
            elevation: 1,
          }}
        >
          <Text className="text-[14px] leading-5 text-white">{message.content}</Text>
        </View>
      </View>
    );
  }
  return (
    <View className="mb-4 flex-row gap-2.5">
      <View
        className="mt-0.5 h-8 w-8 items-center justify-center rounded-full"
        style={{ backgroundColor: FPT_ORANGE }}
      >
        <MaterialCommunityIcons name="school-outline" size={17} color="#FFFFFF" />
      </View>
      <View className="flex-1">
        <View
          className="px-4 py-3"
          style={{
            backgroundColor: isDark ? "#241F1B" : AI_BG,
            borderRadius: 16,
            borderBottomLeftRadius: 6,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.05,
            shadowRadius: 3,
            elevation: 1,
          }}
        >
          <Text
            className="text-[14px] leading-[21px]"
            style={{ color: isDark ? "#F7F2EC" : INK }}
          >
            {message.content}
          </Text>
          {message.isUnsupported ? (
            <Text className="mt-2 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              This question could not be answered from the available documents.
            </Text>
          ) : null}
        </View>
        {message.proposal ? (
          <ProposalCard
            proposal={message.proposal}
            isDark={isDark}
            deciding={decidingProposalId === message.proposal.id}
            onDecide={
              onDecideProposal
                ? (decision) => onDecideProposal(message.id, message.proposal!.id, decision)
                : undefined
            }
          />
        ) : null}
        <AttachmentList attachments={message.attachments} isDark={isDark} />
        {message.sources && message.sources.length > 0 ? (
          <View className="mt-2">
            <Pressable
              onPress={onToggleSources}
              accessibilityRole="button"
              accessibilityLabel={sourcesOpen ? "Hide citations" : "Show citations"}
              className="flex-row items-center gap-1.5 self-start rounded-lg py-1 active:opacity-70"
            >
              <MaterialCommunityIcons name="bookshelf" size={14} color={isDark ? "#FFA371" : ORANGE_DEEP} />
              <Text className="text-[12px] font-bold" style={{ color: isDark ? "#FFA371" : ORANGE_DEEP }}>
                {message.sources.length} source{message.sources.length === 1 ? "" : "s"}
              </Text>
              <MaterialCommunityIcons
                name={sourcesOpen ? "chevron-up" : "chevron-down"}
                size={14}
                color={isDark ? "#FFA371" : ORANGE_DEEP}
              />
            </Pressable>
            {sourcesOpen ? (
              <View className="mt-1.5 gap-2">
                {message.sources.map((source, index) => (
                  <SourceCard key={source.chunkId || index} source={source} index={index} isDark={isDark} />
                ))}
              </View>
            ) : null}
          </View>
        ) : null}
        <View className="mt-2 flex-row items-center gap-1">
          <Text className="mr-1 text-[11px] text-ink-faint dark:text-ink-faint-dark">Was this helpful?</Text>
          <RatingButton icon="thumb-up-outline" activeIcon="thumb-up" active={message.wasHelpful === true} label="Helpful answer" isDark={isDark} onPress={() => onRate(message.id, true)} />
          <RatingButton icon="thumb-down-outline" activeIcon="thumb-down" active={message.wasHelpful === false} label="Not a helpful answer" isDark={isDark} onPress={() => onRate(message.id, false)} />
        </View>
      </View>
    </View>
  );
}

/* ── Proposal ─────────────────────────────────────────────────────────────── */

const PROPOSAL_COPY: Record<AiProposalKind, { title: string; apply: string; icon: string }> = {
  ROADMAP: { title: "Proposed roadmap change", apply: "Apply to my roadmap", icon: "map-marker-path" },
  DRAFT: { title: "Proposed Draft change", apply: "Update my Draft", icon: "playlist-plus" },
  TASKS: { title: "Proposed learning tasks", apply: "Add to my plan", icon: "format-list-checks" },
  GRADES: { title: "Proposed grade update", apply: "Save these marks", icon: "clipboard-text-outline" },
};

/** A change the assistant prepared; nothing is saved until the student applies it. */
export function ProposalCard({
  proposal,
  isDark,
  deciding,
  onDecide,
}: {
  proposal: AiPlanProposal;
  isDark: boolean;
  deciding: boolean;
  onDecide?: (decision: "apply" | "dismiss") => void;
}) {
  const copy = PROPOSAL_COPY[(proposal.kind ?? "ROADMAP") as AiProposalKind] ?? PROPOSAL_COPY.ROADMAP;
  const pending = proposal.status === "PENDING";
  const applied = proposal.status === "APPLIED";
  const accent = isDark ? "#FFA371" : ORANGE_DEEP;

  return (
    <View
      className="mt-2 rounded-2xl border bg-surface p-3.5 dark:bg-surface-dark"
      style={{ borderColor: isDark ? "#4A2E17" : "#FBD5B8" }}
    >
      <View className="flex-row items-start gap-2">
        <MaterialCommunityIcons name={copy.icon as never} size={17} color={accent} />
        <View className="flex-1">
          <Text className="text-[13px] font-bold text-ink dark:text-ink-dark">{copy.title}</Text>
          {proposal.summary ? (
            <Text className="mt-1 text-[12px] leading-[17px] text-ink-muted dark:text-ink-muted-dark">
              {proposal.summary}
            </Text>
          ) : null}
        </View>
        {!pending ? (
          <View
            className="flex-row items-center gap-1 rounded-full px-2 py-0.5"
            style={{ backgroundColor: applied ? "#DCFCE7" : isDark ? "#302A24" : "#F3F4F6" }}
          >
            <MaterialCommunityIcons
              name={applied ? "check-circle" : "close-circle"}
              size={12}
              color={applied ? "#047857" : "#6B7280"}
            />
            <Text className="text-[11px] font-bold" style={{ color: applied ? "#047857" : "#6B7280" }}>
              {applied ? "Applied" : "Dismissed"}
            </Text>
          </View>
        ) : null}
      </View>

      {proposal.changes && proposal.changes.length > 0 ? (
        <View className="mt-2 gap-1">
          {proposal.changes.map((change, i) => (
            <Text key={i} className="text-[12px] leading-[17px] text-ink dark:text-ink-dark">
              • {change}
            </Text>
          ))}
        </View>
      ) : null}

      {proposal.terms && proposal.terms.length > 0 ? (
        <View className="mt-2 gap-1">
          {proposal.terms.map((term) => (
            <Text key={term.semesterCode} className="text-[12px] leading-[17px] text-ink-muted dark:text-ink-muted-dark">
              <Text className="font-bold text-ink dark:text-ink-dark">{term.semesterCode}</Text> ·{" "}
              {term.totalCredits} cr · {term.courses.join(", ")}
            </Text>
          ))}
        </View>
      ) : null}

      {proposal.projectedGraduationTerm ? (
        <Text className="mt-2 text-[12px] text-ink-muted dark:text-ink-muted-dark">
          Projected graduation: <Text className="font-bold">{proposal.projectedGraduationTerm}</Text>
        </Text>
      ) : null}

      {pending && proposal.warnings && proposal.warnings.length > 0 ? (
        <View className="mt-2 rounded-xl px-3 py-2" style={{ backgroundColor: isDark ? "#3A2A0B" : "#FFFBEB" }}>
          <Text className="text-[11px] font-bold text-brand-ink dark:text-brand-ink-dark">
            Check before applying
          </Text>
          {proposal.warnings.map((warning, i) => (
            <Text key={i} className="mt-0.5 text-[11px] leading-4 text-brand-ink dark:text-brand-ink-dark">
              • {warning}
            </Text>
          ))}
        </View>
      ) : null}

      {pending && onDecide ? (
        <View className="mt-3 flex-row gap-2">
          <Pressable
            onPress={() => onDecide("dismiss")}
            disabled={deciding}
            accessibilityRole="button"
            accessibilityLabel="Dismiss this proposal"
            className="flex-1 items-center rounded-xl border border-line py-2.5 active:opacity-70 dark:border-line-dark"
            style={{ opacity: deciding ? 0.6 : 1 }}
          >
            <Text className="text-[13px] font-bold text-ink-muted dark:text-ink-muted-dark">Dismiss</Text>
          </Pressable>
          <Pressable
            onPress={() => onDecide("apply")}
            disabled={deciding}
            accessibilityRole="button"
            accessibilityLabel={copy.apply}
            className="flex-[1.6] flex-row items-center justify-center gap-1.5 rounded-xl py-2.5 active:opacity-80"
            style={{ backgroundColor: FPT_ORANGE, opacity: deciding ? 0.6 : 1 }}
          >
            {deciding ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text className="text-[13px] font-bold text-white">{copy.apply}</Text>
            )}
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

/* ── Attachments ──────────────────────────────────────────────────────────── */

const ATTACHMENT_ICON: Record<string, string> = {
  SYLLABUS: "book-open-variant",
  LEARNING_PLAN: "format-list-checks",
  DOCUMENT: "file-document-outline",
  PAGE: "application-outline",
  WEB: "web",
  SEARCH: "magnify",
};

/**
 * Open an attached link: a FAAPS page goes through the app router (only
 * routes the app knows), a web link opens in the browser. Anything else is
 * ignored.
 */
function openAttachment(url: string) {
  if (/^https?:\/\//i.test(url)) {
    void Linking.openURL(url);
    return;
  }
  const route = resolveServerRoute(url);
  if (route.ok) router.push(route.href as Href);
}

const canOpen = (url: string) => /^https?:\/\//i.test(url) || resolveServerRoute(url).ok;

export function AttachmentList({
  attachments,
  isDark,
}: {
  attachments: AiChatAttachment[] | undefined;
  isDark: boolean;
}) {
  const links = (attachments ?? []).filter((a) => a.url && canOpen(a.url));
  if (links.length === 0) return null;
  return (
    <View className="mt-2 gap-1.5">
      {links.map((a, i) => (
        <Pressable
          key={`${a.url}-${i}`}
          onPress={() => openAttachment(a.url)}
          accessibilityRole="link"
          accessibilityLabel={`Open ${a.title}`}
          className="flex-row items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2.5 active:opacity-70 dark:border-line-dark dark:bg-surface-dark"
        >
          <MaterialCommunityIcons
            name={(ATTACHMENT_ICON[a.kind] ?? "link-variant") as never}
            size={16}
            color={isDark ? "#FFA371" : ORANGE_DEEP}
          />
          <View className="flex-1">
            <Text className="text-[12px] font-bold text-ink dark:text-ink-dark" numberOfLines={1}>
              {a.courseCode ? `${a.courseCode} · ` : ""}
              {a.title}
            </Text>
            {a.description ? (
              <Text className="text-[11px] text-ink-muted dark:text-ink-muted-dark" numberOfLines={1}>
                {a.description}
              </Text>
            ) : null}
          </View>
          <MaterialCommunityIcons
            name={/^https?:/i.test(a.url) ? "open-in-new" : "chevron-right"}
            size={15}
            color="#9CA3AF"
          />
        </Pressable>
      ))}
    </View>
  );
}

export function SourceCard({ source, index, isDark }: { source: AiChatSource; index: number; isDark: boolean }) {
  return (
    <View className="rounded-xl border border-line bg-raised px-3 py-2.5 dark:border-line-dark dark:bg-raised-dark">
      <View className="flex-row items-start gap-2">
        <View
          className="mt-0.5 h-5 w-5 items-center justify-center rounded-md"
          style={{ backgroundColor: isDark ? "#302A24" : "#FFFFFF" }}
        >
          <Text className="text-[11px] font-bold tabular-nums" style={{ color: isDark ? "#FFA371" : ORANGE_DEEP }}>
            {index + 1}
          </Text>
        </View>
        <View className="flex-1">
          <Text className="flex-1 text-[12px] font-bold text-ink dark:text-ink-dark">{source.documentTitle}</Text>
          {source.sectionTitle ? (
            <Text className="mt-0.5 text-[11px] text-ink-muted dark:text-ink-muted-dark">{source.sectionTitle}</Text>
          ) : null}
          {source.quotedText ? (
            <Text className="mt-1.5 text-[12px] leading-[17px] text-ink-muted dark:text-ink-muted-dark">{source.quotedText}</Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

export function RatingButton({
  icon, activeIcon, active, label, isDark, onPress,
}: { icon: string; activeIcon: string; active: boolean; label: string; isDark: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      hitSlop={8}
      className="h-8 w-8 items-center justify-center rounded-full active:opacity-70 active:scale-95"
      style={{ backgroundColor: active ? (isDark ? "#2E1C0E" : "#FFF1E7") : isDark ? "#241F1B" : "#F3F4F6" }}
    >
      <MaterialCommunityIcons
        name={(active ? activeIcon : icon) as never}
        size={15}
        color={active ? (isDark ? "#FFA371" : ORANGE_DEEP) : isDark ? "#A79C93" : "#6B7280"}
      />
    </Pressable>
  );
}

export function TypingIndicator({ isDark }: { isDark: boolean }) {
  const [dotA] = useState(() => new Animated.Value(0));
  const [dotB] = useState(() => new Animated.Value(0));
  const [dotC] = useState(() => new Animated.Value(0));
  const dots = useMemo(() => [dotA, dotB, dotC], [dotA, dotB, dotC]);
  useEffect(() => {
    const animations = dots.map((dot, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 160),
          Animated.timing(dot, { toValue: 1, duration: 480, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(dot, { toValue: 0, duration: 480, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        ]),
      ),
    );
    animations.forEach((a) => a.start());
    return () => animations.forEach((a) => a.stop());
  }, [dots]);
  return (
    <View className="mb-4 flex-row gap-2.5">
      <View className="mt-0.5 h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: ORANGE }}>
        <MaterialCommunityIcons name="school-outline" size={17} color="#FFFFFF" />
      </View>
      <View
        className="flex-row items-center gap-1.5 rounded-2xl border border-line bg-surface px-4 py-3.5 dark:border-line-dark dark:bg-surface-dark"
        style={{ borderBottomLeftRadius: 6 }}
      >
        {dots.map((dot, i) => (
          <Animated.View
            key={i}
            style={{
              width: 7, height: 7, borderRadius: 4,
              backgroundColor: isDark ? "#A79C93" : "#C3B8AD",
              opacity: dot.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
              transform: [{ translateY: dot.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) }],
            }}
          />
        ))}
        <Text className="ml-1.5 text-[12px] text-ink-muted dark:text-ink-muted-dark">The AI is answering…</Text>
      </View>
    </View>
  );
}
