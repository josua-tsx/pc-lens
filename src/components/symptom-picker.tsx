"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, ChevronRight, Loader2 } from "lucide-react";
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
    <section className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-between gap-10 px-5 py-8 sm:justify-center sm:gap-12 sm:py-16">
      <div className="space-y-8">
        <header className="space-y-3">
          <p className="text-[11px] font-medium tracking-[0.16em] text-zinc-500 uppercase">
            PC Lens
          </p>
          <h1 className="text-[28px] leading-[1.15] font-semibold tracking-tight text-zinc-50">
            What is your PC doing right now?
          </h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            Pick a symptom for a calm, step-by-step visual check. No login required.
          </p>
        </header>

        <div className="lens-stagger space-y-2.5" role="group" aria-label="Quick symptom options">
          {QUICK_PICKS.map((option) => (
            <button
              key={option.bucket}
              type="button"
              onClick={() => selectQuickPick(option.bucket)}
              className="lens-surface lens-tactile group flex w-full items-center justify-between gap-4 rounded-2xl border border-white/[0.08] px-4 py-4 text-left hover:border-white/[0.18] hover:bg-[#1c1c1f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium tracking-[-0.01em] text-zinc-100">
                  {option.title}
                </span>
                <span className="mt-0.5 block text-[13px] text-zinc-400">{option.subtitle}</span>
              </span>
              <ChevronRight
                strokeWidth={1.75}
                className="h-4 w-4 shrink-0 text-zinc-600 transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:text-zinc-300"
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        <label htmlFor="symptom-input" className="block text-xs font-medium text-zinc-500">
          Or describe it in one line
        </label>
        <div className="flex items-center gap-1.5 rounded-2xl bg-[#161618] p-1.5 ring-1 ring-white/[0.09] transition duration-200 focus-within:ring-white/30">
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
            className="min-h-10 min-w-0 flex-1 bg-transparent px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
            aria-invalid={errorMessage !== null}
            aria-describedby={errorMessage ? "symptom-error" : undefined}
          />
          <button
            type="submit"
            disabled={isSubmitting}
            aria-label="Check symptom"
            className="lens-tactile inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ArrowRight strokeWidth={2} className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {errorMessage && (
          <p
            id="symptom-error"
            role="alert"
            className="lens-step-enter rounded-xl border border-red-400/20 bg-red-950/25 px-3 py-2 text-xs text-red-200"
          >
            {errorMessage}
          </p>
        )}

        <div className="pt-1">
          <SamplePcPicker subtle />
        </div>
      </form>
    </section>
  );
}
