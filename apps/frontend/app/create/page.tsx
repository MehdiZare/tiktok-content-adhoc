"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { JobCreateRequest, JobStatus, TextStyle, DEFAULT_TEXT_STYLE } from "@/lib/types";
import {
  createJob,
  getJobStatus,
  streamJobEvents,
  updateSentences,
  continueJob,
  regenerateImage,
  updateStyle,
} from "@/lib/api";
import { TEMPLATES } from "@/lib/templates";
import JobForm from "@/components/job-form";
import StepBar from "@/components/step-bar";
import SentencePreview from "@/components/sentence-preview";
import ImageGallery from "@/components/image-gallery";
import SlideEditor from "@/components/slide-editor";
import VideoPlayer from "@/components/video-player";

type View = "setup" | "generating" | "sentences" | "images" | "slides" | "done";

const STEP_LABELS: Record<string, string> = {
  research_topic: "Researching topic...",
  generate_sentences: "Writing sentences...",
  extract_keywords: "Finding image keywords...",
  fetch_images: "Fetching images...",
  validate_images: "Validating images...",
  compose_slides: "Composing slides...",
  generate_voiceover: "Generating voiceover...",
  build_video: "Building video...",
};

export default function CreatePageWrapper() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex flex-col items-center justify-center">
          <div className="animate-spin w-10 h-10 border-3 border-amber-500 border-t-transparent rounded-full mb-6" />
          <p className="text-lg text-zinc-300 font-medium">Loading...</p>
        </div>
      }
    >
      <CreatePage />
    </Suspense>
  );
}

