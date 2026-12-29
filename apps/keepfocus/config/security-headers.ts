import type { SecurityHeaderOptions } from "@switch-to-eu/security-headers";
import { runHeaderOptions } from "@switch-to-eu/security-headers/next-app";

import { env } from "../src/env";

const sources: SecurityHeaderOptions = {
  // The timer runs in a worker that the bundler starts from a blob: URL.
  workerSrc: ["blob:"],
};

/** The options of the live site, for the header document. */
export const productionHeaderOptions = { ...sources, production: true };

/** The options of this run. */
export const headerOptions = runHeaderOptions(env, sources);
