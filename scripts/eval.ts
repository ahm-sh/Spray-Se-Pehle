/**
 * Accuracy check for the photo step, and a side-by-side model comparison.
 *
 * Put labelled photos in folders named after the expected answer:
 *   evals/photos/cotton_whitefly/*.jpg
 *   evals/photos/cotton_leaf_curl_virus/*.jpg
 *   evals/photos/wheat_yellow_rust/*.jpg
 *   evals/photos/healthy/*.jpg   (and other_problem/ for things we don't cover)
 *
 * Run:
 *   npm run eval                        (the active provider)
 *   npm run eval -- --provider=gemini   (claude | gemini | both)
 *
 * Writes evals/results-<provider>.md / .json, and evals/results.md (summary of this run).
 * Claude calls cost a little credit; Gemini's free tier may rate-limit (429): rerun or lower CONCURRENCY.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { extname, join } from "node:path";
import { PROBLEMS, isProblemId } from "../src/lib/knowledge";
import {
  VISION_PROVIDERS,
  activeProvider,
  diagnoseImage,
  isVisionProvider,
  modelFor,
  type Diagnosis,
  type ImageMediaType,
  type VisionProvider,
} from "../src/lib/vision";

try {
  process.loadEnvFile(".env.local");
} catch {
  // env may already be set
}

const ROOT = "evals/photos";
const MEDIA: Record<string, ImageMediaType> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};
const CONCURRENCY = 3;

interface Row {
  file: string;
  expected: string;
  got: string;
  confidence: string;
  abstained: boolean;
  correct: boolean;
  evidence: string;
  seconds: number;
  error?: string;
}

interface Summary {
  provider: VisionProvider;
  model: string;
  total: number;
  correct: number;
  answered: number;
  wrong: number;
  errors: number;
  avgSec: number;
}

const label = (id: string) => (isProblemId(id) ? PROBLEMS[id].nameEn : id);
const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "n/a");

function findJobs(): { file: string; expected: string }[] {
  const jobs: { file: string; expected: string }[] = [];
  for (const expected of readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
    for (const f of readdirSync(join(ROOT, expected))) {
      if (MEDIA[extname(f).toLowerCase()]) jobs.push({ file: join(ROOT, expected, f), expected });
    }
  }
  return jobs;
}

async function evaluate(provider: VisionProvider, jobs: { file: string; expected: string }[]): Promise<Summary> {
  const model = modelFor(provider);
  console.log(`\nEvaluating ${jobs.length} photos with ${provider} (${model})…`);
  const rows: Row[] = [];
  let next = 0;
  async function worker() {
    while (next < jobs.length) {
      const job = jobs[next++];
      const t0 = Date.now();
      try {
        const d: Diagnosis = await diagnoseImage(
          readFileSync(job.file).toString("base64"),
          MEDIA[extname(job.file).toLowerCase()],
          provider,
        );
        const abstained = d.problem === "unclear" || d.confidence === "low" || !d.is_plant_photo;
        rows.push({
          file: job.file,
          expected: job.expected,
          got: d.problem,
          confidence: d.confidence,
          abstained,
          correct: !abstained && d.problem === job.expected,
          evidence: d.visible_evidence,
          seconds: (Date.now() - t0) / 1000,
        });
        process.stdout.write(abstained ? "?" : d.problem === job.expected ? "." : "x");
      } catch (e) {
        rows.push({
          file: job.file,
          expected: job.expected,
          got: "error",
          confidence: "-",
          abstained: true,
          correct: false,
          evidence: "",
          seconds: (Date.now() - t0) / 1000,
          error: (e as Error).message,
        });
        process.stdout.write("E");
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  console.log("");

  const total = rows.length;
  const errors = rows.filter((r) => r.error);
  const answered = rows.filter((r) => !r.abstained);
  const correct = rows.filter((r) => r.correct).length;
  const wrong = answered.filter((r) => !r.correct);
  const avgSec = rows.reduce((s, r) => s + r.seconds, 0) / total;

  const classes = [...new Set(rows.map((r) => r.expected))].sort();
  const perClass = classes.map((c) => {
    const rs = rows.filter((r) => r.expected === c);
    const ans = rs.filter((r) => !r.abstained);
    const ok = rs.filter((r) => r.correct).length;
    return `| ${label(c)} | ${rs.length} | ${ok} | ${rs.length - ans.length} | ${ans.length - ok} |`;
  });

  const md = [
    `# Photo diagnosis accuracy: ${provider}`,
    ``,
    `Model: \`${model}\` first; when it is busy or out of free quota, the next Gemini model in the fallback chain answers · photos: ${total} · run: ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`,
    ``,
    `| Metric | Result |`,
    `|---|---|`,
    `| Correct overall | **${correct}/${total} (${pct(correct, total)})** |`,
    `| Answered (not "send a clearer photo") | ${answered.length}/${total} (${pct(answered.length, total)}) |`,
    `| Correct when it answered | ${correct}/${answered.length} (${pct(correct, answered.length)}) |`,
    `| Wrong answers | ${wrong.length} |`,
    `| API errors | ${errors.length} |`,
    `| Average time per photo | ${avgSec.toFixed(1)} s |`,
    ``,
    `| Expected | Photos | Correct | Asked for clearer photo | Wrong |`,
    `|---|---|---|---|---|`,
    ...perClass,
    ``,
    wrong.length ? `## Wrong answers` : ``,
    ...wrong.map((r) => `- \`${r.file}\`: expected **${label(r.expected)}**, got **${label(r.got)}** (${r.confidence}). Saw: ${r.evidence}`),
    errors.length ? `\n## Errors` : ``,
    ...errors.slice(0, 10).map((r) => `- \`${r.file}\`: ${r.error}`),
    ``,
  ].join("\n");

  writeFileSync(`evals/results-${provider}.md`, md);
  writeFileSync(`evals/results-${provider}.json`, JSON.stringify(rows, null, 2));
  console.log(md);
  return { provider, model, total, correct, answered: answered.length, wrong: wrong.length, errors: errors.length, avgSec };
}

async function main() {
  if (!existsSync(ROOT)) {
    console.error(`No ${ROOT} folder. Create it with one subfolder per expected answer.`);
    process.exit(1);
  }
  const jobs = findJobs();
  if (!jobs.length) {
    console.error("No photos found.");
    process.exit(1);
  }

  const arg = process.argv.find((a) => a.startsWith("--provider="))?.split("=")[1]?.toLowerCase();
  const providers: VisionProvider[] =
    arg === "both" ? [...VISION_PROVIDERS] : isVisionProvider(arg) ? [arg] : [activeProvider()];

  mkdirSync("evals", { recursive: true });
  const summaries: Summary[] = [];
  for (const p of providers) summaries.push(await evaluate(p, jobs));

  const md = [
    `# Photo diagnosis accuracy`,
    ``,
    `Labelled photos: ${jobs.length}. Details per model: ${summaries.map((s) => `[${s.provider}](results-${s.provider}.md)`).join(", ")}.`,
    ``,
    `| Model | Correct overall | Correct when it answered | Asked for clearer photo | Wrong | Avg time |`,
    `|---|---|---|---|---|---|`,
    ...summaries.map(
      (s) =>
        `| ${s.provider} (\`${s.model}\` + fallbacks) | **${s.correct}/${s.total} (${pct(s.correct, s.total)})** | ${pct(s.correct, s.answered)} | ${s.total - s.answered} | ${s.wrong} | ${s.avgSec.toFixed(1)} s |`,
    ),
    ``,
  ].join("\n");
  writeFileSync("evals/results.md", md);
  console.log("\n" + md);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
