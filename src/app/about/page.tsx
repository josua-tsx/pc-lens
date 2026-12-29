import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { PcLensLogo } from "@/components/pc-lens-logo";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = {
  title: "About — PC Lens",
  description: "How PC Lens combines visual AI perception with safe, deterministic PC triage.",
};

const PRINCIPLES = [
  {
    title: "AI sees. Deterministic playbooks advise.",
    body: "Gemini 2.5 Flash handles messy 1-line symptom descriptions and drops tappable 2D pins on your photo. Every troubleshooting step comes from a hand-written, reversible playbook — so the app never invents risky advice.",
  },
  {
    title: "Safety gated before you touch inside.",
    body: "Every internal check stays locked behind a clear power-off confirmation (PSU switch flipped to O and front power button pressed once) and automatically relocks between steps.",
  },
  {
    title: "Zero login, local-first privacy.",
    body: "No account required. Your session stays in sessionStorage and your captured photo stays in your browser's IndexedDB.",
  },
];

const COVERED_ISSUES = [
  "Fans spin, screen is black (back-panel cable & GPU checks)",
  "Glowing motherboard debug LEDs (CPU, DRAM, VGA, BOOT) & 2-digit POST / Q-Codes",
  "Won't turn on at all & front-panel power header (F_PANEL / PWR_SW) checks",
  "Startup beep patterns (AMI, Award, and Phoenix decoder)",
  "Loud fans, overheating, cooler header & airflow checks",
  "Missing SSD / drive (M.2 and SATA seating & cable checks)",
];

export default function AboutPage() {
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
            href="/contact"
            className="text-xs font-medium text-[#8f94a0] transition-colors hover:text-[#f3f4f6]"
          >
            Contact
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <div className="lens-chrome-rule mb-8" aria-hidden="true" />

      <div className="lens-stagger flex-1 space-y-10">
        <div className="space-y-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8f94a0] transition-colors hover:text-[#f3f4f6]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to triage</span>
          </Link>
          <h1 className="text-[32px] leading-[1.1] font-semibold tracking-[-0.032em] text-[#f3f4f6] sm:text-[40px]">
            Calm, visual PC triage — built for real desks.
          </h1>
          <p className="max-w-2xl text-[15px] leading-relaxed text-[#aeb2bc]">
            When your PC turns on to a black screen or a tiny glowing motherboard light, the last
            thing you want is a wall of forum jargon. PC Lens turns your phone camera into a calm,
            step-by-step hardware guide — one photo and one safe, reversible check at a time.
          </p>
        </div>

        <section className="space-y-3" aria-labelledby="principles-heading">
          <h2 id="principles-heading" className="text-xs font-medium text-[#8f94a0]">
            How it&apos;s built
          </h2>
          <div className="lens-stagger divide-y divide-white/[0.09] border-y border-white/[0.09]">
            {PRINCIPLES.map((item) => (
              <div key={item.title} className="space-y-1 py-4">
                <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-[#f3f4f6]">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#aeb2bc]">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3" aria-labelledby="covered-heading">
          <h2 id="covered-heading" className="text-xs font-medium text-[#8f94a0]">
            What PC Lens covers
          </h2>
          <ul className="space-y-2 text-sm text-[#aeb2bc]">
            {COVERED_ISSUES.map((issue) => (
              <li key={issue} className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#8f94a0]"
                  aria-hidden="true"
                />
                <span>{issue}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            href="/"
            className="lens-btn-chrome lens-tactile inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold"
          >
            <span>Start a triage</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/contact"
            className="lens-btn-titanium lens-tactile inline-flex min-h-11 items-center rounded-xl px-5 text-sm font-medium"
          >
            Get in touch
          </Link>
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
          <Link href="/contact" className="transition-colors hover:text-[#f3f4f6]">
            Contact
          </Link>
        </div>
      </footer>
    </main>
  );
}
