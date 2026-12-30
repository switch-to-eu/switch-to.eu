import { createServerCaller, type RpcContext } from "@switch-to-eu/rpc/server";

import { quizRouter } from "@/server/api/routers/quiz";
import { os } from "@/server/api/rpc";

export const appRouter = os.router({ quiz: quizRouter });

/** Calls the procedures on the server, without HTTP. */
export const createCaller = (context: RpcContext) => createServerCaller(appRouter, context);
