"""Make every L2 icon and logo: L2 smiling up from the bottom of a green tile.

    uv run --with pillow python expo/scripts/l2-icon.py

Writes the iOS Icon Composer files (so the Home Screen can render them as glass, dark, clear and tinted), the flat app
icons, the Android and web icons, and the brand mark. Dev carries a band, so the two apps are easy to tell apart.
The colours and the smile are the ones in src/platform/sensory/l2-face/face-motion.ts.
"""
import json
import math
import shutil
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

EXPO = Path(__file__).resolve().parent.parent
ASSETS = EXPO / "assets"
BRAND = ASSETS / "brand"
WEB = EXPO / "public" / "icons"
SIZE = 1024
SCALE = 4  # draw large, then shrink, for smooth edges

TILE, TILE_DARK = "#1D7A45", "#0F2A1A"
DISCS = {"outer-ring": (80, "#43B36B"), "inner-ring": (70, "#69CA89"), "surface": (60, "#8FE0A6")}
INK = "#0C2B19"
CENTRE_X, CENTRE_Y, UNIT, TILT = 512, 1000, 620 / 80, -8
EYE_X, EYE_Y, EYE_WIDTH, EYE_HEIGHT, EYE_EDGE, LOWER_LID, SMILE = 26.9, -24, 15.6, 17.6, 2.7, 0.36, 0.62
CORNER = 230
DEV_BAND = "#2D6AC4"
FONTS = ["/System/Library/Fonts/SFNS.ttf", "/System/Library/Fonts/Helvetica.ttc"]


def eye(side: int) -> list[tuple[float, float]]:
    steps, top, bottom = 40, [], []
    turn = math.radians(TILT)
    for index in range(steps + 1):
        x = -math.cos(index / steps * math.pi)
        edge = math.sqrt(max(0, 1 - x * x))
        upper, lower = -edge, min(edge, 1 - 2 * LOWER_LID - SMILE * (1 - x * x) * 1.05)
        if lower - upper < 0.17:
            middle, half = (upper + lower) / 2, 0.085 * math.sqrt(edge + 0.02)
            upper, lower = middle - half, middle + half
        top.append((x, upper))
        bottom.append((x, lower))
    points = [(side * EYE_X + x * EYE_WIDTH, EYE_Y + y * EYE_HEIGHT) for x, y in top + bottom[::-1]]
    return [(CENTRE_X + (x * math.cos(turn) - y * math.sin(turn)) * UNIT, CENTRE_Y + (x * math.sin(turn) + y * math.cos(turn)) * UNIT) for x, y in points]


def shapes():
    return [*DISCS, "eyes"]


def layer(name: str, zoom: float = 1) -> Image.Image:
    mask = Image.new("L", (SIZE * SCALE, SIZE * SCALE), 0)
    draw = ImageDraw.Draw(mask)
    place = lambda x, y: ((SIZE / 2 + (x - SIZE / 2) * zoom) * SCALE, (SIZE / 2 + (y - SIZE / 2) * zoom) * SCALE)
    if name == "eyes":
        for side in (-1, 1):
            outline = [place(*point) for point in eye(side)]
            draw.polygon(outline, fill=255)
            soft = EYE_EDGE / 2 * UNIT * zoom * SCALE
            draw.line([*outline, outline[0]], fill=255, width=round(soft * 2))
            for x, y in outline:
                draw.ellipse((x - soft, y - soft, x + soft, y + soft), fill=255)
    else:
        reach = DISCS[name][0] * UNIT
        draw.ellipse((*place(CENTRE_X - reach, CENTRE_Y - reach), *place(CENTRE_X + reach, CENTRE_Y + reach)), fill=255)
    image = Image.new("RGBA", (SIZE, SIZE), INK if name == "eyes" else DISCS[name][1])
    image.putalpha(mask.resize((SIZE, SIZE), Image.LANCZOS))
    return image


def tile(zoom: float = 1, fill: str | None = TILE) -> Image.Image:
    image = Image.new("RGBA", (SIZE, SIZE), fill or (0, 0, 0, 0))
    for name in shapes():
        image.alpha_composite(layer(name, zoom))
    return image


def rounded(image: Image.Image) -> Image.Image:
    mask = Image.new("L", (SIZE * SCALE, SIZE * SCALE), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, SIZE * SCALE, SIZE * SCALE), CORNER * SCALE, fill=255)
    image = image.copy()
    image.putalpha(mask.resize((SIZE, SIZE), Image.LANCZOS))
    return image


