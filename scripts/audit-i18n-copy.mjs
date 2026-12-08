import fs from "node:fs";
import path from "node:path";

const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p);
    else if (/\.(tsx|ts)$/.test(entry.name) && !/\.test\.ts$/.test(entry.name)) files.push(p);
  }
})("src");

const skipPatterns = [/className/, /class=/, /style=/, /linear-gradient/, /radial-gradient/, /rgba\(/, /^\s*import\b/, /must be used inside/];
const hits = [];
for (const file of files) {
  const src = fs.readFileSync(file, "utf8");
  const lines = src.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const t = line.trim();
    if (!t || t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) return;
    if (skipPatterns.some((re) => re.test(line))) return;
    if (/\btr\(|\bpick\(/.test(line)) return;
    const quoted = [...line.matchAll(/"([^"\\]{6,140})"/g)].map((m) => m[1]);
    for (const s of quoted) {
      const words = s.trim().split(/\s+/).filter((w) => /[A-Za-z]/.test(w));
      if (words.length < 3) continue;
      if (!/^[A-Za-z]/.test(s)) continue;
      hits.push(`${file}:${idx + 1}: "${s}"`);
      break;
    }
  });
}
fs.writeFileSync("english-copy.txt", hits.join("\n"), "utf8");
console.log("TOTAL=" + hits.length);
