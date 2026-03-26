"use client";

import { JobStatus } from "@/lib/types";

interface Props {
  job: JobStatus;
  onClick: () => void;
  onDelete?: () => void;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  completed: { label: "Done", color: "text-emerald-400", bg: "bg-emerald-400/10" },
  awaiting_review: { label: "In Review", color: "text-amber-400", bg: "bg-amber-400/10" },
  running: { label: "Running", color: "text-blue-400", bg: "bg-blue-400/10" },
  failed: { label: "Failed", color: "text-red-400", bg: "bg-red-400/10" },
  pending: { label: "Pending", color: "text-zinc-400", bg: "bg-zinc-400/10" },
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function getTitle(job: JobStatus): string {
  if (job.sentences?.length) {
    const first = job.sentences[0];
    const body = first.replace(/^(Fact|Tip|Rule|Step|Key|Point|Myth)\s*\d*\s*[:\-]\s*/i, "");
    return body.length > 60 ? body.slice(0, 60) + "..." : body;
  }
  return "Untitled Slideshow";
}

export default function SlideshowCard({ job, onClick, onDelete }: Props) {
  const status = STATUS_CONFIG[job.status] || STATUS_CONFIG.pending;
  const hasImage = job.image_urls && job.image_urls.length > 0;

  return (
    <div
      onClick={onClick}
      className="group relative bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden cursor-pointer hover:border-zinc-600 transition-all hover:shadow-lg hover:shadow-zinc-950/50"
    >
      {/* Thumbnail */}
      <div className="aspect-video bg-zinc-800 relative overflow-hidden">
        {hasImage ? (
          <img
            src={job.image_urls![0]}
            alt=""
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-zinc-600">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
          </div>
        )}

        {/* Status badge */}
        <div className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-xs font-medium ${status.color} ${status.bg}`}>
          {status.label}
        </div>

        {/* Delete button */}
        {onDelete && (
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="absolute top-2 right-2 p-1.5 rounded-lg bg-zinc-900/80 text-zinc-400 hover:text-red-400 opacity-0 group-hover:opacity-100 transition"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
          </button>
        )}
      </div>

      {/* Content */}
      <div className="p-4">
        <h3 className="text-sm font-medium text-zinc-100 truncate mb-1">
          {getTitle(job)}
        </h3>
        <div className="flex items-center gap-2 text-xs text-zinc-500">
          <span>{formatDate(job.created_at)}</span>
          <span>·</span>
          <span>{job.sentences?.length || 0} slides</span>
          {job.video_url && (
            <>
              <span>·</span>
              <span className="text-emerald-500">Video ready</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
