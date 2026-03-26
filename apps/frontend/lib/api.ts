import { JobCreateRequest, JobStatus, TextStyle } from "./types";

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

export async function listJobs(): Promise<JobStatus[]> {
  const res = await fetch("/api/jobs");
  if (!res.ok) throw new Error("Failed to list jobs");
  return res.json();
}

export async function getJobStatus(jobId: string): Promise<JobStatus> {
  const res = await fetch(`/api/jobs/${jobId}`);
  if (!res.ok) throw new Error("Failed to fetch job status");
  return res.json();
}

export async function deleteJob(jobId: string): Promise<void> {
  const res = await fetch(`/api/jobs/${jobId}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete job");
}

export async function updateSentences(jobId: string, sentences: string[]): Promise<void> {
  const res = await fetch(`/api/jobs/${jobId}/sentences`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sentences }),
  });
  if (!res.ok) throw new Error("Failed to update sentences");
}

export async function continueJob(jobId: string): Promise<void> {
  const res = await fetch(`/api/jobs/${jobId}/continue`, { method: "POST" });
  if (!res.ok) throw new Error("Failed to continue job");
}

export async function regenerateImage(
  jobId: string,
  index: number,
  source?: string,
  prompt?: string,
): Promise<void> {
  const res = await fetch(`/api/jobs/${jobId}/images/${index}/regenerate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ source: source || null, prompt: prompt || null }),
  });
  if (!res.ok) throw new Error("Failed to regenerate image");
}

export async function recomposeSlide(jobId: string, index: number): Promise<void> {
  const res = await fetch(`/api/jobs/${jobId}/slides/${index}/recompose`, {
    method: "PATCH",
  });
  if (!res.ok) throw new Error("Failed to recompose slide");
}

export async function updateStyle(jobId: string, style: TextStyle): Promise<void> {
  const res = await fetch(`/api/jobs/${jobId}/style`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(style),
  });
  if (!res.ok) throw new Error("Failed to update style");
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

export async function getKeyStatus(): Promise<Record<string, { configured: boolean; masked: string }>> {
  const res = await fetch("/api/settings/keys");
  if (!res.ok) throw new Error("Failed to fetch key status");
  return res.json();
}

export interface SSEHandlers {
  onStepStarted?: (step: string, progress: number) => void;
  onStepCompleted?: (step: string, progress: number, data?: Record<string, unknown>) => void;
  onImageFetched?: (index: number) => void;
  onSlideComposed?: (index: number) => void;
  onPhaseComplete?: (phase: string, data?: Record<string, unknown>) => void;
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

  source.addEventListener("phase_complete", (e) => {
    const data = JSON.parse((e as MessageEvent).data);
    handlers.onPhaseComplete?.(data.phase, data);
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
