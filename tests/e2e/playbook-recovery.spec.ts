import { expect, test } from "@playwright/test";

const BACK_PANEL_RESPONSE = {
  mode: "back_panel",
  sceneStatus: "ok",
  framingHint: null,
  pins: [
    {
      id: "pin-cable",
      kind: "display_cable",
      label: "HDMI cable",
      box_2d: [220, 350, 360, 520],
      priority: 1,
      summary: "This cable appears plugged into the motherboard instead of the GPU.",
    },
  ],
  hasDiscreteGpu: true,
  displayCableLocation: "motherboard",
  ledStatus: null,
  ledLabel: null,
  postCode: null,
};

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
  postCode: "55",
};

test.describe("Slice 4 — Safety gate, playbook walkthrough, reload recovery & hand-off", () => {
  test("safety gate locks/unlocks, auto-relocks on step advance, and escalates to handoff with preserved context", async ({
    page,
  }) => {
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);

    await page.route("**/api/scan", async (route) => {
      const body = route.request().postDataJSON() as { mode?: string };
      if (body.mode === "back_panel") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(BACK_PANEL_RESPONSE),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(DRAM_INSIDE_RESPONSE),
      });
    });

    await page.goto("/");

    // Step 1: back-panel sample scan (populates backPanelSummary)
    await page.getByRole("button", { name: /Try sample PC/i }).click();
    await page.getByRole("button", { name: /Cable in motherboard/i }).click();
    await page.getByRole("button", { name: /^Yes$/i }).click();

    // Advance to inside-case scan
    await page.getByRole("button", { name: /Still no display → Scan inside case/i }).click();
    await page.getByRole("button", { name: /Try sample PC/i }).click();
    await page.getByRole("button", { name: /Glowing DRAM LED/i }).click();

    // Safety gate must start locked
    const gateCheckbox = page.getByRole("checkbox", {
      name: /PSU switch flipped to O \(OFF\)/i,
    });
    await expect(gateCheckbox).not.toBeChecked();
    await expect(page.getByTestId("playbook-locked")).toBeVisible();
    await expect(page.getByTestId("playbook-active-step")).toHaveCount(0);

    // Unlock Step 1
    await gateCheckbox.check();
    await expect(page.getByTestId("playbook-active-step")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Reseat RAM sticks/i })).toBeVisible();

    // Advance to Step 2 -> safety gate MUST auto-relock
    await page.getByRole("button", { name: /Still no display → Next check/i }).click();
    await expect(gateCheckbox).not.toBeChecked();
    await expect(page.getByTestId("playbook-locked")).toBeVisible();
    await expect(page.getByText(/Step 2 of 4/i)).toBeVisible();

    // Unlock Step 2 and escalate via Still stuck
    await gateCheckbox.check();
    await expect(page.getByRole("heading", { name: /Boot with 1 stick of RAM/i })).toBeVisible();
    await page.getByRole("button", { name: /Still stuck/i }).click();

    // Hand-off card includes preserved backPanelSummary, DRAM LED, POST 55, and completed check
    const summaryEl = page.getByTestId("handoff-summary");
    await expect(summaryEl).toBeVisible();
    await expect(summaryEl).toContainText(/Discrete GPU detected/i);
    await expect(summaryEl).toContainText(/motherboard/i);
    await expect(summaryEl).toContainText(/DRAM/i);
    await expect(summaryEl).toContainText(/55/);
    await expect(summaryEl).toContainText(/Reseat RAM sticks/i);

    await page.getByRole("button", { name: /Copy summary/i }).click();
    await expect(page.getByRole("button", { name: /Copied!/i })).toBeVisible();
  });

  test("Fixed it! transitions to resolved view and Start over resets session", async ({ page }) => {
    await page.route("**/api/scan", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(DRAM_INSIDE_RESPONSE),
      });
    });

    await page.goto("/");
    await page.getByRole("button", { name: /Try sample PC/i }).click();
    await page.getByRole("button", { name: /Glowing DRAM LED/i }).click();

    await page.getByRole("checkbox", { name: /PSU switch flipped to O \(OFF\)/i }).check();
    await page.getByRole("button", { name: /Fixed it!/i }).click();

    await expect(page.getByRole("heading", { name: /All set!/i })).toBeVisible();
    await page.getByRole("button", { name: /Start over/i }).click();

    await expect(page.getByRole("button", { name: /Fans spin, screen is black/i })).toBeVisible();
  });

  test("tab reload restores active step and photo from IndexedDB, and degrades cleanly if photo blob is evicted", async ({
    page,
  }) => {
    await page.route("**/api/scan", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(DRAM_INSIDE_RESPONSE),
      });
    });

    await page.goto("/");
    await page.getByRole("button", { name: /Try sample PC/i }).click();
    await page.getByRole("button", { name: /Glowing DRAM LED/i }).click();

    // Advance to Step 2
    await page.getByRole("checkbox", { name: /PSU switch flipped to O \(OFF\)/i }).check();
    await page.getByRole("button", { name: /Still no display → Next check/i }).click();
    await expect(page.getByText(/Step 2 of 4/i)).toBeVisible();

    // Allow async IndexedDB write to finish before reload
    await page.waitForTimeout(200);

    // Reload WITH IndexedDB photo intact
    await page.reload();
    await expect(page.getByText(/Step 2 of 4/i)).toBeVisible();
    await expect(page.getByRole("img", { name: /Captured PC photo/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Pin: DRAM LED/i })).toBeVisible();
    await expect(page.locator("section[data-photo-missing='false']")).toBeVisible();

    // Now delete IndexedDB photo store and reload -> missing-blob fallback
    await page.evaluate(async () => {
      await new Promise<void>((resolve) => {
        const req = indexedDB.deleteDatabase("pc-lens-photos");
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      });
    });

    await page.reload();
    await expect(page.getByTestId("photo-missing-banner")).toBeVisible();
    await expect(page.locator("section[data-photo-missing='true']")).toBeVisible();
    await expect(page.getByText(/Step 2 of 4/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Pin: DRAM LED/i })).toHaveCount(0);

    // Playbook stays completely usable even without the photo
    await page.getByRole("checkbox", { name: /PSU switch flipped to O \(OFF\)/i }).check();
    await expect(page.getByRole("heading", { name: /Boot with 1 stick of RAM/i })).toBeVisible();

    // Start over clears sessionStorage and returns cleanly to Screen 0
    await page.getByRole("button", { name: /Start over/i }).click();
    await expect(page.getByRole("button", { name: /Fans spin, screen is black/i })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: /Fans spin, screen is black/i })).toBeVisible();
  });
});
