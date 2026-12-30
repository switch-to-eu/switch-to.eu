import { createToolRoute } from "@switch-to-eu/rpc/server";

import { appRouter } from "@/server/api/root";
// The build fails here when a required server key is missing.
import "../../../src/env.server";

const handler = createToolRoute("privnote", appRouter);

export { handler as GET, handler as POST };
