"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Loader2, Send, X } from "lucide-react";
import { runAskQuestion } from "@/lib/ask-client";
import { getAskSuggestions } from "@/lib/ask-suggestions";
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
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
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
      (askHistory.length > 0 || (isAsking && pendingQuestion !== null)) &&
      typeof threadEndRef.current?.scrollIntoView === "function"
    ) {
      threadEndRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [isAskOpen, askHistory.length, isAsking, pendingQuestion]);

  if (!isAskOpen) {
    return null;
  }

  function handleClose() {
    abortControllerRef.current?.abort();
    setPendingQuestion(null);
    setAsking(false);
    setAskOpen(false);
  }

  async function submitQuestion(rawText: string) {
    if (isAsking || limitReached || photoUnavailable || !activePhotoDataUrl) {
      return;
    }

    const trimmed = rawText.trim();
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

    setPendingQuestion(trimmed);
    setQuestion("");
    setAskError(null);
    setAsking(true);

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
      setPendingQuestion(null);
      addAskTurn({
        question: trimmed,
        answer: result.data.answer,
      });
      setAsking(false);
    } else if (!result.aborted) {
      setPendingQuestion(null);
      setQuestion(trimmed);
      setAskError(result.error);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitQuestion(question);
  }

  const suggestions = getAskSuggestions(pinContext, activeStepTitle);

  const contextParts = [
    pinContext ? pinContext.label : null,
    activeStepTitle ?? null,
    safetyConfirmed ? "Power-off confirmed" : "Safety lock active",
  ].filter(Boolean);

  return (
    <div
      data-testid="ask-drawer"
      role="dialog"
      aria-label="Ask about this photo"
      className="lens-drawer-enter lens-card mt-3 mb-4 space-y-3 rounded-2xl p-4"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex items-baseline gap-2">
            <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-[#f3f4f6]">
              Ask about this photo
            </h3>
            <span className="text-xs text-[#8f94a0] tabular-nums">
              {askHistory.length} / {MAX_ASK_TURNS}
            </span>
          </div>
          <p className="border-b border-white/[0.08] pb-2.5 text-xs text-[#8f94a0]">
            {contextParts.join(" · ")}
          </p>
        </div>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close Ask drawer"
          className="lens-tactile inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.12] bg-[#0a0b0e] text-[#aeb2bc] hover:border-white/25 hover:text-[#f3f4f6]"
        >
          <X strokeWidth={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Thread */}
      {(askHistory.length > 0 || (isAsking && pendingQuestion !== null)) && (
        <div className="max-h-52 space-y-2.5 overflow-y-auto pr-1">
          {askHistory.map((turn, index) => (
            <div
              key={`${index}-${turn.question}`}
              className="space-y-1.5 text-[13px] leading-relaxed"
            >
              <div className="lens-chat-msg-user ml-6 rounded-[14px] rounded-br-[4px] border border-white/10 bg-white/[0.08] px-3 py-2 text-[#f3f4f6]">
                <span className="sr-only">You asked: </span>
                {turn.question}
              </div>
              <div className="lens-chat-msg-ai mr-2 rounded-[14px] rounded-bl-[4px] border border-white/[0.09] bg-[#0a0b0e] px-3 py-2.5 text-[#aeb2bc]">
                <span className="sr-only">PC Lens answered: </span>
                {turn.answer}
              </div>
            </div>
          ))}

          {isAsking && pendingQuestion !== null && (
            <div className="space-y-1.5 text-[13px] leading-relaxed">
              <div
                data-testid="ask-pending-user"
                className="lens-chat-msg-user ml-6 rounded-[14px] rounded-br-[4px] border border-white/10 bg-white/[0.08] px-3 py-2 text-[#f3f4f6]"
              >
                <span className="sr-only">Sending question: </span>
                {pendingQuestion}
              </div>
              <div
                data-testid="ask-loading"
                role="status"
                aria-live="polite"
                className="lens-chat-msg-ai mr-2 inline-flex items-center gap-2.5 rounded-[14px] rounded-bl-[4px] border border-white/[0.09] bg-[#0a0b0e] px-3.5 py-2.5 text-[12.5px] text-[#aeb2bc]"
              >
                <span className="inline-flex items-center gap-1" aria-hidden="true">
                  <span className="lens-typing-dot" />
                  <span className="lens-typing-dot" />
                  <span className="lens-typing-dot" />
                </span>
                <span className="lens-shimmer-text font-medium">
                  {pinContext ? `Inspecting ${pinContext.label}...` : "Inspecting photo..."}
                </span>
              </div>
            </div>
          )}

          <div ref={threadEndRef} />
        </div>
      )}

      {/* Error */}
      {askError && (
        <div
          role="alert"
          className="rounded-xl border border-red-400/20 bg-red-950/25 px-3 py-2 text-xs text-red-100"
        >
          {askError}
        </div>
      )}

      {/* Limit notice */}
      {limitReached && (
        <p className="rounded-xl border border-white/[0.08] bg-[#0a0b0e] px-3 py-2 text-xs text-[#aeb2bc]">
          5-question limit reached for this scan. Retake or start a new scan to ask more.
        </p>
      )}

      {/* 1-tap contextual suggestions before first question */}
      {askHistory.length === 0 && !isAsking && !limitReached && !photoUnavailable && (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              data-testid="ask-suggestion"
              onClick={() => void submitQuestion(suggestion)}
              className="lens-tactile rounded-[10px] border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-left text-xs text-[#aeb2bc] hover:border-white/20 hover:bg-white/[0.09] hover:text-[#f3f4f6]"
            >
              {suggestion}
            </button>
          ))}
        </div>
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
          className="min-h-10 min-w-0 flex-1 rounded-[11px] border border-white/[0.14] bg-[#0a0b0e] px-3 text-[13px] text-[#f3f4f6] placeholder:text-[#8f94a0] focus:border-white/30 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={isAsking || limitReached || photoUnavailable}
          aria-label="Send"
          className="lens-btn-chrome lens-tactile inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-[11px] px-3.5 text-[13px] font-semibold disabled:cursor-not-allowed disabled:opacity-40"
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
