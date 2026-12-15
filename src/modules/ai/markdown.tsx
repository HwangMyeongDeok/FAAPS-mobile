/**
 * Markdown for AI answers, ported from faaps-fe `ChatMarkdown.tsx`.
 *
 * The parser (`parseMarkdown`, `renderInline` tokens, LaTeX normalisation)
 * is the web one, so the same answer reads the same in both clients. Only
 * the rendering changed: React Native has no HTML, tables scroll
 * horizontally, and links go through the router (in-app) or Linking (web).
 * No HTML from the model is ever injected.
 */
import { Fragment, type ReactNode } from "react";
import { Linking, ScrollView, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { router, type Href } from "expo-router";

import { resolveServerRoute } from "@/lib/navigation";
import { useThemeColors } from "@/theme/colors";

type Block =
  | { kind: "heading"; level: number; text: string }
  | { kind: "paragraph"; lines: string[] }
  | { kind: "list"; ordered: boolean; start: number; items: ListItem[] }
  | { kind: "quote"; lines: string[] }
  | { kind: "code"; text: string }
  | { kind: "table"; header: string[]; rows: string[][] }
  | { kind: "rule" };

interface ListItem {
  text: string;
  children: ListItem[];
  ordered: boolean;
}

const LIST_RE = /^(\s*)([-*+•]|\d+[.)])\s+(.*)$/;
const TABLE_SEPARATOR_RE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

const splitRow = (line: string) =>
  line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());

