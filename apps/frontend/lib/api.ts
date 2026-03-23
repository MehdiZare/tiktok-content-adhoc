import { JobCreateRequest, JobStatus } from "./types";

export async function createJob(config: JobCreateRequest): Promise<string> {
  const res = await fetch("/api/jobs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(config),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Failed to create job");
  }
  const data = await res.json();
  return data.job_id;
}

export async function getJobStatus(jobId: string): Promise<JobStatus> {
  const res = await fetch(`/api/jobs/${jobId}`);
  if (!res.ok) throw new Error("Failed to fetch job status");
  return res.json();
}

export async function uploadMusic(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch("/api/upload/music", {
    method: "POST",
    body: formData,
  });
  if (!res.ok) throw new Error("Failed to upload music");
  const data = await res.json();
  return data.filename;
}

export interface SSEHandlers {
  onStepStarted?: (step: string, progress: number) => void;
  onStepCompleted?: (step: string, progress: number, data?: Record<string, unknown>) => void;
  onImageFetched?: (index: number) => void;
  onSlideComposed?: (index: number) => void;
  onJobCompleted?: () => void;
  onJobFailed?: (error: string) => void;
}

export function streamJobEvents(jobId: string, handlers: SSEHandlers): EventSource {
  const source = new EventSource(`/api/jobs/${jobId}/events`);

  source.addEventListener("step_started", (e) => {
    const data = JSON.parse((e as MessageEvent).data);
    handlers.onStepStarted?.(data.step, data.progress);
  });

  source.addEventListener("step_completed", (e) => {
    const data = JSON.parse((e as MessageEvent).data);
    handlers.onStepCompleted?.(data.step, data.progress, data);
  });

  source.addEventListener("image_fetched", (e) => {
    const data = JSON.parse((e as MessageEvent).data);
    handlers.onImageFetched?.(data.index);
  });

  source.addEventListener("slide_composed", (e) => {
    const data = JSON.parse((e as MessageEvent).data);
    handlers.onSlideComposed?.(data.index);
  });

  source.addEventListener("job_completed", () => {
    handlers.onJobCompleted?.();
    source.close();
  });

  source.addEventListener("job_failed", (e) => {
    const data = JSON.parse((e as MessageEvent).data);
    handlers.onJobFailed?.(data.error);
    source.close();
  });

  source.onerror = () => {
    source.close();
  };

  return source;
}
