"use client";

import { useState } from "react";
import { JobCreateRequest } from "@/lib/types";
import SentencePreview from "@/components/sentence-preview";

interface Props {
  onSubmit: (config: JobCreateRequest) => void;
  disabled: boolean;
  initialData?: Partial<JobCreateRequest>;
}

export default function JobForm({ onSubmit, disabled, initialData }: Props) {
  const [inputMode, setInputMode] = useState<"topic" | "sentences">(
    initialData?.sentences ? "sentences" : "topic",
  );
  const [topic, setTopic] = useState(initialData?.topic || "");
  const [customSentences, setCustomSentences] = useState<string[]>(
    initialData?.sentences || [""],
  );
  const [count, setCount] = useState(initialData?.count || 5);
  const [imageSource, setImageSource] = useState<JobCreateRequest["image_source"]>(
    initialData?.image_source || "stock",
  );
  const [voiceover, setVoiceover] = useState(initialData?.voiceover || false);
  const [voiceId, setVoiceId] = useState(initialData?.voice_id || "JBFqnCBsd6RMkjVDRZzb");
  const [slideDuration, setSlideDuration] = useState(initialData?.slide_duration || 4);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const config: JobCreateRequest = {
      count,
      image_source: imageSource,
      voiceover,
      voice_id: voiceId,
      slide_duration: slideDuration,
    };
    if (inputMode === "topic") {
      config.topic = topic;
    } else {
      const cleaned = customSentences.filter((s) => s.trim());
      if (cleaned.length === 0) return;
      config.sentences = cleaned;
      config.count = cleaned.length;
    }
    onSubmit(config);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Input mode toggle */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setInputMode("topic")}
          className={`px-3 py-1.5 rounded text-sm font-medium transition ${
            inputMode === "topic"
              ? "bg-amber-500 text-black"
              : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Topic
        </button>
        <button
          type="button"
          onClick={() => setInputMode("sentences")}
          className={`px-3 py-1.5 rounded text-sm font-medium transition ${
            inputMode === "sentences"
              ? "bg-amber-500 text-black"
              : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Custom Sentences
        </button>
      </div>

      {inputMode === "topic" ? (
        <>
          <div>
            <label className="block text-sm font-medium text-zinc-400 mb-1">Topic</label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Financial Independence"
              className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-400 mb-1">
              Slide Count
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="w-20 px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            />
          </div>
        </>
      ) : (
        <SentencePreview
          sentences={customSentences}
          editable
          autoSave
          onSave={setCustomSentences}
        />
      )}

      <div>
        <label className="block text-sm font-medium text-zinc-400 mb-1">Image Source</label>
        <select
          value={imageSource}
          onChange={(e) => setImageSource(e.target.value as JobCreateRequest["image_source"])}
          className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
        >
          <option value="stock">Stock (Unsplash)</option>
          <option value="fireworks">Fireworks (Flux)</option>
          <option value="replicate">Replicate (Recraft v3)</option>
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-zinc-400 mb-1">
          Slide Duration (seconds)
        </label>
        <input
          type="number"
          min={1}
          max={15}
          step={0.5}
          value={slideDuration}
          onChange={(e) => setSlideDuration(Number(e.target.value))}
          className="w-20 px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
        />
      </div>

      {/* Voiceover */}
      <div className="space-y-2">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={voiceover}
            onChange={(e) => setVoiceover(e.target.checked)}
            className="w-4 h-4 accent-amber-500"
          />
          <span className="text-sm font-medium text-zinc-300">Enable Voiceover</span>
        </label>
        {voiceover && (
          <div>
            <label className="block text-sm font-medium text-zinc-400 mb-1">
              Voice ID (ElevenLabs)
            </label>
            <input
              type="text"
              value={voiceId}
              onChange={(e) => setVoiceId(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            />
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={disabled}
        className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 disabled:bg-zinc-700 disabled:text-zinc-500 text-black font-semibold rounded-lg transition"
      >
        {disabled ? "Generating..." : "Generate"}
      </button>
    </form>
  );
}
