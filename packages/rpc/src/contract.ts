import { createAccess, createAccessOc, level } from "@switch-to-eu/orpc/contract";

export { eventIterator, type } from "@orpc/contract";
export type { InferContractRouterInputs, InferContractRouterOutputs } from "@orpc/contract";

/** The tools have no accounts, so there is no permission to ask for. */
type NoPermission = never;

const access = createAccess<NoPermission>();

/** The base of each procedure. The client gets these errors typed. */
export const accessOc = createAccessOc<NoPermission>({
  NOT_FOUND: {},
  CONFLICT: {},
  TOO_MANY_REQUESTS: {},
});

/**
 * The access of a procedure that anyone may call. Give the reason, and the name
 * of its limit in the `limits` of the server. A handler still checks the admin
 * token of a list, a poll or a quiz.
 */
export const publicAccess = {
  read: (reason: string, rateLimit: string) => access.read(level.public(reason, { rateLimit })),
  /** Only for data in memory that is public, such as the search of the website. */
  readWithoutLimit: (reason: string) => access.read(level.public(reason)),
  write: (reason: string, rateLimit: string) => access.write(level.public(reason, { rateLimit })),
};
