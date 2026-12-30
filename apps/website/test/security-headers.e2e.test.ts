import { expectSecurePage } from "@switch-to-eu/security-headers/e2e";
import { test } from "@playwright/test";

for (const path of ["/en", "/nl/news", "/en/feedback"]) {
  test(`the policy permits all that ${path} needs`, async ({ page }) => {
    await expectSecurePage(page, path, { nonce: false });
  });
}
