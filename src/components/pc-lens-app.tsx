"use client";

import { useEffect } from "react";
import { BeepDecoder } from "@/components/beep-decoder";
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
    <main className="relative flex min-h-dvh w-full flex-col overflow-x-clip bg-transparent">
      <div key={phase} className="lens-screen-enter flex flex-1 flex-col">
        {phase === "symptom_picker" && <SymptomPicker />}
        {phase === "no_power_inline" && <NoPowerInline />}
        {phase === "beep_decoder" && <BeepDecoder />}
        {phase === "unsupported" && <UnsupportedNotice />}
        {phase === "camera" && <CameraViewfinder />}
        {phase === "scan_stage" && <ScanStage />}
        {phase === "resolved" && <ResolvedView />}
        {phase === "handoff" && <HandoffCard />}
      </div>
    </main>
  );
}
