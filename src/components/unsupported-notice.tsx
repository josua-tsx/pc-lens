"use client";

import { useTriageStore } from "@/store/triage-store";

export function UnsupportedNotice() {
  const reason = useTriageStore((state) => state.unsupportedReason);
  const returnToSymptomPicker = useTriageStore((state) => state.returnToSymptomPicker);

  return (
    <section className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-between gap-8 px-5 py-8 sm:justify-center sm:py-16">
      <div className="space-y-6">
        <div
          aria-hidden="true"
          className="flex h-[46px] w-[46px] items-center justify-center rounded-[13px] border border-white/[0.14] bg-[#0a0b0e] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <circle
              cx="12"
              cy="12"
              r="8.5"
              stroke="#aeb2bc"
              strokeWidth="1.4"
              strokeDasharray="3 2.5"
            />
            <path
              d="M12 8V12.5M12 16H12.01"
              stroke="#f3f4f6"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <div className="space-y-2.5">
          <p className="text-[12.5px] font-medium text-[#8f94a0]">Out of scope</p>
          <h1 className="text-[27px] leading-tight font-semibold tracking-[-0.03em] text-[#f3f4f6]">
            That&apos;s outside PC Lens v1 scope
          </h1>
          <p className="text-sm leading-relaxed text-[#aeb2bc]">
            {reason ??
              "Right now, PC Lens focuses on desktop PCs that won't power on, show no display, or have a glowing motherboard debug light."}
          </p>
        </div>

        <div className="lens-card grid grid-cols-2 gap-4 rounded-2xl p-4">
          <div>
            <p className="mb-2.5 border-b border-white/[0.08] pb-2 text-xs font-semibold text-[#f3f4f6]">
              Covered in v1
            </p>
            <ul className="space-y-2 text-[13px] text-[#aeb2bc]">
              <li>Black screen</li>
              <li>Debug LEDs / Q-Codes</li>
              <li>Won&apos;t power on</li>
              <li>Beep codes</li>
              <li>Overheating / fans</li>
              <li>Missing SSD / drive</li>
            </ul>
          </div>
          <div>
            <p className="mb-2.5 border-b border-white/[0.08] pb-2 text-xs font-semibold text-[#8f94a0]">
              Not yet covered
            </p>
            <ul className="space-y-2 text-[13px] text-[#8f94a0]">
              <li>Windows BSOD</li>
              <li>Drivers / OS</li>
              <li>Wi-Fi issues</li>
              <li>Laptops</li>
            </ul>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={returnToSymptomPicker}
        className="lens-btn-titanium lens-tactile flex min-h-12 w-full items-center justify-center rounded-[13px] px-4 text-sm font-semibold"
      >
        Back to symptoms
      </button>
    </section>
  );
}
