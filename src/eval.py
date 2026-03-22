#!/usr/bin/env python3
"""Eval system: compare different image source + config combos side-by-side.

Runs the same topic/sentences through multiple image sources, generates
slides for each, and creates a comparison grid image for easy visual review.
Each run is saved in a timestamped folder for easy comparison across iterations.
"""
import argparse
import json
import shutil
import sys
from datetime import datetime
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from src.config import settings
from src.graph import build_graph
from src.compose import compose_slide


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Evaluate image sources side-by-side")

    input_group = parser.add_mutually_exclusive_group(required=True)
    input_group.add_argument("--input", type=str, help="Text file with one sentence per line")
    input_group.add_argument("--topic", type=str, help="Topic to generate sentences about")

    parser.add_argument("--count", type=int, default=5, help="Number of sentences (with --topic)")
    parser.add_argument(
        "--sources", nargs="+",
        default=["stock", "fireworks", "replicate"],
        choices=["stock", "fireworks", "replicate"],
        help="Image sources to compare",
    )
    parser.add_argument("--output", type=str, default="output/eval", help="Output directory")

    return parser.parse_args()


def _get_font(size: int):
    font_paths = [
        "/System/Library/Fonts/Helvetica.ttc",
        "/System/Library/Fonts/SFNSText.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]
    for fp in font_paths:
        if Path(fp).exists():
            return ImageFont.truetype(fp, size)
    return ImageFont.load_default(size=size)


def build_comparison_grid(
    source_slides: dict[str, list[str]],
    sentences: list[str],
    output_path: str,
):
    """Build a comparison grid: rows = slides, columns = sources."""
    sources = list(source_slides.keys())
    num_slides = len(sentences)

    # Thumbnail size — large enough to actually compare quality
    thumb_w, thumb_h = 405, 720
    padding = 15
    header_h = 50
    label_w = 280

    grid_w = label_w + len(sources) * (thumb_w + padding) + padding
    grid_h = header_h + num_slides * (thumb_h + padding) + padding

    grid = Image.new("RGB", (grid_w, grid_h), "white")
    draw = ImageDraw.Draw(grid)
    font = _get_font(28)
    small_font = _get_font(18)

    # Draw column headers (source names)
    for col, source in enumerate(sources):
        x = label_w + col * (thumb_w + padding) + padding + thumb_w // 2
        draw.text((x, 10), source.upper(), fill="black", font=font, anchor="mt")

    # Draw rows
    for row in range(num_slides):
        y = header_h + row * (thumb_h + padding) + padding

        # Row label (truncated sentence)
        label = sentences[row][:30] + ("..." if len(sentences[row]) > 30 else "")
        draw.text((5, y + thumb_h // 2), label, fill="black", font=small_font, anchor="lm")

        # Thumbnails for each source
        for col, source in enumerate(sources):
            x = label_w + col * (thumb_w + padding) + padding
            slide_path = source_slides[source][row]
            try:
                img = Image.open(slide_path).convert("RGB")
                img = img.resize((thumb_w, thumb_h), Image.LANCZOS)
                grid.paste(img, (x, y))
            except Exception as e:
                draw.rectangle([x, y, x + thumb_w, y + thumb_h], outline="red")
                draw.text((x + 5, y + 5), f"Error: {e}", fill="red", font=small_font)

    grid.save(output_path, quality=95)
    print(f"\nComparison grid saved to: {output_path}")


def main():
    args = parse_args()

    # Create timestamped run folder
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    topic_slug = (args.topic or "manual")[:30].replace(" ", "_").lower()
    run_name = f"{timestamp}_{topic_slug}"
    output_dir = Path(args.output) / run_name
    output_dir.mkdir(parents=True, exist_ok=True)
    print(f"Run folder: {output_dir}")

    # Step 1: Get sentences (run graph once with stock to get sentences + keywords)
    initial_state: dict = {}
    if args.input:
        input_path = Path(args.input)
        if not input_path.exists():
            print(f"Error: file not found: {args.input}")
            sys.exit(1)
        sentences = [line.strip() for line in input_path.read_text().splitlines() if line.strip()]
        initial_state["sentences"] = sentences
    else:
        initial_state["topic"] = args.topic
        initial_state["count"] = args.count

    # Run once to get sentences + keywords (use stock to not waste gen credits)
    initial_state["image_source"] = "stock"
    print("--- Getting sentences and keywords ---")
    graph = build_graph()
    base_result = graph.invoke(initial_state)
    sentences = base_result["sentences"]
    keywords = base_result["keywords"]
    research = base_result.get("research", "")
    print(f"Sentences: {sentences}")
    print(f"Keywords: {keywords}")

    # Save run metadata
    run_meta = {
        "timestamp": timestamp,
        "topic": args.topic or "(manual input)",
        "count": args.count if args.topic else len(sentences),
        "sources": args.sources,
        "sentences": sentences,
        "keywords": keywords,
        "research": research,
    }
    (output_dir / "run_info.json").write_text(json.dumps(run_meta, indent=2))

    # Step 2: For each source, fetch images and compose slides
    source_slides: dict[str, list[str]] = {}

    for source in args.sources:
        print(f"\n--- Evaluating: {source} ---")
        source_dir = output_dir / source
        img_dir = source_dir / "images"
        slide_dir = source_dir / "slides"
        img_dir.mkdir(parents=True, exist_ok=True)
        slide_dir.mkdir(parents=True, exist_ok=True)

        # Override settings dirs temporarily
        orig_images = settings.output_dir
        settings.output_dir = source_dir
        settings.ensure_dirs()

        try:
            if source == "stock":
                # Re-use the already-fetched stock images from base run
                stock_images = list(base_result["image_paths"])
                for i, src_path in enumerate(stock_images):
                    dst = img_dir / f"slide_{i:03d}.jpg"
                    shutil.copy2(src_path, dst)
                    stock_images[i] = str(dst)
                image_paths = stock_images
            else:
                # Fetch with this source
                eval_state = {
                    "sentences": sentences,
                    "keywords": keywords,
                    "image_source": source,
                }
                from src.nodes.image_fetch import fetch_images
                result = fetch_images(eval_state)
                # Move images to source-specific dir
                image_paths = []
                for i, p in enumerate(result["image_paths"]):
                    dst = img_dir / Path(p).name
                    shutil.move(p, dst)
                    image_paths.append(str(dst))

            # Compose slides
            slides = []
            for i, (img_path, text) in enumerate(zip(image_paths, sentences)):
                slide = compose_slide(img_path, text, i)
                # Move to source dir
                dst = slide_dir / f"slide_{i:03d}.png"
                shutil.move(slide, dst)
                slides.append(str(dst))
        except Exception as e:
            print(f"  ERROR: {source} failed — {e}")
            slides = None

        settings.output_dir = orig_images  # restore before checking slides

        if slides:
            source_slides[source] = slides

    # Step 3: Build comparison grid
    if not source_slides:
        print("\nNo sources succeeded — nothing to compare.")
        sys.exit(1)
    grid_path = str(output_dir / "comparison.png")
    build_comparison_grid(source_slides, sentences, grid_path)

    print(f"\nEval complete! Results in: {output_dir}")
    print(f"  Per-source slides: {output_dir}/<source>/slides/")
    print(f"  Comparison grid:   {grid_path}")


if __name__ == "__main__":
    main()
