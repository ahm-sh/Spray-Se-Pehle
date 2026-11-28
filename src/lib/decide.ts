/**
 * The decision engine: pure rules, no AI. Given what is wrong with the crop and
 * (for insects) the farmer's count relative to the official threshold, it says
 * spray or don't spray. The weather check is applied separately.
 */
import { getProblem, type Chemical, type ProblemId, RECHECK_DAYS } from "./knowledge";

/** The farmer's answer to the counting question, relative to the official threshold. */
export type CountBand = "below" | "at_or_above" | "unsure";

export type Action =
  /** Below the official threshold: don't spend money on a spray. */
  | "dont_spray"
  /** At or above threshold (insect) or disease present (fungus): spray is justified. */
  | "spray"
  /** We need the farmer to count first. */
  | "ask_count"
  /** Virus: no spray cures it; ask about the insect that spreads it instead. */
  | "virus_check_vector"
  /** No verified official threshold yet: refer to the agriculture department. */
  | "consult";

export interface Verdict {
  action: Action;
  problemId: ProblemId;
  /** The problem the next question is about (differs from problemId for a virus). */
  askAbout?: ProblemId;
  chemicals: Chemical[];
  /** True when spraying is justified but we have no verified chemical list. */
  chemicalsUnverified: boolean;
  recheckDays?: number;
  /** Count guidance was requested ("unsure"). */
  explainCounting?: boolean;
}

export function decide(problemId: ProblemId, count: CountBand | null): Verdict {
  const p = getProblem(problemId);
  const base = { problemId, chemicals: [] as Chemical[], chemicalsUnverified: false };

  if (p.kind === "virus") {
    return { ...base, action: "virus_check_vector", askAbout: p.vector };
  }

  // Fungal disease, or an insect whose official rule is "control on appearance" (e.g. mealybug).
  if (p.kind === "fungus" || p.thresholdStatus === "on_appearance") {
    return {
      ...base,
      action: "spray",
      chemicals: p.chemicals,
      chemicalsUnverified: p.chemicals.length === 0,
    };
  }

  // Insect
  if (p.threshold === null) {
    return { ...base, action: "consult" };
  }
  if (count === null) {
    return { ...base, action: "ask_count", askAbout: problemId };
  }
  if (count === "unsure") {
    return { ...base, action: "ask_count", askAbout: problemId, explainCounting: true };
  }
  if (count === "below") {
    return { ...base, action: "dont_spray", recheckDays: RECHECK_DAYS };
  }
  return {
    ...base,
    action: "spray",
    chemicals: p.chemicals,
    chemicalsUnverified: p.chemicals.length === 0,
  };
}
