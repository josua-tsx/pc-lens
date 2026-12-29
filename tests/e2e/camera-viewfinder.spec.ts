import { expect, test, type Page } from "@playwright/test";

async function mockCameraStream(page: Page, options: { torchSupported: boolean }) {
  await page.addInitScript(({ torchSupported }) => {
    const win = window as unknown as {
      __cameraTrackStopped?: number;
      __lastTorchConstraints?: unknown[];
    };
    win.__cameraTrackStopped = 0;
    win.__lastTorchConstraints = [];

    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext("2d");
    const drawFrame = () => {
      if (ctx) {
        ctx.fillStyle = "#18181b";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#10b981";
        ctx.fillRect(200, 140, 240, 200);
      }
    };
    drawFrame();

    const mediaDevices = navigator.mediaDevices ?? ({} as MediaDevices);
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        ...mediaDevices,
        getUserMedia: async () => {
          const stream = canvas.captureStream(15);
          const timer = window.setInterval(drawFrame, 50);
          const track = stream.getVideoTracks()[0];
          if (track) {
            const originalStop = track.stop.bind(track);
            track.stop = () => {
              window.clearInterval(timer);
              win.__cameraTrackStopped = (win.__cameraTrackStopped ?? 0) + 1;
              originalStop();
            };

            Object.defineProperty(track, "getCapabilities", {
              configurable: true,
              value: () => (torchSupported ? { torch: true } : {}),
            });

            Object.defineProperty(track, "applyConstraints", {
              configurable: true,
              value: async (constraints: MediaTrackConstraints) => {
                win.__lastTorchConstraints?.push(constraints);
              },
            });
          }
          return stream;
        },
      },
    });
  }, options);
}

async function mockCameraPermissionDenied(page: Page) {
  await page.addInitScript(() => {
    const mediaDevices = navigator.mediaDevices ?? ({} as MediaDevices);
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        ...mediaDevices,
        getUserMedia: async () => {
          throw new DOMException("Permission denied", "NotAllowedError");
        },
      },
    });
  });
}

test.describe("Slice 3 — Live camera viewfinder", () => {
  test("permission denied auto-falls back to Photo Upload + Try sample PC with 1-line note", async ({
    page,
  }) => {
    await mockCameraPermissionDenied(page);

    await page.goto("/");
    await page.getByRole("button", { name: /Fans spin, screen is black/i }).click();

    await expect(page.getByRole("status")).toContainText(/Camera permission was denied/i);
    await expect(page.getByRole("button", { name: /Upload photo/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Try sample PC/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Try camera again/i })).toBeVisible();
  });

  test("active stream shows brackets, mode angle hints, Upload, Sample PC, Shutter, and hides torch when unsupported", async ({
    page,
  }) => {
    await mockCameraStream(page, { torchSupported: false });

    await page.goto("/");
    await page.getByRole("button", { name: /Fans spin, screen is black/i }).click();

    await expect(page.getByTestId("framing-brackets")).toBeVisible();
    await expect(page.getByTestId("angle-hint")).toHaveText(
      "Don't open the PC yet · Fit whole back in frame",
    );
    await expect(page.getByRole("button", { name: /^Upload$/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Try sample PC/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Scan$/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Turn on flash|Turn off flash/i })).toHaveCount(
      0,
    );

    // Reset stops active track and returns to Screen 0; switch to inside_case mode hint
    await page.getByRole("button", { name: /Start over/i }).click();
    const stoppedAfterReset = await page.evaluate(
      () => (window as unknown as { __cameraTrackStopped?: number }).__cameraTrackStopped ?? 0,
    );
    expect(stoppedAfterReset).toBeGreaterThanOrEqual(1);

    await page.getByRole("button", { name: /Glowing light on motherboard/i }).click();
    await expect(page.getByTestId("angle-hint")).toHaveText(
      "PC stays ON · Hands off · Point inside at motherboard",
    );
  });

  test("active stream with torch support toggles flash constraints cleanly", async ({ page }) => {
    await mockCameraStream(page, { torchSupported: true });

    await page.goto("/");
    await page.getByRole("button", { name: /Glowing light on motherboard/i }).click();

    const flashBtn = page.getByRole("button", { name: /Turn on flash/i });
    await expect(flashBtn).toBeVisible();
    await expect(flashBtn).toHaveAttribute("aria-pressed", "false");

    await flashBtn.click();
    await expect(page.getByRole("button", { name: /Turn off flash/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    const constraints = await page.evaluate(
      () =>
        (
          window as unknown as {
            __lastTorchConstraints?: Array<{ advanced?: Array<{ torch?: boolean }> }>;
          }
        ).__lastTorchConstraints ?? [],
    );
    expect(constraints.at(-1)?.advanced?.[0]?.torch).toBe(true);
  });

  test("shutter captures frame, stops track, calls /api/scan, and transitions to Frozen Photo Stage", async ({
    page,
  }) => {
    await mockCameraStream(page, { torchSupported: false });

    const capturedPayloads: Array<{ mode?: string; mimeType?: string; imageBase64?: string }> = [];
    await page.route("**/api/scan", async (route) => {
      capturedPayloads.push(
        JSON.parse(route.request().postData() ?? "{}") as {
          mode?: string;
          mimeType?: string;
          imageBase64?: string;
        },
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          mode: "back_panel",
          sceneStatus: "ok",
          framingHint: null,
          pins: [
            {
              id: "pin-gpu",
              kind: "gpu_ports",
              label: "GPU ports",
              box_2d: [580, 260, 740, 780],
              priority: 1,
              summary: "Display ports on the dedicated graphics card.",
            },
          ],
          hasDiscreteGpu: true,
          displayCableLocation: "gpu",
          ledStatus: null,
          ledLabel: null,
          postCode: null,
        }),
      });
    });

    await page.goto("/");
    await page.getByRole("button", { name: /Fans spin, screen is black/i }).click();

    const shutter = page.getByRole("button", { name: /^Scan$/i });
    await expect(shutter).toBeEnabled();
    await shutter.click();

    await expect(page.getByRole("button", { name: /Pin: GPU ports/i })).toBeVisible();
    const capturedPayload = capturedPayloads[0];
    expect(capturedPayload).toBeDefined();
    expect(capturedPayload?.mode).toBe("back_panel");
    expect(capturedPayload?.mimeType).toBe("image/jpeg");
    expect((capturedPayload?.imageBase64 ?? "").length).toBeGreaterThan(20);

    const stoppedCount = await page.evaluate(
      () => (window as unknown as { __cameraTrackStopped?: number }).__cameraTrackStopped ?? 0,
    );
    expect(stoppedCount).toBeGreaterThanOrEqual(1);
  });

  test("layout stays clean with no horizontal overflow on mobile and desktop viewports", async ({
    page,
  }) => {
    await mockCameraStream(page, { torchSupported: false });

    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto("/");
      await page.evaluate(() => sessionStorage.clear());
      await page.reload();
      await page.getByRole("button", { name: /Fans spin, screen is black/i }).click();
      await expect(page.getByTestId("framing-brackets")).toBeVisible();
      await expect(page.getByRole("button", { name: /^Scan$/i })).toBeVisible();

      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(hasOverflow).toBe(false);
    }
  });
});
