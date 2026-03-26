"use client";

type View = "setup" | "generating" | "sentences" | "images" | "slides" | "done";

interface Props {
  currentView: View;
  onNavigate?: (view: View) => void;
}

const STEPS: { view: View; label: string; icon: string }[] = [
  { view: "sentences", label: "Content", icon: "1" },
  { view: "images", label: "Images", icon: "2" },
  { view: "slides", label: "Style", icon: "3" },
  { view: "done", label: "Video", icon: "4" },
];

const VIEW_ORDER: View[] = ["setup", "generating", "sentences", "images", "slides", "done"];

export default function StepBar({ currentView, onNavigate }: Props) {
  if (currentView === "setup") return null;

  const currentIndex = VIEW_ORDER.indexOf(currentView);

  return (
    <div className="flex items-center justify-center gap-2 py-4">
      {STEPS.map((step, i) => {
        const stepIndex = VIEW_ORDER.indexOf(step.view);
        const isCompleted = currentIndex > stepIndex;
        const isActive = currentView === step.view || (currentView === "generating" && i === 0);
        const isClickable = isCompleted && onNavigate;

        return (
          <div key={step.view} className="flex items-center">
            {i > 0 && (
              <div
                className={`w-8 h-0.5 mx-1 ${
                  isCompleted ? "bg-amber-500" : "bg-zinc-700"
                }`}
              />
            )}
            <button
              onClick={() => isClickable && onNavigate(step.view)}
              disabled={!isClickable}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition ${
                isActive
                  ? "bg-amber-500 text-black"
                  : isCompleted
                    ? "bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 cursor-pointer"
                    : "bg-zinc-800 text-zinc-500 cursor-default"
              }`}
            >
              {isCompleted ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : (
                <span className="text-xs">{step.icon}</span>
              )}
              <span>{step.label}</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
