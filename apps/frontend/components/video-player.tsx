"use client";

interface Props {
  jobId: string;
}

export default function VideoPlayer({ jobId }: Props) {
  const videoUrl = `/api/jobs/${jobId}/video`;

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">
        Video
      </h3>
      <video
        src={videoUrl}
        controls
        className="rounded-lg w-full max-w-xs aspect-[9/16] bg-black mx-auto"
      />
      <a
        href={videoUrl}
        download="slideshow.mp4"
        className="block text-center py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-lg transition"
      >
        Download MP4
      </a>
    </div>
  );
}
