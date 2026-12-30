import { createRpcClient } from "@switch-to-eu/rpc/link";

// Only the type: the schemas of the contract stay out of the browser.
import type { contract } from "@/server/api/contract";

/** Import this file with `import()`, so that a page does not load it before a visitor searches. */
export const rpc = createRpcClient<typeof contract>();
