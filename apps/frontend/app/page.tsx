"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { JobStatus } from "@/lib/types";
import { listJobs, deleteJob } from "@/lib/api";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/base/buttons/button";
import SlideshowCard from "@/components/slideshow-card";
import { Plus } from "@untitledui/icons/Plus";

type FilterTab = "all" | "in_progress" | "completed" | "failed";

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "in_progress", label: "In Progress" },
  { key: "completed", label: "Completed" },
  { key: "failed", label: "Failed" },
];

function filterJobs(jobs: JobStatus[], tab: FilterTab): JobStatus[] {
  switch (tab) {
    case "in_progress":
      return jobs.filter((j) => j.status === "running" || j.status === "pending" || j.status === "awaiting_review");
    case "completed":
      return jobs.filter((j) => j.status === "completed");
    case "failed":
      return jobs.filter((j) => j.status === "failed");
    default:
      return jobs;
  }
}

function SkeletonCard() {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden animate-pulse">
      <div className="aspect-video bg-zinc-800" />
      <div className="p-4 space-y-2">
        <div className="h-4 bg-zinc-800 rounded w-3/4" />
        <div className="h-3 bg-zinc-800 rounded w-1/2" />
      </div>
    </div>
  );
}

function EmptyState({ filtered, onCreateClick }: { filtered: boolean; onCreateClick: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 px-6">
      <div className="w-20 h-20 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-6">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-zinc-600">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <polyline points="21 15 16 10 5 21" />
        </svg>
      </div>
      {filtered ? (
        <>
          <h3 className="text-lg font-semibold text-zinc-100 mb-1">No matching slideshows</h3>
          <p className="text-sm text-zinc-500 mb-6">Try a different filter to find what you are looking for.</p>
        </>
      ) : (
        <>
          <h3 className="text-lg font-semibold text-zinc-100 mb-1">No slideshows yet</h3>
          <p className="text-sm text-zinc-500 mb-6">Create your first slideshow to get started.</p>
          <Button color="primary" size="md" iconLeading={Plus} onClick={onCreateClick}>
            Create your first slideshow
          </Button>
        </>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const [jobs, setJobs] = useState<JobStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    listJobs()
      .then((data) => {
        // Sort newest first
        data.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        setJobs(data);
      })
      .catch(() => setJobs([]))
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = useCallback(async (jobId: string) => {
    if (deletingId) return;
    setDeletingId(jobId);
    try {
      await deleteJob(jobId);
      setJobs((prev) => prev.filter((j) => j.job_id !== jobId));
    } catch {
      // silently fail
    } finally {
      setDeletingId(null);
    }
  }, [deletingId]);

  const handleCardClick = useCallback(
    (job: JobStatus) => {
      router.push(`/create?job=${job.job_id}`);
    },
    [router],
  );

  const handleNewSlideshow = useCallback(() => {
    router.push("/create");
  }, [router]);

  const filtered = filterJobs(jobs, activeTab);

  return (
    <div className="min-h-screen flex flex-col">
      <PageHeader
        title="My Slideshows"
        description="All your generated slideshows"
        action={
          <Button color="primary" size="md" iconLeading={Plus} onClick={handleNewSlideshow}>
            New Slideshow
          </Button>
        }
      />

      <div className="flex-1 px-6 py-6">
        <div className="max-w-6xl mx-auto">
          {/* Filter tabs */}
          <div className="flex items-center gap-1 mb-6 border-b border-zinc-800">
            {FILTER_TABS.map((tab) => {
              const count = filterJobs(jobs, tab.key).length;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-4 py-2.5 text-sm font-medium transition-colors relative ${
                    isActive
                      ? "text-zinc-100"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  {tab.label}
                  {!loading && (
                    <span className={`ml-1.5 text-xs ${isActive ? "text-zinc-400" : "text-zinc-600"}`}>
                      {count}
                    </span>
                  )}
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-zinc-100 rounded-full" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Loading skeleton */}
          {loading && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          )}

          {/* Empty state */}
          {!loading && filtered.length === 0 && (
            <EmptyState filtered={activeTab !== "all" && jobs.length > 0} onCreateClick={handleNewSlideshow} />
          )}

          {/* Job grid */}
          {!loading && filtered.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((job) => (
                <SlideshowCard
                  key={job.job_id}
                  job={job}
                  onClick={() => handleCardClick(job)}
                  onDelete={() => handleDelete(job.job_id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
