"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

interface CopyEmailButtonProps {
  email: string;
}

export function CopyEmailButton({ email }: CopyEmailButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: leave mailto link available
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className="lens-btn-titanium lens-tactile inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-medium"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-[var(--status-ok)]" aria-hidden="true" />
          <span>Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Copy email</span>
        </>
      )}
    </button>
  );
}
