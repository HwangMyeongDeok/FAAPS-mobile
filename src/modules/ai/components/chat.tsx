/**
 * Chat bubbles of the AI Assistant, ported from faaps-fe `ChatBubble.tsx`.
 *
 * · The student's messages are on the right in brand orange, the advisor's
 *   on the left, as rendered Markdown (never raw markdown symbols).
 * · An answer that fell back (`isFallback`) shows a warning banner and, for
 *   the last one, a Retry button that sends the question again.
 * · A proposal is applied or dismissed only by an explicit tap; a second tap
 *   is blocked locally and the backend answers 409 if it races.
 *
 * Times are formatted through `src/lib/date.ts` (Asia/Ho_Chi_Minh), not the
 * device locale.
 */
import { memo, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Animated, Easing, Linking, Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";

import { formatTime } from "@/lib/date";
import { resolveServerRoute } from "@/lib/navigation";
import { useThemeColors } from "@/theme/colors";
import { MarkdownMessage } from "../markdown";
import type {
  AiChatAttachment,
  AiChatMessage,
  AiChatSource,
  AiPlanProposal,
  AiProposalKind,
} from "@/types/ai";

const MAX_PROPOSAL_WARNINGS = 6;

/* ── Feedback ─────────────────────────────────────────────────────────── */

function RatingButton({
  icon,
  activeIcon,
  active,
  label,
  onPress,
  disabled,
}: {
  icon: string;
  activeIcon: string;
  active: boolean;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const c = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled }}
      hitSlop={8}
      className="h-11 w-11 items-center justify-center rounded-full active:opacity-70"
      style={{ backgroundColor: active ? c.brandTint : undefined, opacity: disabled ? 0.5 : 1 }}
    >
      <MaterialCommunityIcons
        name={(active ? activeIcon : icon) as never}
        size={18}
        color={active ? c.brandInk : c.inkMuted}
      />
    </Pressable>
  );
}

function AssistantMeta({
  message,
  onRate,
  ratingDisabled,
}: {
  message: AiChatMessage;
  onRate?: (wasHelpful: boolean) => void;
  ratingDisabled?: boolean;
}) {
  return (
    <View className="mt-1 flex-row flex-wrap items-center gap-2 px-1">
      <Text className="text-label text-ink-muted dark:text-ink-muted-dark">{formatTime(message.createdAt)}</Text>
      {message.questionCategory && message.questionCategory !== "OTHER" ? (
        <Text className="rounded bg-brand-tint px-1.5 py-0.5 text-label font-semibold text-brand-ink dark:bg-brand-tint-dark dark:text-brand-ink-dark">
          {message.questionCategory.replace(/_/g, " ").toLowerCase()}
        </Text>
      ) : null}
      {typeof message.confidenceScore === "number" ? (
        <Text className="text-label text-ink-muted dark:text-ink-muted-dark">
          Confidence {Math.round(message.confidenceScore * 100)}%
        </Text>
      ) : null}
      {onRate ? (
        <View className="ml-auto flex-row items-center gap-0.5">
          <RatingButton
            icon="thumb-up-outline"
            activeIcon="thumb-up"
            active={message.wasHelpful === true}
            label="Helpful answer"
            disabled={ratingDisabled}
            onPress={() => onRate(true)}
          />
          <RatingButton
            icon="thumb-down-outline"
            activeIcon="thumb-down"
            active={message.wasHelpful === false}
            label="Not a helpful answer"
            disabled={ratingDisabled}
            onPress={() => onRate(false)}
          />
        </View>
      ) : null}
    </View>
  );
}

/* ── Message ──────────────────────────────────────────────────────────── */

export interface MessageBlockProps {
  message: AiChatMessage;
  onRate?: (messageId: string, wasHelpful: boolean) => void;
  ratingDisabled?: boolean;
  /** Proposal whose apply/dismiss request is in flight. */
  decidingProposalId?: string | null;
  onDecideProposal?: (messageId: string, proposalId: string, decision: "apply" | "dismiss") => void;
  onRetry?: () => void;
  retryDisabled?: boolean;
  sourcesOpen: boolean;
  onToggleSources: () => void;
}

