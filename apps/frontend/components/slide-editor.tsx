"use client";

import { useState, useCallback } from "react";
import { TextStyle, DEFAULT_TEXT_STYLE } from "@/lib/types";

interface Props {
  jobId: string;
  sentences: string[];
  imageCount: number;
  style: TextStyle;
  onStyleChange: (style: TextStyle) => void;
  onSentenceChange: (index: number, text: string) => void;
}

const FONT_WEIGHTS: { value: TextStyle["fontWeight"]; label: string; css: number }[] = [
  { value: "light", label: "Light", css: 300 },
  { value: "medium", label: "Medium", css: 500 },
  { value: "bold", label: "Bold", css: 700 },
  { value: "black", label: "Black", css: 900 },
];

const POSITIONS: { value: TextStyle["position"]; label: string }[] = [
  { value: "top", label: "Top" },
  { value: "center", label: "Center" },
  { value: "bottom", label: "Bottom" },
];

const BACKGROUNDS: { value: TextStyle["background"]; label: string }[] = [
  { value: "dark_box", label: "Dark Box" },
  { value: "highlight", label: "Highlight" },
  { value: "none", label: "None" },
];

function splitLabelBody(text: string): { label: string; body: string } {
  const match = text.match(/^((?:Fact|Tip|Rule|Step|Key|Point|Myth)\s*\d*)\s*[:\-]\s*(.+)$/i);
  if (match) return { label: match[1].toUpperCase(), body: match[2].toUpperCase() };
  return { label: "", body: text.toUpperCase() };
}

function strokeShadow(size: number, color: string): string {
  if (size === 0) return "none";
  const shadows: string[] = [];
  for (let dx = -size; dx <= size; dx++) {
    for (let dy = -size; dy <= size; dy++) {
      if (dx * dx + dy * dy <= size * size) {
        shadows.push(`${dx}px ${dy}px 0 ${color}`);
      }
    }
  }
  return shadows.join(", ");
}

