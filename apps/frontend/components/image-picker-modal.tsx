"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SearchLg } from "@untitledui/icons/SearchLg";
import { Image01 } from "@untitledui/icons/Image01";
import { Upload01 } from "@untitledui/icons/Upload01";
import { XClose } from "@untitledui/icons/XClose";
import { Stars01 } from "@untitledui/icons/Stars01";
import { Check } from "@untitledui/icons/Check";
import { Dialog, Modal, ModalOverlay } from "@/components/ui/application/modals/modal";
import { Tabs, TabList, TabPanel, Tab } from "@/components/ui/application/tabs/tabs";
import { Button } from "@/components/ui/base/buttons/button";
import { Input } from "@/components/ui/base/input/input";
import { cx } from "@/utils/cx";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface UnsplashResult {
  id: string;
  url: string;
  thumb: string;
  alt: string;
}

type AiSource = "fireworks" | "replicate";

export interface ImagePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (imageUrl: string) => void;
  jobId: string;
  slideIndex: number;
  /** Pre-fill the stock search query. */
  currentKeyword?: string;
}

// ---------------------------------------------------------------------------
// Spinner
// ---------------------------------------------------------------------------

function Spinner({ className }: { className?: string }) {
  return (
    <svg
      fill="none"
      viewBox="0 0 24 24"
      className={cx("size-6 animate-spin text-amber-500", className)}
    >
      <circle
        className="stroke-current opacity-25"
        cx="12"
        cy="12"
        r="10"
        fill="none"
        strokeWidth="3"
      />
      <path
        className="fill-current"
        d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"
      />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Tab: Search Stock
// ---------------------------------------------------------------------------

function SearchStockTab({
  currentKeyword,
  onSelect,
}: {
  currentKeyword?: string;
  onSelect: (url: string) => void;
}) {
  const [query, setQuery] = useState(currentKeyword ?? "");
  const [results, setResults] = useState<UnsplashResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [selectedUrl, setSelectedUrl] = useState<string | null>(null);
  const didAutoSearch = useRef(false);

  const search = useCallback(async (q: string) => {
    if (!q.trim()) return;
    setLoading(true);
    setSearched(true);
    setSelectedUrl(null);
    try {
      const res = await fetch(
        `/api/unsplash/search?q=${encodeURIComponent(q.trim())}`,
      );
      if (!res.ok) throw new Error("Search failed");
      const data = await res.json();
      setResults(data.results ?? []);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Auto-search when opened with a keyword
  useEffect(() => {
    if (currentKeyword && !didAutoSearch.current) {
      didAutoSearch.current = true;
      search(currentKeyword);
    }
  }, [currentKeyword, search]);

  return (
    <div className="flex flex-col gap-4">
      {/* Search bar */}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          search(query);
        }}
      >
        <div className="flex-1">
          <Input
            icon={SearchLg}
            placeholder="Search stock photos..."
            value={query}
            onChange={(val) => setQuery(val)}
            wrapperClassName="!bg-zinc-900 !ring-zinc-700"
            inputClassName="!text-zinc-100 !placeholder:text-zinc-500"
          />
        </div>
        <Button
          type="submit"
          size="sm"
          color="primary"
          isDisabled={!query.trim()}
          className="!bg-amber-500 hover:!bg-amber-600 !text-zinc-950"
        >
          Search
        </Button>
      </form>

      {/* Results */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <Spinner />
        </div>
      )}

      {!loading && results.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {results.map((img) => (
            <button
              key={img.id}
              type="button"
              className={cx(
                "group relative aspect-[9/16] overflow-hidden rounded-lg border-2 transition-all",
                selectedUrl === img.url
                  ? "border-amber-500 ring-2 ring-amber-500/40"
                  : "border-zinc-800 hover:border-zinc-600",
              )}
              onClick={() => {
                setSelectedUrl(img.url);
                onSelect(img.url);
              }}
            >
              <img
                src={img.thumb}
                alt={img.alt}
                className="h-full w-full object-cover"
              />
              {selectedUrl === img.url && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                  <div className="rounded-full bg-amber-500 p-1">
                    <Check className="size-4 text-zinc-950" />
                  </div>
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {!loading && searched && results.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-zinc-500">
          <Image01 className="mb-2 size-8" />
          <p className="text-sm">No results found</p>
        </div>
      )}

      {!loading && !searched && (
        <div className="flex flex-col items-center justify-center py-16 text-zinc-500">
          <SearchLg className="mb-2 size-8" />
          <p className="text-sm">Search for stock photos above</p>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tab: AI Generate
// ---------------------------------------------------------------------------

function AiGenerateTab({
  jobId,
  slideIndex,
  onSelect,
}: {
  jobId: string;
  slideIndex: number;
  onSelect: (url: string) => void;
}) {
  const [prompt, setPrompt] = useState("");
  const [source, setSource] = useState<AiSource>("fireworks");
  const [loading, setLoading] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const generate = async () => {
    if (!prompt.trim()) return;
    setLoading(true);
    setError(null);
    setGeneratedUrl(null);
    try {
      const res = await fetch(
        `/api/jobs/${jobId}/images/${slideIndex}/regenerate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ source, prompt: prompt.trim() }),
        },
      );
      if (!res.ok) throw new Error("Generation failed");
      // The regenerated image is served at the same image endpoint
      const url = `/api/jobs/${jobId}/images/${slideIndex}?t=${Date.now()}`;
      setGeneratedUrl(url);
    } catch {
      setError("Failed to generate image. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Prompt */}
      <Input
        placeholder="Describe the image you want..."
        value={prompt}
        onChange={(val) => setPrompt(val)}
        wrapperClassName="!bg-zinc-900 !ring-zinc-700"
        inputClassName="!text-zinc-100 !placeholder:text-zinc-500"
      />

      {/* Source selector + Generate */}
      <div className="flex items-center gap-2">
        <select
          value={source}
          onChange={(e) => setSource(e.target.value as AiSource)}
          className="flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 outline-none transition focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
        >
          <option value="fireworks">Fireworks (Flux)</option>
          <option value="replicate">Replicate (Recraft v3)</option>
        </select>
        <Button
          type="button"
          size="sm"
          color="primary"
          iconLeading={Stars01}
          isDisabled={!prompt.trim() || loading}
          isLoading={loading}
          onClick={generate}
          className="!bg-amber-500 hover:!bg-amber-600 !text-zinc-950"
        >
          Generate
        </Button>
      </div>

      {/* Loading state */}
      {loading && (
        <div className="flex flex-col items-center justify-center py-16 text-zinc-400">
          <Spinner className="mb-3 size-8" />
          <p className="text-sm">Generating image...</p>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="rounded-lg bg-red-950/50 px-4 py-3 text-sm text-red-400">
          {error}
        </div>
      )}

      {/* Generated result */}
      {!loading && generatedUrl && (
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            className="group relative aspect-[9/16] w-48 overflow-hidden rounded-lg border-2 border-amber-500 ring-2 ring-amber-500/40 transition-all"
            onClick={() => onSelect(generatedUrl)}
          >
            <img
              src={generatedUrl}
              alt="AI generated"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
              <div className="rounded-full bg-amber-500 p-1">
                <Check className="size-4 text-zinc-950" />
              </div>
            </div>
          </button>
          <Button
            type="button"
            size="sm"
            color="primary"
            onClick={() => onSelect(generatedUrl)}
            className="!bg-amber-500 hover:!bg-amber-600 !text-zinc-950"
          >
            Use this image
          </Button>
        </div>
      )}

      {/* Empty state */}
      {!loading && !generatedUrl && !error && (
        <div className="flex flex-col items-center justify-center py-16 text-zinc-500">
          <Stars01 className="mb-2 size-8" />
          <p className="text-sm">Enter a prompt and generate an image</p>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tab: Upload
// ---------------------------------------------------------------------------

function UploadTab({ onSelect }: { onSelect: (url: string) => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  return (
    <div className="flex flex-col gap-4">
      {!preview ? (
        <div
          role="button"
          tabIndex={0}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={cx(
            "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed py-16 transition-colors",
            dragging
              ? "border-amber-500 bg-amber-500/10"
              : "border-zinc-700 hover:border-zinc-500",
          )}
        >
          <Upload01 className="size-8 text-zinc-500" />
          <div className="text-center">
            <p className="text-sm font-medium text-zinc-300">
              Drop an image here, or click to browse
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              PNG, JPG, or WebP
            </p>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleChange}
          />
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4">
          <div className="relative aspect-[9/16] w-48 overflow-hidden rounded-lg border-2 border-amber-500 ring-2 ring-amber-500/40">
            <img
              src={preview}
              alt="Upload preview"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              color="secondary"
              onClick={() => {
                if (preview) URL.revokeObjectURL(preview);
                setPreview(null);
              }}
              className="!bg-zinc-800 !text-zinc-300 !ring-zinc-700"
            >
              Change
            </Button>
            <Button
              type="button"
              size="sm"
              color="primary"
              iconLeading={Check}
              onClick={() => onSelect(preview)}
              className="!bg-amber-500 hover:!bg-amber-600 !text-zinc-950"
            >
              Use this image
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Modal
// ---------------------------------------------------------------------------

export function ImagePickerModal({
  isOpen,
  onClose,
  onSelect,
  jobId,
  slideIndex,
  currentKeyword,
}: ImagePickerModalProps) {
  const handleSelect = useCallback(
    (url: string) => {
      onSelect(url);
      onClose();
    },
    [onSelect, onClose],
  );

  const tabItems = [
    { id: "stock", label: "Search Stock" },
    { id: "ai", label: "AI Generate" },
    { id: "upload", label: "Upload" },
  ];

  return (
    <ModalOverlay isOpen={isOpen} onOpenChange={(open) => !open && onClose()} isDismissable>
      <Modal className="max-w-xl">
        <Dialog className="!block">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
              <h2 className="text-base font-semibold text-zinc-100">
                Choose Image
              </h2>
              <Button
                type="button"
                size="sm"
                color="tertiary"
                iconLeading={XClose}
                onClick={onClose}
                className="!text-zinc-400 hover:!text-zinc-200"
              />
            </div>

            {/* Content */}
            <div className="px-5 py-4">
              <Tabs defaultSelectedKey="stock">
                <TabList
                  type="button-gray"
                  size="sm"
                  fullWidth
                  items={tabItems}
                  className="mb-4 !bg-zinc-900 !ring-zinc-800 [&_[data-selected]]:!bg-zinc-800 [&_[data-selected]]:!text-zinc-100"
                >
                  {(item) => (
                    <Tab key={item.id} id={item.id} className="!text-zinc-400">
                      {item.id === "stock" && (
                        <SearchLg className="size-4" />
                      )}
                      {item.id === "ai" && (
                        <Stars01 className="size-4" />
                      )}
                      {item.id === "upload" && (
                        <Upload01 className="size-4" />
                      )}
                      {item.label}
                    </Tab>
                  )}
                </TabList>

                <TabPanel id="stock">
                  <SearchStockTab
                    currentKeyword={currentKeyword}
                    onSelect={handleSelect}
                  />
                </TabPanel>

                <TabPanel id="ai">
                  <AiGenerateTab
                    jobId={jobId}
                    slideIndex={slideIndex}
                    onSelect={handleSelect}
                  />
                </TabPanel>

                <TabPanel id="upload">
                  <UploadTab onSelect={handleSelect} />
                </TabPanel>
              </Tabs>
            </div>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
