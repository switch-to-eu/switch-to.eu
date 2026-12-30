import { accessOc, eventIterator, publicAccess, type } from "@switch-to-eu/rpc/contract";
import { z } from "zod";

import { parsePublicHostname } from "@/lib/domain";
import type { AnalysisStep, DomainScan } from "@/lib/types";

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

export const contract = {
  domain: {
    getCached: accessOc
      .meta(publicAccess.read("Anyone can scan a public domain.", "public"))
      .input(domainInput)
      .output(type<DomainScan | null>()),

    analyze: accessOc
      .meta(publicAccess.read("Anyone can scan a public domain.", "public"))
      .input(domainInput)
      .output(eventIterator(type<DomainScan | { steps: AnalysisStep[]; scannedAt: null }>())),
  },
};
