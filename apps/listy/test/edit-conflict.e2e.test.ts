import { expect, test, type Page } from "@playwright/test";

const editField = (page: Page) => page.getByRole("textbox", { name: /^Edit / });

async function startEdit(page: Page, item: string) {
  await page.getByRole("button", { name: `More actions for ${item}` }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
}

test("an edit does not overwrite a text that somebody else changed in the meantime", async ({
  page: ann,
  browser,
}) => {
  await ann.goto("/en/create");
  await ann.locator("#title").fill("Groceries");
  await ann.locator('main button[type="submit"], form button[type="submit"]').first().click();
  await ann.waitForURL(/\/list\//);
  await ann.getByRole("textbox", { name: "Add an item" }).fill("Milk");
  await ann.keyboard.press("Enter");
  await expect(ann.getByRole("checkbox", { name: "Milk" })).toBeVisible();

  const bob = await (await browser.newContext()).newPage();
  await bob.goto(ann.url());
  await expect(bob.getByRole("checkbox", { name: "Milk" })).toBeVisible();

  await startEdit(ann, "Milk");
  await editField(ann).fill("Milk 2L");

  await startEdit(bob, "Milk");
  await editField(bob).fill("Oat milk");
  await bob.keyboard.press("Enter");
  await expect(ann.getByRole("textbox", { name: "Edit Oat milk" })).toBeVisible();

  await editField(ann).press("Enter");
  await expect(ann.getByText("Somebody else just changed this item")).toBeVisible();
  await expect(bob.getByRole("checkbox", { name: "Oat milk" })).toBeVisible();

  // The user saw the new text, so the second save is on purpose.
  await expect(editField(ann)).toHaveValue("Milk 2L");
  await editField(ann).press("Enter");
  await expect(bob.getByRole("checkbox", { name: "Milk 2L" })).toBeVisible();
});
