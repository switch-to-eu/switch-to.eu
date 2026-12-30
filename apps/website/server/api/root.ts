import { createServerCaller, implement, type RpcContext } from "@switch-to-eu/rpc/server";

import { search } from "@/lib/search";
import { contract } from "@/server/api/contract";

const os = implement(contract).$context<RpcContext>();

export const appRouter = os.router({
  search: os.search.handler(({ input }) => search(input)),
});

/** Calls the procedures on the server, without HTTP. */
export const createCaller = (context: RpcContext) => createServerCaller(appRouter, context);
