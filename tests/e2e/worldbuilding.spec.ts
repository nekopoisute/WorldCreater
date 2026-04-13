import { expect, test } from "@playwright/test";

test("user configures settings and opens a module page", async ({ page }) => {
  const projectTitle = `Skyfall ${Date.now()}`;
  const projectSlug = projectTitle
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  await page.goto("/");
  await page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/projects") &&
      response.request().method() === "GET"
  );

  await page.getByLabel("Project Title").fill(projectTitle);
  await page.getByLabel("Summary").fill("Storm-wrapped islands");

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/projects") &&
        response.request().method() === "POST"
    ),
    page.getByRole("button", { name: "Create Project" }).click()
  ]);

  await page.getByRole("link", { name: `Open ${projectTitle}` }).click();

  await expect(page).toHaveURL(new RegExp(`/projects/${projectSlug}$`));
  await page.getByRole("link", { name: /settings/i }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.getByLabel("Provider").selectOption("openai-compatible");
  await page.getByRole("button", { name: "Use CrazyRouter Preset" }).click();
  await page.getByLabel("API Key").fill("test-secret");
  await page.getByRole("button", { name: "Save Settings" }).click();
  await expect(page.getByText(/Settings saved/i)).toBeVisible();
});
