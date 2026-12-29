import { expectSecurityHeaderDocsCurrent } from "@switch-to-eu/security-headers/docs";
import { expect, it } from "vitest";

import { productionHeaderOptions } from "../config/security-headers";

it("the header document matches the headers of the app", () => {
  // Run `pnpm headers:docs` after a change of the options.
  expect(() =>
    expectSecurityHeaderDocsCurrent(
      "../../docs/security-headers/website-tool.json",
      productionHeaderOptions,
    ),
  ).not.toThrow();
});
