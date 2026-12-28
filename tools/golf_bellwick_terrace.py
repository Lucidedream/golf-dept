"""Run on macOS with Pillow, rsvg-convert and Xcode. Add --proofs DIR for native frames."""

import argparse
import io
import random
import subprocess
import tempfile
from pathlib import Path
from xml.etree import ElementTree as ET

from PIL import Image, ImageDraw, ImageFont

from golf_major_icons import CATALOG, LANCZOS, save_image

TOOLS = Path(__file__).resolve().parent
SVG = ET.parse(TOOLS / "bellwick_terrace.svg")
SOURCE = "A6D6CD FFE9AF 59958A 348988 6AB5AA 497F62 92B66F 568E60 A4BE70 D9DB8B 326954 103946".split()
# Par, foot position, height, shadow, then sky to foreground in SVG ink order.
PRINTS = {
    "Frost": (4, 703, 111, "98b7c6", "99bed7 fff0bb 6995ac 386982 6d9eb3 447491 b3d1dd 82a7bb d3e8ec fff8e8 264966 132e4a"),
    "Heart": (5, 198, 112, "b67271", "f8c4ae fff1c0 bf7274 96495c c77f81 984b58 e1a889 b86569 e3ad8c f6d397 722a45 50142d"),
    "Clover": (3, 704, 114, "578b4d", "9dcfbc ffe884 448c70 19685d 51a58b 1d6451 86b952 4b904b 99c35a d7e48b 144538 063c32"),
    "Masters": (4, 701, 112, "63954f", "9ad5ad ffe273 578d70 267665 66b8a0 267052 8bb563 498851 a8bf62 d5dc84 104631 073f30"),
    "Pga": (4, 707, 112, "a28147", "edbb7b ffe5a0 a87656 406777 709394 706b41 d6aa59 9c8748 dcbc67 e8d78a 4c503c 122f49"),
    "Us": (5, 204, 107, "62855b", "93c6d5 ffe092 508292 265c79 568d9f 336359 9fba67 538163 b1c76c dddf94 224759 112f4b"),
    "Links": (5, 705, 108, "798546", "a7c8cb fce3a1 67858b 395e70 719199 3a695f 9eae60 68844c b3bc63 dcd784 294b46 173b48"),
    "Summer": (5, 204, 108, "739848", "65cfd0 ffe16b 318e93 008e99 21b7b0 287966 9ebf53 529751 bace63 e3e68e 07565a 063f4a"),
    "Club": (4, 705, 112, "81884e", "d4c38a ffdb83 788463 346959 668d79 305b42 9ba65b 667e41 bdc26a e8d589 1b493c 10372d"),
    "Spooky": (3, 203, 114, "8d7786", "635477 ffc264 463958 302c51 655472 423657 94859d 675778 a994a4 dcc5aa 342845 241933"),
    "Harvest": (5, 704, 109, "ac7945", "ecaa6d ffe4a0 a36042 42605a 789081 824a36 d6984a a76137 dfac55 e9cb7a 633628 46231e"),
    "Christmas": (3, 710, 115, "8cb1ab", "20515c ffe49d 427177 235563 52878b 225657 a0c1b4 79a197 cbe0cd fff4d9 154847 092f33"),
}


def raster(content):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="1350" height="525" viewBox="0 0 900 350">{content}</svg>'
    png = subprocess.check_output(["rsvg-convert"], input=svg.encode())
    return Image.open(io.BytesIO(png)).convert("RGBA")


def flowers():
    rng = random.Random(24)
    out = []
    for x, y, k in [(0, 282, 1.2), (70, 296, .9), (132, 313, .65), (900, 279, 1.2), (829, 299, .8), (774, 320, .5)]:
        out.append(f'<g transform="translate({x} {y}) scale({k})">')
        out.append('<path d="M-72 72V15Q-68 -10 -42 0Q-20 -34 6 -14Q36 -23 45 4Q66 0 75 55Z" fill="#104631"/>')
        for _ in range(48):
            u, v, angle = rng.uniform(-57, 57), rng.uniform(0, 50), rng.randrange(360)
            ink = rng.choice(["317455", "649746", "073f30"])
            out.append(f'<path transform="translate({u} {v}) rotate({angle})" d="M0 0Q1 -10 17 -13Q14 -1 0 0" fill="#{ink}"/>')
        for _ in range(20):
            u = rng.uniform(-54, 54)
            v = rng.uniform(-12, 24) + abs(u) * .3
            color = rng.choice(["f2737a", "dd4058", "ffb4a1", "db3757"])
            out.append(f'<g transform="translate({u} {v}) scale({rng.uniform(.5, 1.3)})" fill="#{color}">')
            for angle in range(0, 360, 72):
                out.append(f'<ellipse transform="rotate({angle})" cy="-4" rx="3.7" ry="5"/>')
            out.append('<circle r="2" fill="#ffe48a"/></g>')
        out.append("</g>")
    return "".join(out)


