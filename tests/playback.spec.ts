import { expect, test } from "@playwright/test";

test("first track plays real audio through the Vite proxy", async ({ page }) => {
  page.on("console", (message) => console.log("BROWSER_CONSOLE=" + message.text()));
  page.on("pageerror", (error) => console.log("BROWSER_ERROR=" + error.message));
  await page.goto("/");

  const firstRow = page.locator('[data-testid="track-row"]').first();
  await expect(firstRow).toBeVisible({ timeout: 15_000 });
  await firstRow.click();

  const audio = page.locator("audio");
  console.log(
    "AUDIO_BEFORE=" +
      JSON.stringify(
        await audio.evaluate((element: HTMLAudioElement) => ({
          src: element.src,
          currentSrc: element.currentSrc,
          error: element.error ? element.error.message : null,
          paused: element.paused,
          readyState: element.readyState,
          networkState: element.networkState,
        })),
      ),
  );
  await expect
    .poll(
      async () =>
        await audio.evaluate((element: HTMLAudioElement) => element.currentTime),
      { timeout: 5_000, intervals: [250] },
    )
    .toBeGreaterThan(0);

  const state = await audio.evaluate((element: HTMLAudioElement) => ({
    src: element.currentSrc || element.src,
    error: element.error ? element.error.message : null,
    paused: element.paused,
    readyState: element.readyState,
  }));
  console.log("AUDIO_STATE=" + JSON.stringify(state));
  expect(state.src.startsWith("http")).toBeTruthy();
  expect(state.error).toBeNull();
});
