import { createToolClient } from "@switch-to-eu/rpc/client";
import type { InferContractRouterOutputs } from "@switch-to-eu/rpc/contract";

// Only the type: the schemas of the contract stay out of the browser.
import type { contract } from "@/server/api/contract";

export const { orpc, rpc } = createToolClient<typeof contract>();

export type RouterOutputs = InferContractRouterOutputs<typeof contract>;