def save(image: Image.Image, path: Path, size: int = SIZE):
    image.resize((size, size), Image.LANCZOS).save(path)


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
    top, bottom = int(SIZE * 0.09), int(SIZE * 0.24)
    strip = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    ImageDraw.Draw(strip).rectangle((0, top, SIZE, bottom), fill=DEV_BAND)
    label = Image.new("RGBA", (SIZE, SIZE), (255, 255, 255, 0))
    ImageDraw.Draw(label).text((SIZE / 2, (top + bottom) / 2), "DEV", font=font(int((bottom - top) * 0.62)), fill="white", anchor="mm")
    return strip, label


def solid(colour: str) -> str:
    return "extended-srgb:" + ",".join(f"{int(colour[i:i + 2], 16) / 255:.5f}" for i in (1, 3, 5)) + ",1.00000"


def composer_layer(name: str, glass: bool, grey: float):
    tinted = [{"appearance": "tinted", "value": {"solid": f"extended-gray:{grey:.5f},1.00000"}}]
    return {"name": name, "image-name": f"{name}.png", "glass": glass, "fill-specializations": tinted}


def write_composer(name: str, dev: bool):
    root = ASSETS / f"{name}.icon"
    shutil.rmtree(root, ignore_errors=True)
    (root / "Assets").mkdir(parents=True)
    images = {shape: layer(shape) for shape in shapes()}
    groups = [
        {"name": "Eyes", "layers": [composer_layer("eyes", False, 0.08)], "shadow": {"kind": "neutral", "opacity": 0}},
        {
            "name": "Face",
            "layers": [composer_layer("surface", False, 1), composer_layer("inner-ring", False, 0.72), composer_layer("outer-ring", True, 0.5)],
            "shadow": {"kind": "neutral", "opacity": 0.4},
        },
    ]
    if dev:
        images["band"], images["band-label"] = band()
        groups.insert(0, {
            "name": "Ribbon",
            "layers": [composer_layer("band-label", False, 1), composer_layer("band", False, 0.25)],
            "shadow": {"kind": "neutral", "opacity": 0.35},
        })
    for image_name, image in images.items():
        image.save(root / "Assets" / f"{image_name}.png")
    icon = {
        "fill-specializations": [
            {"value": {"solid": solid(TILE)}},
            {"appearance": "dark", "value": {"solid": solid(TILE_DARK)}},
            {"appearance": "tinted", "value": "automatic"},
        ],
        "groups": groups,
        "supported-platforms": {"squares": "shared"},
    }
    (root / "icon.json").write_text(json.dumps(icon, indent=2) + "\n")


def svg(corner: int, attributes: str, clip: bool) -> str:
    discs = "\n".join(f'    <circle cx="{CENTRE_X}" cy="{CENTRE_Y}" r="{radius * UNIT:g}" fill="{colour}"/>' for radius, colour in DISCS.values())
    eyes = "\n".join('    <path fill="{0}" stroke="{0}" stroke-width="{1:g}" stroke-linejoin="round" d="M{2}Z"/>'.format(INK, EYE_EDGE * UNIT, "L".join(f"{x:.1f} {y:.1f}" for x, y in eye(side))) for side in (-1, 1))
    tile_shape = f'<rect width="{SIZE}" height="{SIZE}"' + (f' rx="{corner}"' if corner else "")
    opened = '  <clipPath id="tile">' + tile_shape + '/></clipPath>\n  <g clip-path="url(#tile)">' if clip else "  <g>"
    return f"""<svg xmlns="http://www.w3.org/2000/svg" {attributes}viewBox="0 0 {SIZE} {SIZE}">
  <title>L2</title>
  <desc>A round green face smiling up from the bottom of a green tile.</desc>
{opened}
    {tile_shape} fill="{TILE}"/>
{discs}
{eyes}
  </g>
</svg>
"""


if __name__ == "__main__":
    write_composer("L2", dev=False)
    write_composer("L2-Dev", dev=True)
    full, mark = tile(), rounded(tile())
    full.convert("RGB").save(ASSETS / "app-icon.png")
    dev_icon = full.copy()
    for part in band():
        dev_icon.alpha_composite(part)
    dev_icon.convert("RGB").save(ASSETS / "app-icon-dev.png")
    tile(zoom=0.6, fill=None).save(ASSETS / "adaptive-icon.png")
    save(mark, ASSETS / "favicon.png", 192)
    save(full, WEB / "apple-touch-icon.png", 180)
    save(mark, WEB / "icon-192.png", 192)
    save(mark, WEB / "icon-512.png", 512)
    save(tile(zoom=0.82), WEB / "icon-maskable-512.png", 512)
    for size in (96, 256, 512):
        save(mark, BRAND / f"l2-mark-{size}.png", size)
    (BRAND / "l2-mark.svg").write_text(svg(CORNER, "", True))
    (BRAND / "l2-mark-bimi.svg").write_text(svg(0, 'version="1.2" baseProfile="tiny-ps" ', False))
    print("wrote the iOS, Android, web and brand icons")
