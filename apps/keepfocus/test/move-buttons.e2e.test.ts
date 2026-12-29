import { expect, test } from "@playwright/test";

// Safari does not focus a button on a click. Chromium does, so it does not show this defect.
test.use({ browserName: "webkit" });

test("a click on Move down moves the task that is in edit mode", async ({ page }) => {
  await page.goto("/en");
  const add = page.getByPlaceholder(/task/i).first();
  for (const task of ["First task", "Second task"]) {
    await add.fill(task);
    await add.press("Enter");
  }
  const tasks = page.getByRole("checkbox", { name: /First task|Second task/ });
  await expect(tasks).toHaveCount(2);
  const top = (await tasks.first().getAttribute("aria-label")) ?? "";
  const name = top.includes("First") ? "First task" : "Second task";

  await page.getByRole("button", { name }).first().click();
  await page.getByRole("button", { name: "Move down" }).click();
  await expect(tasks.last()).toHaveAttribute("aria-label", top);
});
