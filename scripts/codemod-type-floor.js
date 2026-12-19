/**
 * One-off codemod: replace sub-12px text sizes with the 12px `label` role and
 * drop the now-redundant arbitrary line heights (the role sets its own).
 *
 * text-[9px] / text-[10px] / text-[11px]  -> text-label
 * leading-[14px] … leading-[17px]         -> removed (label is 12/16)
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const TARGETS = ["app", "src"];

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

let changed = 0;
for (const file of TARGETS.flatMap((t) => walk(path.join(ROOT, t)))) {
  const original = fs.readFileSync(file, "utf8");
  let src = original
    // 9, 10, 11 px -> the smallest allowed role
    .replace(/\btext-\[(?:[0-9]|1[01](?:\.\d+)?)px\]/g, "text-label")
    // line heights that only existed to fit the tiny sizes
    .replace(/\bleading-\[(?:1[0-7]|\d)px\]\s*/g, "")
    // collapse the double spaces the removal can leave inside className
    .replace(/(className="[^"]*")\s*/g, "$1")
    .replace(/className="([^"]*?)\s{2,}([^"]*)"/g, 'className="$1 $2"');

  if (src !== original) {
    fs.writeFileSync(file, src);
    changed += 1;
  }
}
console.log(`codemod: ${changed} files updated`);
