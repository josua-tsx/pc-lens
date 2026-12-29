"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Loader2, Send, X } from "lucide-react";
import { runAskQuestion } from "@/lib/ask-client";
import { MAX_ASK_QUESTION_LENGTH, MAX_ASK_TURNS } from "@/lib/contracts/ask";
import type { DetectedPin } from "@/lib/contracts/scan";
import { useTriageStore } from "@/store/triage-store";

interface AskDrawerProps {
  pinContext: DetectedPin | null;
  activeStepTitle: string | null;
}

export function AskDrawer({ pinContext, activeStepTitle }: AskDrawerProps) {
  const isAskOpen = useTriageStore((state) => state.isAskOpen);
  const isAsking = useTriageStore((state) => state.isAsking);
  const askError = useTriageStore((state) => state.askError);
  const askHistory = useTriageStore((state) => state.askHistory);
  const activePhotoDataUrl = useTriageStore((state) => state.activePhotoDataUrl);
  const photoMissingOnReload = useTriageStore((state) => state.photoMissingOnReload);
  const safetyConfirmed = useTriageStore((state) => state.safetyConfirmed);

  const setAskOpen = useTriageStore((state) => state.setAskOpen);
  const setAsking = useTriageStore((state) => state.setAsking);
  const setAskError = useTriageStore((state) => state.setAskError);
  const addAskTurn = useTriageStore((state) => state.addAskTurn);

  const [question, setQuestion] = useState("");
  const abortControllerRef = useRef<AbortController | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  const limitReached = askHistory.length >= MAX_ASK_TURNS;
  const photoUnavailable = photoMissingOnReload || !activePhotoDataUrl;

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (
      isAskOpen &&
      askHistory.length > 0 &&
      typeof threadEndRef.current?.scrollIntoView === "function"
    ) {
      threadEndRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [isAskOpen, askHistory.length]);

  if (!isAskOpen) {
    return null;
  }

  function handleClose() {
    abortControllerRef.current?.abort();
    setAsking(false);
    setAskOpen(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isAsking || limitReached || photoUnavailable || !activePhotoDataUrl) {
      return;
    }

    const trimmed = question.trim();
    if (trimmed.length === 0) {
      setAskError("Please enter a question about this photo.");
      return;
    }
    if (trimmed.length > MAX_ASK_QUESTION_LENGTH) {
      setAskError(`Please keep your question under ${MAX_ASK_QUESTION_LENGTH} characters.`);
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setAsking(true);
    setAskError(null);

    const result = await runAskQuestion({
      question: trimmed,
      dataUrl: activePhotoDataUrl,
      mimeType: "image/jpeg",
      pinContext,
      activeStepTitle,
      safetyConfirmed,
      history: askHistory,
      signal: controller.signal,
    });

    if (result.ok) {
      addAskTurn({
        question: trimmed,
        answer: result.data.answer,
      });
      setQuestion("");
      setAsking(false);
    } else if (!result.aborted) {
      setAskError(result.error);
    }
  }

  return (
    <div
      data-testid="ask-drawer"
      role="dialog"
      aria-label="Ask about this photo"
      className="lens-drawer-enter mt-3 space-y-3 rounded-2xl border border-white/[0.1] bg-[#161618]/95 p-3.5 shadow-2xl backdrop-blur-xl"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xs font-medium text-zinc-100">Ask about this photo</h3>
            <span className="font-mono text-[10px] text-zinc-500">
              {askHistory.length} / {MAX_ASK_TURNS}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
            {pinContext && (
              <span className="rounded-md border border-white/[0.08] bg-white/[0.05] px-1.5 py-0.5 text-zinc-200">
                {pinContext.label}
              </span>
            )}
            {activeStepTitle && (
              <span className="rounded-md border border-white/[0.06] bg-white/[0.03] px-1.5 py-0.5 text-zinc-400">
                {activeStepTitle}
              </span>
            )}
            <span
              className={`rounded-md px-1.5 py-0.5 ${
                safetyConfirmed
                  ? "bg-white/[0.06] text-zinc-300"
                  : "bg-amber-400/10 text-amber-200/90"
              }`}
            >
              {safetyConfirmed ? "Power-off confirmed" : "Safety lock active"}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close Ask drawer"
          className="lens-tactile inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.04] text-zinc-400 hover:bg-white/[0.1] hover:text-zinc-100"
        >
          <X strokeWidth={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Thread */}
      {askHistory.length > 0 && (
        <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
          {askHistory.map((turn, index) => (
            <div
              key={`${index}-${turn.question}`}
              className="lens-step-enter space-y-1 text-xs leading-relaxed"
            >
              <div className="rounded-xl bg-white/[0.08] px-3 py-2 text-zinc-100">
                <span className="sr-only">You asked: </span>
                {turn.question}
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-zinc-300">
                <span className="sr-only">PC Lens answered: </span>
                {turn.answer}
              </div>
            </div>
          ))}
          <div ref={threadEndRef} />
        </div>
      )}

      {/* Error */}
      {askError && (
        <div
          role="alert"
          className="rounded-xl border border-red-400/20 bg-red-950/25 px-3 py-2 text-xs text-red-200"
        >
          {askError}
        </div>
      )}

      {/* Limit notice */}
      {limitReached && (
        <p className="rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-xs text-zinc-400">
          5-question limit reached for this scan. Retake or start a new scan to ask more.
        </p>
      )}

      {/* 1-line Input */}
      <form onSubmit={(event) => void handleSubmit(event)} noValidate className="flex gap-2">
        <label htmlFor="ask-question-input" className="sr-only">
          Ask a question about this photo
        </label>
        <input
          id="ask-question-input"
          type="text"
          value={question}
          onChange={(event) => {
            setQuestion(event.target.value);
            if (askError) {
              setAskError(null);
            }
          }}
          disabled={isAsking || limitReached || photoUnavailable}
          maxLength={MAX_ASK_QUESTION_LENGTH}
          placeholder={
            limitReached ? "Limit reached for this scan" : "Ask about the highlighted part..."
          }
          className="min-h-10 min-w-0 flex-1 rounded-xl border border-white/[0.1] bg-[#0e0e10] px-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-white/30 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={isAsking || limitReached || photoUnavailable}
          aria-label="Send"
          className="lens-tactile inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-xs font-medium text-zinc-950 hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isAsking ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Send strokeWidth={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>Send</span>
        </button>
      </form>
    </div>
  );
}
