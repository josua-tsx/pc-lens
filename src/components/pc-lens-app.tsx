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
    <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-x-clip bg-zinc-950/95 sm:my-4 sm:min-h-[calc(100dvh-2rem)] sm:overflow-hidden sm:rounded-[2rem] sm:shadow-[0_28px_90px_rgba(0,0,0,0.8)] sm:ring-1 sm:ring-white/[0.08]">
      <div key={phase} className="lens-screen-enter flex flex-1 flex-col">
        {phase === "symptom_picker" && <SymptomPicker />}
        {phase === "no_power_inline" && <NoPowerInline />}
        {phase === "unsupported" && <UnsupportedNotice />}
        {phase === "camera" && <CameraViewfinder />}
        {phase === "scan_stage" && <ScanStage />}
        {phase === "resolved" && <ResolvedView />}
        {phase === "handoff" && <HandoffCard />}
      </div>
    </main>
  );
}
