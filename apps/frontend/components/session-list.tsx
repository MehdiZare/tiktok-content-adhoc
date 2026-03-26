"use client";

import { useEffect, useState } from "react";
import { JobStatus } from "@/lib/types";
import { listJobs, deleteJob } from "@/lib/api";

interface Props {
  onLoad: (job: JobStatus) => void;
  onDelete?: (jobId: string) => void;
  currentJobId: string | null;
}

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  completed: { label: "Done", color: "text-green-400" },
  awaiting_review: { label: "In Review", color: "text-amber-400" },
  running: { label: "Running", color: "text-blue-400" },
  failed: { label: "Failed", color: "text-red-400" },
  pending: { label: "Pending", color: "text-zinc-400" },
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

function summarize(job: JobStatus): string {
  if (job.sentences?.length) {
    const first = job.sentences[0];
    const body = first.replace(/^(Fact|Tip|Rule|Step|Key|Point|Myth)\s*\d*\s*[:\-]\s*/i, "");
    return body.length > 50 ? body.slice(0, 50) + "..." : body;
  }
  return "No sentences";
}

export default function SessionList({ onLoad, onDelete, currentJobId }: Props) {
  const [jobs, setJobs] = useState<JobStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    listJobs()
      .then(setJobs)
      .catch(() => setJobs([]))
      .finally(() => setLoading(false));
  }, [currentJobId]);

  async function handleDelete(e: React.MouseEvent, jobId: string) {
    e.stopPropagation();
    if (deleting) return;
    setDeleting(jobId);
    try {
      await deleteJob(jobId);
      setJobs((prev) => prev.filter((j) => j.job_id !== jobId));
      onDelete?.(jobId);
    } catch {
      // silently fail
    } finally {
      setDeleting(null);
    }
  }

  if (loading) {
    return (
      <div className="text-xs text-zinc-600 py-2">Loading sessions...</div>
    );
  }

  if (jobs.length === 0) return null;

  return (
    <div className="space-y-2">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center justify-between w-full text-sm font-semibold text-zinc-400 uppercase tracking-wider hover:text-zinc-200 transition"
      >
        <span>Previous Sessions ({jobs.length})</span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`transition-transform ${expanded ? "rotate-180" : ""}`}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {expanded && (
        <ul className="space-y-1.5 max-h-64 overflow-y-auto">
          {jobs.map((job) => {
            const status = STATUS_LABELS[job.status] || STATUS_LABELS.pending;
            const isCurrent = job.job_id === currentJobId;
            const isDeleting = deleting === job.job_id;

            return (
              <li key={job.job_id} className="group relative">
                <button
                  onClick={() => !isCurrent && !isDeleting && onLoad(job)}
                  disabled={isCurrent || isDeleting}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition text-sm ${
                    isDeleting
                      ? "opacity-50"
                      : isCurrent
                        ? "bg-amber-500/10 border border-amber-500/30 cursor-default"
                        : "bg-zinc-800/50 hover:bg-zinc-800 border border-transparent"
                  }`}
                >
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-zinc-300 font-medium truncate mr-2">
                      {summarize(job)}
                    </span>
                    <span className={`text-xs shrink-0 ${status.color}`}>
                      {status.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-zinc-600">
                    <span>{formatDate(job.created_at)}</span>
                    <span>·</span>
                    <span>{job.sentences?.length || 0} slides</span>
                    {job.video_url && (
                      <>
                        <span>·</span>
                        <span className="text-green-600">video ready</span>
                      </>
                    )}
                  </div>
                </button>
                {!isCurrent && (
                  <button
                    onClick={(e) => handleDelete(e, job.job_id)}
                    disabled={isDeleting}
                    title="Delete session"
                    className="absolute top-2 right-2 p-1 opacity-0 group-hover:opacity-100 text-zinc-600 hover:text-red-400 transition"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    </svg>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
