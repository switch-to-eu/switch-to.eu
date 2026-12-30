import { createServerCaller, type RpcContext } from "@switch-to-eu/rpc/server";

import { domainRouter } from "@/server/api/routers/domain";
import { os } from "@/server/api/rpc";

export const appRouter = os.router({ domain: domainRouter });

/** Calls the procedures on the server, without HTTP. */
export const createCaller = (context: RpcContext) => createServerCaller(appRouter, context);
