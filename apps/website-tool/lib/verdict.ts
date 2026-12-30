import type { AnalysisStep, Service, StepReason } from "@/lib/types";

type Origin = Pick<Service, "isEU" | "euFriendly">;

export type Outcome = "eu" | "euFriendly" | "nonEu" | StepReason;

export function getOutcome({
  isEU,
  euFriendly,
  reason,
}: Origin & { reason?: StepReason | null }): Outcome {
  if (reason) return reason;
  if (isEU === true) return "eu";
  if (euFriendly === true) return "euFriendly";
  if (isEU === false) return "nonEu";
  return "unknown";
}

/** One status for a list of services: the weakest one counts. */
export function combineOrigins(services: Origin[]): Origin {
  const outcomes = services.map(getOutcome);
  if (outcomes.includes("nonEu")) return { isEU: false, euFriendly: false };
  if (outcomes.length === 0 || outcomes.includes("unknown")) {
    return { isEU: null, euFriendly: null };
  }
  if (outcomes.includes("euFriendly")) return { isEU: false, euFriendly: true };
  return { isEU: true, euFriendly: false };
}

export type ScanSummary = {
  total: number;
  /** Finished steps */
  done: number;
  /** Steps with an EU or EU-friendly provider */
  eu: number;
  nonEu: number;
  unknown: number;
  none: number;
  failed: number;
  /** True only when each step found an EU or EU-friendly provider. */
  allEu: boolean;
};

export function summarize(steps: AnalysisStep[]): ScanSummary {
  const outcomes = steps
    .filter((step) => step.status === "complete")
    .map(getOutcome);
  const count = (...wanted: Outcome[]) =>
    outcomes.filter((outcome) => wanted.includes(outcome)).length;
  const eu = count("eu", "euFriendly");

  return {
    total: steps.length,
    done: outcomes.length,
    eu,
    nonEu: count("nonEu"),
    unknown: count("unknown"),
    none: count("none"),
    failed: count("failed"),
    allEu: steps.length > 0 && eu === steps.length,
  };
}

/** The counts to show, in a fixed order, without the zeros. */
export function summaryCounts(summary: ScanSummary) {
  return (["eu", "nonEu", "unknown", "none", "failed"] as const)
    .map((key) => ({ key, count: summary[key] }))
    .filter(({ count }) => count > 0);
}
