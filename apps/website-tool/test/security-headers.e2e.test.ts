import { expectSecurePage } from "@switch-to-eu/security-headers/e2e";
import { expect, test } from "@playwright/test";

for (const path of ["/en"]) {
  test(`the policy permits all that ${path} needs`, async ({ page }) => {
    await expectSecurePage(page, path);
  });
}

test("each page gets a new nonce", async ({ request }) => {
  const nonce = async () =>
    /'nonce-([^']+)'/.exec(
      (await request.get("/en")).headers()["content-security-policy"] ?? "",
    )?.[1];
  const first = await nonce();
  expect(first).toBeTruthy();
  expect(await nonce()).not.toBe(first);
});

test("a path without the proxy also has the headers", async ({ request }) => {
  const headers = (await request.get("/robots.txt")).headers();
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["content-security-policy"]).toContain("default-src 'self'");
});

test("a result page with a dot in its path has one policy with a nonce", async ({
  page,
}) => {
  await expectSecurePage(page, "/en/domain/example.com");
});
