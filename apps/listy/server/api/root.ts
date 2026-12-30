import { createServerCaller, type RpcContext } from "@switch-to-eu/rpc/server";

import { listRouter } from "@/server/api/routers/list";
import { os } from "@/server/api/rpc";

export const appRouter = os.router({ list: listRouter });

/** Calls the procedures on the server, without HTTP. */
export const createCaller = (context: RpcContext) => createServerCaller(appRouter, context);
