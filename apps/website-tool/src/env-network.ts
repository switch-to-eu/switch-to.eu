import { z } from "zod";

/** The key of ipinfo.io. Without it, a report does not name the network operator. */
export const networkEnv = { IP_INFO_TOKEN: z.string().optional() };
