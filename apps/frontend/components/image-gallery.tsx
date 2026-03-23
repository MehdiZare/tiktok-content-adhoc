"use client";

import { useState } from "react";

interface Props {
  jobId: string;
  count: number;
  editable?: boolean;
  onRegenerate?: (index: number, source: string, prompt?: string) => void;
}

const SOURCES = [
  { value: "stock", label: "Stock (Unsplash)" },
  { value: "fireworks", label: "Fireworks" },
  { value: "replicate", label: "Replicate" },
];

export default function ImageGallery({ jobId, count, editable, onRegenerate }: Props) {
  const [regenerating, setRegenerating] = useState<Set<number>>(new Set());
  const [showRegen, setShowRegen] = useState<number | null>(null);
  const [regenSource, setRegenSource] = useState("stock");
  const [regenPrompt, setRegenPrompt] = useState("");
  const [imageVersions, setImageVersions] = useState<Record<number, number>>({});

  if (!count) return null;

  async function handleRegenerate(index: number) {
    setRegenerating((prev) => new Set(prev).add(index));
    setShowRegen(null);
    try {
      await onRegenerate?.(index, regenSource, regenPrompt || undefined);
      setImageVersions((prev) => ({ ...prev, [index]: (prev[index] || 0) + 1 }));
    } finally {
      setRegenerating((prev) => {
        const next = new Set(prev);
        next.delete(index);
        return next;
      });
    }
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">
        Images
      </h3>
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="relative group">
            {regenerating.has(i) ? (
              <div className="rounded-lg aspect-[9/16] bg-zinc-800 flex items-center justify-center">
                <div className="animate-spin w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full" />
              </div>
            ) : (
              <img
                src={`/api/jobs/${jobId}/images/${i}?v=${imageVersions[i] || 0}`}
                alt={`Slide ${i + 1}`}
                className="rounded-lg aspect-[9/16] object-cover w-full bg-zinc-800"
              />
            )}
            {editable && !regenerating.has(i) && (
              <button
                onClick={() => setShowRegen(showRegen === i ? null : i)}
                className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 transition bg-black/70 hover:bg-black text-white text-xs px-2 py-1 rounded"
              >
                Swap
              </button>
            )}
            {showRegen === i && (
              <div className="absolute top-10 right-0 z-10 bg-zinc-900 border border-zinc-700 rounded-lg p-3 shadow-xl w-56 space-y-2">
                <select
                  value={regenSource}
                  onChange={(e) => setRegenSource(e.target.value)}
                  className="w-full px-2 py-1.5 bg-zinc-800 border border-zinc-700 rounded text-xs text-zinc-100"
                >
                  {SOURCES.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={regenPrompt}
                  onChange={(e) => setRegenPrompt(e.target.value)}
                  placeholder="Custom prompt (optional)"
                  className="w-full px-2 py-1.5 bg-zinc-800 border border-zinc-700 rounded text-xs text-zinc-100 placeholder-zinc-500"
                />
                <button
                  onClick={() => handleRegenerate(i)}
                  className="w-full py-1.5 bg-amber-500 hover:bg-amber-400 text-black text-xs font-semibold rounded transition"
                >
                  Regenerate
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
