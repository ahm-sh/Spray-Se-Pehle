/**
 * Channel-agnostic conversation steps, shared by WhatsApp, the web API and the CLI.
 *   photo  -> diagnosis -> counting question (or immediate verdict)
 *   count  -> spray / don't spray
 *   location -> weather check before spraying
 */
import { decide, type CountBand, type Verdict } from "./decide";
import { getProblem, isProblemId, type ProblemId } from "./knowledge";
import {
  OTHER_CROP,
  OTHER_PROBLEM,
  UNCLEAR,
  diagnosisLine,
  renderHealthy,
  renderVerdict,
  renderWeather,
  type Reply,
} from "./messages";
import { recordQuery, type QueryRecord } from "./store";
import { checkBottle, type BottleCheck } from "./bottle";
import { diagnoseImage, readPesticideLabel, type Diagnosis, type ImageMediaType, type LabelReading } from "./vision";
import { fetchSprayWindow, type SprayWindow } from "./weather";

type Channel = QueryRecord["channel"];

export interface PhotoResult {
  diagnosis: Diagnosis;
  verdict: Verdict | null;
  reply: Reply;
}

/** Pure mapping from a diagnosis to the first reply. Exported for tests. */
export function replyForDiagnosis(d: Diagnosis): { verdict: Verdict | null; reply: Reply } {
  if (!d.is_plant_photo || d.problem === "unclear" || d.confidence === "low") {
    return { verdict: null, reply: UNCLEAR };
  }
  if (d.crop === "other") return { verdict: null, reply: OTHER_CROP };
  if (d.problem === "healthy") {
    return { verdict: null, reply: renderHealthy(d.crop === "cotton" || d.crop === "wheat" ? d.crop : null) };
  }
  if (d.problem === "other_problem" || !isProblemId(d.problem)) {
    return { verdict: null, reply: OTHER_PROBLEM };
  }
  // The model may name a problem whose crop disagrees with its crop field; trust the problem id.
  const verdict = decide(d.problem, null);
  const line = diagnosisLine(d.problem, d.confidence);
  const body = renderVerdict(verdict);
  return { verdict, reply: { ...body, ur: `${line.ur}\n\n${body.ur}`, en: `${line.en}\n\n${body.en}` } };
}

export async function handlePhoto(
  imageBase64: string,
  mediaType: ImageMediaType,
  channel: Channel,
): Promise<PhotoResult> {
  const diagnosis = await diagnoseImage(imageBase64, mediaType);
  const { verdict, reply } = replyForDiagnosis(diagnosis);
  await recordQuery({
    ts: new Date().toISOString(),
    channel,
    crop: diagnosis.crop,
    problem: diagnosis.problem,
    confidence: diagnosis.confidence,
    action: verdict?.action,
  });
  return { diagnosis, verdict, reply };
}

export async function handleCount(problemId: ProblemId, band: CountBand, channel: Channel): Promise<{ verdict: Verdict; reply: Reply }> {
  const verdict = decide(problemId, band);
  const reply = renderVerdict(verdict);
  await recordQuery({
    ts: new Date().toISOString(),
    channel,
    crop: getProblem(problemId).crop,
    problem: problemId,
    band,
    action: verdict.action,
  });
  return { verdict, reply };
}

export async function handleBottle(
  imageBase64: string,
  mediaType: ImageMediaType,
  problemId: ProblemId | null,
  sprayNeeded: boolean,
  channel: Channel,
): Promise<{ label: LabelReading; check: Omit<BottleCheck, "reply">; reply: Reply }> {
  const label = await readPesticideLabel(imageBase64, mediaType);
  const { reply, ...check } = checkBottle(label, problemId, sprayNeeded);
  await recordQuery({
    ts: new Date().toISOString(),
    channel,
    crop: problemId ? getProblem(problemId).crop : "unknown",
    problem: problemId ?? "unknown",
    action: `bottle_${check.status}`,
  });
  return { label, check, reply };
}

export async function handleLocation(lat: number, lon: number): Promise<{ window: SprayWindow; reply: Reply }> {
  const window = await fetchSprayWindow(lat, lon);
  return { window, reply: renderWeather(window) };
}
