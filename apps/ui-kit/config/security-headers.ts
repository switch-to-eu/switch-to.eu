import { runHeaderOptions } from "@switch-to-eu/security-headers/next-app";

import { env } from "../src/env";

/** The options of this run. */
export const headerOptions = runHeaderOptions(env);
