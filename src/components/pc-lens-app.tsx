"use client";

import { NoPowerInline } from "@/components/no-power-inline";
import { HandoffPlaceholder, ResolvedPlaceholder } from "@/components/phase-placeholders";
import { PhotoUploadFallback } from "@/components/photo-upload-fallback";
import { ScanStage } from "@/components/scan-stage";
import { SymptomPicker } from "@/components/symptom-picker";
import { UnsupportedNotice } from "@/components/unsupported-notice";
import { useTriageStore } from "@/store/triage-store";

export function PcLensApp() {
  const phase = useTriageStore((state) => state.phase);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-zinc-950 sm:border-x sm:border-zinc-900">
      {phase === "symptom_picker" && <SymptomPicker />}
      {phase === "no_power_inline" && <NoPowerInline />}
      {phase === "unsupported" && <UnsupportedNotice />}
      {phase === "camera" && <PhotoUploadFallback />}
      {phase === "scan_stage" && <ScanStage />}
      {phase === "resolved" && <ResolvedPlaceholder />}
      {phase === "handoff" && <HandoffPlaceholder />}
    </main>
  );
}
