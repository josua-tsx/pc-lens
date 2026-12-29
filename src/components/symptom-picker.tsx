"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { ArrowRight, ChevronRight, Loader2 } from "lucide-react";
import { PcLensLogo } from "@/components/pc-lens-logo";
import { SamplePcPicker } from "@/components/sample-pc-picker";
import { parseApiErrorMessage } from "@/lib/api-errors";
import {
  MAX_SYMPTOM_LENGTH,
  MIN_SYMPTOM_LENGTH,
  TriageRequestSchema,
  TriageResponseSchema,
} from "@/lib/contracts/triage";
import { useTriageStore, type QuickPickBucket } from "@/store/triage-store";

interface QuickPickOption {
  bucket: QuickPickBucket;
  title: string;
  subtitle: string;
}

const QUICK_PICKS: QuickPickOption[] = [
  {
    bucket: "no_display",
    title: "Fans spin, screen is black",
    subtitle: "Scan the back of your PC first",
  },
  {
    bucket: "debug_light",
    title: "Glowing light on motherboard",
    subtitle: "Scan the lit LED inside your case",
  },
  {
    bucket: "no_power",
    title: "Won't turn on at all",
    subtitle: "Quick wall & power switch check",
  },
];

const MORE_PROBLEMS: QuickPickOption[] = [
  {
    bucket: "beep_codes",
    title: "Beeping on startup",
    subtitle: "Match the beep pattern",
  },
  {
    bucket: "cooling_airflow",
    title: "Loud fans / overheating",
    subtitle: "Check cooler & airflow",
  },
  {
    bucket: "storage_missing",
    title: "Missing SSD / drive",
    subtitle: "Check M.2 & SATA plugs",
  },
];

function SymptomGlyph({ bucket }: { bucket: QuickPickBucket }) {
  if (bucket === "no_display") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect
          x="3"
          y="4.5"
          width="18"
          height="12"
          rx="2"
          stroke="#f3f4f6"
          strokeWidth="1.4"
          strokeOpacity="0.9"
        />
        <path
          d="M9 20H15M12 16.5V20"
          stroke="#f3f4f6"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeOpacity="0.55"
        />
        <path d="M7.5 10.5H16.5" stroke="#8f94a0" strokeWidth="1.1" strokeDasharray="2 2" />
      </svg>
    );
  }
  if (bucket === "debug_light") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect
          x="4"
          y="4"
          width="16"
          height="16"
          rx="2.5"
          stroke="#f3f4f6"
          strokeWidth="1.3"
          strokeOpacity="0.8"
        />
        <path
          d="M8 8.5H13.5M8 12H12M8 15.5H15"
          stroke="#8f94a0"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <circle cx="16.5" cy="9" r="3" fill="#f59e0b" fillOpacity="0.22" />
        <circle cx="16.5" cy="9" r="1.5" fill="#f59e0b" />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect
        x="5"
        y="4"
        width="14"
        height="16"
        rx="2.5"
        stroke="#f3f4f6"
        strokeWidth="1.3"
        strokeOpacity="0.8"
      />
      <path d="M12 7.5V11" stroke="#f3f4f6" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="12" cy="15.2" r="2.2" stroke="#8f94a0" strokeWidth="1.3" />
    </svg>
  );
}