function MessageBlockBase({
  message,
  onRate,
  ratingDisabled,
  decidingProposalId,
  onDecideProposal,
  onRetry,
  retryDisabled,
  sourcesOpen,
  onToggleSources,
}: MessageBlockProps) {
  const c = useThemeColors();
  const mine = message.sender === "USER";

  if (mine) {
    return (
      <View className="mb-3 flex-row justify-end">
        <View
          className="max-w-[84%] rounded-lg rounded-br-sm px-4 py-3"
          style={{ backgroundColor: c.brandFill }}
        >
          <Text className="text-body leading-5" style={{ color: c.onBrandFill }}>
            {message.content.trim()}
          </Text>
          <Text className="mt-1 text-right text-caption" style={{ color: c.onBrandFill, opacity: 0.75 }}>
            {formatTime(message.createdAt)}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View className="mb-4 flex-row gap-2.5">
      <View
        className="mt-0.5 h-8 w-8 items-center justify-center rounded-full"
        style={{ backgroundColor: c.brandTint }}
      >
        <MaterialCommunityIcons name="school-outline" size={17} color={c.brandInk} />
      </View>
      <View className="flex-1">
        <View className="rounded-lg rounded-bl-sm border border-line bg-surface px-4 py-3 dark:border-line-dark dark:bg-surface-dark">
          {message.isUnsupported ? (
            <View
              className="mb-2 flex-row items-center gap-1.5 self-start rounded px-2 py-1"
              style={{ backgroundColor: c.warningTint }}
            >
              <MaterialCommunityIcons name="alert-circle-outline" size={13} color={c.warning} />
              <Text className="text-label font-semibold" style={{ color: c.warning }}>
                Question outside the supported scope
              </Text>
            </View>
          ) : null}

          {message.isFallback ? (
            <View
              className="mb-2 rounded-xl px-2.5 py-2"
              style={{ backgroundColor: c.warningTint }}
            >
              <View className="flex-row items-center gap-1.5">
                <MaterialCommunityIcons name="alert-outline" size={14} color={c.warning} />
                <Text className="flex-1 text-label font-semibold" style={{ color: c.warning }}>
                  AI is unavailable, this is the fallback reply
                </Text>
                {onRetry ? (
                  <Pressable
                    onPress={onRetry}
                    disabled={retryDisabled}
                    accessibilityRole="button"
                    accessibilityLabel="Retry this question"
                    hitSlop={8}
                    className="flex-row items-center gap-1 rounded px-1.5 py-0.5 active:opacity-70"
                    style={{ opacity: retryDisabled ? 0.5 : 1 }}
                  >
                    <MaterialCommunityIcons name="refresh" size={13} color={c.warning} />
                    <Text className="text-label font-bold" style={{ color: c.warning }}>
                      Retry
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : null}

          <MarkdownMessage content={message.content} />

          {message.proposal ? (
            <ProposalCard
              proposal={message.proposal}
              deciding={decidingProposalId === message.proposal.id}
              onDecide={
                onDecideProposal
                  ? (decision) => onDecideProposal(message.id, message.proposal!.id, decision)
                  : undefined
              }
            />
          ) : null}

          <AttachmentList attachments={message.attachments} />

          {message.sources && message.sources.length > 0 ? (
            <View className="mt-2.5">
              <Pressable
                onPress={onToggleSources}
                accessibilityRole="button"
                accessibilityLabel={sourcesOpen ? "Hide citations" : "Show citations"}
                className="flex-row items-center gap-1.5 self-start rounded-lg py-1 active:opacity-70"
              >
                <MaterialCommunityIcons name="bookshelf" size={14} color={c.brandInk} />
                <Text className="text-[12px] font-bold" style={{ color: c.brandInk }}>
                  {message.sources.length} source{message.sources.length === 1 ? "" : "s"}
                </Text>
                <MaterialCommunityIcons
                  name={sourcesOpen ? "chevron-up" : "chevron-down"}
                  size={14}
                  color={c.brandInk}
                />
              </Pressable>
              {sourcesOpen ? (
                <View className="mt-1.5 gap-2">
                  {message.sources.map((source, index) => (
                    <SourceCard key={source.chunkId || index} source={source} index={index} />
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        <AssistantMeta
          message={message}
          onRate={onRate ? (wasHelpful) => onRate(message.id, wasHelpful) : undefined}
          ratingDisabled={ratingDisabled}
        />
      </View>
    </View>
  );
}

/* ── Proposal ─────────────────────────────────────────────────────────── */

/** Memoized: a streamed token or a new message must not re-render the whole thread. */
export const MessageBlock = memo(MessageBlockBase);

const PROPOSAL_COPY: Record<
  AiProposalKind,
  { title: string; apply: string; icon: string; link: string; linkLabel: string }
> = {
  ROADMAP: {
    title: "Proposed roadmap change",
    apply: "Apply to my roadmap",
    icon: "map-marker-path",
    link: "/(app)/ai-roadmap",
    linkLabel: "Open Study Journey",
  },
  DRAFT: {
    title: "Proposed Draft change",
    apply: "Update my Draft",
    icon: "playlist-plus",
    link: "/(app)/curriculum",
    linkLabel: "Open Curriculum Courses",
  },
  TASKS: {
    title: "Proposed learning tasks",
    apply: "Add to my plan",
    icon: "format-list-checks",
    link: "/(app)/learning-plans",
    linkLabel: "Open Course Learning Plan",
  },
  GRADES: {
    title: "Proposed grade update",
    apply: "Save these marks",
    icon: "clipboard-text-outline",
    link: "/(app)/learning-plans",
    linkLabel: "Open Course Learning Plan",
  },
};

/** "PRO192 Object-Oriented Programming: SP2027 -> SU2027" → code + move. */
function splitChange(change: string) {
  const [course, move] = change.split(/:\s(?=[^:]*->)/);
  const [from, to] = (move ?? "").split("->").map((s) => s.trim());
  return { course, from, to };
}

export function ProposalCard({
  proposal,
  deciding,
  onDecide,
}: {
  proposal: AiPlanProposal;
  deciding: boolean;
  onDecide?: (decision: "apply" | "dismiss") => void;
}) {
  const c = useThemeColors();
  const copy = PROPOSAL_COPY[(proposal.kind ?? "ROADMAP") as AiProposalKind] ?? PROPOSAL_COPY.ROADMAP;
  const pending = proposal.status === "PENDING";
  const applied = proposal.status === "APPLIED";
  const changes = proposal.changes ?? [];
  const warnings = proposal.warnings ?? [];
  const terms = proposal.terms ?? [];

  return (
    <View
      className="mt-3 overflow-hidden rounded-xl border bg-surface dark:bg-surface-dark"
      style={{ borderColor: c.brand + "4D" }}
    >
      <View className="flex-row items-start gap-2.5 border-b border-line bg-brand-tint px-3 py-2.5 dark:border-line-dark dark:bg-brand-tint-dark">
        <MaterialCommunityIcons name={copy.icon as never} size={16} color={c.brandInk} />
        <View className="flex-1">
          <Text className="text-[13px] font-bold text-ink dark:text-ink-dark">{copy.title}</Text>
          {proposal.summary ? (
            <Text className="mt-0.5 text-[12px] text-ink-muted dark:text-ink-muted-dark">{proposal.summary}</Text>
          ) : null}
        </View>
        {!pending ? (
          <View
            className="flex-row items-center gap-1 rounded-full px-1.5 py-0.5"
            style={{ backgroundColor: applied ? c.successTint : c.neutralTint }}
          >
            <MaterialCommunityIcons
              name={applied ? "check-circle" : "close-circle"}
              size={11}
              color={applied ? c.success : c.inkMuted}
            />
            <Text className="text-label font-bold" style={{ color: applied ? c.success : c.inkMuted }}>
              {applied ? "Applied" : "Dismissed"}
            </Text>
          </View>
        ) : null}
      </View>

      <View className="gap-2.5 px-3 py-2.5">
        {changes.length > 0 ? (
          <View className="gap-1">
            {changes.map((change) => {
              const { course, from, to } = splitChange(change);
              return (
                <View key={change} className="flex-row flex-wrap items-center gap-x-1.5">
                  <Text className="text-[12.5px] font-semibold text-ink dark:text-ink-dark">{course}</Text>
                  {from && to ? (
                    <Text className="text-[12px] text-ink-muted dark:text-ink-muted-dark">
                      {from} → <Text className="font-bold text-brand-ink dark:text-brand-ink-dark">{to}</Text>
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : null}

        {warnings.length > 0 ? (
          <View className="rounded-xl px-2.5 py-2" style={{ backgroundColor: c.warningTint }}>
            <View className="flex-row items-center gap-1">
              <MaterialCommunityIcons name="alert-outline" size={13} color={c.warning} />
              <Text className="text-label font-bold" style={{ color: c.warning }}>
                Check before applying
              </Text>
            </View>
            {warnings.slice(0, MAX_PROPOSAL_WARNINGS).map((warning, i) => (
              <Text key={`${warning}-${i}`} className="mt-0.5 text-label leading-4" style={{ color: c.warning }}>
                • {warning}
              </Text>
            ))}
          </View>
        ) : null}

        {terms.length > 0 ? (
          <View className="gap-1">
            <Text className="text-label font-bold text-ink-muted dark:text-ink-muted-dark">
              Resulting plan
              {proposal.projectedGraduationTerm ? ` · graduation ${proposal.projectedGraduationTerm}` : ""}
            </Text>
            {terms.map((term) => (
              <Text key={term.semesterCode} className="text-[12px] leading-[17px] text-ink-muted dark:text-ink-muted-dark">
                <Text className="font-bold text-ink dark:text-ink-dark">{term.semesterCode}</Text> · {term.totalCredits} cr ·{" "}
                {term.courses.map((course) => course.split(" ")[0]).join(", ")}
              </Text>
            ))}
          </View>
        ) : null}
      </View>

      <View className="flex-row flex-wrap items-center justify-end gap-2 border-t border-line px-3 py-2 dark:border-line-dark">
        {pending && onDecide ? (
          <>
            <Pressable
              onPress={() => onDecide("dismiss")}
              disabled={deciding}
              accessibilityRole="button"
              accessibilityLabel="Dismiss this proposal"
              className="h-11 items-center justify-center rounded-md border border-line px-3.5 active:opacity-70 dark:border-line-dark"
              style={{ opacity: deciding ? 0.5 : 1 }}
            >
              <Text className="text-label text-ink-muted dark:text-ink-muted-dark">Dismiss</Text>
            </Pressable>
            <Pressable
              onPress={() => onDecide("apply")}
              disabled={deciding}
              accessibilityRole="button"
              accessibilityLabel={copy.apply}
              className="h-11 flex-row items-center gap-1.5 rounded-md px-3.5 active:opacity-80"
              style={{ backgroundColor: c.brandFill, opacity: deciding ? 0.5 : 1 }}
            >
              {deciding ? <ActivityIndicator size="small" color={c.onBrandFill} /> : null}
              <Text className="text-label" style={{ color: c.onBrandFill }}>{copy.apply}</Text>
            </Pressable>
          </>
        ) : (
          <Pressable
            onPress={() => router.push(copy.link as Href)}
            accessibilityRole="link"
            accessibilityLabel={copy.linkLabel}
            hitSlop={8}
            className="active:opacity-70"
          >
            <Text className="text-[12px] font-semibold text-brand-ink dark:text-brand-ink-dark">{copy.linkLabel}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

/* ── Attachments ──────────────────────────────────────────────────────── */

const ATTACHMENT_ICON: Record<string, string> = {
  SYLLABUS: "book-open-variant",
  LEARNING_PLAN: "format-list-checks",
  DOCUMENT: "file-document-outline",
  PAGE: "application-outline",
  WEB: "web",
  SEARCH: "magnify",
};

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
}: {
  attachments?: AiChatAttachment[] | null;
}) {
  const c = useThemeColors();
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
            color={c.brandInk}
          />
          <View className="flex-1">
            <Text className="text-[12px] font-bold text-ink dark:text-ink-dark" numberOfLines={1}>
              {a.courseCode ? `${a.courseCode} · ` : ""}
              {a.title}
            </Text>
            {a.description ? (
              <Text className="text-label text-ink-muted dark:text-ink-muted-dark" numberOfLines={1}>
                {a.description}
              </Text>
            ) : null}
          </View>
          <MaterialCommunityIcons
            name={/^https?:/i.test(a.url) ? "open-in-new" : "chevron-right"}
            size={15}
            color={c.inkFaint}
          />
        </Pressable>
      ))}
    </View>
  );
}

export function SourceCard({ source, index }: { source: AiChatSource; index: number }) {
  const c = useThemeColors();
  return (
    <View className="rounded-xl border border-line bg-raised px-3 py-2.5 dark:border-line-dark dark:bg-raised-dark">
      <View className="flex-row items-start gap-2">
        <View
          className="mt-0.5 h-5 w-5 items-center justify-center rounded-md"
          style={{ backgroundColor: c.surface }}
        >
          <Text className="text-label font-bold" style={{ color: c.brandInk }}>
            {index + 1}
          </Text>
        </View>
        <View className="flex-1">
          <Text className="text-[12px] font-bold text-ink dark:text-ink-dark">{source.documentTitle}</Text>
          {source.sectionTitle ? (
            <Text className="mt-0.5 text-label text-ink-muted dark:text-ink-muted-dark">{source.sectionTitle}</Text>
          ) : null}
          {source.quotedText ? (
            <Text className="mt-1.5 text-[12px] leading-[17px] text-ink-muted dark:text-ink-muted-dark">
              “{source.quotedText}”
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

/* ── Pending / streaming ──────────────────────────────────────────────── */

/** The student's message right after submitting, while the advisor prepares a reply. */
export function PendingUserBubble({ content, fileName }: { content: string; fileName?: string }) {
  const c = useThemeColors();
  const text = [fileName ? `[Attached: ${fileName}]` : null, content.trim() || null].filter(Boolean).join("\n");
  return (
    <View className="mb-3 flex-row justify-end" accessibilityLabel="Sending your message">
      <View
        className="max-w-[84%] rounded-lg rounded-br-sm px-4 py-3 opacity-90"
        style={{ backgroundColor: c.brandFill }}
      >
        <Text className="text-body leading-5" style={{ color: c.onBrandFill }}>{text}</Text>
      </View>
    </View>
  );
}

/** The advisor's answer while it is written: Markdown so far, with a caret. */
export function StreamingBubble({ text }: { text: string }) {
  const c = useThemeColors();
  return (
    <View className="mb-4 flex-row gap-2.5" accessibilityLiveRegion="polite" accessibilityLabel="AI is responding">
      <View
        className="mt-0.5 h-8 w-8 items-center justify-center rounded-full"
        style={{ backgroundColor: c.brandTint }}
      >
        <MaterialCommunityIcons name="school-outline" size={17} color={c.brandInk} />
      </View>
      <View className="flex-1">
        <View className="rounded-lg rounded-bl-sm border border-line bg-surface px-4 py-3 dark:border-line-dark dark:bg-surface-dark">
          <MarkdownMessage content={text} />
          <StreamingCaret />
        </View>
      </View>
    </View>
  );
}

function StreamingCaret() {
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.2, duration: 500, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 500, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [opacity]);
  return <Animated.View className="mt-1 h-3.5 w-1.5 rounded bg-brand-500" style={{ opacity }} />;
}

/** "The advisor is typing" bubble with three bouncing dots. */
export function TypingIndicator() {
  const c = useThemeColors();
  const dots = useMemo(() => [new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)], []);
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
    <View className="mb-4 flex-row gap-2.5" accessibilityLabel="AI is responding" accessibilityLiveRegion="polite">
      <View
        className="mt-0.5 h-8 w-8 items-center justify-center rounded-full"
        style={{ backgroundColor: c.brandTint }}
      >
        <MaterialCommunityIcons name="school-outline" size={17} color={c.brandInk} />
      </View>
      <View className="flex-row items-center gap-1.5 rounded-lg rounded-bl-sm border border-line bg-surface px-4 py-3.5 dark:border-line-dark dark:bg-surface-dark">
        {dots.map((dot, i) => (
          <Animated.View
            key={i}
            style={{
              width: 7,
              height: 7,
              borderRadius: 4,
              backgroundColor: c.inkMuted,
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

/* ── Empty thread ────────────────────────────────────────────────────── */

const STARTER_PROMPTS = [
  {
    icon: "chart-line",
    title: "Strengths & weaknesses",
    description: "Read your transcript to find your strong and weak courses and how to improve.",
    prompt: "Read my academic records, tell me which courses I am strong and weak in, and suggest how to raise my GPA.",
  },
  {
    icon: "compass-outline",
    title: "Next term courses",
    description: "Which courses to take next, prerequisite order and a balanced credit load.",
    prompt: "Which courses should I register for next term according to my curriculum, which prerequisites should I watch, and how should I study them?",
  },
  {
    icon: "book-open-variant",
    title: "Study hard courses",
    description: "Exam strategy, time planning and how to pass major courses.",
    prompt: "Advise me on study methods and an effective revision plan for the hard major courses this term.",
  },
  {
    icon: "school-outline",
    title: "Graduation progress",
    description: "Credits earned, academic warnings and a plan to graduate on time.",
    prompt: "Review my credit progress and current academic standing, and advise me on a plan to graduate on time.",
  },
] as const;

/** What the assistant knows about the student's academic data, for the missing-data hints. */
export interface StudentContextSummary {
  hasCurriculum: boolean;
  hasTranscript: boolean;
  isLoading: boolean;
}

export function WelcomeState({
  userName,
  studentContext,
  disabled,
  onSelectPrompt,
}: {
  userName?: string | null;
  studentContext: StudentContextSummary;
  disabled: boolean;
  onSelectPrompt: (prompt: string) => void;
}) {
  const c = useThemeColors();
  const missingTranscript = !studentContext.isLoading && !studentContext.hasTranscript;
  const missingCurriculum = !studentContext.isLoading && !studentContext.hasCurriculum;
  return (
    <View className="items-center py-4">
      <View className="h-14 w-14 items-center justify-center rounded-2xl bg-brand-tint dark:bg-brand-tint-dark">
        <MaterialCommunityIcons name="creation-outline" size={26} color={c.brandInk} />
      </View>
      <Text className="mt-4 text-center text-[17px] font-bold text-ink dark:text-ink-dark">
        Hi{userName ? `, ${userName}` : ""}! I’m your AI Advisor
      </Text>
      <Text className="mt-1 text-center text-[13px] leading-5 text-ink-muted dark:text-ink-muted-dark">
        Ask me about your study direction, how to approach major courses, strengths and weaknesses in your
        transcript, or a plan to graduate.
      </Text>

      {missingTranscript || missingCurriculum ? (
        <View
          className="mt-4 w-full rounded-2xl px-4 py-3"
          style={{ backgroundColor: c.warningTint }}
        >
          <Text className="text-[12px] leading-4" style={{ color: c.warning }}>
            Your transcript or curriculum is missing. Upload it for an accurate analysis, or type your grades into
            the chat.
          </Text>
          <View className="mt-2 flex-row gap-2">
            {missingTranscript ? (
              <Pressable
                onPress={() => router.push("/(app)/transcript" as Href)}
                accessibilityRole="link"
                accessibilityLabel="Upload transcript"
                className="min-h-[44px] flex-row items-center gap-1 rounded-md px-3 active:opacity-80"
                style={{ backgroundColor: c.brandFill }}
              >
                <MaterialCommunityIcons name="upload" size={14} color={c.onBrandFill} />
                <Text className="text-label" style={{ color: c.onBrandFill }}>Upload transcript</Text>
              </Pressable>
            ) : null}
            {missingCurriculum ? (
              <Pressable
                onPress={() => router.push("/(app)/curriculum" as Href)}
                accessibilityRole="link"
                accessibilityLabel="Choose major"
                className="rounded-lg border border-line bg-surface px-2.5 py-1.5 active:opacity-80 dark:border-line-dark dark:bg-surface-dark"
              >
                <Text className="text-label font-bold" style={{ color: c.warning }}>
                  Choose major
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      <View className="mt-5 w-full gap-2.5">
        {STARTER_PROMPTS.map(({ icon, title, description, prompt }) => (
          <Pressable
            key={title}
            onPress={() => onSelectPrompt(prompt)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={title}
            className="flex-row items-start gap-3 rounded-2xl border border-line bg-surface p-3.5 active:opacity-70 dark:border-line-dark dark:bg-surface-dark"
            style={{ opacity: disabled ? 0.5 : 1 }}
          >
            <View className="h-8 w-8 items-center justify-center rounded-lg bg-brand-tint dark:bg-brand-tint-dark">
              <MaterialCommunityIcons name={icon as never} size={16} color={c.brandInk} />
            </View>
            <View className="flex-1">
              <Text className="text-[13px] font-bold text-ink dark:text-ink-dark">{title}</Text>
              <Text className="mt-0.5 text-[12px] leading-4 text-ink-muted dark:text-ink-muted-dark">
                {description}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
