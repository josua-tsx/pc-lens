"use client";

import Image from "next/image";
import { useEffect, useState, type CSSProperties } from "react";
import { CheckCircle2, Pause, Play } from "lucide-react";

const CYCLE_MS = 3400;

interface OrbitSlotStyle {
  transform: string;
  opacity: number;
  filter: string;
  zIndex: number;
}

const SLOT_STYLES: Record<"-1" | "0" | "1", OrbitSlotStyle> = {
  "-1": {
    transform: "translate(-116px, -56px) scale(0.82) rotate(-5deg)",
    opacity: 0.48,
    filter: "brightness(0.74)",
    zIndex: 10,
  },
  "0": {
    transform: "translate(0px, -4px) scale(1) rotate(0deg)",
    opacity: 1,
    filter: "brightness(1)",
    zIndex: 30,
  },
  "1": {
    transform: "translate(116px, 48px) scale(0.82) rotate(5deg)",
    opacity: 0.48,
    filter: "brightness(0.74)",
    zIndex: 20,
  },
};

const STEP_LABELS = [
  { index: 0, label: "01 Pick" },
  { index: 1, label: "02 Scan" },
  { index: 2, label: "03 Fix" },
];

function relativeSlot(cardIndex: number, activeIndex: number): "-1" | "0" | "1" {
  const diff = (cardIndex - activeIndex + 3) % 3;
  if (diff === 0) return "0";
  if (diff === 1) return "1";
  return "-1";
}

function cardStyle(cardIndex: number, activeIndex: number): CSSProperties {
  const slot = relativeSlot(cardIndex, activeIndex);
  const s = SLOT_STYLES[slot];
  return {
    transform: s.transform,
    opacity: s.opacity,
    filter: s.filter,
    zIndex: s.zIndex,
  };
}