export function SymptomPicker() {
  const selectQuickPick = useTriageStore((state) => state.selectQuickPick);
  const applyTriageResult = useTriageStore((state) => state.applyTriageResult);

  const [symptomText, setSymptomText] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const parsed = TriageRequestSchema.safeParse({ text: symptomText });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setErrorMessage(
        issue?.message ??
          `Please describe what is happening (${MIN_SYMPTOM_LENGTH}–${MAX_SYMPTOM_LENGTH} characters).`,
      );
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      if (!response.ok) {
        const message = await parseApiErrorMessage(
          response,
          "Could not classify that symptom. Try one of the quick options above.",
        );
        setErrorMessage(message);
        return;
      }

      const rawJson: unknown = await response.json();
      const validated = TriageResponseSchema.safeParse(rawJson);
      if (!validated.success) {
        setErrorMessage("Received an unexpected response. Please try again.");
        return;
      }

      applyTriageResult(validated.data, parsed.data.text);
    } catch {
      setErrorMessage("Network error. Check your connection or pick a card above.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 pt-5 pb-7 sm:px-8 lg:px-12 lg:pb-12">
      <header className="flex items-center justify-between gap-3 pb-4 lg:pb-5">
        <div className="flex items-center gap-3">
          <PcLensLogo size={36} className="shrink-0" />
          <span className="text-[16px] font-semibold tracking-[-0.025em] text-[#f3f4f6]">
            PC Lens
          </span>
        </div>
        <span className="text-xs text-[#8f94a0]">
          <span className="sm:hidden">No login</span>
          <span className="hidden sm:inline">No login required</span>
        </span>
      </header>
      <div className="lens-chrome-rule mb-6 lg:mb-10" aria-hidden="true" />

      <div className="flex flex-1 flex-col justify-between gap-8 lg:grid lg:grid-cols-[480px_minmax(0,1fr)] lg:items-center lg:gap-14">
        <div className="flex flex-col gap-6">
          <div className="space-y-3">
            <h1 className="text-[29px] leading-[1.1] font-semibold tracking-[-0.032em] text-[#f3f4f6] lg:text-[42px] lg:leading-[1.08]">
              What is your PC doing right now?
            </h1>
            <p className="max-w-[440px] text-sm leading-relaxed text-[#aeb2bc] lg:text-[15px]">
              No tech jargon needed. Pick what you see or hear below and we&apos;ll walk you through
              one safe, reversible check at a time.
            </p>
          </div>

          {/* 3-step dumbproof "How it works" strip */}
          <ol
            aria-label="How PC Lens works"
            className="grid grid-cols-3 gap-2 rounded-xl border border-white/[0.08] bg-[#0a0b0e] p-2.5 text-[11.5px]"
          >
            <li className="flex items-center gap-1.5 text-[#aeb2bc]">
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/[0.09] text-[10px] font-semibold text-[#f3f4f6] tabular-nums">
                1
              </span>
              <span className="truncate font-medium">Pick issue</span>
            </li>
            <li className="flex items-center gap-1.5 text-[#aeb2bc]">
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/[0.09] text-[10px] font-semibold text-[#f3f4f6] tabular-nums">
                2
              </span>
              <span className="truncate font-medium">Snap photo</span>
            </li>
            <li className="flex items-center gap-1.5 text-[#aeb2bc]">
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/[0.09] text-[10px] font-semibold text-[#f3f4f6] tabular-nums">
                3
              </span>
              <span className="truncate font-medium">1 safe fix</span>
            </li>
          </ol>

          <div className="lens-stagger space-y-2.5" role="group" aria-label="Quick symptom options">
            {QUICK_PICKS.map((option) => (
              <button
                key={option.bucket}
                type="button"
                onClick={() => selectQuickPick(option.bucket)}
                className="lens-card lens-tactile group flex w-full items-center gap-3.5 rounded-2xl px-4 py-3.5 text-left hover:border-white/[0.18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <span className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[11px] border border-white/[0.09] bg-[#0a0b0e] shadow-[inset_0_2px_6px_rgba(0,0,0,0.65)]">
                  <SymptomGlyph bucket={option.bucket} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] leading-snug font-semibold tracking-[-0.015em] text-[#f3f4f6]">
                    {option.title}
                  </span>
                  <span className="mt-0.5 block text-[13px] text-[#aeb2bc]">{option.subtitle}</span>
                </span>
                <ChevronRight
                  strokeWidth={1.75}
                  className="h-4 w-4 shrink-0 text-[#8f94a0] transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:text-[#f3f4f6]"
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            <p className="text-[12.5px] font-medium text-[#8f94a0]">More hardware problems</p>
            <div
              className="grid grid-cols-1 gap-2 sm:grid-cols-3"
              role="group"
              aria-label="More hardware problems"
            >
              {MORE_PROBLEMS.map((option) => (
                <button
                  key={option.bucket}
                  type="button"
                  onClick={() => selectQuickPick(option.bucket)}
                  className="lens-card lens-tactile flex flex-col items-start gap-1 rounded-[14px] px-3 py-3 text-left hover:border-white/[0.18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span className="text-[13px] leading-snug font-semibold text-[#f3f4f6]">
                    {option.title}
                  </span>
                  <span className="text-[11.5px] leading-snug text-[#8f94a0]">
                    {option.subtitle}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3" noValidate>
            <label
              htmlFor="symptom-input"
              className="block text-[12.5px] font-medium text-[#aeb2bc]"
            >
              Or describe it in one line
            </label>
            <div className="flex items-center gap-1.5 rounded-[14px] border border-white/[0.16] bg-[#0a0b0e] p-1.5 pl-3.5 shadow-[inset_0_2px_8px_rgba(0,0,0,0.55)] transition duration-200 focus-within:border-white/30">
              <input
                id="symptom-input"
                type="text"
                value={symptomText}
                onChange={(event) => {
                  setSymptomText(event.target.value);
                  if (errorMessage) {
                    setErrorMessage(null);
                  }
                }}
                maxLength={MAX_SYMPTOM_LENGTH}
                placeholder="Or describe what's happening..."
                className="min-h-10 min-w-0 flex-1 bg-transparent text-[13.5px] text-[#f3f4f6] placeholder:text-[#8f94a0] focus:outline-none"
                aria-invalid={errorMessage !== null}
                aria-describedby={errorMessage ? "symptom-error" : undefined}
              />
              <button
                type="submit"
                disabled={isSubmitting}
                aria-label="Check symptom"
                className="lens-btn-chrome lens-tactile inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ArrowRight strokeWidth={2} className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {isSubmitting && (
              <div
                role="status"
                aria-live="polite"
                className="lens-chat-msg-ai inline-flex items-center gap-2.5 px-1 text-[12.5px] text-[#aeb2bc]"
              >
                <span className="inline-flex items-center gap-1" aria-hidden="true">
                  <span className="lens-typing-dot" />
                  <span className="lens-typing-dot" />
                  <span className="lens-typing-dot" />
                </span>
                <span className="lens-shimmer-text font-medium">Checking your symptom...</span>
              </div>
            )}
            {errorMessage && (
              <p
                id="symptom-error"
                role="alert"
                className="lens-step-enter rounded-xl border border-red-400/20 bg-red-950/25 px-3 py-2 text-xs text-red-200"
              >
                {errorMessage}
              </p>
            )}

            <div className="space-y-2 pt-2">
              <div className="lens-chrome-rule mb-3" aria-hidden="true" />
              <p className="text-center text-xs text-[#8f94a0]">
                New here? Test with a real sample PC photo first.
              </p>
              <SamplePcPicker subtle />
            </div>
          </form>
        </div>

        {/* Desktop Optical Preview Stage (purely illustrative, aria-hidden) */}
        <div
          aria-hidden="true"
          className="relative hidden aspect-[4/3.5] overflow-hidden rounded-[20px] border border-white/[0.13] bg-[#030304] shadow-[0_40px_90px_-28px_rgba(0,0,0,0.92),inset_0_1px_0_rgba(255,255,255,0.16)] lg:block"
        >
          <Image
            src="/samples/sample-cable-mobo.jpg"
            alt=""
            fill
            sizes="(min-width: 1024px) 540px, 0px"
            className="object-cover brightness-[0.86] contrast-[1.05]"
            priority
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#040406]/85 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#040406]/95 via-[#040406]/45 to-transparent" />

          {/* Corner framing marks */}
          <span className="pointer-events-none absolute top-14 left-7 h-5 w-5 rounded-tl-[5px] border-t-[1.5px] border-l-[1.5px] border-white/60" />
          <span className="pointer-events-none absolute top-14 right-7 h-5 w-5 rounded-tr-[5px] border-t-[1.5px] border-r-[1.5px] border-white/60" />
          <span className="pointer-events-none absolute bottom-24 left-7 h-5 w-5 rounded-bl-[5px] border-b-[1.5px] border-l-[1.5px] border-white/60" />
          <span className="pointer-events-none absolute right-7 bottom-24 h-5 w-5 rounded-br-[5px] border-r-[1.5px] border-b-[1.5px] border-white/60" />

          <div className="absolute inset-x-5 top-4 flex items-center justify-between text-[12.5px]">
            <span className="font-medium text-[#f3f4f6]/90">Back of PC example</span>
            <span className="text-[#f3f4f6]/65">Real sample photo</span>
          </div>

          <div className="absolute top-[31%] left-[41%] flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 tabular-nums">
            <span className="lens-pin-chrome flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-white text-xs font-bold shadow-[0_0_0_6px_rgba(255,255,255,0.18),0_8px_26px_rgba(0,0,0,0.78)]">
              1
            </span>
            <span className="rounded-lg border border-white/10 bg-[#08090c]/88 px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap text-[#f3f4f6] backdrop-blur-md">
              Display cable · Mobo I/O
            </span>
          </div>

          <div className="absolute top-[57%] left-[46%] flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 tabular-nums">
            <span className="lens-pin-chrome flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-white text-xs font-bold shadow-[0_8px_24px_rgba(0,0,0,0.7)]">
              2
            </span>
            <span className="rounded-lg border border-white/10 bg-[#08090c]/88 px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap text-[#f3f4f6] backdrop-blur-md">
              GPU ports
            </span>
          </div>

          <div className="absolute inset-x-4 bottom-4 flex items-center justify-between gap-4 rounded-[14px] border border-white/[0.12] bg-[#0b0c10]/90 px-4 py-3.5 backdrop-blur-xl">
            <div>
              <p className="text-sm font-semibold text-[#f3f4f6]">
                Monitor cable may be in motherboard I/O
              </p>
              <p className="mt-0.5 text-[12.5px] text-[#aeb2bc]">
                Quick visual confirmation before moving any cable.
              </p>
            </div>
            <span className="shrink-0 text-xs text-[#8f94a0] tabular-nums">2 pins</span>
          </div>
        </div>
      </div>
    </section>
  );
}
