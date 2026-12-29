import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";
import { CopyEmailButton } from "@/components/copy-email-button";
import { PcLensLogo } from "@/components/pc-lens-logo";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = {
  title: "Contact — PC Lens",
  description: "Questions, feedback, bug reports, or sample PC photo contributions.",
};

const CONTACT_EMAIL = "jhonjosuagonzalesgono@gmail.com";

export default function ContactPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 pt-5 pb-12 sm:px-8">
      <header className="flex items-center justify-between gap-3 pb-4">
        <Link
          href="/"
          className="flex items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
        >
          <PcLensLogo size={32} className="shrink-0" />
          <span className="text-[15.5px] font-semibold tracking-[-0.025em] text-[#f3f4f6]">
            PC Lens
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <Link
            href="/about"
            className="text-xs font-medium text-[#8f94a0] transition-colors hover:text-[#f3f4f6]"
          >
            About
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <div className="lens-chrome-rule mb-8" aria-hidden="true" />

      <div className="lens-stagger flex-1 space-y-8">
        <div className="space-y-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8f94a0] transition-colors hover:text-[#f3f4f6]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to triage</span>
          </Link>
          <h1 className="text-[32px] leading-[1.1] font-semibold tracking-[-0.032em] text-[#f3f4f6] sm:text-[40px]">
            Contact
          </h1>
          <p className="max-w-xl text-[15px] leading-relaxed text-[#aeb2bc]">
            Spotted a bug, want a motherboard issue added, or have feedback from testing PC Lens on
            your own build? Reach out directly anytime.
          </p>
        </div>

        <div className="lens-card space-y-4 rounded-2xl p-5 sm:p-6">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#8f94a0]">Email</p>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="block text-[17px] font-semibold tracking-[-0.015em] break-all text-[#f3f4f6] underline-offset-4 hover:underline sm:text-[19px]"
            >
              {CONTACT_EMAIL}
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={`mailto:${CONTACT_EMAIL}?subject=PC%20Lens%20Feedback`}
              className="lens-btn-chrome lens-tactile inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Send email</span>
            </a>
            <CopyEmailButton email={CONTACT_EMAIL} />
          </div>
        </div>

        <div className="divide-y divide-white/[0.09] border-y border-white/[0.09] text-sm">
          <div className="flex flex-col justify-between gap-1 py-4 sm:flex-row sm:items-center">
            <span className="font-medium text-[#f3f4f6]">Source code &amp; issues</span>
            <a
              href="https://github.com/josua-tsx/pc-lens"
              target="_blank"
              rel="noreferrer"
              className="text-[#aeb2bc] underline-offset-4 transition-colors hover:text-[#f3f4f6] hover:underline"
            >
              github.com/josua-tsx/pc-lens
            </a>
          </div>
          <div className="flex flex-col justify-between gap-1 py-4 sm:flex-row sm:items-center">
            <span className="font-medium text-[#f3f4f6]">How PC Lens works</span>
            <Link
              href="/about"
              className="text-[#aeb2bc] underline-offset-4 transition-colors hover:text-[#f3f4f6] hover:underline"
            >
              Read about PC Lens
            </Link>
          </div>
        </div>
      </div>

      <footer className="mt-14 flex items-center justify-between border-t border-white/[0.08] pt-5 text-xs text-[#8f94a0]">
        <span className="inline-flex items-center gap-2">
          <PcLensLogo size={18} className="shrink-0" />
          <span>PC Lens</span>
        </span>
        <div className="flex items-center gap-4">
          <Link href="/" className="transition-colors hover:text-[#f3f4f6]">
            Home
          </Link>
          <Link href="/about" className="transition-colors hover:text-[#f3f4f6]">
            About
          </Link>
        </div>
      </footer>
    </main>
  );
}
