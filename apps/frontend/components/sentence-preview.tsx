"use client";

interface Props {
  sentences: string[];
}

export default function SentencePreview({ sentences }: Props) {
  if (!sentences.length) return null;

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">
        Sentences
      </h3>
      <ol className="space-y-1.5">
        {sentences.map((s, i) => (
          <li key={i} className="text-sm text-zinc-300 bg-zinc-800/50 rounded px-3 py-2">
            {s}
          </li>
        ))}
      </ol>
    </div>
  );
}
