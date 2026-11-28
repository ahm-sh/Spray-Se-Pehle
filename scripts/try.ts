/**
 * Try one photo from the command line:
 *   npm run try -- path/to/leaf.jpg            (diagnosis + first reply)
 *   npm run try -- path/to/leaf.jpg below      (then answer the count: below | at_or_above | unsure)
 */
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import type { CountBand } from "../src/lib/decide";
import { handleCount, handlePhoto } from "../src/lib/flow";
import type { ImageMediaType } from "../src/lib/vision";

try {
  process.loadEnvFile(".env.local");
} catch {
  // fine: env may already be set
}

const MEDIA: Record<string, ImageMediaType> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

async function main() {
  const [file, band] = process.argv.slice(2);
  if (!file) {
    console.error("Usage: npm run try -- <photo> [below|at_or_above|unsure]");
    process.exit(1);
  }
  const mediaType = MEDIA[extname(file).toLowerCase()];
  if (!mediaType) throw new Error(`Unsupported file type: ${file}`);
  const base64 = readFileSync(file).toString("base64");

  const t0 = Date.now();
  const { diagnosis, verdict, reply } = await handlePhoto(base64, mediaType, "cli");
  console.log(`\n[diagnosis in ${((Date.now() - t0) / 1000).toFixed(1)}s]`, diagnosis);
  console.log("\n--- reply (ur) ---\n" + reply.ur);
  console.log("\n--- reply (en) ---\n" + reply.en);
  if (reply.options) console.log("\nbuttons:", reply.options.map((o) => `${o.titleUr} | ${o.titleEn}`).join("  ·  "));

  if (band && verdict && (verdict.action === "ask_count" || verdict.action === "virus_check_vector")) {
    const about = verdict.askAbout ?? verdict.problemId;
    const next = await handleCount(about, band as CountBand, "cli");
    console.log(`\n--- after answering "${band}" ---\n${next.reply.ur}\n\n${next.reply.en}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
