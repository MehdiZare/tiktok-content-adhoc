import re
import textwrap
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from src.config import settings

# Font priority: bold condensed fonts that pop on TikTok
_FONT_BOLD_PATHS = [
    "/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/System/Library/Fonts/Avenir Next Condensed.ttc",
    "/System/Library/Fonts/SFNS.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]

# Colors
LABEL_COLOR = (255, 200, 60)       # Gold/yellow for the label (Fact 1, Tip 2, etc.)
BODY_COLOR = (255, 255, 255)       # White for the body text
BOX_COLOR = (15, 15, 15, 220)      # Near-black, high opacity
ACCENT_COLOR = (255, 200, 60)      # Gold accent bar


def _get_font(size: int) -> ImageFont.FreeTypeFont:
    """Get the best available bold font."""
    for fp in _FONT_BOLD_PATHS:
        if Path(fp).exists():
            return ImageFont.truetype(fp, size)
    return ImageFont.load_default(size=size)


def _split_label_body(text: str) -> tuple[str, str]:
    """Split text like 'Fact 1: Save 50-70%' into ('FACT 1', 'SAVE 50-70%')."""
    match = re.match(r'^((?:Fact|Tip|Rule|Step|Key|Point|Myth)\s*\d*)\s*[:\-]\s*(.+)$', text, re.IGNORECASE)
    if match:
        return match.group(1).upper(), match.group(2).upper()
    return "", text.upper()


def compose_slide(image_path: str, text: str, index: int) -> str:
    """Compose a TikTok-style slide with label + body text at the top."""
    img = Image.open(image_path).convert("RGB")

    # Resize and center-crop to target dimensions
    target_w, target_h = settings.width, settings.height
    img_ratio = img.width / img.height
    target_ratio = target_w / target_h

    if img_ratio > target_ratio:
        new_h = target_h
        new_w = int(target_h * img_ratio)
    else:
        new_w = target_w
        new_h = int(target_w / img_ratio)

    img = img.resize((new_w, new_h), Image.LANCZOS)
    left = (new_w - target_w) // 2
    top = (new_h - target_h) // 2
    img = img.crop((left, top, left + target_w, top + target_h))
    img = img.convert("RGBA")

    # --- Split label from body ---
    label, body = _split_label_body(text)

    label_font_size = 42
    body_font_size = 58
    label_font = _get_font(label_font_size)
    body_font = _get_font(body_font_size)

    # Word wrap body text
    max_chars = 22
    wrapped = textwrap.fill(body, width=max_chars)
    body_lines = wrapped.split("\n")

    if len(body_lines) > 3:
        body_font_size = 48
        body_font = _get_font(body_font_size)
        max_chars = 26
        wrapped = textwrap.fill(body, width=max_chars)
        body_lines = wrapped.split("\n")

    # --- Measure text block ---
    temp_draw = ImageDraw.Draw(img)
    label_line_height = int(label_font_size * 1.4)
    body_line_height = int(body_font_size * 1.3)
    spacing_after_label = 12

    total_text_h = 0
    if label:
        total_text_h += label_line_height + spacing_after_label
    total_text_h += len(body_lines) * body_line_height

    # --- Rounded background box at top ---
    pad_x = 50
    pad_top = 36
    pad_bottom = 40
    margin_top = 80

    box_w = target_w - pad_x * 2
    box_h = total_text_h + pad_top + pad_bottom
    box_x = pad_x
    box_y = margin_top

    box_layer = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    box_draw = ImageDraw.Draw(box_layer)
    box_draw.rounded_rectangle(
        [box_x, box_y, box_x + box_w, box_y + box_h],
        radius=24,
        fill=BOX_COLOR,
    )
    img = Image.alpha_composite(img, box_layer)

    # --- Draw text ---
    draw = ImageDraw.Draw(img)
    cursor_y = box_y + pad_top

    # Label line (gold)
    if label:
        bbox = draw.textbbox((0, 0), label, font=label_font)
        text_w = bbox[2] - bbox[0]
        x = (target_w - text_w) // 2
        draw.text((x, cursor_y), label, fill=LABEL_COLOR, font=label_font)
        cursor_y += label_line_height + spacing_after_label

    # Body lines (white)
    for line in body_lines:
        bbox = draw.textbbox((0, 0), line, font=body_font)
        text_w = bbox[2] - bbox[0]
        x = (target_w - text_w) // 2
        draw.text((x, cursor_y), line, fill=BODY_COLOR, font=body_font)
        cursor_y += body_line_height

    # Gold accent bar at the bottom of the box
    accent_w = min(box_w - 100, 320)
    accent_x = (target_w - accent_w) // 2
    accent_y = box_y + box_h - 12
    draw.rounded_rectangle(
        [accent_x, accent_y, accent_x + accent_w, accent_y + 4],
        radius=2,
        fill=ACCENT_COLOR,
    )

    output_path = settings.slides_dir / f"slide_{index:03d}.png"
    img.convert("RGB").save(output_path, quality=95)
    return str(output_path)
