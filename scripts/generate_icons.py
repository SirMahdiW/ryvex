"""Generate the app icons used by src-tauri/tauri.conf.json (requires Pillow)."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parents[1] / "src-tauri" / "icons"
OUT.mkdir(parents=True, exist_ok=True)
BASE = 512


def font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for candidate in ("C:/Windows/Fonts/arialbd.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"):
        try:
            return ImageFont.truetype(candidate, size)
        except OSError:
            continue
    return ImageFont.load_default()


def artwork(size: int = BASE) -> Image.Image:
    image = Image.new("RGBA", (BASE, BASE))
    pixels = image.load()
    for y in range(BASE):
        for x in range(BASE):
            t = (x + y) / (2 * BASE)
            pixels[x, y] = (
                int(59 + 37 * t),
                int(130 + 35 * t),
                int(246 + 4 * t),
                255,
            )
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((56, 56, 456, 456), radius=108, outline=(255, 255, 255, 210), width=10)
    draw.text((244, 262), "t", font=font(320), fill=(255, 255, 255, 255), anchor="mm")
    draw.ellipse((338, 128, 374, 164), fill=(255, 255, 255, 255))
    return image.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    master = artwork()
    master.save(OUT / "icon.png")
    for size, name in ((32, "32x32.png"), (128, "128x128.png"), (256, "128x128@2x.png")):
        artwork(size).save(OUT / name)
    master.save(OUT / "icon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    master.save(OUT / "icon.icns", format="ICNS")
    print("Wrote icons to", OUT)


if __name__ == "__main__":
    main()
