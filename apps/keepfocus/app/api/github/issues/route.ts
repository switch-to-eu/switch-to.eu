import { createIssueRouteHandler } from "@switch-to-eu/db/github";
// The build fails here when a required server key is missing.
import "../../../../src/env.server";

export const POST = createIssueRouteHandler("keepfocus");
