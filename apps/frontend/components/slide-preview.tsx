"use client";

interface Props {
  jobId: string;
  count: number;
}

export default function SlidePreview({ jobId, count }: Props) {
  if (!count) return null;

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">
        Slides
      </h3>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {Array.from({ length: count }, (_, i) => (
          <img
            key={i}
            src={`/api/jobs/${jobId}/slides/${i}`}
            alt={`Composed slide ${i + 1}`}
            className="rounded-lg h-64 aspect-[9/16] object-cover shrink-0 bg-zinc-800"
          />
        ))}
      </div>
    </div>
  );
}
