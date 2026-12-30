import { expect, type Page } from "@playwright/test";

/**
 * Open a page and check its headers in a real browser. The check fails when the
 * content security policy blocks something that the page needs.
 *
 * `nonce: false` is for an app with static pages.
 */
export async function expectSecurePage(
  page: Page,
  path: string,
  { nonce = true, use }: { nonce?: boolean; use?: (page: Page) => Promise<void> } = {},
) {
  await page.addInitScript(() => {
    const blocked: string[] = [];
    Object.assign(window, { blockedByPolicy: blocked });
    document.addEventListener("securitypolicyviolation", (event) => {
      blocked.push(`${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
  const response = await page.goto(path, { waitUntil: "load" });
  const headers = response?.headers() ?? {};
  const policy = headers["content-security-policy"] ?? "";

  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-powered-by"]).toBeUndefined();
  // Two policies in one response would apply together.
  expect(policy.match(/default-src/g)).toHaveLength(1);
  expect(policy).not.toContain("'unsafe-eval'");
  if (nonce) {
    expect(policy).toMatch(/'nonce-[^']+' 'strict-dynamic'/);
    expect(policy).not.toMatch(/script-src[^;]*'unsafe-inline'/);
  }

  await use?.(page);
  await page.waitForTimeout(500);
  const blocked = await page.evaluate(
    () => (window as unknown as { blockedByPolicy: string[] }).blockedByPolicy,
  );
  expect(blocked).toEqual([]);
  return policy;
}