function parseList(lines: string[], start: number): { block: Block; next: number } {
  const first = LIST_RE.exec(lines[start])!;
  const baseIndent = first[1].length;
  const ordered = /\d/.test(first[2]);
  const items: ListItem[] = [];
  let i = start;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      // A blank line inside a list only continues it when the next line is another item.
      const nextLine = lines[i + 1];
      if (nextLine !== undefined && LIST_RE.test(nextLine)) {
        i++;
        continue;
      }
      break;
    }
    const m = LIST_RE.exec(line);
    if (m) {
      const indent = m[1].length;
      const item: ListItem = { text: m[3], children: [], ordered: /\d/.test(m[2]) };
      if (indent > baseIndent && items.length > 0) items[items.length - 1].children.push(item);
      else items.push(item);
    } else if (items.length > 0 && /^\s+\S/.test(line)) {
      // Indented continuation of the previous item.
      const last = items[items.length - 1];
      const target = last.children.length ? last.children[last.children.length - 1] : last;
      target.text += ` ${line.trim()}`;
    } else {
      break;
    }
    i++;
  }
  return { block: { kind: "list", ordered, start: ordered ? parseInt(first[2], 10) || 1 : 1, items }, next: i };
}

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      i++;
      continue;
    }
    if (trimmed.startsWith("```")) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) body.push(lines[i++]);
      i++;
      blocks.push({ kind: "code", text: body.join("\n") });
      continue;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(trimmed);
    if (heading) {
      blocks.push({ kind: "heading", level: heading[1].length, text: heading[2].replace(/#+$/, "").trim() });
      i++;
      continue;
    }
    if (/^([-*_])(\s*\1){2,}$/.test(trimmed)) {
      blocks.push({ kind: "rule" });
      i++;
      continue;
    }
    if (trimmed.includes("|") && i + 1 < lines.length && TABLE_SEPARATOR_RE.test(lines[i + 1])) {
      const header = splitRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(splitRow(lines[i++]));
      blocks.push({ kind: "table", header, rows });
      continue;
    }
    if (LIST_RE.test(line)) {
      const { block, next } = parseList(lines, i);
      blocks.push(block);
      i = next;
      continue;
    }
    if (trimmed.startsWith(">")) {
      const quote: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) quote.push(lines[i++].trim().replace(/^>\s?/, ""));
      blocks.push({ kind: "quote", lines: quote });
      continue;
    }
    const paragraph: string[] = [];
    while (i < lines.length && lines[i].trim() && !LIST_RE.test(lines[i]) && !/^(#{1,6})\s/.test(lines[i].trim())
      && !lines[i].trim().startsWith("```") && !lines[i].trim().startsWith(">")) {
      paragraph.push(lines[i++].trim());
    }
    blocks.push({ kind: "paragraph", lines: paragraph });
  }
  return blocks;
}

const INLINE_RE = /(`[^`]+`)|(\*\*[^*]+\*\*|__[^_]+__)|(\[[^\]]+\]\([^)\s]+\))|(\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;

/** Only http(s) and in-app paths are ever opened. */
function safeHref(href: string): string | null {
  if (/^https?:\/\//i.test(href)) return href;
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  return null;
}

const LATEX_SYMBOLS: [RegExp, string][] = [
  [/\\(?:rightarrow|to)\b/g, "→"],
  [/\\leftarrow\b/g, "←"],
  [/\\leftrightarrow\b/g, "↔"],
  [/\\(?:Rightarrow|implies)\b/g, "⇒"],
  [/\\Leftarrow\b/g, "⇐"],
  [/\\(?:Leftrightarrow|iff)\b/g, "⇔"],
  [/\\(?:geq|ge)\b/g, "≥"],
  [/\\(?:leq|le)\b/g, "≤"],
  [/\\(?:neq|ne)\b/g, "≠"],
  [/\\approx\b/g, "≈"],
  [/\\times\b/g, "×"],
  [/\\cdot\b/g, "·"],
  [/\\div\b/g, "÷"],
  [/\\pm\b/g, "±"],
  [/\\infty\b/g, "∞"],
  [/\\sum\b/g, "∑"],
  [/\\%/g, "%"],
];

function convertLatexExpr(expr: string): string {
  let out = expr.trim();
  out = out.replace(/\\(?:text|mathrm|mathbf|textit)\{([^}]*)\}/g, "$1");
  out = out.replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "$1/$2");
  out = out.replace(/\\sqrt\{([^}]*)\}/g, "√($1)");
  for (const [re, sym] of LATEX_SYMBOLS) out = out.replace(re, sym);
  return out.replace(/\s{2,}/g, " ").trim();
}

/** Replaces inline LaTeX math ($...$ or \(...\)) with readable Unicode while preserving currency. */
export function normalizeLatexText(segment: string): string {
  if (!segment.includes("$") && !segment.includes("\\")) return segment;
  let out = segment.replace(/\$\$([^$]+)\$\$/g, (_, inner: string) => convertLatexExpr(inner));
  out = out.replace(/\\\(([^)]+)\\\)/g, (_, inner: string) => convertLatexExpr(inner));
  out = out.replace(/\$([^$\n]+?)\$/g, (full, inner: string) => {
    const trimmed = inner.trim();
    if (!trimmed) return full;
    // Only treat as LaTeX math if it contains a command or math operator (avoid mangling "$50 to $100").
    if (/[\\=<>+\-*/^]/.test(trimmed)) return convertLatexExpr(trimmed);
    return full;
  });
  for (const [re, sym] of LATEX_SYMBOLS) out = out.replace(re, sym);
  return out;
}

function openLink(href: string) {
  if (/^https?:\/\//i.test(href)) {
    void Linking.openURL(href);
    return;
  }
  const route = resolveServerRoute(href);
  if (route.ok) router.push(route.href as Href);
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  for (const match of text.matchAll(INLINE_RE)) {
    const index = match.index ?? 0;
    if (index > last) out.push(normalizeLatexText(text.slice(last, index)));
    const token = match[0];
    const key = `${keyPrefix}-${n++}`;
    if (match[1]) {
      out.push(
        <Text key={key} className="rounded bg-raised font-mono text-[13px] text-ink dark:bg-raised-dark dark:text-ink-dark">
          {token.slice(1, -1)}
        </Text>,
      );
    } else if (match[2]) {
      out.push(
        <Text key={key} className="font-bold text-ink dark:text-ink-dark">
          {renderInline(token.slice(2, -2), key)}
        </Text>,
      );
    } else if (match[3]) {
      const [, label, href] = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token) ?? [];
      const safe = href ? safeHref(href) : null;
      if (!safe) out.push(label ?? token);
      else
        out.push(
          <Text key={key} onPress={() => openLink(safe)} className="font-medium text-brand-ink underline dark:text-brand-ink-dark">
            {label}
          </Text>,
        );
    } else if (match[4]) {
      out.push(
        <Text key={key} className="italic">
          {renderInline(token.slice(1, -1), key)}
        </Text>,
      );
    }
    last = index + token.length;
  }
  if (last < text.length) out.push(normalizeLatexText(text.slice(last)));
  return out;
}

function ListView({ items, ordered, start, depth, keyPrefix }: {
  items: ListItem[]; ordered: boolean; start?: number; depth: number; keyPrefix: string;
}) {
  return (
    <View className={depth > 0 ? "mt-1 pl-4" : ""}>
      {items.map((item, idx) => (
        <View key={`${keyPrefix}-${idx}`} className="py-0.5">
          <View className="flex-row gap-1.5">
            <Text className="text-ink-muted dark:text-ink-muted-dark">
              {ordered ? `${(start ?? 1) + idx}.` : depth > 0 ? "◦" : "•"}
            </Text>
            <Text className="flex-1 text-[14px] leading-[21px] text-ink dark:text-ink-dark">
              {renderInline(item.text, `${keyPrefix}-${idx}`)}
            </Text>
          </View>
          {item.children.length > 0 ? (
            <ListView
              items={item.children}
              ordered={item.children[0].ordered}
              depth={depth + 1}
              keyPrefix={`${keyPrefix}-${idx}c`}
            />
          ) : null}
        </View>
      ))}
    </View>
  );
}

export function MarkdownMessage({ content }: { content: string }) {
  const c = useThemeColors();
  const blocks = parseMarkdown(content);
  return (
    <View className="gap-2">
      {blocks.map((block, b) => {
        const key = `b${b}`;
        switch (block.kind) {
          case "heading":
            return (
              <Text
                key={key}
                className="font-bold text-ink dark:text-ink-dark"
                style={{ fontSize: block.level <= 2 ? 16 : 14 }}
              >
                {renderInline(block.text, key)}
              </Text>
            );
          case "paragraph":
            return (
              <Text key={key} className="text-[14px] leading-[21px] text-ink dark:text-ink-dark">
                {block.lines.map((line, l) => (
                  <Fragment key={l}>
                    {l > 0 ? "\n" : null}
                    {renderInline(line, `${key}-${l}`)}
                  </Fragment>
                ))}
              </Text>
            );
          case "list":
            return (
              <ListView key={key} items={block.items} ordered={block.ordered} start={block.start} depth={0} keyPrefix={key} />
            );
          case "quote":
            return (
              <View key={key} className="border-l-2 border-brand-500 pl-3">
                <Text className="text-[14px] leading-[21px] text-ink-muted dark:text-ink-muted-dark">
                  {block.lines.map((line, l) => (
                    <Fragment key={l}>
                      {l > 0 ? "\n" : null}
                      {renderInline(line, `${key}-${l}`)}
                    </Fragment>
                  ))}
                </Text>
              </View>
            );
          case "code":
            return (
              <ScrollView key={key} horizontal showsHorizontalScrollIndicator={false} className="rounded-xl bg-raised dark:bg-raised-dark">
                <Text className="px-3 py-2 font-mono text-[12px] leading-[18px] text-ink dark:text-ink-dark" selectable>
                  {block.text}
                </Text>
              </ScrollView>
            );
          case "table":
            return (
              <ScrollView key={key} horizontal showsHorizontalScrollIndicator={false} className="rounded-xl border border-line dark:border-line-dark">
                <View>
                  <View className="flex-row bg-raised dark:bg-raised-dark">
                    {block.header.map((cell, col) => (
                      <Text
                        key={col}
                        className="min-w-[90px] px-2.5 py-1.5 text-[13px] font-bold text-ink dark:text-ink-dark"
                      >
                        {renderInline(cell, `${key}-h${col}`)}
                      </Text>
                    ))}
                  </View>
                  {block.rows.map((row, r) => (
                    <View
                      key={r}
                      className="flex-row"
                      style={{ borderTopWidth: 1, borderTopColor: c.line }}
                    >
                      {row.map((cell, col) => (
                        <Text
                          key={col}
                          className="min-w-[90px] px-2.5 py-1.5 text-[13px] text-ink-muted dark:text-ink-muted-dark"
                        >
                          {renderInline(cell, `${key}-${r}-${col}`)}
                        </Text>
                      ))}
                    </View>
                  ))}
                </View>
              </ScrollView>
            );
          case "rule":
            return <View key={key} className="h-px bg-line dark:bg-line-dark" />;
          default:
            return null;
        }
      })}
    </View>
  );
}
