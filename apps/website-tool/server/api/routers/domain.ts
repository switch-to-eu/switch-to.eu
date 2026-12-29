import { z } from "zod";
import { TRPCError } from "@trpc/server";

import { parsePublicHostname } from "@/lib/domain";
import {
  createAnalysisTemplate,
  type AnalysisStep,
  type DomainScan,
} from "@/lib/types";
import { createTRPCRouter, publicProcedure } from "@/server/api/trpc";
import {
  detectCdn,
  detectDomainRegistrar,
  detectEmailProvider,
  detectHostingProvider,
  detectThirdPartyServices,
  type DetectorResult,
} from "@/server/lib/detectors";
import { hostExists } from "@/server/lib/dns";

const CACHE_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
/** A failed check is not a result, so a scan with one stays for a short time. */
const FAILED_CACHE_TTL_SECONDS = 60 * 10;
const LOOKUP_TIMEOUT_MS = 5000;
const DETECTOR_TIMEOUT_MS = 15_000; // 15 seconds per detector

// v2: an object with the scan date. The older entries were a list of steps.
const cacheKey = (domain: string) => `domain:v2:${domain}`;

const domainInput = z.object({
  // The value goes to DNS and to a server fetch, so accept public hostnames only.
  domain: z
    .string()
    .min(1)
    .max(2048)
    .transform((value, ctx) => {
      const hostname = parsePublicHostname(value);
      if (!hostname) {
        ctx.addIssue({ code: "custom", message: "Invalid domain" });
        return z.NEVER;
      }
      return hostname;
    }),
});

/** Wrap a promise with a timeout — rejects after `ms` milliseconds. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => { reject(new Error("Timed out")); },
      ms,
    );
    promise.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e: unknown) => { clearTimeout(timer); reject(e instanceof Error ? e : new Error(String(e))); },
    );
  });
}

const DETECTORS: Record<
  AnalysisStep["type"],
  // eslint-disable-next-line no-unused-vars
  (domain: string) => Promise<DetectorResult>
> = {
  mx_records: detectEmailProvider,
  domain_registrar: detectDomainRegistrar,
  hosting: detectHostingProvider,
  services: detectThirdPartyServices,
  cdn: detectCdn,
};

async function runStep(step: AnalysisStep, domain: string): Promise<void> {
  step.status = "processing";
  try {
    Object.assign(
      step,
      await withTimeout(DETECTORS[step.type](domain), DETECTOR_TIMEOUT_MS),
    );
  } catch (error) {
    console.error(`Detector ${step.type} failed:`, error);
    step.reason = "failed";
  }
  step.status = "complete";
}

export const domainRouter = createTRPCRouter({
  getCached: publicProcedure
    .input(domainInput)
    .query(async ({ ctx, input }) => {
      const cached = await ctx.redis.get(cacheKey(input.domain));
      if (!cached) return null;

      return JSON.parse(cached) as DomainScan;
    }),

  analyze: publicProcedure
    .input(domainInput)
    .subscription(async function* ({ ctx, input }) {
      const { domain } = input;

      const exists = await withTimeout(
        hostExists(domain),
        LOOKUP_TIMEOUT_MS,
      ).catch((cause: unknown) => {
        // No answer does not mean that the domain does not exist.
        throw new TRPCError({
          code: "TIMEOUT",
          message: "Domain lookup failed",
          cause,
        });
      });
      if (!exists) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Domain not found",
        });
      }

      const steps = createAnalysisTemplate();
      const running = new Set(
        steps.map((step) => {
          const run: Promise<void> = runStep(step, domain).then(() => {
            running.delete(run);
          });
          return run;
        }),
      );

      // Send the state at the start and each time a check finishes
      while (running.size > 0) {
        yield { steps: [...steps], scannedAt: null };
        await Promise.race(running);
      }

      const scan: DomainScan = { steps, scannedAt: new Date().toISOString() };
      const failed = steps.some((step) => step.reason === "failed");
      await ctx.redis.set(cacheKey(domain), JSON.stringify(scan));
      await ctx.redis.expire(
        cacheKey(domain),
        failed ? FAILED_CACHE_TTL_SECONDS : CACHE_TTL_SECONDS,
      );

      // Only the last message has a date, which marks the scan as finished
      yield scan;
    }),
});
