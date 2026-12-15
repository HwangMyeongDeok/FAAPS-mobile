#!/usr/bin/env node
// Contrast audit for the text/surface pairs the app actually paints,
// in light and dark. Usage: node scripts/contrast-audit.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { contrastRatio, parseColor, composite } from "../.agents/skills/react-native-design/scripts/contrast.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const tokens = JSON.parse(readFileSync(path.join(here, "..", "src", "theme", "tokens.json"), "utf8"));

/**
 * Only combinations the UI really renders. A cross-product of every colour
 * against every other would flag pairs that never touch (e.g. the on-fill
 * label on a plain surface).
 */
const PAIRS = [
  // Body copy on the three surfaces.
  ["ink", "ground"], ["ink", "surface"], ["ink", "raised"], ["ink", "neutralTint"],
  // Secondary and tertiary copy.
  ["inkMuted", "ground"], ["inkMuted", "surface"], ["inkMuted", "raised"],
  ["inkMuted", "neutralTint"], ["inkMuted", "brandTint"], ["inkMuted", "warningTint"],
  ["inkMuted", "dangerTint"], ["inkMuted", "successTint"],
  ["inkFaint", "ground"], ["inkFaint", "surface"], ["inkFaint", "raised"],
  ["inkFaint", "neutralTint"], ["inkFaint", "brandTint"], ["inkFaint", "warningTint"],
  // Brand text and links.
  ["brandInk", "ground"], ["brandInk", "surface"], ["brandInk", "raised"], ["brandInk", "brandTint"],
  // Labels on brand fills and tints.
  ["onBrandFill", "brandFill"], ["onBrandTint", "brandTint"],
  // Status text on its own tint.
  ["success", "successTint"], ["warning", "warningTint"], ["danger", "dangerTint"],
  ["success", "surface"], ["warning", "surface"], ["danger", "surface"],
];

const ratio = (fg, bg) => {
  const f = parseColor(fg);
  const b = parseColor(bg);
  if (!f || !b || b.a < 1) return null;
  return contrastRatio(f.a < 1 ? composite(f, b) : f, b);
};

const pad = (s, n) => String(s).padEnd(n);
const rows = [];
for (const scheme of ["light", "dark"]) {
  const p = tokens.color[scheme];
  for (const [fg, bg] of PAIRS) {
    const fgHex = p[fg];
    const bgHex = bg === "brandFill" ? p.brandFill : p[bg];
    if (!fgHex || !bgHex) continue;
    rows.push({ scheme, fg, bg, fgHex, bgHex, ratio: ratio(fgHex, bgHex) });
  }
}

console.log(pad("scheme", 7), pad("text", 24), pad("on", 22), pad("ratio", 7), "AA body 4.5:1");
for (const r of rows.sort((a, b) => a.ratio - b.ratio)) {
  console.log(
    pad(r.scheme, 7),
    pad(`${r.fg} ${r.fgHex}`, 24),
    pad(`${r.bg} ${r.bgHex}`, 22),
    pad(r.ratio.toFixed(2), 7),
    r.ratio >= 4.5 ? "PASS" : r.ratio >= 3 ? "FAIL (large/UI only)" : "FAIL",
  );
}

const failing = rows.filter((r) => r.ratio < 4.5);
console.log(`\n${rows.length} real pairs, ${failing.length} below 4.5:1`);
for (const r of failing) console.log(`  · ${r.scheme}: ${r.fg} on ${r.bg} = ${r.ratio.toFixed(2)}:1`);
