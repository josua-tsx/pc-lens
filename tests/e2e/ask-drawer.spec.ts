import { expect, test } from "@playwright/test";

const DRAM_INSIDE_RESPONSE = {
  mode: "inside_case",
  sceneStatus: "ok",
  framingHint: null,
  pins: [
    {
      id: "pin-dram",
      kind: "debug_led",
      label: "DRAM LED",
      box_2d: [400, 600, 480, 680],
      priority: 1,
      summary: "Amber DRAM debug light is glowing.",
    },
  ],
  hasDiscreteGpu: null,
  displayCableLocation: null,
  ledStatus: "legible",
  ledLabel: "DRAM",
  postCode: null,
};

test.describe("Slice 5 — Pin-scoped ? Ask drawer", () => {
  test("opens ? Ask drawer, rejects empty input inline with 0 calls, sends grounded question, hits 5-turn cap, and resets on new scan", async ({
    page,
  }) => {
    let askCallCount = 0;

    await page.route("**/api/scan", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(DRAM_INSIDE_RESPONSE),
      });
    });

    await page.route("**/api/ask", async (route) => {
      askCallCount += 1;
      const body = route.request().postDataJSON() as {
        question: string;
        pinContext: { label: string } | null;
        safetyConfirmed: boolean;
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          answer: `Reply #${askCallCount} for ${body.pinContext?.label ?? "photo"} (safe=${body.safetyConfirmed}): ${body.question}`,
        }),
      });
    });

    await page.goto("/");
    await page.getByRole("button", { name: /Try sample PC/i }).click();
    await page.getByRole("button", { name: /Glowing DRAM LED/i }).click();

    // Open ? Ask pill
    await page.getByRole("button", { name: /\? Ask|Ask/i }).click();
    const drawer = page.getByTestId("ask-drawer");
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText(/DRAM LED/i);
    await expect(drawer).toContainText(/0 \/ 5/);

    // Empty / whitespace input rejected inline with zero network calls
    const input = drawer.getByLabel(/Ask a question/i);
    await input.fill("   ");
    await drawer.getByRole("button", { name: /^Send$/i }).click();
    await expect(drawer.getByRole("alert")).toContainText(/enter a question/i);
    expect(askCallCount).toBe(0);

    // Send 5 grounded questions
    for (let i = 1; i <= 5; i += 1) {
      await input.fill(`Question ${i}?`);
      await drawer.getByRole("button", { name: /^Send$/i }).click();
      await expect(drawer).toContainText(`Reply #${i}`);
      await expect(drawer).toContainText(`${i} / 5`);
    }

    expect(askCallCount).toBe(5);
    await expect(drawer).toContainText(/5-question limit reached for this scan/i);
    await expect(input).toBeDisabled();

    // New scan resets thread
    await drawer.getByRole("button", { name: /Close Ask drawer/i }).click();
    await page.getByRole("button", { name: /^Retake$/i }).click();
    await page.getByRole("button", { name: /Try sample PC/i }).click();
    await page.getByRole("button", { name: /Glowing DRAM LED/i }).click();

    await page.getByRole("button", { name: /\? Ask|Ask/i }).click();
    await expect(page.getByTestId("ask-drawer")).toContainText(/0 \/ 5/);
    await expect(page.getByTestId("ask-drawer").getByLabel(/Ask a question/i)).toBeEnabled();
  });

  test("preserves input and thread on API error and allows retry", async ({ page }) => {
    let attempts = 0;

    await page.route("**/api/scan", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(DRAM_INSIDE_RESPONSE),
      });
    });

    await page.route("**/api/ask", async (route) => {
      attempts += 1;
      if (attempts === 1) {
        await route.fulfill({
          status: 429,
          contentType: "application/json",
          body: JSON.stringify({
            error: { code: "RATE_LIMITED", message: "Too many requests." },
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          answer: "Retry succeeded: flip PSU switch off first.",
        }),
      });
    });

    await page.goto("/");
    await page.getByRole("button", { name: /Try sample PC/i }).click();
    await page.getByRole("button", { name: /Glowing DRAM LED/i }).click();

    await page.getByRole("button", { name: /\? Ask|Ask/i }).click();
    const drawer = page.getByTestId("ask-drawer");
    const input = drawer.getByLabel(/Ask a question/i);
    await input.fill("Can I touch the RAM now?");
    await drawer.getByRole("button", { name: /^Send$/i }).click();

    await expect(drawer.getByRole("alert")).toContainText(/Too many requests/i);
    await expect(input).toHaveValue("Can I touch the RAM now?");

    // Retry succeeds
    await drawer.getByRole("button", { name: /^Send$/i }).click();
    await expect(drawer).toContainText(/Retry succeeded/i);
    await expect(drawer).toContainText(/1 \/ 5/);
  });

  test("disables ? Ask when saved photo is missing on reload", async ({ page }) => {
    await page.addInitScript(() => {
      const snapshot = {
        id: "session-missing-photo",
        phase: "scan_stage",
        symptomBucket: "debug_light",
        symptomText: null,
        unsupportedReason: null,
        scanMode: "inside_case",
        activeBranch: "DRAM",
        activePhotoId: "non-existent-photo-id",
        lastScan: {
          mode: "inside_case",
          sceneStatus: "ok",
          framingHint: null,
          pins: [
            {
              id: "pin-dram",
              kind: "debug_led",
              label: "DRAM LED",
              box_2d: [400, 600, 480, 680],
              priority: 1,
              summary: "Amber DRAM debug light is glowing.",
            },
          ],
          hasDiscreteGpu: null,
          displayCableLocation: null,
          ledStatus: "legible",
          ledLabel: "DRAM",
          postCode: null,
        },
        backPanelSummary: null,
        selectedPinId: "pin-dram",
        monitorCableConfirmed: null,
        safetyConfirmed: false,
        currentStepIndex: 0,
        completedCheckIds: [],
        detectedPostCode: null,
        askHistory: [],
      };
      window.sessionStorage.setItem("pc-lens-session-v1", JSON.stringify(snapshot));
    });

    await page.goto("/");
    await expect(page.getByTestId("photo-missing-banner")).toBeVisible();
    const askButton = page.getByRole("button", { name: /\? Ask|Ask/i });
    await expect(askButton).toBeDisabled();
  });
});
