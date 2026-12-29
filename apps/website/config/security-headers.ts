import type { SecurityHeaderOptions } from "@switch-to-eu/security-headers";
import { runHeaderOptions } from "@switch-to-eu/security-headers/next-app";

import { env } from "../src/env";

const sources: SecurityHeaderOptions = {
  // The pages are static, so they cannot have a nonce for each request.
  scriptSrc: ["'unsafe-inline'", "https://plausible.io", "https://vercel.live"],
  styleSrc: ["https://vercel.live"],
  imgSrc: ["https:"],
  fontSrc: ["https://vercel.live", "https://assets.vercel.com"],
  connectSrc: [
    "https://plausible.io",
    "https://vercel.live",
    "wss://ws-us3.pusher.com",
  ],
  frameSrc: ["https://vercel.live"],
  mediaSrc: ["https://*.public.blob.vercel-storage.com"],
};

/** The options of the live site, for the header document. */
export const productionHeaderOptions = { ...sources, production: true };

/** The options of this run. */
export const headerOptions = runHeaderOptions(env, sources);
