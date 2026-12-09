"""Make L2's iOS app icons as Icon Composer files, so iOS 26 can render them as
Liquid Glass and in the dark, clear and tinted Home Screen styles.

    uv run --with pillow python expo/scripts/l2-icon.py

Writes expo/assets/L2.icon and expo/assets/L2-Dev.icon. Each is a set of layers
(the face's rings, its eyes, and for Dev a band) plus icon.json, which tells
iOS how to light and tint them. The face uses the brand mark's proportions,
the same numbers as src/platform/sensory/l2-face/geometry.ts.
"""
import json
import math
import shutil
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ASSETS = Path(__file__).resolve().parent.parent / "assets"
SIZE = 1024
SCALE = 4  # draw large, then shrink, for smooth edges
CENTRE = SIZE / 2
# Brand mark units (assets/brand/l2-face-smile-transparent.svg); the face is 372 across.
FACE, INNER, SURFACE, EYE, EYE_SPACING, EYE_RISE = 372, 336, 296, 52, 78, 10
UNIT = 744 / FACE  # the face fills 744 of the 1024 canvas, as in the current icon
HAPPY_LOWER_LID = {"left": (20, 40), "right": (-20, 40)}  # rotation, position: expressions.ts `happy`

GREEN = {"outer": (0x33, 0x8A, 0x4A), "inner": (0x80, 0xC5, 0x8B), "surface": (0xBA, 0xDB, 0xBF)}
EYE_WHITE = (0xF9, 0xFB, 0xF6)
LIGHT_FILL = (0xF4, 0xF8, 0xFC)
DARK_FILL = (0x10, 0x1C, 0x15)
DEV_BAND = (45, 106, 196)
FONTS = ["/System/Library/Fonts/SFNS.ttf", "/System/Library/Fonts/Helvetica.ttc"]


def canvas():
    return Image.new("L", (SIZE * SCALE, SIZE * SCALE), 0)


def finish(mask: Image.Image, colour) -> Image.Image:
    alpha = mask.resize((SIZE, SIZE), Image.LANCZOS)
    layer = Image.new("RGBA", (SIZE, SIZE), colour + (0,))
    layer.putalpha(alpha)
    return layer


def disc(draw: ImageDraw.ImageDraw, diameter_units: float, fill: int):
    r = diameter_units / 2 * UNIT * SCALE
    c = CENTRE * SCALE
    draw.ellipse((c - r, c - r, c + r, c + r), fill=fill)


def ring(outer_units: float, inner_units: float) -> Image.Image:
    mask = canvas()
    draw = ImageDraw.Draw(mask)
    disc(draw, outer_units, 255)
    disc(draw, inner_units, 0)
    return mask


def eyes() -> Image.Image:
    mask = canvas()
    draw = ImageDraw.Draw(mask)
    d = EYE * UNIT * SCALE
    cy = (CENTRE - EYE_RISE * UNIT) * SCALE
    for side, sign in (("left", -1), ("right", 1)):
        cx = (CENTRE + sign * EYE_SPACING / 2 * UNIT) * SCALE
        eye = canvas()
        ImageDraw.Draw(eye).ellipse((cx - d / 2, cy - d / 2, cx + d / 2, cy + d / 2), fill=255)
        # The lower lid, as the face draws it: a band whose top edge sits `position`% up the eye, turned about its centre.
        rotation, position = HAPPY_LOWER_LID[side]
        edge = (0.5 - position / 100) * d
        a = math.radians(rotation)
        points = [(x, y) for x, y in ((-d, edge), (d, edge), (d, edge + d), (-d, edge + d))]
        lid = [(cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a)) for x, y in points]
        ImageDraw.Draw(eye).polygon(lid, fill=0)
        mask.paste(255, mask=eye)
    return mask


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


def band() -> tuple[Image.Image, Image.Image]:
    # Above the bottom curve of the iOS squircle mask, as on the old Dev icon.
    top, bottom = int(SIZE * 0.775), int(SIZE * 0.925)
    strip = Image.new("RGBA", (SIZE, SIZE), DEV_BAND + (0,))
    ImageDraw.Draw(strip).rectangle((0, top, SIZE, bottom), fill=DEV_BAND + (255,))
    label = Image.new("RGBA", (SIZE, SIZE), (255, 255, 255, 0))
    draw = ImageDraw.Draw(label)
    face = font(int((bottom - top) * 0.62))
    box = draw.textbbox((0, 0), "DEV", font=face)
    x = (SIZE - (box[2] - box[0])) / 2 - box[0]
    y = (top + bottom) / 2 - (box[3] - box[1]) / 2 - box[1]
    draw.text((x, y), "DEV", font=face, fill=(255, 255, 255, 255))
    return strip, label


def srgb(rgb) -> str:
    return "extended-srgb:" + ",".join(f"{v / 255:.5f}" for v in rgb) + ",1.00000"


def tinted(grey: float, alpha: float = 1.0):
    return [{"appearance": "tinted", "value": {"solid": f"extended-gray:{grey:.5f},{alpha:.5f}"}}]


def layer(name: str, glass: bool, grey: float, alpha: float = 1.0):
    return {"name": name, "image-name": f"{name}.png", "glass": glass, "fill-specializations": tinted(grey, alpha)}


def write(name: str, dev: bool):
    root = ASSETS / f"{name}.icon"
    shutil.rmtree(root, ignore_errors=True)
    (root / "Assets").mkdir(parents=True)
    images = {
        "eyes": finish(eyes(), EYE_WHITE),
        "surface": finish(ring(SURFACE, 0), GREEN["surface"]),
        "inner-ring": finish(ring(INNER, SURFACE), GREEN["inner"]),
        "outer-ring": finish(ring(FACE, INNER), GREEN["outer"]),
    }
    # Front to back: the eyes float in front of the face, which sits on the background.
    groups = [
        {"name": "Eyes", "layers": [layer("eyes", True, 1.0)], "shadow": {"kind": "neutral", "opacity": 0.3}},
        {
            "name": "Face",
            "layers": [layer("surface", False, 0.62, 0.55), layer("inner-ring", False, 0.85, 0.7), layer("outer-ring", True, 1.0)],
            "translucency": {"enabled": True, "value": 0.15},
            "shadow": {"kind": "neutral", "opacity": 0.4},
        },
    ]
    if dev:
        strip, label = band()
        images["band"], images["band-label"] = strip, label
        groups.insert(0, {
            "name": "Ribbon",
            "layers": [layer("band-label", False, 1.0), layer("band", False, 0.25, 0.85)],
            "shadow": {"kind": "neutral", "opacity": 0.35},
        })
    for image_name, image in images.items():
        image.save(root / "Assets" / f"{image_name}.png")
    icon = {
        "fill-specializations": [
            {"value": {"solid": srgb(LIGHT_FILL)}},
            {"appearance": "dark", "value": {"solid": srgb(DARK_FILL)}},
            {"appearance": "tinted", "value": "automatic"},
        ],
        "groups": groups,
        "supported-platforms": {"squares": "shared"},
    }
    (root / "icon.json").write_text(json.dumps(icon, indent=2) + "\n")
    print(f"wrote assets/{name}.icon")


if __name__ == "__main__":
    write("L2", dev=False)
    write("L2-Dev", dev=True)
