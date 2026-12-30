import { test, expect } from "@playwright/test";

async function expectPageOk(
  page: import("@playwright/test").Page,
  urlPath: string,
) {
  const response = await page.goto(urlPath);
  expect(response?.status(), `${urlPath} returned ${response?.status()}`).toBe(
    200,
  );
  await expect(
    page.locator("#nextjs__container_errors_overlay"),
  ).toHaveCount(0);
  await expect(page.locator("body")).toBeVisible();
}

async function expectOgTags(
  page: import("@playwright/test").Page,
  urlPath: string,
) {
  await page.goto(urlPath);
  const ogUrl = await page
    .locator('meta[property="og:url"]')
    .getAttribute("content");
  expect(new URL(ogUrl ?? "").pathname).toBe(urlPath);

  const hreflangs = await page
    .locator('link[rel="alternate"][hreflang]')
    .evaluateAll((links) => links.map((link) => link.getAttribute("hreflang")));
  expect(hreflangs.sort()).toEqual([...locales, "x-default"].sort());

  const ogImage = await page
    .locator('meta[property="og:image"]')
    .getAttribute("content");
  const { pathname, search } = new URL(ogImage ?? "");
  const image = await page.request.get(`${pathname}${search}`);
  expect(image.status(), `${urlPath} image`).toBe(200);
  expect(image.headers()["content-type"]).toBe("image/png");
}

const locales = ["en", "nl", "pt"];
const sitemapPaths = [""];

for (const locale of locales) {
  for (const path of sitemapPaths) {
    test(`${locale}: Open Graph tags on "${path}"`, async ({ page }) => {
      await expectOgTags(page, `/${locale}${path}`);
    });
  }

  test(`${locale}: home page`, async ({ page }) => {
    await expectPageOk(page, `/${locale}`);
  });
}

test("the form explains an invalid address and keeps it", async ({ page }) => {
  await page.goto("/en");
  const input = page.getByLabel("Website address");
  await input.fill("192.168.1.1");
  await input.press("Enter");
  await expect(page.locator("form").getByRole("alert")).toBeVisible();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("192.168.1.1");
  expect(new URL(page.url()).pathname).toBe("/en");
});

// A scanned domain has a dot, and the proxy skips most paths with a dot.
test("nl: a result address with a dot keeps the language", async ({ page }) => {
  const response = await page.goto("/nl/domain/192.168.1.1");
  expect(response?.status()).toBe(404);
  await expect(page.locator("html")).toHaveAttribute("lang", "nl");
});

// The path /rpc/domain/… looks like a result page with the locale "rpc". The
// proxy then sent each scan to /en/rpc/domain/…, and no scan finished.
test("the proxy does not redirect the calls of a scan", async ({ request }) => {
  const response = await request.post("/rpc/domain/getCached", {
    headers: { "x-csrf-token": "orpc" },
    data: { json: { domain: "example.com" } },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(200);
  expect(response.headers()["x-frame-options"]).toBe("DENY");
});
