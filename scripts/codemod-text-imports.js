/**
 * One-off codemod: move `Text` / `TextInput` imports from "react-native" to
 * the app's font-aware wrappers in `src/components/ui/Text`.
 *
 * Only rewrites the import statement; every usage stays identical.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const TARGETS = ["app", "src"];
const WRAPPER = "@/components/ui/Text";

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules") continue;
      walk(full, out);
    } else if (/\.(tsx?|jsx?)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const files = TARGETS.flatMap((t) => walk(path.join(ROOT, t)));
let changed = 0;

for (const file of files) {
  if (file.endsWith(path.join("ui", "Text.tsx"))) continue;
  let src = fs.readFileSync(file, "utf8");
  const original = src;

  // Match `import { ... } from "react-native";` (possibly multi-line).
  src = src.replace(/import\s*\{([^}]*)\}\s*from\s*["']react-native["'];?/g, (whole, names) => {
    const parts = names
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const keep = [];
    const moved = new Set();
    for (const part of parts) {
      const id = part.replace(/^type\s+/, "").split(/\s+as\s+/)[0].trim();
      if (id === "Text" || id === "TextInput") moved.add(part);
      else keep.push(part);
    }
    if (moved.size === 0) return whole;

    const movedList = [...moved].join(", ");
    const wrapperImport = `import { ${movedList} } from "${WRAPPER}";`;
    const restImport =
      keep.length > 0 ? `import { ${keep.join(", ")} } from "react-native";` : "";

    // Keep the wrapper import after the react-native one for a stable diff.
    return [restImport, wrapperImport].filter(Boolean).join("\n");
  });

  if (src !== original) {
    fs.writeFileSync(file, src);
    changed += 1;
  }
}

console.log(`codemod: ${changed} files updated`);