export function HowItWorksReel() {
  // Start on Card 02 (real back-of-PC photo & chrome pins) so visitors grasp the app instantly
  const [activeIndex, setActiveIndex] = useState(1);
  const [isPaused, setIsPaused] = useState(false);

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

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % 3);
    }, CYCLE_MS);

    return () => window.clearInterval(timer);
  }, [isPaused, activeIndex]);

  const cardBase =
    "lens-orbit-card absolute left-1/2 top-1/2 h-[200px] w-[290px] -ml-[145px] -mt-[100px] overflow-hidden rounded-[18px] border bg-gradient-to-br from-[#17181e] via-[#0e0f13] to-[#0a0b0e] select-none";

  function cardStateClass(idx: number) {
    return idx === activeIndex
      ? "cursor-default border-white/[0.24] shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_32px_64px_-22px_rgba(0,0,0,0.98),0_0_0_1px_rgba(255,255,255,0.04)]"
      : "cursor-pointer border-white/[0.09] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_22px_44px_-20px_rgba(0,0,0,0.95)]";
  }

  return (
    <div className="space-y-4">
      {/* Floating Diagonal Cascade + Sculpted 3D Fan stage (aria-hidden so Screen 0 selectors stay unique) */}
      <div
        aria-hidden="true"
        className="relative h-[340px] w-full overflow-visible bg-[radial-gradient(ellipse_62%_56%_at_50%_46%,rgba(226,232,240,0.085),transparent_72%)]"
      >
        {/* Card 01: Pick issue */}
        <div
          onClick={() => activeIndex !== 0 && setActiveIndex(0)}
          style={cardStyle(0, activeIndex)}
          className={`${cardBase} ${cardStateClass(0)} flex flex-col justify-between p-4`}
        >
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="font-medium text-[#f3f4f6]">Pick issue</span>
            <span className="text-[#8f94a0] tabular-nums">01</span>
          </div>

          <div className="my-auto divide-y divide-white/[0.08] border-y border-white/[0.08]">
            <div className="flex items-center justify-between py-2.5">
              <span className="text-[12.5px] font-semibold text-[#f3f4f6]">
                Fans spin, black screen
              </span>
              <span className="h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_8px_#fff]" />
            </div>
            <div className="py-2 opacity-45">
              <span className="text-[12px] text-[#aeb2bc]">Motherboard debug light</span>
            </div>
            <div className="py-2 opacity-45">
              <span className="text-[12px] text-[#aeb2bc]">Won&apos;t turn on at all</span>
            </div>
          </div>

          <p className="text-[11px] text-[#8f94a0]">No tech terms needed</p>
        </div>

        {/* Card 02: Snap & scan (real back-of-PC photo) */}
        <div
          onClick={() => activeIndex !== 1 && setActiveIndex(1)}
          style={cardStyle(1, activeIndex)}
          className={`${cardBase} ${cardStateClass(1)}`}
        >
          <Image
            src="/samples/sample-cable-mobo.jpg"
            alt=""
            fill
            sizes="320px"
            className="object-cover brightness-[0.84] contrast-[1.06]"
            priority
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-[#040406]/85 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#040406]/95 via-[#040406]/55 to-transparent" />

          {activeIndex === 1 && !isPaused && (
            <div className="lens-orbit-sheen pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-transparent via-white/12 to-white/40" />
          )}

          <div className="absolute top-[36%] left-[25%] flex -translate-x-[11px] -translate-y-1/2 items-center gap-1.5 tabular-nums">
            <span className="lens-pin-chrome flex h-[22px] w-[22px] items-center justify-center rounded-full border border-white text-[10.5px] font-bold shadow-[0_0_0_4px_rgba(255,255,255,0.16),0_6px_16px_rgba(0,0,0,0.8)]">
              1
            </span>
            <span className="rounded-md border border-white/10 bg-[#08090c]/90 px-2 py-0.5 text-[10.5px] font-medium whitespace-nowrap text-[#f3f4f6] backdrop-blur-md">
              Mobo ports
            </span>
          </div>

          <div className="absolute top-[64%] left-[33%] flex -translate-x-[11px] -translate-y-1/2 items-center gap-1.5 tabular-nums">
            <span className="lens-pin-chrome flex h-[22px] w-[22px] items-center justify-center rounded-full border border-white text-[10.5px] font-bold shadow-[0_6px_16px_rgba(0,0,0,0.8)]">
              2
            </span>
            <span className="rounded-md border border-white/10 bg-[#08090c]/90 px-2 py-0.5 text-[10.5px] font-medium whitespace-nowrap text-[#f3f4f6] backdrop-blur-md">
              Graphics card
            </span>
          </div>

          <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 pt-3 text-[11.5px]">
            <span className="font-medium text-[#f3f4f6]">Snap &amp; scan</span>
            <span className="text-[#d1d5db] tabular-nums">02</span>
          </div>
          <p className="absolute inset-x-4 bottom-3 text-[11px] text-[#d1d5db]">
            Drops pins on your real PC photo
          </p>
        </div>

        {/* Card 03: 1 safe fix */}
        <div
          onClick={() => activeIndex !== 2 && setActiveIndex(2)}
          style={cardStyle(2, activeIndex)}
          className={`${cardBase} ${cardStateClass(2)} flex flex-col justify-between p-4`}
        >
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="font-medium text-[#f3f4f6]">1 safe fix</span>
            <span className="text-[#8f94a0] tabular-nums">03</span>
          </div>

          <div className="my-auto space-y-2.5">
            <div className="flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/[0.08] px-3 py-2">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
              <span className="text-[11px] font-medium text-emerald-100">
                Power switch OFF &amp; drained
              </span>
            </div>

            <div className="space-y-1 rounded-xl border border-white/[0.1] bg-[#12141a] px-3 py-2.5">
              <p className="text-[12px] font-semibold text-[#f3f4f6]">
                Move cable to graphics card
              </p>
              <p className="text-[10.5px] leading-snug text-[#8f94a0]">
                One reversible step at a time.
              </p>
            </div>
          </div>

          <p className="text-[11px] text-[#8f94a0]">Safe, power-off gated checks</p>
        </div>
      </div>

      {/* Compact step jump controls + Pause/Play */}
      <div className="flex items-center justify-center gap-4">
        <div className="flex items-center gap-4" role="group" aria-label="Walkthrough scenes">
          {STEP_LABELS.map((item) => {
            const isCurrent = item.index === activeIndex;
            return (
              <button
                key={item.index}
                type="button"
                onClick={() => setActiveIndex(item.index)}
                aria-current={isCurrent ? "step" : undefined}
                className={`border-b pb-0.5 text-xs font-medium tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                  isCurrent
                    ? "border-white text-[#f3f4f6]"
                    : "border-transparent text-[#6e7380] hover:text-[#aeb2bc]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setIsPaused((prev) => !prev)}
          aria-label={isPaused ? "Play walkthrough" : "Pause walkthrough"}
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.1] bg-[#0e0f13] text-[#8f94a0] transition-colors hover:border-white/[0.22] hover:text-[#f3f4f6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {isPaused ? (
            <Play className="h-3 w-3 fill-current" aria-hidden="true" />
          ) : (
            <Pause className="h-3 w-3" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}
