import { expect, test } from "@playwright/test";

test("production app starts and search works", async ({ page }) => {
  page.on("console", (m) => console.log("BROWSER_CONSOLE=" + m.text()));
  page.on("pageerror", (e) => console.log("BROWSER_ERROR=" + e.message));
  await page.goto("/");

  // App shell renders.
  await expect(page).toHaveTitle(/RYVEX/i);

  // Search for a track.
  const searchLink = page.getByRole("button", { name: /Search/i }).first();
  await searchLink.click();
  const input = page.getByRole("textbox", { name: /Search tracks and artists/i });
  await expect(input).toBeVisible({ timeout: 10_000 });
  await input.fill("adele");
  await page.waitForTimeout(4000);

  // Results render.
  await expect(page.getByText(/results for/i)).toBeVisible({ timeout: 15_000 });

  // Play button works.
  const playBtn = page.getByRole("button", { name: /Play /i }).first();
  await expect(playBtn).toBeVisible({ timeout: 10_000 });
  await playBtn.click();

  const audio = page.locator("audio");
  await expect
    .poll(async () => audio.evaluate((e: HTMLAudioElement) => e.currentTime), { timeout: 15_000, intervals: [250] })
    .toBeGreaterThan(0);

  const state = await audio.evaluate((e: HTMLAudioElement) => ({ paused: e.paused, error: e.error?.message ?? null }));
  expect(state.paused).toBe(false);
  expect(state.error).toBeNull();
});