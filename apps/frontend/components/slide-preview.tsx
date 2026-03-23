"use client";

import { useState } from "react";

interface Props {
  jobId: string;
  count: number;
  editable?: boolean;
  onRecompose?: (index: number) => void;
}

export default function SlidePreview({ jobId, count, editable, onRecompose }: Props) {
  const [recomposing, setRecomposing] = useState<Set<number>>(new Set());
  const [slideVersions, setSlideVersions] = useState<Record<number, number>>({});

  if (!count) return null;

  async function handleRecompose(index: number) {
    setRecomposing((prev) => new Set(prev).add(index));
    try {
      await onRecompose?.(index);
      setSlideVersions((prev) => ({ ...prev, [index]: (prev[index] || 0) + 1 }));
    } finally {
      setRecomposing((prev) => {
        const next = new Set(prev);
        next.delete(index);
        return next;
      });
    }
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">
        Slides
      </h3>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="relative group shrink-0">
            {recomposing.has(i) ? (
              <div className="rounded-lg h-64 aspect-[9/16] bg-zinc-800 flex items-center justify-center">
                <div className="animate-spin w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full" />
              </div>
            ) : (
              <img
                src={`/api/jobs/${jobId}/slides/${i}?v=${slideVersions[i] || 0}`}
                alt={`Composed slide ${i + 1}`}
                className="rounded-lg h-64 aspect-[9/16] object-cover bg-zinc-800"
              />
            )}
            {editable && !recomposing.has(i) && (
              <button
                onClick={() => handleRecompose(i)}
                className="absolute bottom-2 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition bg-black/70 hover:bg-black text-white text-xs px-3 py-1 rounded"
              >
                Recompose
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
