import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { SimpleCsrfProtectionLinkPlugin } from "@orpc/client/plugins";
import type { AnyContractRouter, ContractRouterClient } from "@orpc/contract";

import { fetchWithStallCheck } from "./stall";

/**
 * Calls the `/rpc` route of this app from the browser. Import only the type of
 * the contract, so that its schemas stay out of the browser.
 */
export function createRpcClient<C extends AnyContractRouter>(): ContractRouterClient<C> {
  const link = new RPCLink({
    url: () => `${window.location.origin}/rpc`,
    // The route refuses a call without the header of this plugin.
    plugins: [new SimpleCsrfProtectionLinkPlugin()],
    fetch: (request, init) => fetchWithStallCheck(request, init),
  });
  return createORPCClient(link);
}
