"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Loader2, Lock, LockOpen, Send, X } from "lucide-react";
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
      className="lens-drawer-enter mt-3 space-y-3 rounded-2xl border border-white/10 bg-zinc-900/90 p-3.5 shadow-2xl backdrop-blur-xl"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="text-xs font-semibold text-zinc-100">Ask about this photo</h3>
            <span className="rounded-full bg-zinc-800 px-2 py-0.5 font-mono text-[10px] font-medium text-zinc-300">
              {askHistory.length} / {MAX_ASK_TURNS}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
            {pinContext && (
              <span className="rounded-md bg-sky-500/15 px-1.5 py-0.5 text-sky-200">
                Pin: {pinContext.label}
              </span>
            )}
            {activeStepTitle && (
              <span className="rounded-md bg-zinc-800 px-1.5 py-0.5 text-zinc-300">
                Step: {activeStepTitle}
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 ${
                safetyConfirmed
                  ? "bg-emerald-500/15 text-emerald-200"
                  : "bg-amber-500/15 text-amber-200"
              }`}
            >
              {safetyConfirmed ? (
                <LockOpen className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Lock className="h-3 w-3" aria-hidden="true" />
              )}
              <span>{safetyConfirmed ? "Power-off confirmed" : "Safety lock active"}</span>
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close Ask drawer"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-800 text-zinc-300 transition hover:border-zinc-500 hover:text-zinc-100"
        >
          <X className="h-4 w-4" aria-hidden="true" />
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
              <div className="rounded-xl bg-zinc-800/90 px-3 py-2 text-zinc-100">
                <span className="sr-only">You asked: </span>
                {turn.question}
              </div>
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/25 px-3 py-2 text-emerald-100">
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
          className="rounded-xl border border-rose-500/30 bg-rose-950/40 px-3 py-2 text-xs text-rose-100"
        >
          {askError}
        </div>
      )}

      {/* Limit notice */}
      {limitReached && (
        <p className="rounded-xl border border-zinc-700 bg-zinc-800/70 px-3 py-2 text-xs text-zinc-300">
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
          className="min-h-10 min-w-0 flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={isAsking || limitReached || photoUnavailable}
          aria-label="Send"
          className="lens-tactile inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-sky-400 px-3 text-xs font-semibold text-zinc-950 hover:bg-sky-300 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isAsking ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>Send</span>
        </button>
      </form>
    </div>
  );
}
