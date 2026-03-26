"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Template, Category } from "@/lib/templates";

interface Props {
  templates: Template[];
  categories: Category[];
}

const TYPE_OPTIONS = [
  { value: "all", label: "All" },
  { value: "topic", label: "Topic" },
  { value: "style", label: "Style" },
  { value: "full", label: "Full Package" },
] as const;

const TYPE_BADGE_CLASSES: Record<Template["type"], string> = {
  topic: "bg-blue-500/15 text-blue-400 border border-blue-500/25",
  style: "bg-purple-500/15 text-purple-400 border border-purple-500/25",
  full: "bg-amber-500/15 text-amber-400 border border-amber-500/25",
};

const TYPE_LABELS: Record<Template["type"], string> = {
  topic: "Topic",
  style: "Style",
  full: "Full",
};

export default function TemplateGrid({ templates, categories }: Props) {
  const router = useRouter();
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [activeType, setActiveType] = useState<string>("all");

  const filtered = templates.filter((t) => {
    if (activeCategory !== "all" && t.category !== activeCategory) return false;
    if (activeType !== "all" && t.type !== activeType) return false;
    return true;
  });

  function handleSelect(template: Template) {
    const params = new URLSearchParams();
    params.set("template", template.id);
    if (template.topic) params.set("topic", template.topic);
    if (template.textStyle) params.set("style", JSON.stringify(template.textStyle));
    router.push(`/?${params.toString()}`);
  }

  return (
    <div className="space-y-6">
      {/* Category filter tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setActiveCategory("all")}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
            activeCategory === "all"
              ? "bg-zinc-100 text-zinc-900"
              : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"
          }`}
        >
          All
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
              activeCategory === cat.id
                ? "bg-zinc-100 text-zinc-900"
                : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <span className="mr-1.5">{cat.emoji}</span>
            {cat.label}
          </button>
        ))}
      </div>

      {/* Type filter */}
      <div className="flex gap-2">
        {TYPE_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            onClick={() => setActiveType(opt.value)}
            className={`px-3 py-1 rounded-md text-xs font-medium transition ${
              activeType === opt.value
                ? "bg-zinc-700 text-zinc-100"
                : "bg-zinc-800/60 text-zinc-500 hover:text-zinc-300"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Template cards grid */}
      {filtered.length === 0 ? (
        <p className="text-zinc-500 text-sm py-12 text-center">
          No templates match the current filters.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((template) => (
            <button
              key={template.id}
              onClick={() => handleSelect(template)}
              className="text-left bg-zinc-900 border border-zinc-800 rounded-xl p-5 hover:border-zinc-600 transition group"
            >
              {/* Emoji + name */}
              <div className="flex items-start gap-3 mb-3">
                <span className="text-2xl leading-none mt-0.5 shrink-0">
                  {template.emoji}
                </span>
                <div className="min-w-0">
                  <h3 className="font-semibold text-zinc-100 group-hover:text-white truncate">
                    {template.name}
                  </h3>
                </div>
              </div>

              {/* Description */}
              <p className="text-sm text-zinc-400 leading-relaxed line-clamp-2 mb-4">
                {template.description}
              </p>

              {/* Badges */}
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${TYPE_BADGE_CLASSES[template.type]}`}
                >
                  {TYPE_LABELS[template.type]}
                </span>
                <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-zinc-800 text-zinc-500 border border-zinc-700">
                  {categories.find((c) => c.id === template.category)?.label ??
                    template.category}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
