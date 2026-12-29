# Deployment & Protection Guide (Vercel + Gemini API)

## 1. Environment Variables

Configure these variables in the Vercel project settings (and locally in `.env.local`):

| Variable               | Required | Default | Description                                                                          |
| ---------------------- | -------- | ------- | ------------------------------------------------------------------------------------ |
| `GEMINI_API_KEY`       | Yes      | —       | Server-only Google AI Studio API key. Never expose with `NEXT_PUBLIC_`.              |
| `SCAN_THINKING_BUDGET` | No       | `512`   | Gemini 2.5 Flash thinking token budget for `POST /api/scan` (`0`, `512`, or `1024`). |

Verify `vercel.json` sets `maxDuration: 30` on `src/app/api/**/*.ts` so `/api/scan` has headroom above its 20s client/SDK timeout.

## 2. Vercel WAF Fixed-Window Rate Limit

Before opening the preview or production URL publicly, add a Vercel Firewall rule to throttle burst traffic before Serverless Functions execute:

1. Open **Vercel Project → Firewall → Configure → Add Rule**.
2. **Match condition:** Request Path **starts with** `/api/`.
3. **Action:** **Rate Limit**.
4. **Algorithm / Window:** Fixed Window — **`30` requests per `600` seconds (`10 min`)** (`600s` is the maximum window supported on Vercel Hobby).
5. **Key:** Client IP address.
6. **Action on limit:** Deny (`429 Too Many Requests`).

Note: Edge WAF `429` responses may be non-JSON; the PC Lens clients (`scan-client.ts`, `ask-client.ts`, Screen 0 triage submit) inspect `response.status` before parsing JSON and show a friendly retry notice.

## 3. Google AI Studio Budget & Prepay Guardrails

Pair the WAF rule with billing caps in Google AI Studio / Google Cloud Billing:

1. Use a **prepay credit balance** with **auto-reload disabled**.
2. Set a **project monthly spend cap** aligned with showcase usage (`gemini-2.5-flash` is ~$0.30/1M input tokens and ~$2.50/1M output tokens including thinking tokens).
3. Keep in mind that Google AI Studio / Cloud Billing spend reporting carries an **~10-minute reporting lag** — the Vercel WAF rule is your immediate circuit breaker.

## 4. Real-Device HTTPS Preview Checklist

Verify these on an actual phone over a **Vercel HTTPS preview URL** (`getUserMedia` requires a secure context):

- **iOS Safari 17.4+ (iPhone):**
  - Open Screen 0 → tap **Fans spin, screen is black** → allow rear camera access.
  - Confirm full-bleed viewfinder, framing brackets, and 1-line angle hint render cleanly within `375–430px` width.
  - Confirm **Flash (`torch`)** toggle appears only if `'torch' in track.getCapabilities()` is true, and toggles the LED without throwing.
  - Capture a photo → verify client `<canvas>` resize completes in `< 1s` (`<= 1400px` max edge, `<= 500 KB` JPEG) and pins stay aligned on the frozen photo.
  - Lock screen / background Safari for ~15 seconds and return → confirm `TriageSession` and photo restore from `sessionStorage` + IndexedDB.
- **Android Chrome:**
  - Repeat viewfinder, `torch` toggle, still capture, and pin-tap bottom sheet checks.
  - Upload a photo from gallery and verify EXIF orientation is baked in so `box_2d` pins align with the upright photo.
  - Confirm `? Ask` drawer enforces empty validation, 2–3 sentence responses, safety-gate refusal when locked, and the 5-turn cap.
- **Desktop Browser:**
  - Confirm centered mobile-frame layout (`max-w-md`), upload rejection message for unsupported formats (e.g. `.heic` on desktop Chrome), and **Try sample PC** running the live `/api/scan` pipeline.