export default function SlideEditor({
  jobId,
  sentences,
  imageCount,
  style,
  onStyleChange,
  onSentenceChange,
}: Props) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [imageVersions] = useState<Record<number, number>>({});

  const set = useCallback(
    <K extends keyof TextStyle>(key: K, value: TextStyle[K]) => {
      onStyleChange({ ...style, [key]: value });
    },
    [style, onStyleChange],
  );

  const count = Math.min(sentences.length, imageCount);
  if (count === 0) return null;

  const { label, body } = splitLabelBody(sentences[activeIndex] || "");
  const cssWeight = FONT_WEIGHTS.find((w) => w.value === style.fontWeight)?.css || 700;

  // Scale factor: preview is ~360px wide, actual is 1080px
  const scale = 360 / 1080;
  const previewFontSize = style.fontSize * scale;
  const previewLabelSize = previewFontSize * 0.72;
  const previewStroke = style.strokeSize * scale;

  const positionStyle: React.CSSProperties =
    style.position === "top"
      ? { top: `${80 * scale}px` }
      : style.position === "center"
        ? { top: "50%", transform: "translateY(-50%)" }
        : { bottom: `${80 * scale}px` };

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">
        Slide Editor
      </h3>

      <div className="grid grid-cols-[80px_1fr_220px] gap-4">
        {/* Left: Thumbnails */}
        <div className="space-y-2 max-h-[640px] overflow-y-auto">
          {Array.from({ length: count }, (_, i) => (
            <button
              key={i}
              onClick={() => setActiveIndex(i)}
              className={`w-full rounded-md overflow-hidden border-2 transition ${
                i === activeIndex
                  ? "border-amber-500"
                  : "border-transparent hover:border-zinc-600"
              }`}
            >
              <img
                src={`/api/jobs/${jobId}/images/${i}?v=${imageVersions[i] || 0}`}
                alt={`Slide ${i + 1}`}
                className="w-full aspect-[9/16] object-cover"
              />
            </button>
          ))}
        </div>

        {/* Center: Live Preview */}
        <div
          className="relative rounded-xl overflow-hidden bg-zinc-800 mx-auto"
          style={{ width: 360, height: 640 }}
        >
          <img
            src={`/api/jobs/${jobId}/images/${activeIndex}?v=${imageVersions[activeIndex] || 0}`}
            alt="Preview"
            className="absolute inset-0 w-full h-full object-cover"
          />

          {/* Text overlay */}
          <div
            className="absolute left-0 right-0 px-4"
            style={positionStyle}
          >
            {/* Background */}
            {style.background === "dark_box" && (
              <div
                className="absolute inset-0 rounded-2xl -mx-1 -my-2"
                style={{ background: "rgba(15,15,15,0.86)" }}
              />
            )}

            <div className="relative text-center py-3 px-2">
              {/* Label */}
              {label && (
                <div
                  style={{
                    fontSize: `${previewLabelSize}px`,
                    fontWeight: cssWeight,
                    color: style.labelColor,
                    textShadow: strokeShadow(previewStroke, style.strokeColor),
                    lineHeight: 1.4,
                    ...(style.background === "highlight"
                      ? {
                          display: "inline",
                          backgroundColor: "rgba(15,15,15,0.78)",
                          padding: "2px 8px",
                          borderRadius: "6px",
                          boxDecorationBreak: "clone" as const,
                        }
                      : {}),
                  }}
                >
                  {label}
                </div>
              )}

              {/* Body — editable */}
              <div
                contentEditable
                suppressContentEditableWarning
                onBlur={(e) => {
                  const newBody = e.currentTarget.textContent || "";
                  const newText = label
                    ? `${sentences[activeIndex].match(/^((?:Fact|Tip|Rule|Step|Key|Point|Myth)\s*\d*\s*[:\-]\s*)/i)?.[1] || ""}${newBody}`
                    : newBody;
                  onSentenceChange(activeIndex, newText);
                }}
                style={{
                  fontSize: `${previewFontSize}px`,
                  fontWeight: cssWeight,
                  color: style.textColor,
                  textShadow: strokeShadow(previewStroke, style.strokeColor),
                  lineHeight: 1.3,
                  outline: "none",
                  cursor: "text",
                  marginTop: label ? "6px" : 0,
                  textTransform: "uppercase" as const,
                  ...(style.background === "highlight"
                    ? {
                        display: "inline",
                        backgroundColor: "rgba(15,15,15,0.78)",
                        padding: "2px 10px",
                        borderRadius: "6px",
                        boxDecorationBreak: "clone" as const,
                      }
                    : {}),
                }}
              >
                {body}
              </div>

              {/* Accent bar for dark_box */}
              {style.background === "dark_box" && (
                <div
                  className="mx-auto mt-3 rounded-full"
                  style={{
                    width: 120 * scale * 3,
                    height: 3,
                    backgroundColor: style.labelColor,
                  }}
                />
              )}
            </div>
          </div>
        </div>

        {/* Right: Style Controls */}
        <div className="space-y-4 text-sm">
          {/* Font Weight */}
          <div>
            <label className="block text-xs text-zinc-500 mb-1.5">Weight</label>
            <div className="flex gap-1">
              {FONT_WEIGHTS.map((w) => (
                <button
                  key={w.value}
                  onClick={() => set("fontWeight", w.value)}
                  className={`flex-1 py-1 rounded text-xs font-medium transition ${
                    style.fontWeight === w.value
                      ? "bg-amber-500 text-black"
                      : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          {/* Font Size */}
          <div>
            <label className="block text-xs text-zinc-500 mb-1.5">
              Size: {style.fontSize}px
            </label>
            <input
              type="range"
              min={24}
              max={80}
              value={style.fontSize}
              onChange={(e) => set("fontSize", Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>

          {/* Text Color */}
          <div>
            <label className="block text-xs text-zinc-500 mb-1.5">Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={style.textColor}
                onChange={(e) => set("textColor", e.target.value)}
                className="w-8 h-8 rounded border border-zinc-700 cursor-pointer"
              />
              <input
                type="text"
                value={style.textColor}
                onChange={(e) => set("textColor", e.target.value)}
                className="flex-1 px-2 py-1 bg-zinc-800 border border-zinc-700 rounded text-xs text-zinc-300 font-mono"
              />
            </div>
          </div>

          {/* Stroke */}
          <div>
            <label className="block text-xs text-zinc-500 mb-1.5">
              Stroke: {style.strokeSize}px
            </label>
            <input
              type="range"
              min={0}
              max={6}
              value={style.strokeSize}
              onChange={(e) => set("strokeSize", Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>

          {/* Stroke Color */}
          <div>
            <label className="block text-xs text-zinc-500 mb-1.5">Stroke Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={style.strokeColor}
                onChange={(e) => set("strokeColor", e.target.value)}
                className="w-8 h-8 rounded border border-zinc-700 cursor-pointer"
              />
              <input
                type="text"
                value={style.strokeColor}
                onChange={(e) => set("strokeColor", e.target.value)}
                className="flex-1 px-2 py-1 bg-zinc-800 border border-zinc-700 rounded text-xs text-zinc-300 font-mono"
              />
            </div>
          </div>

          {/* Label Color */}
          <div>
            <label className="block text-xs text-zinc-500 mb-1.5">Label Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={style.labelColor}
                onChange={(e) => set("labelColor", e.target.value)}
                className="w-8 h-8 rounded border border-zinc-700 cursor-pointer"
              />
              <input
                type="text"
                value={style.labelColor}
                onChange={(e) => set("labelColor", e.target.value)}
                className="flex-1 px-2 py-1 bg-zinc-800 border border-zinc-700 rounded text-xs text-zinc-300 font-mono"
              />
            </div>
          </div>

          {/* Background */}
          <div>
            <label className="block text-xs text-zinc-500 mb-1.5">Background</label>
            <div className="flex gap-1">
              {BACKGROUNDS.map((b) => (
                <button
                  key={b.value}
                  onClick={() => set("background", b.value)}
                  className={`flex-1 py-1 rounded text-xs font-medium transition ${
                    style.background === b.value
                      ? "bg-amber-500 text-black"
                      : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          {/* Position */}
          <div>
            <label className="block text-xs text-zinc-500 mb-1.5">Position</label>
            <div className="flex gap-1">
              {POSITIONS.map((p) => (
                <button
                  key={p.value}
                  onClick={() => set("position", p.value)}
                  className={`flex-1 py-1 rounded text-xs font-medium transition ${
                    style.position === p.value
                      ? "bg-amber-500 text-black"
                      : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