function CreatePage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [jobId, setJobId] = useState<string | null>(null);
  const [view, setView] = useState<View>("setup");
  const [continuing, setContinuing] = useState(false);
  const [currentStep, setCurrentStep] = useState<string | null>(null);
  const [sentences, setSentences] = useState<string[]>([]);
  const [imageCount, setImageCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [textStyle, setTextStyle] = useState<TextStyle>(DEFAULT_TEXT_STYLE);
  const [initialFormData, setInitialFormData] = useState<Partial<JobCreateRequest> | null>(null);
  const [restoring, setRestoring] = useState(false);
  const eventSourceRef = useRef<EventSource | null>(null);
  const initializedRef = useRef(false);

  // ---- Restore from query params on mount ----

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    const jobParam = searchParams.get("job");
    const templateParam = searchParams.get("template");

    if (jobParam) {
      setRestoring(true);
      getJobStatus(jobParam)
        .then((job) => {
          restoreFromJob(job);
        })
        .catch(() => {
          setError("Failed to load session. Starting fresh.");
          setView("setup");
        })
        .finally(() => setRestoring(false));
    } else if (templateParam) {
      const template = TEMPLATES.find((t) => t.id === templateParam);
      if (template) {
        const prefill: Partial<JobCreateRequest> = {};
        if (template.topic) prefill.topic = template.topic;
        if (template.textStyle) setTextStyle(template.textStyle);
        setInitialFormData(prefill);
      }
    }
  }, [searchParams]);

  // ---- Helpers ----

  function restoreFromJob(job: JobStatus) {
    setJobId(job.job_id);
    setSentences(job.sentences || []);
    setImageCount(job.image_urls?.length || 0);
    setError(job.error || null);
    setContinuing(false);

    if (job.status === "completed" && job.video_url) {
      setView("done");
    } else if (job.current_phase === "slides") {
      setView("slides");
    } else if (job.current_phase === "images") {
      setView("images");
    } else if (job.current_phase === "sentences") {
      setView("sentences");
    } else if (job.status === "running") {
      setView("generating");
      connectSSE(job.job_id);
    } else {
      setView("sentences");
    }
  }

  const resetState = useCallback(() => {
    setJobId(null);
    setView("setup");
    setContinuing(false);
    setCurrentStep(null);
    setSentences([]);
    setImageCount(0);
    setError(null);
    setTextStyle(DEFAULT_TEXT_STYLE);
    setInitialFormData(null);
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    // Clear query params
    router.replace("/create");
  }, [router]);

  const connectSSE = useCallback((id: string) => {
    if (eventSourceRef.current) eventSourceRef.current.close();

    eventSourceRef.current = streamJobEvents(id, {
      onStepStarted(step) {
        setCurrentStep(step);
      },
      onStepCompleted(_step, _prog, data) {
        if (data?.sentences) setSentences(data.sentences as string[]);
      },
      onImageFetched(index) {
        setImageCount(index + 1);
      },
      onPhaseComplete(phase) {
        setContinuing(false);
        if (phase === "sentences") setView("sentences");
        else if (phase === "images") setView("images");
        else if (phase === "slides") setView("slides");
      },
      onJobCompleted() {
        setContinuing(false);
        setView("done");
      },
      onJobFailed(err) {
        setContinuing(false);
        setError(err);
      },
    });
  }, []);

  // ---- Actions ----

  const handleSubmit = useCallback(
    async (config: JobCreateRequest) => {
      setView("generating");
      setCurrentStep(null);
      setSentences([]);
      setImageCount(0);
      setError(null);

      try {
        const id = await createJob(config);
        setJobId(id);
        connectSSE(id);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to start job");
        setView("setup");
      }
    },
    [connectSSE],
  );

  const handleSaveSentences = useCallback(
    async (updated: string[]) => {
      if (!jobId) return;
      await updateSentences(jobId, updated).catch(() => {});
      setSentences(updated);
    },
    [jobId],
  );

  const handleContinue = useCallback(async () => {
    if (!jobId) return;
    setContinuing(true);
    setView("generating");
    try {
      connectSSE(jobId);
      await continueJob(jobId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to continue");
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

  const handleStyleChange = useCallback(
    async (newStyle: TextStyle) => {
      setTextStyle(newStyle);
      if (jobId) await updateStyle(jobId, newStyle).catch(() => {});
    },
    [jobId],
  );

  const handleEditorSentenceChange = useCallback(
    async (index: number, text: string) => {
      const updated = [...sentences];
      updated[index] = text;
      setSentences(updated);
      if (jobId) await updateSentences(jobId, updated).catch(() => {});
    },
    [jobId, sentences],
  );

  // ---- Render ----

  if (restoring) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center">
        <div className="animate-spin w-10 h-10 border-3 border-amber-500 border-t-transparent rounded-full mb-6" />
        <p className="text-lg text-zinc-300 font-medium">Restoring session...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b border-zinc-800 px-6">
        <div className="max-w-6xl mx-auto flex items-center justify-between py-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push("/")}
              className="text-sm text-zinc-500 hover:text-zinc-200 transition"
            >
              &larr; Back
            </button>
            <h1 className="text-lg font-bold text-zinc-100">
              {jobId ? "Edit Slideshow" : "New Slideshow"}
            </h1>
          </div>
          {view !== "setup" && (
            <button
              onClick={resetState}
              className="text-sm text-zinc-500 hover:text-zinc-200 transition"
            >
              + New Slideshow
            </button>
          )}
        </div>
        <div className="max-w-6xl mx-auto">
          <StepBar currentView={view} />
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 px-6 py-8">
        <div className="max-w-6xl mx-auto">

          {/* ---- Setup ---- */}
          {view === "setup" && (
            <div className="max-w-2xl mx-auto">
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
                <JobForm
                  onSubmit={handleSubmit}
                  disabled={false}
                  initialData={initialFormData ?? undefined}
                />
              </div>
            </div>
          )}

          {/* ---- Generating ---- */}
          {view === "generating" && (
            <div className="flex flex-col items-center justify-center py-32">
              <div className="animate-spin w-10 h-10 border-3 border-amber-500 border-t-transparent rounded-full mb-6" />
              <p className="text-lg text-zinc-300 font-medium">
                {currentStep ? STEP_LABELS[currentStep] || currentStep : "Starting..."}
              </p>
              {error && (
                <div className="mt-6 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm max-w-md text-center">
                  {error}
                  <button
                    onClick={resetState}
                    className="block mx-auto mt-3 text-zinc-400 hover:text-zinc-200 text-xs"
                  >
                    Back to start
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ---- Sentences ---- */}
          {view === "sentences" && (
            <div className="max-w-2xl mx-auto space-y-6">
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
                <SentencePreview
                  sentences={sentences}
                  editable
                  onSave={handleSaveSentences}
                />
              </div>
              <button
                onClick={handleContinue}
                disabled={continuing}
                className="w-full py-3 bg-amber-500 hover:bg-amber-400 disabled:bg-zinc-700 disabled:text-zinc-500 text-black font-semibold rounded-xl text-lg transition"
              >
                Continue to Images
              </button>
            </div>
          )}

          {/* ---- Images ---- */}
          {view === "images" && jobId && (
            <div className="space-y-6">
              <div className="max-w-2xl mx-auto bg-zinc-900/50 border border-zinc-800 rounded-xl p-4">
                <SentencePreview sentences={sentences} />
              </div>

              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
                <ImageGallery
                  jobId={jobId}
                  count={imageCount}
                  editable
                  onRegenerate={handleRegenerateImage}
                />
              </div>
              <button
                onClick={handleContinue}
                disabled={continuing}
                className="w-full py-3 bg-amber-500 hover:bg-amber-400 disabled:bg-zinc-700 disabled:text-zinc-500 text-black font-semibold rounded-xl text-lg transition"
              >
                Continue to Editor
              </button>
            </div>
          )}

          {/* ---- Slide Editor ---- */}
          {view === "slides" && jobId && (
            <div className="space-y-6">
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
                <SlideEditor
                  jobId={jobId}
                  sentences={sentences}
                  imageCount={imageCount}
                  style={textStyle}
                  onStyleChange={handleStyleChange}
                  onSentenceChange={handleEditorSentenceChange}
                />
              </div>
              <button
                onClick={handleContinue}
                disabled={continuing}
                className="w-full py-3 bg-amber-500 hover:bg-amber-400 disabled:bg-zinc-700 disabled:text-zinc-500 text-black font-semibold rounded-xl text-lg transition"
              >
                Build Video
              </button>
            </div>
          )}

          {/* ---- Done ---- */}
          {view === "done" && jobId && (
            <div className="max-w-md mx-auto space-y-6">
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
                <VideoPlayer jobId={jobId} />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setView("slides")}
                  className="flex-1 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium rounded-xl transition"
                >
                  Edit Slides
                </button>
                <button
                  onClick={() => router.push("/")}
                  className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 text-black font-semibold rounded-xl transition"
                >
                  Back to Dashboard
                </button>
              </div>
            </div>
          )}

          {/* Global error (for non-generating views) */}
          {error && view !== "generating" && (
            <div className="max-w-2xl mx-auto mt-6 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm">
              {error}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
