"use client";

import { useCallback, useRef, useState } from "react";
import { JobCreateRequest, Phase } from "@/lib/types";
import {
  createJob,
  streamJobEvents,
  updateSentences,
  continueJob,
  regenerateImage,
  recomposeSlide,
} from "@/lib/api";
import JobForm from "@/components/job-form";
import ProgressTimeline from "@/components/progress-timeline";
import SentencePreview from "@/components/sentence-preview";
import ImageGallery from "@/components/image-gallery";
import SlidePreview from "@/components/slide-preview";
import VideoPlayer from "@/components/video-player";

export default function Home() {
  const [jobId, setJobId] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [continuing, setContinuing] = useState(false);
  const [currentStep, setCurrentStep] = useState<string | null>(null);
  const [currentPhase, setCurrentPhase] = useState<Phase | null>(null);
  const [stepsCompleted, setStepsCompleted] = useState<string[]>([]);
  const [sentences, setSentences] = useState<string[]>([]);
  const [imageCount, setImageCount] = useState(0);
  const [slideCount, setSlideCount] = useState(0);
  const [videoReady, setVideoReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const eventSourceRef = useRef<EventSource | null>(null);

  const connectSSE = useCallback(
    (id: string) => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }

      eventSourceRef.current = streamJobEvents(id, {
        onStepStarted(step, prog) {
          setCurrentStep(step);
          setProgress(prog);
        },
        onStepCompleted(step, prog, data) {
          setStepsCompleted((prev) =>
            prev.includes(step) ? prev : [...prev, step],
          );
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
        onPhaseComplete(phase) {
          setCurrentPhase(phase as Phase);
          setRunning(false);
          setContinuing(false);
        },
        onJobCompleted() {
          setVideoReady(true);
          setRunning(false);
          setContinuing(false);
          setProgress(1);
        },
        onJobFailed(err) {
          setError(err);
          setRunning(false);
          setContinuing(false);
        },
      });
    },
    [],
  );

  const handleSubmit = useCallback(
    async (config: JobCreateRequest) => {
      setRunning(true);
      setCurrentStep(null);
      setCurrentPhase(null);
      setStepsCompleted([]);
      setSentences([]);
      setImageCount(0);
      setSlideCount(0);
      setVideoReady(false);
      setError(null);
      setProgress(0);

      try {
        const id = await createJob(config);
        setJobId(id);
        connectSSE(id);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to start job");
        setRunning(false);
      }
    },
    [connectSSE],
  );

  const handleSaveSentences = useCallback(
    async (updated: string[]) => {
      if (!jobId) return;
      try {
        await updateSentences(jobId, updated);
        setSentences(updated);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save");
      }
    },
    [jobId],
  );

  const handleContinue = useCallback(async () => {
    if (!jobId) return;
    setContinuing(true);
    setRunning(true);
    try {
      connectSSE(jobId);
      await continueJob(jobId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to continue");
      setRunning(false);
      setContinuing(false);
    }
  }, [jobId, connectSSE]);

  const handleRegenerateImage = useCallback(
    async (index: number, source: string, prompt?: string) => {
      if (!jobId) return;
      await regenerateImage(jobId, index, source, prompt);
    },
    [jobId],
  );

  const handleRecomposeSlide = useCallback(
    async (index: number) => {
      if (!jobId) return;
      await recomposeSlide(jobId, index);
    },
    [jobId],
  );

  // Phase labels for the continue button
  const continueLabels: Record<Phase, string> = {
    sentences: "Continue to Images",
    images: "Continue to Slides",
    slides: "Build Video",
    video: "Done",
  };

  const isAwaitingReview = currentPhase && !running;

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
          <JobForm onSubmit={handleSubmit} disabled={running || !!currentPhase} />
        </div>

        {/* Right: Results */}
        <div className="space-y-6">
          {/* Progress bar */}
          {(running || stepsCompleted.length > 0) && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-zinc-400">
                  Progress
                </span>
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

          {/* Sentences — editable when awaiting review at sentences phase */}
          {sentences.length > 0 && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
              <SentencePreview
                sentences={sentences}
                editable={currentPhase === "sentences"}
                onSave={handleSaveSentences}
              />
            </div>
          )}

          {/* Images — editable when awaiting review at images phase */}
          {imageCount > 0 && jobId && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
              <ImageGallery
                jobId={jobId}
                count={imageCount}
                editable={currentPhase === "images"}
                onRegenerate={handleRegenerateImage}
              />
            </div>
          )}

          {/* Slides — editable when awaiting review at slides phase */}
          {slideCount > 0 && jobId && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
              <SlidePreview
                jobId={jobId}
                count={slideCount}
                editable={currentPhase === "slides"}
                onRecompose={handleRecomposeSlide}
              />
            </div>
          )}

          {/* Continue button — shown when paused for review */}
          {isAwaitingReview && currentPhase !== "video" && (
            <button
              onClick={handleContinue}
              disabled={continuing}
              className="w-full py-3 bg-amber-500 hover:bg-amber-400 disabled:bg-zinc-700 disabled:text-zinc-500 text-black font-semibold rounded-xl text-lg transition"
            >
              {continuing
                ? "Processing..."
                : continueLabels[currentPhase]}
            </button>
          )}

          {/* Video */}
          {videoReady && jobId && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
              <VideoPlayer jobId={jobId} />
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 text-red-400 text-sm">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
