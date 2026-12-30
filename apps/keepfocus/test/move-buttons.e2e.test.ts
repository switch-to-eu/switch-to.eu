import { expect, test } from "@playwright/test";

// Safari does not focus a button on a click. Chromium does, so it does not show this defect.
test.use({ browserName: "webkit" });

test("a click on Move down moves the task that is in edit mode", async ({ page }) => {
  await page.goto("/en");
  const add = page.getByPlaceholder(/task/i).first();
  for (const task of ["First task", "Second task"]) {
    // Before the page is ready, it ignores the Enter key. Try again until the task is there.
    await expect(async () => {
      await add.fill(task);
      await add.press("Enter");
      await expect(page.getByRole("checkbox", { name: task })).toHaveCount(1, { timeout: 500 });
    }).toPass();
  }
  const tasks = page.getByRole("checkbox", { name: /First task|Second task/ });
  await expect(tasks).toHaveCount(2);
  const top = (await tasks.first().getAttribute("aria-label")) ?? "";
  const name = top.includes("First") ? "First task" : "Second task";

  await page.getByRole("button", { name }).first().click();
  await page.getByRole("button", { name: "Move down" }).click();
  await expect(tasks.last()).toHaveAttribute("aria-label", top);
});
