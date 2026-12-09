import { execSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const FORBIDDEN = [
  { pattern: /localhost:8787/, label: "dev proxy URL" },
  { pattern: /tapseda-proxy/, label: "paid proxy host" },
  { pattern: /fly\.dev/, label: "paid hosting host" },
];

function main() {
  execSync("npm run web:build", { stdio: "inherit" });
  const assetsDir = join(process.cwd(), "dist", "assets");
  const files = readdirSync(assetsDir).filter((f) => f.endsWith(".js"));
  let failed = false;
  for (const file of files) {
    const content = readFileSync(join(assetsDir, file), "utf8");
    for (const { pattern, label } of FORBIDDEN) {
      if (pattern.test(content)) {
        console.error(`FAIL: ${file} contains ${label} (${pattern})`);
        failed = true;
      }
    }
  }
  if (failed) {
    process.exit(1);
  }
  console.log(`OK: checked ${files.length} JS bundles, no forbidden references.`);
}

main();