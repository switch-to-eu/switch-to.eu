import { createServerCaller, type RpcContext } from "@switch-to-eu/rpc/server";

import { pollRouter } from "@/server/api/routers/poll";
import { os } from "@/server/api/rpc";

export const appRouter = os.router({ poll: pollRouter });

/** Calls the procedures on the server, without HTTP. */
export const createCaller = (context: RpcContext) => createServerCaller(appRouter, context);
