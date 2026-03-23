#!/usr/bin/env python3
"""TikTok Slideshow Generator CLI."""
import argparse
import sys
from pathlib import Path

from src.config import settings
from src.graph import build_graph
from src.compose import compose_slide
from src.video import build_video


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Generate TikTok slideshow videos")

    input_group = parser.add_mutually_exclusive_group(required=True)
    input_group.add_argument(
        "--input", type=str, help="Path to text file with one sentence per line"
    )
    input_group.add_argument(
        "--topic", type=str, help="Topic to generate sentences about"
    )

    parser.add_argument("--count", type=int, default=5, help="Number of sentences to generate (with --topic)")
    parser.add_argument("--image-source", choices=["stock", "fireworks", "replicate"], default="stock", help="Image source")
    parser.add_argument("--music", type=str, help="Path to background music file (.mp3)")
    parser.add_argument("--voiceover", action="store_true", help="Generate voiceover narration using ElevenLabs")
    parser.add_argument("--voice-id", type=str, default="JBFqnCBsd6RMkjVDRZzb", help="ElevenLabs voice ID")
    parser.add_argument("--duration", type=float, default=4.0, help="Seconds per slide (ignored if --voiceover)")
    parser.add_argument("--output", type=str, default="output/slideshow.mp4", help="Output video path")

    return parser.parse_args()


def main():
    args = parse_args()

    # Build initial state for the graph
    initial_state = {"image_source": args.image_source}

    if args.input:
        input_path = Path(args.input)
        if not input_path.exists():
            print(f"Error: file not found: {args.input}")
            sys.exit(1)
        sentences = [line.strip() for line in input_path.read_text().splitlines() if line.strip()]
        initial_state["sentences"] = sentences
        print(f"Loaded {len(sentences)} sentences from {args.input}")
    else:
        initial_state["topic"] = args.topic
        initial_state["count"] = args.count
        print(f"Generating {args.count} sentences about: {args.topic}")

    # Run LangGraph pipeline: sentences → keywords → images
    print("\n--- Running content pipeline ---")
    graph = build_graph()
    result = graph.invoke(initial_state)

    sentences = result["sentences"]
    image_paths = result["image_paths"]
    print(f"\nGot {len(sentences)} sentences and {len(image_paths)} images")

    # Compose slides (text overlay on images)
    print("\n--- Composing slides ---")
    settings.ensure_dirs()
    slide_paths = []
    for i, (img_path, text) in enumerate(zip(image_paths, sentences)):
        print(f"  Composing slide {i+1}/{len(sentences)}")
        slide = compose_slide(img_path, text, i)
        slide_paths.append(slide)

    # Generate voiceover if requested
    voiceover_paths = None
    if args.voiceover:
        print("\n--- Generating voiceover ---")
        from src.voiceover import generate_voiceover
        voiceover_paths = generate_voiceover(sentences, voice_id=args.voice_id)

    # Build video
    print("\n--- Building video ---")
    output = build_video(
        slide_paths=slide_paths,
        output=args.output,
        music=args.music,
        voiceover_paths=voiceover_paths,
        duration_per_slide=args.duration,
    )
    print(f"\nDone! Video saved to: {output}")


if __name__ == "__main__":
    main()
