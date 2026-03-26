"use client";

import { useState } from "react";

interface Props {
  sentences: string[];
  editable?: boolean;
  autoSave?: boolean;
  onSave?: (sentences: string[]) => void;
}

export default function SentencePreview({ sentences, editable, autoSave, onSave }: Props) {
  const [edited, setEdited] = useState<string[]>(sentences);
  const [dirty, setDirty] = useState(false);

  // Sync when new sentences come from parent
  if (!dirty && JSON.stringify(sentences) !== JSON.stringify(edited)) {
    setEdited(sentences);
  }

  function update(next: string[]) {
    setEdited(next);
    if (autoSave) {
      onSave?.(next);
    } else {
      setDirty(true);
    }
  }

  function handleChange(index: number, value: string) {
    const next = [...edited];
    next[index] = value;
    update(next);
  }

  function handleAdd(afterIndex?: number) {
    const next = [...edited];
    const insertAt = afterIndex !== undefined ? afterIndex + 1 : next.length;
    next.splice(insertAt, 0, "");
    update(next);
  }

  function handleDelete(index: number) {
    if (edited.length <= 1) return;
    const next = edited.filter((_, i) => i !== index);
    update(next);
  }

  function handleSave() {
    const cleaned = edited.filter((s) => s.trim());
    if (cleaned.length === 0) return;
    setEdited(cleaned);
    onSave?.(cleaned);
    setDirty(false);
  }

  function handleReset() {
    setEdited(sentences);
    setDirty(false);
  }

  if (!sentences.length && !editable) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">
          Sentences
          {editable && (
            <span className="ml-2 text-zinc-600 normal-case font-normal">
              {edited.length} slides
            </span>
          )}
        </h3>
        {editable && dirty && !autoSave && (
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
              <div className="flex gap-2 items-start">
                <span className="text-xs text-zinc-600 font-mono mt-2.5 w-5 shrink-0 text-right">
                  {i + 1}
                </span>
                <textarea
                  value={s}
                  onChange={(e) => handleChange(i, e.target.value)}
                  rows={2}
                  placeholder="Enter slide text..."
                  autoFocus={s === ""}
                  className="flex-1 text-sm text-zinc-100 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 resize-none"
                />
                <button
                  onClick={() => handleDelete(i)}
                  disabled={edited.length <= 1}
                  title="Delete slide"
                  className="mt-1.5 p-1.5 text-zinc-600 hover:text-red-400 disabled:opacity-20 disabled:cursor-not-allowed transition"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
                <button
                  onClick={() => handleAdd(i)}
                  title="Add slide below"
                  className="mt-1.5 p-1.5 text-zinc-600 hover:text-amber-400 transition"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </button>
              </div>
            ) : (
              <div className="text-sm text-zinc-300 bg-zinc-800/50 rounded px-3 py-2">
                {s}
              </div>
            )}
          </li>
        ))}
      </ol>
      {editable && (
        <button
          onClick={() => handleAdd()}
          type="button"
          className="w-full py-2 border border-dashed border-zinc-700 hover:border-amber-500/50 rounded-lg text-xs text-zinc-500 hover:text-amber-400 transition"
        >
          + Add slide
        </button>
      )}
    </div>
  );
}
