"use client";

import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  Cpu,
  Loader2,
  MonitorOff,
  PowerOff,
  ScanLine,
} from "lucide-react";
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
  icon: typeof MonitorOff;
  accentClass: string;
}

const QUICK_PICKS: QuickPickOption[] = [
  {
    bucket: "no_display",
    title: "Fans spin, screen is black",
    subtitle: "Scan the back of your PC first",
    icon: MonitorOff,
    accentClass:
      "text-sky-300 bg-sky-400/12 border-sky-400/25 shadow-[0_0_20px_rgba(56,189,248,0.14)]",
  },
  {
    bucket: "debug_light",
    title: "Glowing light on motherboard",
    subtitle: "Scan the lit LED inside your case",
    icon: Cpu,
    accentClass:
      "text-amber-300 bg-amber-400/12 border-amber-400/25 shadow-[0_0_20px_rgba(251,191,36,0.14)]",
  },
  {
    bucket: "no_power",
    title: "Won't turn on at all",
    subtitle: "Quick wall & power switch check",
    icon: PowerOff,
    accentClass:
      "text-rose-300 bg-rose-400/12 border-rose-400/25 shadow-[0_0_20px_rgba(244,63,94,0.14)]",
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
    <section className="flex flex-1 flex-col justify-between gap-8 px-5 py-8">
      <div className="space-y-6">
        <header className="space-y-3.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-zinc-900/75 px-3 py-1 text-xs font-medium text-zinc-200 backdrop-blur-md">
            <span className="lens-live-dot h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
            <ScanLine className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            <span>PC Lens</span>
          </div>
          <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-zinc-50">
            What is your PC doing right now?
          </h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            Pick the closest symptom for a safe, step-by-step visual check. No login required.
          </p>
        </header>

        <div className="lens-stagger space-y-3" role="group" aria-label="Quick symptom options">
          {QUICK_PICKS.map((option) => {
            const Icon = option.icon;
            return (
              <button
                key={option.bucket}
                type="button"
                onClick={() => selectQuickPick(option.bucket)}
                className="lens-surface lens-tactile group flex w-full items-center gap-4 rounded-2xl border border-white/[0.08] p-4 text-left hover:border-white/20 hover:bg-zinc-900/85 hover:shadow-[0_10px_30px_rgba(0,0,0,0.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
              >
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-transform duration-200 ease-out group-hover:scale-105 ${option.accentClass}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-zinc-100">{option.title}</span>
                  <span className="mt-0.5 block text-xs text-zinc-400">{option.subtitle}</span>
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-200 ease-out group-hover:translate-x-1 group-hover:text-zinc-200"
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        <label htmlFor="symptom-input" className="block text-xs font-medium text-zinc-400">
          Or describe it in one line
        </label>
        <div className="flex items-center gap-1.5 rounded-2xl bg-zinc-900/80 p-1.5 ring-1 ring-white/[0.08] backdrop-blur-md transition duration-200 focus-within:shadow-[0_0_24px_rgba(16,185,129,0.14)] focus-within:ring-emerald-400/50">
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
            className="min-h-10 min-w-0 flex-1 bg-transparent px-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
            aria-invalid={errorMessage !== null}
            aria-describedby={errorMessage ? "symptom-error" : undefined}
          />
          <button
            type="submit"
            disabled={isSubmitting}
            aria-label="Check symptom"
            className="lens-tactile inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 text-sm font-medium text-zinc-950 hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="sr-only sm:not-sr-only">Check</span>
          </button>
        </div>
        {errorMessage && (
          <p
            id="symptom-error"
            role="alert"
            className="lens-step-enter flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-950/40 px-3 py-2 text-xs text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
            <span>{errorMessage}</span>
          </p>
        )}

        <div className="pt-1">
          <SamplePcPicker subtle />
        </div>
      </form>
    </section>
  );
}
