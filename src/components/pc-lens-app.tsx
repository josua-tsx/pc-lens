"use client";

import { useEffect } from "react";
import { CameraViewfinder } from "@/components/camera-viewfinder";
import { HandoffCard } from "@/components/handoff-card";
import { NoPowerInline } from "@/components/no-power-inline";
import { ResolvedView } from "@/components/resolved-view";
import { ScanStage } from "@/components/scan-stage";
import { SymptomPicker } from "@/components/symptom-picker";
import { UnsupportedNotice } from "@/components/unsupported-notice";
import { useTriageStore } from "@/store/triage-store";

export function PcLensApp() {
  const phase = useTriageStore((state) => state.phase);
  const hydrateFromStorage = useTriageStore((state) => state.hydrateFromStorage);

  useEffect(() => {
    void hydrateFromStorage();
  }, [hydrateFromStorage]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-zinc-950 sm:border-x sm:border-zinc-900">
      {phase === "symptom_picker" && <SymptomPicker />}
      {phase === "no_power_inline" && <NoPowerInline />}
      {phase === "unsupported" && <UnsupportedNotice />}
      {phase === "camera" && <CameraViewfinder />}
      {phase === "scan_stage" && <ScanStage />}
      {phase === "resolved" && <ResolvedView />}
      {phase === "handoff" && <HandoffCard />}
    </main>
  );
}
