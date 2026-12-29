export type Service = {
  name: string;
  isEU: boolean | null;
  euFriendly: boolean | null;
};

export const STEP_TYPES = [
  "mx_records",
  "domain_registrar",
  "hosting",
  "services",
  "cdn",
] as const;

/**
 * Why a finished step has no EU status:
 * - `none`: the domain does not use this, or the scan found no sign of it
 * - `unknown`: there is a provider, but the scan can not tell where it is based
 * - `failed`: the check did not finish
 */
export type StepReason = "none" | "unknown" | "failed";

export type AnalysisStep = {
  type: (typeof STEP_TYPES)[number];
  status: "pending" | "processing" | "complete";
  /** Provider name or the services found. Null when there is no name. */
  details: string | Service[] | null;
  isEU: boolean | null;
  euFriendly: boolean | null;
  reason?: StepReason | null;
  /** Country code of the server. This is not where the provider is based. */
  serverCountry?: string;
};

export type DomainScan = {
  steps: AnalysisStep[];
  /** ISO date */
  scannedAt: string;
};

/** All steps, not started. */
export function createAnalysisTemplate(): AnalysisStep[] {
  return STEP_TYPES.map((type) => ({
    type,
    status: "pending",
    details: null,
    isEU: null,
    euFriendly: null,
  }));
}
