import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

const banner = (page: Page) => page.locator("#language-banner");

/** The banner shows after hydration. Wait for it before a check that it is absent. */
async function openHydrated(page: Page, path: string) {
  await page.goto(path, { waitUntil: "networkidle" });
}

/** News articles are not in every locale. The banner must agree with the server. */
async function checkNews(page: Page, request: APIRequestContext, locale: string) {
  test.setTimeout(120_000);
  const xml = await (await request.get("/sitemap.xml")).text();
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((match) => new URL(match[1]).pathname)
    .filter((path) => path.startsWith("/en/news/"));
  expect(paths.length).toBeGreaterThan(0);

  for (const path of paths) {
    await openHydrated(page, path);
    const response = await request.get(path.replace(/^\/en/, `/${locale}`));
    await expect(banner(page), path).toHaveCount(response.ok() ? 1 : 0);
  }
}

test.describe("Dutch browser", () => {
  test.use({ locale: "nl-BE" });

  test("offers the Dutch page and keeps the query and the hash", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (/hydrat|Minified React error/i.test(message.text())) errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/en/about?ref=test#main-content");
    await expect(banner(page)).toHaveAttribute("lang", "nl");
    await banner(page).getByRole("link", { name: "Naar het Nederlands" }).click();
    await expect(page).toHaveURL(/\/nl\/about\?ref=test#main-content$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "nl");
    await expect(banner(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("stays closed after a reload and on other pages", async ({ page }) => {
    await page.goto("/en");
    await banner(page).getByRole("button", { name: "Sluiten" }).click();
    await expect(banner(page)).toHaveCount(0);
    await page.reload({ waitUntil: "networkidle" });
    await expect(banner(page)).toHaveCount(0);
    await openHydrated(page, "/en/about");
    await expect(banner(page)).toHaveCount(0);
  });

  test("follows a client-side navigation", async ({ page }) => {
    await page.goto("/en");
    await expect(banner(page)).toBeVisible();
    await page.locator('footer a[href="/en/about"]').first().click();
    await expect(page).toHaveURL(/\/en\/about$/);
    await expect(banner(page).getByRole("link")).toHaveAttribute("href", "/nl/about");
  });

  test("offers a news article only when it is published in Dutch", async ({ page, request }) => {
    await checkNews(page, request, "nl");
  });

  test("keeps the skip link first, and does not move the page", async ({ page }) => {
    await page.addInitScript(() => {
      const state = window as unknown as { shift: number };
      state.shift = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          state.shift += (entry as unknown as { value: number }).value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto("/en", { waitUntil: "networkidle" });
    await expect(banner(page)).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(page.locator('a[href="#main-content"]')).toBeFocused();
    const shift = await page.evaluate(
      () => (window as unknown as { shift: number }).shift,
    );
    expect(shift).toBeLessThan(0.01);
  });
});

test.describe("Portuguese browser", () => {
  test.use({ locale: "pt-BR" });

  test("offers the Portuguese page", async ({ page }) => {
    await page.goto("/en");
    await expect(banner(page)).toHaveAttribute("lang", "pt");
    await expect(
      banner(page).getByRole("link", { name: "Muda para português" }),
    ).toHaveAttribute("href", "/pt");
  });

  test("offers a news article only when it is published in Portuguese", async ({ page, request }) => {
    await checkNews(page, request, "pt");
  });
});

test.describe("browser in the language of the page", () => {
  test.use({ locale: "en-GB" });

  test("shows no banner", async ({ page }) => {
    await openHydrated(page, "/en");
    await expect(banner(page)).toHaveCount(0);
  });
});
