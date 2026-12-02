"""Make the L2 Dev and L2 Beta icons: the L2 icon with a DEV or BETA band, so
the three apps are easy to tell apart on the Home Screen.

    uv run --with pillow python expo/scripts/variant-icons.py

Reads expo/assets/app-icon.png and writes app-icon-dev.png and
app-icon-beta.png next to it. Run it again whenever the L2 icon changes.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ASSETS = Path(__file__).resolve().parent.parent / "assets"
SIZE = 1024
VARIANTS = {
    "dev": {"label": "DEV", "band": (45, 106, 196), "ink": (255, 255, 255)},
    "beta": {"label": "BETA", "band": (214, 169, 79), "ink": (22, 16, 9)},
}
FONTS = ["/System/Library/Fonts/SFNS.ttf", "/System/Library/Fonts/Helvetica.ttc"]


def font(size: int) -> ImageFont.FreeTypeFont:
    for path in FONTS:
        if Path(path).exists():
            loaded = ImageFont.truetype(path, size, index=1) if path.endswith(".ttc") else ImageFont.truetype(path, size)
            try:
                loaded.set_variation_by_name("Bold")
            except Exception:
                pass
            return loaded
    return ImageFont.load_default(size)


def main() -> None:
    base = Image.open(ASSETS / "app-icon.png").convert("RGBA").resize((SIZE, SIZE), Image.LANCZOS)
    # Above the bottom curve of the iOS squircle mask.
    top, bottom = int(SIZE * 0.775), int(SIZE * 0.925)
    label_font = font(int((bottom - top) * 0.62))
    for name, cfg in VARIANTS.items():
        icon = base.copy()
        draw = ImageDraw.Draw(icon)
        draw.rectangle((0, top, SIZE, bottom), fill=cfg["band"])
        box = draw.textbbox((0, 0), cfg["label"], font=label_font)
        x = (SIZE - (box[2] - box[0])) / 2 - box[0]
        y = (top + bottom) / 2 - (box[3] - box[1]) / 2 - box[1]
        draw.text((x, y), cfg["label"], font=label_font, fill=cfg["ink"])
        # App Store icons can't have transparency.
        flat = Image.new("RGB", icon.size, (255, 255, 255))
        flat.paste(icon, mask=icon.split()[3])
        flat.save(ASSETS / f"app-icon-{name}.png")
        print(f"wrote assets/app-icon-{name}.png")


if __name__ == "__main__":
    main()
