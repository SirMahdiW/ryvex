import fs from "node:fs";
import path from "node:path";

const root = "src";
const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p);
    else if (/\.(tsx|ts)$/.test(entry.name)) files.push(p);
  }
})(root);

const hits = [];
for (const file of files) {
  const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((line, idx) => {
    const n = idx + 1;
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*")) return;
    const hasTr = /\btr\(/.test(line) || /\bpick\(/.test(line);
    // JSX text node with ASCII words
    const textNode = line.match(/^[^<]*>\s*([A-Za-z][^<>{}]*?)</);
    const attr = line.match(/\b(placeholder|title|aria-label|alt|label)="([^"]*[A-Za-z][^"]*)"/);
    const stringProp = line.match(/\b(label|title|message|description|text|caption|hint|placeholder)\s*[:=]\s*"([^"]*[A-Za-z][^"]*)"/);
    if (!hasTr && (textNode || attr || stringProp)) {
      const what = textNode?.[1] || attr?.[2] || stringProp?.[2];
      if (!what) return;
      if (/^[a-z-]+$/.test(what)) return; // html-ish
      hits.push(`${file}:${n}: [${textNode ? "text" : attr ? "attr" : "prop"}] ${trimmed.slice(0, 160)}`);
    }
  });
}
fs.writeFileSync("english-refs.txt", hits.join("\n"), "utf8");
console.log("TOTAL=" + hits.length);
