"use client";

interface Props {
  jobId: string;
  count: number;
}

export default function ImageGallery({ jobId, count }: Props) {
  if (!count) return null;

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">
        Images
      </h3>
      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: count }, (_, i) => (
          <img
            key={i}
            src={`/api/jobs/${jobId}/images/${i}`}
            alt={`Slide ${i + 1}`}
            className="rounded-lg aspect-[9/16] object-cover w-full bg-zinc-800"
          />
        ))}
      </div>
    </div>
  );
}
