import { expect, test } from "@playwright/test";

test("user builds a world card pack and gets a suggestion draft", async ({ page }) => {
  const worldTitle = `Glass Harbor ${Date.now()}`;
  const worldSlug = worldTitle
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  await page.goto("/");
  await page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/worlds") &&
      response.request().method() === "GET"
  );

  await page.getByLabel("World Title").fill(worldTitle);
  await page.getByLabel("Summary").fill("Tidebound intrigue");

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/worlds") &&
        response.request().method() === "POST"
    ),
    page.getByRole("button", { name: "Create World" }).click()
  ]);

  await page.getByRole("link", { name: `Open ${worldTitle}` }).click();

  await expect(page).toHaveURL(new RegExp(`/worlds/${worldSlug}$`));

  await page.getByRole("button", { name: "Create Character Card" }).click();
  await expect(page).toHaveURL(new RegExp(`/worlds/${worldSlug}/cards/character-`));

  await page.getByRole("link", { name: "技能库" }).click();
  await expect(page).toHaveURL(new RegExp(`/worlds/${worldSlug}/skills$`));
  await page.getByRole("button", { name: "Create Pack Skill" }).click();
  await expect(page.getByText("Generate Three-Act Outline")).toBeVisible();

  await page.getByRole("link", { name: "卡包工坊" }).click();
  await expect(page).toHaveURL(new RegExp(`/worlds/${worldSlug}/packs$`));
  await page.getByRole("button", { name: "Add Untitled Character" }).click();
  await page.getByRole("button", { name: "Save Pack" }).click();
  await page.getByRole("button", { name: "Run Generate Three-Act Outline" }).click();
  await expect(page.getByText("Act I")).toBeVisible();
});
