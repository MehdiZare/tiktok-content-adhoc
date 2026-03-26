import { TEMPLATES, CATEGORIES } from "@/lib/templates";
import TemplateGrid from "./template-grid";

export const metadata = {
  title: "Templates | TikTok Content Playground",
  description: "Start with a pre-built template for your next TikTok slideshow",
};

export default function TemplatesPage() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b border-zinc-800 px-6">
        <div className="max-w-6xl mx-auto flex items-center justify-between py-4">
          <div>
            <h1 className="text-lg font-bold text-zinc-100">
              TikTok Content Playground
            </h1>
          </div>
          <a
            href="/"
            className="text-sm text-zinc-500 hover:text-zinc-200 transition"
          >
            + New Slideshow
          </a>
        </div>
      </header>

      {/* Page content */}
      <main className="flex-1 px-6 py-8">
        <div className="max-w-6xl mx-auto space-y-8">
          {/* Page title */}
          <div>
            <h2 className="text-2xl font-bold text-zinc-100">Templates</h2>
            <p className="mt-1 text-zinc-400 text-sm">
              Start with a pre-built template to create your slideshow faster
            </p>
          </div>

          {/* Interactive grid with filters (client component) */}
          <TemplateGrid
            templates={TEMPLATES}
            categories={CATEGORIES}
          />
        </div>
      </main>
    </div>
  );
}
