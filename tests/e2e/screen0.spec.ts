import { expect, test } from "@playwright/test";

test.describe("Screen 0 triage flows", () => {
  test("quick-pick cards route locally with zero /api/triage calls", async ({ page }) => {
    let triageCalls = 0;
    await page.route("**/api/triage", async (route) => {
      triageCalls += 1;
      await route.abort();
    });

    await page.goto("/");

    // 1. no_display -> back_panel camera placeholder
    await page.getByRole("button", { name: /Fans spin, screen is black/i }).click();
    await expect(page.getByText(/Back-of-PC scan/i)).toBeVisible();
    await page.getByRole("button", { name: /Start over/i }).click();

    // 2. debug_light -> inside_case camera placeholder
    await page.getByRole("button", { name: /Glowing light on motherboard/i }).click();
    await expect(page.getByText(/Inside-case scan/i)).toBeVisible();
    await page.getByRole("button", { name: /Start over/i }).click();

    // 3. no_power -> inline 2-step check
    await page.getByRole("button", { name: /Won't turn on at all/i }).click();
    await expect(page.getByText(/Check the wall outlet & power cord/i)).toBeVisible();
    await expect(page.getByText(/Flip the rear PSU switch to I \(ON\)/i)).toBeVisible();

    expect(triageCalls).toBe(0);
  });

  test("no_power inline check handles all three exits", async ({ page }) => {
    await page.goto("/");

    // Exit 1: Fixed it! -> resolved
    await page.getByRole("button", { name: /Won't turn on at all/i }).click();
    await page.getByRole("button", { name: /Fixed it!/i }).click();
    await expect(page.getByRole("heading", { name: /All set|Fixed/i })).toBeVisible();
    await page.getByRole("button", { name: /Start over/i }).click();

    // Exit 2: Fans spin now, screen still black -> back_panel camera
    await page.getByRole("button", { name: /Won't turn on at all/i }).click();
    await page.getByRole("button", { name: /Fans spin now, screen still black/i }).click();
    await expect(page.getByText(/Back-of-PC scan/i)).toBeVisible();
    await page.getByRole("button", { name: /Start over/i }).click();

    // Exit 3: Still won't power on -> handoff
    await page.getByRole("button", { name: /Won't turn on at all/i }).click();
    await page.getByRole("button", { name: /Still won't power on/i }).click();
    await expect(page.getByRole("heading", { name: /Hand-off/i })).toBeVisible();
  });

  test("rejects empty and short free-text input inline without a network call", async ({
    page,
  }) => {
    let triageCalls = 0;
    await page.route("**/api/triage", async (route) => {
      triageCalls += 1;
      await route.abort();
    });

    await page.goto("/");
    const input = page.getByPlaceholder(/Or describe what's happening/i);
    const submit = page.getByRole("button", { name: /Check symptom/i });

    await submit.click();
    await expect(page.locator("#symptom-error")).toBeVisible();

    await input.fill("  ");
    await submit.click();
    await expect(page.locator("#symptom-error")).toBeVisible();

    await input.fill("hi");
    await submit.click();
    await expect(page.locator("#symptom-error")).toBeVisible();

    expect(triageCalls).toBe(0);
  });

  test("routes mocked /api/triage responses for all four buckets", async ({ page }) => {
    const cases = [
      {
        text: "Monitor says no signal after turning on",
        bucket: "no_display",
        reason: "No video signal detected.",
        expectedText: /Back-of-PC scan/i,
      },
      {
        text: "There is a bright white LED on my motherboard",
        bucket: "debug_light",
        reason: "Motherboard debug indicator is lit.",
        expectedText: /Inside-case scan/i,
      },
      {
        text: "Nothing happens when I press power",
        bucket: "no_power",
        reason: "System shows no power response.",
        expectedText: /Check the wall outlet & power cord/i,
      },
      {
        text: "Windows keeps showing a blue screen",
        bucket: "unsupported",
        reason: "Windows software crashes are outside v1 scope.",
        expectedText: /That's outside PC Lens v1 scope/i,
      },
    ] as const;

    for (const item of cases) {
      await page.route("**/api/triage", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ bucket: item.bucket, reason: item.reason }),
        });
      });

      await page.goto("/");
      await page.evaluate(() => sessionStorage.clear());
      await page.reload();
      await page.getByPlaceholder(/Or describe what's happening/i).fill(item.text);
      await page.getByRole("button", { name: /Check symptom/i }).click();
      await expect(page.getByText(item.expectedText)).toBeVisible();
      await page.unroute("**/api/triage");
    }
  });

  test("supports keyboard navigation with zero console or page errors", async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (error) => {
      pageErrors.push(error.message);
    });

    await page.goto("/");
    const noPowerCard = page.getByRole("button", { name: /Won't turn on at all/i });
    await noPowerCard.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText(/Check the wall outlet & power cord/i)).toBeVisible();

    const fixedButton = page.getByRole("button", { name: /Fixed it!/i });
    await fixedButton.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: /All set|Fixed/i })).toBeVisible();

    const startOverButton = page.getByRole("button", { name: /Start over/i });
    await startOverButton.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: /What is your PC doing/i })).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
