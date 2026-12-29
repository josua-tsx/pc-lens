import { expect, test } from "@playwright/test";

// Tiny valid 1x1 JPEG bytes for upload tests.
const TINY_JPEG_BUFFER = Buffer.from(
  "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=",
  "base64",
);

test.describe("Slice 2 — Scan stage, samples, upload & pin interactions", () => {
  test("Try sample PC on Screen 0 loads sample through live /api/scan flow", async ({ page }) => {
    await page.route("**/api/scan", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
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
            {
              id: "pin-gpu",
              kind: "gpu_ports",
              label: "GPU ports",
              box_2d: [580, 260, 740, 780],
              priority: 2,
              summary: "Horizontal display ports on the dedicated graphics card.",
            },
          ],
          hasDiscreteGpu: true,
          displayCableLocation: "motherboard",
          ledStatus: null,
          ledLabel: null,
          postCode: null,
        }),
      });
    });

    await page.goto("/");
    await page.getByRole("button", { name: /Try sample PC/i }).click();
    await page.getByRole("button", { name: /Cable in motherboard/i }).click();

    await expect(page.getByText(/Is the highlighted cable going to your monitor\?/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Pin: HDMI cable/i })).toBeVisible();

    // Tap Yes -> move-to-GPU instruction with Fixed it! and Scan inside case
    await page.getByRole("button", { name: /^Yes$/i }).click();
    await expect(page.getByText(/graphics card/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Fixed it!/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Scan inside case/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Still stuck/i })).toBeVisible();

    // Tap second pin to update sheet summary
    await page.getByRole("button", { name: /Pin: GPU ports/i }).click();
    await expect(
      page.getByText(/Horizontal display ports on the dedicated graphics card/i),
    ).toBeVisible();
  });

  test("upload fallback rejects unsupported format inline and accepts valid JPEG", async ({
    page,
  }) => {
    await page.route("**/api/scan", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          mode: "back_panel",
          sceneStatus: "incomplete_framing",
          framingHint: "Step back so both the top ports and lower GPU slots fit in the photo.",
          pins: [],
          hasDiscreteGpu: null,
          displayCableLocation: null,
          ledStatus: null,
          ledLabel: null,
          postCode: null,
        }),
      });
    });

    await page.goto("/");
    await page.getByRole("button", { name: /Fans spin, screen is black/i }).click();
    await expect(page.getByRole("button", { name: /Upload photo/i })).toBeVisible();

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: "photo.heic",
      mimeType: "image/heic",
      buffer: Buffer.from("not-a-jpeg"),
    });

    await expect(page.locator('main [role="alert"]')).toContainText(/JPG|PNG|WebP/i);

    await fileInput.setInputFiles({
      name: "back-panel.jpg",
      mimeType: "image/jpeg",
      buffer: TINY_JPEG_BUFFER,
    });

    await expect(
      page.getByText(/Step back so both the top ports and lower GPU slots fit in the photo/i),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /Pin:/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Retake photo" })).toBeVisible();
  });

  test("back-panel iGPU-only path offers Scan inside case", async ({ page }) => {
    await page.route("**/api/scan", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          mode: "back_panel",
          sceneStatus: "ok",
          framingHint: null,
          pins: [
            {
              id: "pin-mobo",
              kind: "motherboard_io",
              label: "Motherboard ports",
              box_2d: [200, 300, 450, 500],
              priority: 1,
              summary: "Integrated graphics ports on the motherboard.",
            },
          ],
          hasDiscreteGpu: false,
          displayCableLocation: "motherboard",
          ledStatus: null,
          ledLabel: null,
          postCode: null,
        }),
      });
    });

    await page.goto("/");
    await page.getByRole("button", { name: /Fans spin, screen is black/i }).click();
    await expect(page.getByRole("button", { name: /Upload photo/i })).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles({
      name: "igpu.jpg",
      mimeType: "image/jpeg",
      buffer: TINY_JPEG_BUFFER,
    });

    await expect(page.getByRole("button", { name: /Scan inside case/i })).toBeVisible();
  });

  test("back-panel No confirmation offers Retake and Scan inside case", async ({ page }) => {
    await page.route("**/api/scan", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          mode: "back_panel",
          sceneStatus: "ok",
          framingHint: null,
          pins: [
            {
              id: "pin-cable",
              kind: "display_cable",
              label: "Display cable",
              box_2d: [200, 300, 400, 500],
              priority: 1,
              summary: "Possible display cable in the motherboard I/O area.",
            },
          ],
          hasDiscreteGpu: true,
          displayCableLocation: "motherboard",
          ledStatus: null,
          ledLabel: null,
          postCode: null,
        }),
      });
    });

    await page.goto("/");
    await page.getByRole("button", { name: /Try sample PC/i }).click();
    await page.getByRole("button", { name: /Cable in motherboard/i }).click();

    await page.getByRole("button", { name: /^No$/i }).click();
    await expect(page.getByRole("button", { name: /Retake back-of-PC photo/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Scan inside case/i })).toBeVisible();
  });

  test("inside-case glowing_illegible offers close-up rescan and manual label fallback", async ({
    page,
  }) => {
    await page.route("**/api/scan", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          mode: "inside_case",
          sceneStatus: "ok",
          framingHint: null,
          pins: [
            {
              id: "pin-glare",
              kind: "debug_led",
              label: "Glowing LED",
              box_2d: [420, 620, 500, 700],
              priority: 1,
              summary: "A debug LED is glowing, but glare hides the printed label.",
            },
          ],
          hasDiscreteGpu: null,
          displayCableLocation: null,
          ledStatus: "glowing_illegible",
          ledLabel: null,
          postCode: null,
        }),
      });
    });

    await page.goto("/");
    await page.getByRole("button", { name: /Try sample PC/i }).click();
    await page.getByRole("button", { name: /Glare-obscured LED/i }).click();

    await expect(page.getByRole("button", { name: /Move closer & scan light/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /^DRAM$/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Can't read \/ different code/i })).toBeVisible();
  });

  test("inside-case legible LED and none_detected with postCode", async ({ page }) => {
    await page.route("**/api/scan", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          mode: "inside_case",
          sceneStatus: "ok",
          framingHint: null,
          pins: [
            {
              id: "pin-post",
              kind: "post_code",
              label: "POST 55",
              box_2d: [150, 650, 260, 760],
              priority: 1,
              summary: "2-digit POST code display reading 55.",
            },
          ],
          hasDiscreteGpu: null,
          displayCableLocation: null,
          ledStatus: "none_detected",
          ledLabel: null,
          postCode: "55",
        }),
      });
    });

    await page.goto("/");
    await page.getByRole("button", { name: /Glowing light on motherboard/i }).click();
    await expect(page.getByRole("button", { name: /Upload photo/i })).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles({
      name: "inside.jpg",
      mimeType: "image/jpeg",
      buffer: TINY_JPEG_BUFFER,
    });

    await expect(page.getByText(/No motherboard debug light detected/i)).toBeVisible();
    await expect(page.getByText("55", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Scan closer near motherboard edge/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Continue with top safe checks/i }),
    ).toBeVisible();
  });

  test("API 429 non-JSON error preserves captured photo and shows Try again", async ({ page }) => {
    let attempts = 0;
    await page.route("**/api/scan", async (route) => {
      attempts += 1;
      if (attempts === 1) {
        await route.fulfill({
          status: 429,
          contentType: "text/plain",
          body: "Too Many Requests",
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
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
              summary: "DRAM LED is glowing steadily.",
            },
          ],
          hasDiscreteGpu: null,
          displayCableLocation: null,
          ledStatus: "legible",
          ledLabel: "DRAM",
          postCode: null,
        }),
      });
    });

    await page.goto("/");
    await page.getByRole("button", { name: /Try sample PC/i }).click();
    await page.getByRole("button", { name: /Glowing DRAM LED/i }).click();

    await expect(page.locator('main [role="alert"]')).toContainText(/too many requests/i);
    await expect(page.getByRole("img", { name: /Captured PC photo/i })).toBeVisible();

    await page.getByRole("button", { name: /Try again/i }).click();
    await expect(page.getByRole("button", { name: /Pin: DRAM LED/i })).toBeVisible();
  });
});
