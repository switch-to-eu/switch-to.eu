import { createToolRoute } from "@switch-to-eu/rpc/server";

import { appRouter } from "@/server/api/root";

const handler = createToolRoute("website", appRouter);

export { handler as GET, handler as POST };
