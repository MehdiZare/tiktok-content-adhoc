"use client";

import { useCallback, useRef, useState } from "react";
import { JobCreateRequest } from "@/lib/types";
import { createJob, streamJobEvents } from "@/lib/api";
import JobForm from "@/components/job-form";
import ProgressTimeline from "@/components/progress-timeline";
import SentencePreview from "@/components/sentence-preview";
import ImageGallery from "@/components/image-gallery";
import SlidePreview from "@/components/slide-preview";
import VideoPlayer from "@/components/video-player";

export default function Home() {
  const [jobId, setJobId] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [currentStep, setCurrentStep] = useState<string | null>(null);
  const [stepsCompleted, setStepsCompleted] = useState<string[]>([]);
  const [sentences, setSentences] = useState<string[]>([]);
  const [imageCount, setImageCount] = useState(0);
  const [slideCount, setSlideCount] = useState(0);
  const [videoReady, setVideoReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const eventSourceRef = useRef<EventSource | null>(null);

  const handleSubmit = useCallback(async (config: JobCreateRequest) => {
    // Reset state
    setRunning(true);
    setCurrentStep(null);
    setStepsCompleted([]);
    setSentences([]);
    setImageCount(0);
    setSlideCount(0);
    setVideoReady(false);
    setError(null);
    setProgress(0);

    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    try {
      const id = await createJob(config);
      setJobId(id);

      eventSourceRef.current = streamJobEvents(id, {
        onStepStarted(step, prog) {
          setCurrentStep(step);
          setProgress(prog);
        },
        onStepCompleted(step, prog, data) {
          setStepsCompleted((prev) => [...prev, step]);
          setProgress(prog);
          if (data?.sentences) {
            setSentences(data.sentences as string[]);
          }
        },
        onImageFetched(index) {
          setImageCount(index + 1);
        },
        onSlideComposed(index) {
          setSlideCount(index + 1);
        },
        onJobCompleted() {
          setVideoReady(true);
          setRunning(false);
          setProgress(1);
        },
        onJobFailed(err) {
          setError(err);
          setRunning(false);
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start job");
      setRunning(false);
    }
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-zinc-100">
          TikTok Content Playground
        </h1>
        <p className="text-zinc-500 text-sm mt-1">
          Generate slideshow videos with AI-powered content and images
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-8">
        {/* Left: Config */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
          <JobForm onSubmit={handleSubmit} disabled={running} />
        </div>

        {/* Right: Results */}
        <div className="space-y-6">
          {/* Progress bar */}
          {(running || stepsCompleted.length > 0) && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-zinc-400">Progress</span>
                <span className="text-sm text-zinc-500">
                  {Math.round(progress * 100)}%
                </span>
              </div>
              <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-500 rounded-full transition-all duration-500"
                  style={{ width: `${progress * 100}%` }}
                />
              </div>
            </div>
          )}

          {/* Timeline */}
          {(running || stepsCompleted.length > 0) && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
              <ProgressTimeline
                currentStep={currentStep}
                stepsCompleted={stepsCompleted}
                error={error}
              />
            </div>
          )}

          {/* Sentences */}
          {sentences.length > 0 && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
              <SentencePreview sentences={sentences} />
            </div>
          )}

          {/* Images */}
          {imageCount > 0 && jobId && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
              <ImageGallery jobId={jobId} count={imageCount} />
            </div>
          )}

          {/* Slides */}
          {slideCount > 0 && jobId && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
              <SlidePreview jobId={jobId} count={slideCount} />
            </div>
          )}

          {/* Video */}
          {videoReady && jobId && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
              <VideoPlayer jobId={jobId} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