def print_layers(name, grain):
    par, x, height, shadow, inks = PRINTS[name]
    palette = dict(zip(SOURCE, inks.split(), strict=True))
    if name == "Summer":
        palette["FFF5DD"] = "ffd58d"

    def layer(key):
        group = ET.fromstring(ET.tostring(SVG.find(f"./*[@id='{key}']")))
        for item in group.iter():
            if key != "house":
                ink = item.get("fill", "").lstrip("#")
                if ink in palette:
                    item.set("fill", "#" + palette[ink])
            elif name in ("Christmas", "Spooky"):
                if item.get("class") == "pane":
                    item.set("fill", "#ffda79" if item.get("height") else "#ffb452")
                if item.get("stroke") == "#ffe2a5":
                    item.set("stroke", "#874d30")
        return ET.tostring(group, encoding="unicode")

    land = layer("land") + layer("house")
    if name in ("Christmas", "Frost"):
        land += ('<path fill="#fff5dd" d="M264 136L307 93H424L414 100H308L277 136Z'
                 'M476 93H593L636 136H625L590 100H486ZM398 112L450 76L502 112L490 111L450 84L410 112Z"/>')
    figure = f"Par{par if par != 3 else ''}Figure{name}"
    image = Image.open(CATALOG / f"{figure}.imageset/{figure}.png").convert("RGBA")
    image = image.crop(image.getbbox())
    width = round(height * image.width / image.height)
    image = image.resize((round(width * 1.5), round(height * 1.5)), LANCZOS)
    land += layer("green") + f'<ellipse cx="{x-13}" cy="304" rx="{width*.59}" ry="5" fill="#{shadow}"/>'
    front = raster(land)
    front.alpha_composite(image, (round((x - width / 2) * 1.5), round((303 - height) * 1.5)))
    if name == "Masters":
        front.alpha_composite(raster(flowers()))
    for part, plate in [("Sky", raster(layer("sky"))), ("Land", front)]:
        alpha = plate.getchannel("A")
        plate.alpha_composite(grain)
        plate.putalpha(alpha)
        if part == "Sky":
            plate = plate.convert("RGB")
        save_image("Bellwick" + part + name, plate.resize((900, 350), LANCZOS))


def proofs(renderer, temp, output):
    output.mkdir(parents=True, exist_ok=True)
    subprocess.run([renderer, CATALOG, temp, "1", *PRINTS], check=True)
    sheet = Image.new("RGB", (1125, 700), "#f8f4e7")
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Georgia Bold.ttf", 15)
    for i, name in enumerate(PRINTS):
        with Image.open(temp / f"{name}-0.png") as image:
            image.save(output / f"{name}.png")
            x, y = i % 3 * 375 + 11, i // 3 * 175
            sheet.paste(image.resize((353, 137), LANCZOS), (x, y + 31))
            draw.text((x, y + 6), name, font=font, fill="#103946")
    sheet.save(output / "all-seasons.png")

    samples = ("Masters", "Summer", "Christmas")
    subprocess.run([renderer, CATALOG, temp, "100", *samples], check=True)
    frames = []
    for i in range(100):
        frame = Image.new("RGB", (393, 471), "#f8f4e7")
        for j, name in enumerate(samples):
            with Image.open(temp / f"{name}-{i}.png") as image:
                frame.paste(image.resize((353, 137), LANCZOS), (20, j * 157 + 10))
        if not frames:
            # Don't let the dominant paper colors displace the tiny flag inks.
            palette = frame.quantize(244)
            colors = palette.getpalette()[:244 * 3]
            for y in (91, 248, 405):
                colors.extend(frame.crop((158, y, 167, y + 6)).quantize(4).getpalette()[:12])
            palette.putpalette(colors)
        frames.append(frame.quantize(palette=palette, dither=Image.Dither.NONE))
    frames[0].save(output / "native-motion.gif", save_all=True, append_images=frames[1:],
                   duration=80, loop=0, optimize=False, disposal=1)


def generate():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--proofs", type=Path)
    args = parser.parse_args()
    rng = random.Random(345)
    tile = Image.new("LA", (180, 180))
    tile.putdata([(rng.choice([0, 255]), rng.randrange(22)) for _ in range(180**2)])
    grain = Image.new("RGBA", (1350, 525))
    for x in range(0, grain.width, tile.width):
        for y in range(0, grain.height, tile.height):
            grain.paste(tile, (x, y))
    for name in PRINTS:
        print_layers(name, grain)
    # Render the legacy still with the page's own renderer, including its resting motion layers.
    with tempfile.TemporaryDirectory() as temp:
        renderer = Path(temp) / "terrace"
        view = CATALOG.parents[1] / "Sources/Views/BellwickTerrace.swift"
        subprocess.run(["xcrun", "swiftc", view, TOOLS / "render_bellwick.swift", "-o", renderer], check=True)
        if args.proofs:
            proofs(renderer, Path(temp), args.proofs)
        else:
            subprocess.run([renderer, CATALOG, temp, "1", "Summer"], check=True)
        save_image("ClubTerrace", Image.open(Path(temp) / "Summer-0.png").convert("RGB"))


if __name__ == "__main__":
    generate()
