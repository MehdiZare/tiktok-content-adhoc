"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Toggle } from "@/components/ui/base/toggle/toggle";
import { Input } from "@/components/ui/base/input/input";
import { Select } from "@/components/ui/base/select/select";
import { getKeyStatus } from "@/lib/api";

type KeyStatus = Record<string, { configured: boolean; masked: string }>;

const KEY_LABELS: Record<string, string> = {
  openai: "OpenAI",
  unsplash: "Unsplash",
  fireworks: "Fireworks",
  elevenlabs: "ElevenLabs",
  perplexity: "Perplexity",
  replicate: "Replicate",
};

const IMAGE_SOURCE_ITEMS = [
  { id: "stock", label: "Stock" },
  { id: "fireworks", label: "Fireworks" },
  { id: "replicate", label: "Replicate" },
];

function loadPreferences() {
  if (typeof window === "undefined") return { imageSource: "stock", slideDuration: 4, voiceover: false };
  try {
    const raw = localStorage.getItem("settings_preferences");
    if (raw) return JSON.parse(raw);
  } catch {}
  return { imageSource: "stock", slideDuration: 4, voiceover: false };
}

function savePreferences(prefs: { imageSource: string; slideDuration: number; voiceover: boolean }) {
  localStorage.setItem("settings_preferences", JSON.stringify(prefs));
}

export default function SettingsPage() {
  const [keys, setKeys] = useState<KeyStatus | null>(null);
  const [keysError, setKeysError] = useState<string | null>(null);
  const [imageSource, setImageSource] = useState("stock");
  const [slideDuration, setSlideDuration] = useState(4);
  const [voiceover, setVoiceover] = useState(false);

  // Load preferences from localStorage
  useEffect(() => {
    const prefs = loadPreferences();
    setImageSource(prefs.imageSource);
    setSlideDuration(prefs.slideDuration);
    setVoiceover(prefs.voiceover);
  }, []);

  // Fetch API key status
  useEffect(() => {
    getKeyStatus()
      .then(setKeys)
      .catch((err) => setKeysError(err.message));
  }, []);

  // Persist preferences on change
  useEffect(() => {
    savePreferences({ imageSource, slideDuration, voiceover });
  }, [imageSource, slideDuration, voiceover]);

  return (
    <div className="flex min-h-screen flex-col">
      <PageHeader title="Settings" description="Manage API keys and default preferences" />

      <div className="mx-auto w-full max-w-3xl space-y-10 px-6 py-8">
        {/* Section 1: API Keys */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-primary">API Keys</h2>
            <p className="mt-1 text-sm text-tertiary">
              Status of configured API keys used by the backend.
            </p>
          </div>

          <div className="rounded-xl border border-secondary bg-primary_hover overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary text-left text-xs font-medium text-tertiary uppercase tracking-wider">
                  <th className="px-5 py-3">Provider</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Key</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary">
                {keysError ? (
                  <tr>
                    <td colSpan={3} className="px-5 py-4 text-center text-error-primary">
                      Failed to load key status: {keysError}
                    </td>
                  </tr>
                ) : !keys ? (
                  <tr>
                    <td colSpan={3} className="px-5 py-4 text-center text-tertiary">
                      Loading...
                    </td>
                  </tr>
                ) : (
                  Object.entries(KEY_LABELS).map(([key, label]) => {
                    const status = keys[key];
                    return (
                      <tr key={key}>
                        <td className="px-5 py-3 font-medium text-primary">{label}</td>
                        <td className="px-5 py-3">
                          {status?.configured ? (
                            <span className="inline-flex items-center gap-1.5 text-success-primary">
                              <svg className="size-4" viewBox="0 0 16 16" fill="none">
                                <path
                                  d="M13.333 4L6 11.333 2.667 8"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                              Configured
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-error-primary">
                              <svg className="size-4" viewBox="0 0 16 16" fill="none">
                                <path
                                  d="M12 4L4 12M4 4l8 8"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                              Not set
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3 font-mono text-tertiary">
                          {status?.configured ? status.masked : "---"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <p className="text-xs text-quaternary">
            API keys are configured in your <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-tertiary">.env</code> file.
          </p>
        </section>

        {/* Section 2: Default Preferences */}
        <section className="space-y-6">
          <div>
            <h2 className="text-lg font-semibold text-primary">Default Preferences</h2>
            <p className="mt-1 text-sm text-tertiary">
              These preferences are saved locally and used as defaults when creating new slideshows.
            </p>
          </div>

          <div className="space-y-5">
            {/* Image Source */}
            <div className="max-w-xs">
              <Select
                label="Default image source"
                selectedKey={imageSource}
                onSelectionChange={(key) => setImageSource(key as string)}
                items={IMAGE_SOURCE_ITEMS}
                placeholder="Select source"
              >
                {(item) => <Select.Item id={item.id} label={item.label} />}
              </Select>
            </div>

            {/* Slide Duration */}
            <div className="max-w-xs">
              <Input
                label="Default slide duration (seconds)"
                type="number"
                value={String(slideDuration)}
                onChange={(value) => {
                  const num = parseFloat(value);
                  if (!isNaN(num) && num >= 1 && num <= 15) {
                    setSlideDuration(num);
                  }
                }}
                placeholder="4"
                hint="Between 1 and 15 seconds, step 0.5"
              />
            </div>

            {/* Voiceover Toggle */}
            <Toggle
              label="Enable voiceover by default"
              hint="When enabled, new slideshows will generate AI voiceover automatically."
              size="md"
              isSelected={voiceover}
              onChange={setVoiceover}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
