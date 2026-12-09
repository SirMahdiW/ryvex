"""Generate every RYVEX icon: Windows/Tauri, Android launcher and web/PWA.

The mark is a geometric "R" in neon lime on a graphite tile, with a signal dot
top-right. It stays readable down to 16 px and matches src/components/BrandMark.tsx.

Requires Pillow:  python scripts/generate_icons.py
"""

from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
TAURI_OUT = ROOT / "src-tauri" / "icons"
ANDROID_RES = ROOT / "src-tauri" / "gen" / "android" / "app" / "src" / "main" / "res"
PUBLIC_OUT = ROOT / "public"

GRAPHITE = (10, 10, 11, 255)
GRAPHITE_SOFT = (18, 18, 20, 255)
LIME = (30, 215, 96, 255)
LIME_DIM = (22, 170, 74, 255)
BASE = 1024


def _font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for candidate in (
        "C:/Windows/Fonts/ariblk.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ):
        try:
            return ImageFont.truetype(candidate, size)
        except OSError:
            continue
    return ImageFont.load_default()


def _round_mask(size: int, radius: int) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return mask


def _mark(draw: ImageDraw.ImageDraw, size: int, color=LIME) -> None:
    """The R with its signal dot, positioned inside a square of `size`."""
    scale = size / 24.0
    points = [
        (6.2, 19.4), (6.2, 5.2), (12.3, 5.2),
    ]
    del points  # the letter is drawn from primitives for crisp small sizes

    left = 6.0 * scale
    top = 5.0 * scale
    width = 12.0 * scale
    stroke = 2.9 * scale

    # stem
    draw.rounded_rectangle(
        (left, top, left + stroke, top + 14.6 * scale), radius=stroke * 0.45, fill=color
    )
    # bowl
    bowl_box = (left, top, left + width, top + 8.4 * scale)
    draw.arc(bowl_box, start=-90, end=90, fill=color, width=int(stroke))
    # diagonal leg
    draw.line(
        (left + width * 0.5, top + 7.4 * scale, left + width, top + 14.6 * scale),
        fill=color,
        width=int(stroke * 1.05),
    )
    # signal dot
    r = 1.55 * scale
    cx, cy = left + width - 0.6 * scale, top + 1.4 * scale
    draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=color)


def artwork(size: int, *, tile: bool = True, mark_ratio: float = 0.78) -> Image.Image:
    image = Image.new("RGBA", (BASE, BASE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)

    if tile:
        radius = int(BASE * 0.235)
        draw.rounded_rectangle((0, 0, BASE - 1, BASE - 1), radius=radius, fill=GRAPHITE)
        # lime aurora in the lower right corner, clipped by the tile
        glow = Image.new("RGBA", (BASE, BASE), (0, 0, 0, 0))
        gd = ImageDraw.Draw(glow)
        gd.ellipse((BASE * 0.55, BASE * 0.62, BASE * 1.25, BASE * 1.35), fill=(*LIME_DIM[:3], 70))
        glow = glow.filter(ImageFilter.GaussianBlur(BASE * 0.16))
        image.alpha_composite(glow)
        # keep the corners clean again
        image.putalpha(_round_mask(BASE, radius))
        draw = ImageDraw.Draw(image)
        draw.rounded_rectangle((0, 0, BASE - 1, BASE - 1), radius=radius, outline=(*LIME[:3], 38), width=int(BASE * 0.004))

    mark = Image.new("RGBA", (BASE, BASE), (0, 0, 0, 0))
    md = ImageDraw.Draw(mark)
    inner = int(BASE * mark_ratio)
    md_scale = inner / 24.0
    _mark(md, inner, LIME)
    offset = (BASE - inner) // 2
    mark = mark.crop((0, 0, inner, inner))
    image.alpha_composite(mark, (offset, offset))

    return image.resize((size, size), Image.Resampling.LANCZOS)


def foreground(size: int) -> Image.Image:
    """Adaptive-icon foreground: mark only, inside the 66% safe zone."""
    mark = artwork(size, tile=False, mark_ratio=0.5)
    return mark


def main() -> None:
    TAURI_OUT.mkdir(parents=True, exist_ok=True)
    PUBLIC_OUT.mkdir(parents=True, exist_ok=True)

    master = artwork(BASE)
    master.save(TAURI_OUT / "icon.png")
    artwork(512).save(TAURI_OUT / "128x128@2x.png")
    artwork(128).save(TAURI_OUT / "128x128.png")
    artwork(32).save(TAURI_OUT / "32x32.png")
    master.save(TAURI_OUT / "icon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    master.save(TAURI_OUT / "icon.icns", format="ICNS")

    densities = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
    for name, px in densities.items():
        folder = ANDROID_RES / f"mipmap-{name}"
        folder.mkdir(parents=True, exist_ok=True)
        square = artwork(px)
        square.save(folder / "ic_launcher.png")
        round_icon = square.copy()
        round_icon.putalpha(_round_mask(px, px // 2))
        round_icon.save(folder / "ic_launcher_round.png")
        foreground(px * 2).save(folder / "ic_launcher_foreground.png")

    master.resize((512, 512), Image.Resampling.LANCZOS).save(PUBLIC_OUT / "icon-512.png")
    master.resize((192, 192), Image.Resampling.LANCZOS).save(PUBLIC_OUT / "icon-192.png")
    master.resize((180, 180), Image.Resampling.LANCZOS).save(PUBLIC_OUT / "apple-touch-icon.png")
    artwork(32).save(PUBLIC_OUT / "favicon-32.png")
    maskable = artwork(512)
    maskable.save(PUBLIC_OUT / "maskable-512.png")

    (PUBLIC_OUT / "favicon.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">'
        '<rect width="32" height="32" rx="8" fill="#0a0a0b"/>'
        '<g transform="translate(4 4) scale(1)">'
        '<path fill="#1ed760" d="M6.2 19.4V5.2h6.1c2.9 0 4.8 1.6 4.8 4.2 0 2-1.2 3.4-3.1 3.9l3.6 6.1h-3.4l-3.2-5.6H9.3v5.6z"/>'
        '<circle cx="18.3" cy="6.4" r="1.7" fill="#1ed760"/>'
        "</g></svg>",
        encoding="utf-8",
    )
    print("Wrote RYVEX icons to", TAURI_OUT, ANDROID_RES, PUBLIC_OUT)


if __name__ == "__main__":
    main()
