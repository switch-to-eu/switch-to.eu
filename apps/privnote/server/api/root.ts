import { createServerCaller, type RpcContext } from "@switch-to-eu/rpc/server";

import { noteRouter } from "@/server/api/routers/note";
import { os } from "@/server/api/rpc";

export const appRouter = os.router({ note: noteRouter });

/** Calls the procedures on the server, for example from the MCP route and the tests. */
export const createCaller = (context: RpcContext) => createServerCaller(appRouter, context);
