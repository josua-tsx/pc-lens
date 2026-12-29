"use client";

import Image from "next/image";
import { useEffect, useState, type CSSProperties } from "react";
import { CheckCircle2, Pause, Play } from "lucide-react";

const SCENE_DURATION_MS = 4200;

interface ReelScene {
  id: "pick" | "scan" | "fix";
  step: string;
  caption: string;
}

const SCENES: ReelScene[] = [
  {
    id: "pick",
    step: "1. Pick issue",
    caption: "Pick what you see or hear — no tech terms needed.",
  },
  {
    id: "scan",
    step: "2. Snap & scan",
    caption: "Take one photo — PC Lens highlights the exact parts.",
  },
  {
    id: "fix",
    step: "3. 1 safe fix",
    caption: "Power off safely, then follow one reversible step at a time.",
  },
];

export function HowItWorksReel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [runKey, setRunKey] = useState(0);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      const frame = window.requestAnimationFrame(() => setIsPaused(true));
      return () => window.cancelAnimationFrame(frame);
    }
    return undefined;
  }, []);

  useEffect(() => {
    if (isPaused) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % SCENES.length);
    }, SCENE_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, [activeIndex, isPaused, runKey]);

  function jumpTo(index: number) {
    setActiveIndex(index);
    setRunKey((prev) => prev + 1);
  }

  function togglePause() {
    setIsPaused((prev) => {
      const next = !prev;
      if (!next) {
        setRunKey((key) => key + 1);
      }
      return next;
    });
  }

  const activeScene = SCENES[activeIndex] ?? SCENES[0]!;

  return (
    <div className="space-y-3">
      {/* Header row with compact Play/Pause control */}
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-[#f3f4f6]">How it works</span>
        <button
          type="button"
          onClick={togglePause}
          aria-label={isPaused ? "Play walkthrough" : "Pause walkthrough"}
          className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#111216] px-2 text-[11px] font-medium text-[#aeb2bc] transition-colors hover:border-white/[0.2] hover:text-[#f3f4f6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {isPaused ? (
            <>
              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
              <span>Play</span>
            </>
          ) : (
            <>
              <Pause className="h-3 w-3" aria-hidden="true" />
              <span>Pause</span>
            </>
          )}
        </button>
      </div>

      {/* 3-step clickable timeline progress bars */}
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Walkthrough scenes">
        {SCENES.map((scene, index) => {
          const isCurrent = index === activeIndex;
          const isDone = index < activeIndex;
          return (
            <button
              key={scene.id}
              type="button"
              onClick={() => jumpTo(index)}
              aria-current={isCurrent ? "step" : undefined}
              className="group flex flex-col gap-1.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span
                className={`truncate text-[11.5px] font-medium transition-colors ${
                  isCurrent ? "text-[#f3f4f6]" : "text-[#8f94a0] group-hover:text-[#d1d5db]"
                }`}
              >
                {scene.step}
              </span>
              <span className="block h-[2px] w-full overflow-hidden rounded-full bg-white/[0.12]">
                {isDone && <span className="block h-full w-full bg-white/45" />}
                {isCurrent && (
                  <span
                    key={`${activeIndex}-${runKey}`}
                    style={{ "--reel-duration": `${SCENE_DURATION_MS}ms` } as CSSProperties}
                    className={`lens-reel-bar block h-full w-full bg-white ${
                      isPaused ? "lens-reel-bar-paused" : ""
                    }`}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Cinema stage — purely illustrative (aria-hidden so Screen 0 selectors stay unique) */}
      <div
        aria-hidden="true"
        className="relative aspect-[16/9.5] overflow-hidden rounded-[14px] border border-white/[0.1] bg-[#030304]"
      >
        {activeScene.id === "pick" && (
          <div
            key={`scene-pick-${runKey}`}
            className="lens-step-enter absolute inset-0 flex flex-col justify-between bg-[radial-gradient(ellipse_80%_70%_at_50%_0%,rgba(226,232,240,0.09),transparent_68%)] p-5"
          >
            <div className="mx-auto flex w-full max-w-[360px] flex-1 flex-col justify-center gap-2.5">
              <div className="lens-demo-card-tap relative flex items-center justify-between rounded-xl border border-white/25 bg-[#16181f] px-3.5 py-2.5 shadow-[0_12px_28px_-14px_rgba(0,0,0,0.9)]">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-semibold text-[#f3f4f6]">
                    Fans spin, screen is black
                  </p>
                  <p className="text-[11px] text-[#aeb2bc]">Scan the back of your PC first</p>
                </div>
                <span className="relative mr-1 flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                  <span className="lens-demo-tap-ring absolute inset-0 rounded-full border border-white/80" />
                  <span className="h-2 w-2 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.8)]" />
                </span>
              </div>

              <div className="rounded-xl border border-white/[0.07] bg-[#0d0e12] px-3.5 py-2 opacity-45">
                <p className="text-[12px] font-medium text-[#f3f4f6]">
                  Glowing light on motherboard
                </p>
                <p className="text-[10.5px] text-[#8f94a0]">Scan the lit LED inside your case</p>
              </div>

              <div className="rounded-xl border border-white/[0.07] bg-[#0d0e12] px-3.5 py-2 opacity-45">
                <p className="text-[12px] font-medium text-[#f3f4f6]">Won&apos;t turn on at all</p>
                <p className="text-[10.5px] text-[#8f94a0]">Quick wall &amp; power switch check</p>
              </div>
            </div>

            <p className="text-center text-xs text-[#d1d5db]">{activeScene.caption}</p>
          </div>
        )}

        {activeScene.id === "scan" && (
          <div key={`scene-scan-${runKey}`} className="lens-step-enter absolute inset-0">
            <Image
              src="/samples/sample-cable-mobo.jpg"
              alt=""
              fill
              sizes="(min-width: 1024px) 540px, 0px"
              className="object-cover brightness-[0.86] contrast-[1.05]"
              priority
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#040406]/95 via-[#040406]/55 to-transparent" />

            {/* Subtle viewfinder corner marks */}
            <span className="pointer-events-none absolute top-4 left-4 h-4 w-4 rounded-tl-[4px] border-t-[1.5px] border-l-[1.5px] border-white/55" />
            <span className="pointer-events-none absolute top-4 right-4 h-4 w-4 rounded-tr-[4px] border-t-[1.5px] border-r-[1.5px] border-white/55" />
            <span className="pointer-events-none absolute bottom-11 left-4 h-4 w-4 rounded-bl-[4px] border-b-[1.5px] border-l-[1.5px] border-white/55" />
            <span className="pointer-events-none absolute right-4 bottom-11 h-4 w-4 rounded-br-[4px] border-r-[1.5px] border-b-[1.5px] border-white/55" />

            {/* Single optical scan sweep */}
            <div className="lens-demo-beam-once pointer-events-none absolute inset-x-0 top-0 h-[34%] bg-gradient-to-b from-transparent via-white/[0.12] to-white/70" />

            {/* Delayed chrome pins dropping right after the sweep */}
            <div className="lens-demo-delayed-pin-1 absolute top-[28%] left-[24%] flex -translate-x-[14px] -translate-y-1/2 items-center gap-2 tabular-nums">
              <span className="lens-pin-chrome flex h-7 w-7 items-center justify-center rounded-full border-[1.5px] border-white text-xs font-bold shadow-[0_0_0_5px_rgba(255,255,255,0.16),0_8px_24px_rgba(0,0,0,0.78)]">
                1
              </span>
              <span className="rounded-lg border border-white/10 bg-[#08090c]/90 px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap text-[#f3f4f6] backdrop-blur-md">
                Motherboard ports (avoid)
              </span>
            </div>

            <div className="lens-demo-delayed-pin-2 absolute top-[57%] left-[31%] flex -translate-x-[14px] -translate-y-1/2 items-center gap-2 tabular-nums">
              <span className="lens-pin-chrome flex h-7 w-7 items-center justify-center rounded-full border-[1.5px] border-white text-xs font-bold shadow-[0_8px_24px_rgba(0,0,0,0.7)]">
                2
              </span>
              <span className="rounded-lg border border-white/10 bg-[#08090c]/90 px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap text-[#f3f4f6] backdrop-blur-md">
                Graphics card (plug here)
              </span>
            </div>

            <p className="absolute inset-x-4 bottom-3 text-xs text-[#d1d5db]">
              {activeScene.caption}
            </p>
          </div>
        )}

        {activeScene.id === "fix" && (
          <div key={`scene-fix-${runKey}`} className="lens-step-enter absolute inset-0">
            <Image
              src="/samples/sample-cable-mobo.jpg"
              alt=""
              fill
              sizes="(min-width: 1024px) 540px, 0px"
              className="scale-[1.03] object-cover brightness-[0.42] transition-transform duration-500"
              priority
            />
            <div className="absolute top-[22%] left-[35%] flex -translate-x-1/2 -translate-y-1/2 items-center opacity-55 tabular-nums">
              <span className="lens-pin-chrome flex h-6 w-6 items-center justify-center rounded-full border border-white text-[10px] font-bold">
                1
              </span>
            </div>
            <div className="absolute top-[22%] left-[54%] flex -translate-x-1/2 -translate-y-1/2 items-center opacity-55 tabular-nums">
              <span className="lens-pin-chrome flex h-6 w-6 items-center justify-center rounded-full border border-white text-[10px] font-bold">
                2
              </span>
            </div>

            <div className="absolute top-3.5 left-4 inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#d1d5db]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span>Step 1 unlocked</span>
            </div>

            {/* Maps-style bottom sheet gliding up */}
            <div className="lens-sheet-enter absolute inset-x-0 bottom-0 flex flex-col gap-2.5 rounded-t-[16px] border-t border-white/[0.14] bg-[#0b0c10]/95 p-4 backdrop-blur-xl">
              <div className="flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/[0.08] px-3 py-2">
                <CheckCircle2
                  className="lens-pop-in h-4 w-4 shrink-0 text-emerald-400"
                  aria-hidden="true"
                />
                <span className="text-[12px] font-medium text-emerald-100">
                  Power switch OFF &amp; button pressed
                </span>
              </div>

              <div className="lens-demo-delayed-step space-y-1 rounded-xl border border-white/[0.1] bg-[#12141a] p-3">
                <p className="text-[12.5px] font-semibold text-[#f3f4f6]">
                  Step 1 · Move monitor cable to graphics card
                </p>
                <p className="text-[11px] leading-snug text-[#aeb2bc]">
                  Unplug from top ports, plug into lower horizontal slots.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
