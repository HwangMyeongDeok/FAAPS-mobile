/**
 * Checks that every backend path the app calls exists in faaps-be with the
 * same HTTP method.
 *
 *   node scripts/check-api-contract.cjs [path to faaps-be/src/main/java]
 *
 * Reads the source of both sides, so neither has to run. Without a faaps-be
 * checkout next to this folder the check is skipped.
 */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const backend = path.resolve(process.argv[2] ?? path.join(root, "..", "faaps-be", "src", "main", "java"));

if (!fs.existsSync(backend)) {
  console.log(`SKIPPED: no backend source at ${backend}`);
  process.exit(0);
}

const walk = (dir, keep) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full, keep) : keep.test(entry.name) ? [full] : [];
  });

/* Backend: class-level @RequestMapping × method-level @XxxMapping. */
const strings = (text) => {
  const found = [...text.replace(/(produces|consumes)\s*=.*/s, "").matchAll(/"([^"]*)"/g)].map((m) => m[1]);
  return found.length ? found : [""];
};
const routes = new Set();
for (const file of walk(backend, /Controller\.java$/)) {
  const text = fs.readFileSync(file, "utf8");
  const start = text.search(/\b(public )?(final )?class /);
  const base = /@RequestMapping\(([^)]*)\)/.exec(text.slice(0, start));
  for (const m of text.slice(start).matchAll(/@(Get|Post|Put|Patch|Delete)Mapping(?:\(([^)]*)\))?/g)) {
    for (const b of base ? strings(base[1]) : [""]) {
      for (const s of strings(m[2] ?? "")) {
        routes.add(`${m[1].toUpperCase()} ${(b + s).replace("{role}", "student").replace(/\{[^}]*\}/g, "*")}`);
      }
    }
  }
}
// Served by Spring Security, not by a controller.
routes.add("POST /api/auth/logout");

/* App: http.<method>("…"), client.<method>("…") and the raw fetch of the stream. */
const normalize = (raw) =>
  raw
    .replace(/^\$\{config\.apiBaseUrl\}/, "")
    .replace(/\?.*$/s, "")
    // A query string built elsewhere: `/path${query}`.
    .replace(/([^/])\$\{[^}]*\}$/, "$1")
    .replace(/\$\{[^}]*\}/g, "*");

const calls = [];
for (const file of [...walk(path.join(root, "src"), /\.tsx?$/), ...walk(path.join(root, "app"), /\.tsx?$/)]) {
  const text = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
  const add = (method, raw, index) =>
    calls.push({
      method,
      path: normalize(raw),
      where: `${path.relative(root, file).replace(/\\/g, "/")}:${text.slice(0, index).split("\n").length}`,
    });
  for (const m of text.matchAll(/\b(?:http|client)\s*\.(get|post|put|patch|delete)\b(?:<[^;(]*>)?\(\s*(["'`])(.*?)\2/gs)) {
    add(m[1].toUpperCase(), m[3], m.index);
  }
  for (const m of text.matchAll(/[fF]etch\(\s*`(\$\{config\.apiBaseUrl\}[^`]*)`\s*,\s*\{[^}]*?method:\s*"(\w+)"/gs)) {
    add(m[2], m[1], m.index);
  }
}

// Segments must match exactly: a fixed word may not hide behind an `{id}`.
const matches = (call) =>
  [...routes].some((route) => {
    const [method, pattern] = route.split(" ");
    if (method !== call.method) return false;
    const a = pattern.split("/");
    const b = call.path.split("/");
    return a.length === b.length && a.every((part, i) => part === b[i]);
  });

const broken = calls.filter((call) => !matches(call));
for (const call of broken) console.error(`MISSING  ${call.method} ${call.path}  (${call.where})`);
console.log(`${calls.length} app calls checked against ${routes.size} backend routes, ${broken.length} missing.`);
process.exit(broken.length || !calls.length ? 1 : 0);
