import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PC Lens",
  description: "Visual hardware triage for no-display and motherboard debug light issues.",
  openGraph: {
    title: "PC Lens",
    description:
      "Point your phone at your PC. Get clean hardware pins and one safe, reversible fix at a time.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "PC Lens",
    description:
      "Point your phone at your PC. Get clean hardware pins and one safe, reversible fix at a time.",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${plusJakartaSans.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
