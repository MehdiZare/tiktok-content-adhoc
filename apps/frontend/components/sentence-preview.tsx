"use client";

import { useState } from "react";

interface Props {
  sentences: string[];
  editable?: boolean;
  onSave?: (sentences: string[]) => void;
}

export default function SentencePreview({ sentences, editable, onSave }: Props) {
  const [edited, setEdited] = useState<string[]>(sentences);
  const [dirty, setDirty] = useState(false);

  // Sync when new sentences come from parent
  if (!dirty && JSON.stringify(sentences) !== JSON.stringify(edited)) {
    setEdited(sentences);
  }

  function handleChange(index: number, value: string) {
    const next = [...edited];
    next[index] = value;
    setEdited(next);
    setDirty(true);
  }

  function handleSave() {
    onSave?.(edited);
    setDirty(false);
  }

  function handleReset() {
    setEdited(sentences);
    setDirty(false);
  }

  if (!sentences.length) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">
          Sentences
        </h3>
        {editable && dirty && (
          <div className="flex gap-2">
            <button
              onClick={handleReset}
              className="px-3 py-1 text-xs font-medium text-zinc-400 hover:text-zinc-200 bg-zinc-800 rounded transition"
            >
              Reset
            </button>
            <button
              onClick={handleSave}
              className="px-3 py-1 text-xs font-medium text-black bg-amber-500 hover:bg-amber-400 rounded transition"
            >
              Save Changes
            </button>
          </div>
        )}
      </div>
      <ol className="space-y-2">
        {edited.map((s, i) => (
          <li key={i}>
            {editable ? (
              <textarea
                value={s}
                onChange={(e) => handleChange(i, e.target.value)}
                rows={2}
                className="w-full text-sm text-zinc-100 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 resize-none"
              />
            ) : (
              <div className="text-sm text-zinc-300 bg-zinc-800/50 rounded px-3 py-2">
                {s}
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
