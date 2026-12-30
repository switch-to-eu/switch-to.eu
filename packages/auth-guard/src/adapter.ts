/**
 * The adapter of this repository. The tools have no accounts, so there is no
 * auth provider and each procedure is public (see `packages/rpc`).
 *
 * The kit tests need one signed-in session. This fixture holds it in memory, so
 * the tests prove only the kit code. Replace it with the real adapter when the
 * repository gets accounts.
 */
import type { ViewerAdapter } from "./viewer";

export type AdapterFixture = {
  adapter: ViewerAdapter;
  /** Removes the session, as a sign-out on another device does. */
  revoke: () => void | Promise<void>;
};

export function adapterFixture(): Promise<AdapterFixture> {
  const sessions = new Set(["session"]);
  return Promise.resolve({
    adapter: {
      readSession: () => Promise.resolve("session"),
      readViewer: () =>
        Promise.resolve({
          userId: "user",
          roles: [],
          tenantId: null,
          isActive: true,
        }),
      sessionAlive: (session) => Promise.resolve(sessions.has(String(session))),
    },
    revoke: () => {
      sessions.delete("session");
    },
  });
}
