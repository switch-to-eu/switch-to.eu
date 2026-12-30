import { runHeaderOptions } from "@switch-to-eu/security-headers/next-app";

import { env } from "../src/env";

/** The options of the live site, for the header document. */
export const productionHeaderOptions = { production: true };

/** The options of this run. */
export const headerOptions = runHeaderOptions(env);
