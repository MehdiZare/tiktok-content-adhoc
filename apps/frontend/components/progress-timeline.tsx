"use client";

import { PIPELINE_STEPS } from "@/lib/types";

interface Props {
  currentStep: string | null;
  stepsCompleted: string[];
  error: string | null;
}

export default function ProgressTimeline({ currentStep, stepsCompleted, error }: Props) {
  return (
    <div className="space-y-1">
      {PIPELINE_STEPS.map(({ key, label }) => {
        const isCompleted = stepsCompleted.includes(key);
        const isActive = currentStep === key;
        const isFailed = error && isActive;

        let icon = "bg-zinc-700";
        let textColor = "text-zinc-500";

        if (isFailed) {
          icon = "bg-red-500";
          textColor = "text-red-400";
        } else if (isCompleted) {
          icon = "bg-emerald-500";
          textColor = "text-zinc-200";
        } else if (isActive) {
          icon = "bg-amber-500 animate-pulse";
          textColor = "text-amber-400";
        }

        return (
          <div key={key} className="flex items-center gap-3 py-1">
            <div className={`w-2.5 h-2.5 rounded-full ${icon} shrink-0`} />
            <span className={`text-sm font-medium ${textColor}`}>{label}</span>
          </div>
        );
      })}
      {error && (
        <div className="mt-3 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
          {error}
        </div>
      )}
    </div>
  );
}
