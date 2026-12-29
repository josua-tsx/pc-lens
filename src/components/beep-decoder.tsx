"use client";

import { useState } from "react";
import { BEEP_CODES, type BeepPatternId } from "@/lib/beep-codes";
import { useTriageStore } from "@/store/triage-store";

export function BeepDecoder() {
  const applyBeepCodeSelection = useTriageStore((state) => state.applyBeepCodeSelection);
  const openCamera = useTriageStore((state) => state.openCamera);
  const resetSession = useTriageStore((state) => state.resetSession);

  const [selectedId, setSelectedId] = useState<BeepPatternId | null>(null);

  const selected = BEEP_CODES.find((item) => item.id === selectedId) ?? null;

  function handleContinue() {
    if (!selected) {
      return;
    }
    if (selected.recommendedBranch) {
      applyBeepCodeSelection(selected.id, selected.recommendedBranch);
      return;
    }
    applyBeepCodeSelection(selected.id, "back_panel");
  }

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-between gap-7 px-5 py-7 sm:py-12">
      <div className="space-y-6">
        <button
          type="button"
          onClick={resetSession}
          className="text-[13px] font-medium text-[#8f94a0] transition hover:text-[#f3f4f6]"
        >
          ← Start over
        </button>

        <header className="space-y-2">
          <p className="text-[12.5px] font-medium text-[#8f94a0]">Startup beep decoder</p>
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#f3f4f6]">
            What beep pattern do you hear?
          </h1>
          <p className="text-sm leading-relaxed text-[#aeb2bc]">
            Tap the rhythm closest to the sound your PC makes when you press power. We&apos;ll point
            you straight to the safest first check.
          </p>
        </header>

        <div
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
          role="group"
          aria-label="Beep code patterns"
        >
          {BEEP_CODES.map((pattern) => {
            const isSelected = pattern.id === selectedId;
            return (
              <button
                key={pattern.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedId(pattern.id)}
                className={`lens-tactile flex flex-col items-start gap-2.5 rounded-2xl border p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] ${
                  isSelected ? "lens-card-selected" : "lens-card hover:border-white/[0.18]"
                }`}
              >
                <span className="flex items-center gap-1.5" aria-hidden="true">
                  {pattern.rhythm.map((symbol, idx) => (
                    <span
                      key={`${pattern.id}-${idx}`}
                      className={`h-1.5 rounded-full ${
                        isSelected ? "bg-white" : "bg-[#aeb2bc]"
                      } ${symbol === "long" ? "w-7" : "w-2"}`}
                    />
                  ))}
                </span>
                <span className="space-y-0.5">
                  <span
                    className={`block text-[14.5px] font-semibold ${
                      isSelected ? "lens-selected-title" : "text-[#f3f4f6]"
                    }`}
                  >
                    {pattern.label}
                  </span>
                  <span
                    className={`block text-[12.5px] ${
                      isSelected ? "lens-selected-sub" : "text-[#8f94a0]"
                    }`}
                  >
                    {pattern.title}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {selected && (
          <div
            data-testid="beep-diagnosis"
            className="lens-step-enter lens-card space-y-2 rounded-2xl p-4"
          >
            <p className="text-[12px] font-medium text-[#8f94a0]">Likely meaning</p>
            <p className="text-[15px] font-semibold text-[#f3f4f6]">{selected.title}</p>
            <p className="text-[13.5px] leading-relaxed text-[#aeb2bc]">{selected.explanation}</p>
          </div>
        )}
      </div>

      <div className="space-y-2.5">
        <button
          type="button"
          disabled={!selected}
          onClick={handleContinue}
          className="lens-btn-chrome lens-tactile flex min-h-12 w-full items-center justify-center rounded-[13px] px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
        >
          {selected?.recommendedBranch
            ? `Start ${selected.recommendedBranch} safe checks`
            : selected?.suggestBackPanel
              ? "Scan the back of my PC"
              : "Select a beep pattern above"}
        </button>

        <button
          type="button"
          onClick={() => openCamera("inside_case")}
          className="lens-tactile flex min-h-10 w-full items-center justify-center rounded-xl px-4 text-[13px] font-medium text-[#aeb2bc] hover:text-[#f3f4f6]"
        >
          Not sure / different beeps → Scan inside case
        </button>
      </div>
    </section>
  );
}
