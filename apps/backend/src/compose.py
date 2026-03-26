import re
import textwrap
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from src.config import settings

# Font priority: bold condensed fonts that pop on TikTok
_FONT_PATHS = {
    "light": [
        "/System/Library/Fonts/Helvetica.ttc",
        "/System/Library/Fonts/SFNS.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ],
    "medium": [
        "/System/Library/Fonts/SFNS.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ],
    "bold": [
        "/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/System/Library/Fonts/Avenir Next Condensed.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ],
    "black": [
        "/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ],
}

DEFAULT_STYLE = {
    "fontSize": 58,
    "fontWeight": "bold",
    "textColor": "#ffffff",
    "strokeSize": 0,
    "strokeColor": "#000000",
    "labelColor": "#ffc83c",
    "background": "dark_box",
    "position": "top",
}


def _hex_to_rgb(hex_color: str) -> tuple[int, int, int]:
    h = hex_color.lstrip("#")
    return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))


def _get_font(size: int, weight: str = "bold") -> ImageFont.FreeTypeFont:
    paths = _FONT_PATHS.get(weight, _FONT_PATHS["bold"])
    for fp in paths:
        if Path(fp).exists():
            return ImageFont.truetype(fp, size)
    return ImageFont.load_default(size=size)


def _split_label_body(text: str) -> tuple[str, str]:
    match = re.match(r'^((?:Fact|Tip|Rule|Step|Key|Point|Myth)\s*\d*)\s*[:\-]\s*(.+)$', text, re.IGNORECASE)
    if match:
        return match.group(1).upper(), match.group(2).upper()
    return "", text.upper()


def _draw_text_with_stroke(
    draw: ImageDraw.ImageDraw,
    x: int, y: int,
    text: str,
    font: ImageFont.FreeTypeFont,
    fill: tuple,
    stroke_color: tuple,
    stroke_width: int,
):
    if stroke_width > 0:
        draw.text((x, y), text, font=font, fill=fill,
                  stroke_width=stroke_width, stroke_fill=stroke_color)
    else:
        draw.text((x, y), text, font=font, fill=fill)


def compose_slide(image_path: str, text: str, index: int, style: dict | None = None) -> str:
    """Compose a slide with customizable text styling."""
    s = {**DEFAULT_STYLE, **(style or {})}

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

    # --- Parse style ---
    body_font_size = s["fontSize"]
    label_font_size = int(body_font_size * 0.72)
    font_weight = s["fontWeight"]
    text_color = _hex_to_rgb(s["textColor"])
    stroke_size = s["strokeSize"]
    stroke_color = _hex_to_rgb(s["strokeColor"])
    label_color = _hex_to_rgb(s["labelColor"])
    bg_mode = s["background"]
    position = s["position"]

    # --- Split label from body ---
    label, body = _split_label_body(text)

    label_font = _get_font(label_font_size, font_weight)
    body_font = _get_font(body_font_size, font_weight)

    # Word wrap body text
    max_chars = max(14, int(38 * 58 / max(body_font_size, 1)))
    wrapped = textwrap.fill(body, width=max_chars)
    body_lines = wrapped.split("\n")

    if len(body_lines) > 4:
        smaller = int(body_font_size * 0.82)
        body_font = _get_font(smaller, font_weight)
        max_chars = max(16, int(38 * 58 / max(smaller, 1)))
        wrapped = textwrap.fill(body, width=max_chars)
        body_lines = wrapped.split("\n")

    # --- Measure text block ---
    label_line_height = int(label_font_size * 1.4)
    body_line_height = int(body_font_size * 1.3)
    spacing_after_label = 12

    total_text_h = 0
    if label:
        total_text_h += label_line_height + spacing_after_label
    total_text_h += len(body_lines) * body_line_height

    # --- Position ---
    pad_x = 50
    pad_top = 36
    pad_bottom = 40

    box_w = target_w - pad_x * 2
    box_h = total_text_h + pad_top + pad_bottom

    if position == "top":
        box_y = 80
    elif position == "center":
        box_y = (target_h - box_h) // 2
    else:  # bottom
        box_y = target_h - box_h - 80

    box_x = pad_x

    # --- Background ---
    if bg_mode == "dark_box":
        box_layer = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
        box_draw = ImageDraw.Draw(box_layer)
        box_draw.rounded_rectangle(
            [box_x, box_y, box_x + box_w, box_y + box_h],
            radius=24,
            fill=(15, 15, 15, 220),
        )
        img = Image.alpha_composite(img, box_layer)
    elif bg_mode == "highlight":
        # Snapchat-style: individual line background highlights
        draw_temp = ImageDraw.Draw(img)
        cursor = box_y + pad_top
        highlight_layer = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
        hl_draw = ImageDraw.Draw(highlight_layer)

        if label:
            bbox = draw_temp.textbbox((0, 0), label, font=label_font)
            tw = bbox[2] - bbox[0]
            lx = (target_w - tw) // 2
            hl_draw.rounded_rectangle(
                [lx - 12, cursor - 4, lx + tw + 12, cursor + label_font_size + 8],
                radius=8, fill=(15, 15, 15, 200),
            )
            cursor += label_line_height + spacing_after_label

        for line in body_lines:
            bbox = draw_temp.textbbox((0, 0), line, font=body_font)
            tw = bbox[2] - bbox[0]
            lx = (target_w - tw) // 2
            hl_draw.rounded_rectangle(
                [lx - 14, cursor - 4, lx + tw + 14, cursor + body_font_size + 8],
                radius=8, fill=(15, 15, 15, 200),
            )
            cursor += body_line_height

        img = Image.alpha_composite(img, highlight_layer)
    # bg_mode == "none": no background

    # --- Draw text ---
    draw = ImageDraw.Draw(img)
    cursor_y = box_y + pad_top

    if label:
        bbox = draw.textbbox((0, 0), label, font=label_font)
        text_w = bbox[2] - bbox[0]
        x = (target_w - text_w) // 2
        _draw_text_with_stroke(draw, x, cursor_y, label, label_font, label_color, stroke_color, stroke_size)
        cursor_y += label_line_height + spacing_after_label

    for line in body_lines:
        bbox = draw.textbbox((0, 0), line, font=body_font)
        text_w = bbox[2] - bbox[0]
        x = (target_w - text_w) // 2
        _draw_text_with_stroke(draw, x, cursor_y, line, body_font, text_color, stroke_color, stroke_size)
        cursor_y += body_line_height

    # Gold accent bar (only for dark_box mode)
    if bg_mode == "dark_box":
        accent_color = label_color
        accent_w = min(box_w - 100, 320)
        accent_x = (target_w - accent_w) // 2
        accent_y = box_y + box_h - 12
        draw.rounded_rectangle(
            [accent_x, accent_y, accent_x + accent_w, accent_y + 4],
            radius=2,
            fill=(*accent_color, 255),
        )

    output_path = settings.slides_dir / f"slide_{index:03d}.png"
    img.convert("RGB").save(output_path, quality=95)
    return str(output_path)
