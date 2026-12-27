"""Generate the X4 Par almanac: python3 tools/golf_par_ink_x4.py (Pillow).

The iOS catalog and bundled fonts are the only inputs. Use --proofs to unpack
the written C++ masks into native PNGs under build/previews/almanac.
"""

import argparse
import re
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "apps/ios/ScorecardApp/Resources/Assets.xcassets"
ALMANAC = ROOT / "apps/ios/ScorecardCore/Sources/ScorecardCore/Engine/ClubAlmanac.swift"
HEADER = ROOT / "apps/x4/src/golf/assets/parPrints.h"
PROOFS = ROOT / "build/previews/almanac"
DISPLAY = ROOT / "tools/fonts/Caprasimo-Regular.ttf"
SANS = ROOT / "dependencies/crosspoint/lib/EpdFont/builtinFonts/source/Ubuntu/Ubuntu-Bold.ttf"
WIDTH, HOME, SLEEP = 400, 162, 672

# Firmware index order. Each Home subject is (family member, left edge, feet, height).
# Keep the lettering, the clubhouse and the pin clear in the twelve different scenes.
SCENES = {
    "Frost": [(5, 292, 154, 104)],
    "Heart": [(3, 6, 157, 119)],
    "Clover": [(5, 299, 155, 96)],
    "Masters": [(4, 6, 155, 110)],
    "Pga": [(3, 5, 155, 108)],
    "Us": [(5, 301, 156, 94)],
    "Links": [(4, 4, 156, 104)],
    "Summer": [(4, 5, 156, 116)],
    "Club": [(3, 4, 156, 108)],
    "Spooky": [(4, 4, 154, 123)],
    "Harvest": [(5, 286, 155, 106)],
    "Christmas": [(3, 4, 155, 111), (5, 286, 155, 112)],
}


def clubhouses():
    matches = re.findall(r'case "(\w+)Poster(\d?)": \("([^"]+)", "([^"]+)"\)', ALMANAC.read_text())
    clubs = {theme: (f"Par{theme}Poster{variant}", club, location) for theme, variant, club, location in matches}
    if len(matches) != len(SCENES) or clubs.keys() != SCENES.keys():
        raise ValueError("Check ClubAlmanac.clubhouse mapping against the X4 month order")
    return clubs


def asset(name, extension):
    return Image.open(CATALOG / f"{name}.imageset/{name}.{extension}")


def screen(image, figure=False):
    """Pin outlines and highlights; screen only the midtones of the flat-color art."""
    gray = image.convert("L").filter(ImageFilter.UnsharpMask(radius=1, percent=155, threshold=5))
    matrix = ((0, 8, 2, 10), (12, 4, 14, 6), (3, 11, 1, 9), (15, 7, 13, 5))
    low, high = (85, 175) if figure else (55, 192)
    thresholds = [low + (high - low) * (2 * n + 1) // 32 for row in matrix for n in row]
    w, h = gray.size
    pixels = gray.tobytes()
    mono = Image.new("1", (w, h))
    mono.putdata([255 if pixels[y * w + x] >= thresholds[(y % 4) * 4 + x % 4] else 0
                  for y in range(h) for x in range(w)])
    return mono


def landscape(poster, width=WIDTH):
    # Trim the iOS paper border; never scale the sky and buildings independently.
    source = poster.crop((20, 22, 1420, 589))
    height = round(width * source.height / source.width)
    return screen(source.resize((width, height), Image.Resampling.LANCZOS))


def golfer(page, theme, member, left, bottom, height, halo):
    prefix = "Par" if member == 3 else f"Par{member}"
    image = asset(f"{prefix}Figure{theme}", "png").convert("RGBA")
    image = image.crop(image.getbbox())
    width = round(image.width * height / image.height)
    image = image.resize((width, height), Image.Resampling.LANCZOS)
    top = bottom - height
    assert 0 <= left and left + width <= page.width and 0 <= top < bottom <= page.height
    alpha = image.getchannel("A")
    mask = alpha.point(lambda v: 255 if v >= 56 else 0, "1")
    paper = ImageOps.expand(alpha, halo).filter(ImageFilter.MaxFilter(2 * halo + 1))
    page.paste(255, (left - halo, top - halo), paper.point(lambda v: 255 if v >= 96 else 0, "1"))
    page.paste(screen(image, figure=True), (left, top), mask)


def home(theme, poster):
    page = landscape(poster)
    for placement in SCENES[theme]:
        golfer(page, theme, *placement, halo=3)
    return page


@lru_cache(None)
def font(path, size):
    return ImageFont.truetype(str(path), size, layout_engine=ImageFont.Layout.BASIC)


def caption(draw, text, y, size, face=DISPLAY, limit=390, tracking=0):
    while size > 10:
        f = font(face, size)
        width = f.getlength(text) + (len(text) - 1) * tracking
        if width <= limit:
            break
        size -= 1
    x = (WIDTH - width) / 2
    for char in text:
        draw.text((round(x), y), char, font=f, fill=0, anchor="lm")
        x += f.getlength(char) + tracking


def flourish(draw, y, end):
    for x, direction in ((4, 1), (395, -1)):
        tip = x + direction * end
        draw.line((x, y, tip, y), 0, 2)
        draw.polygon([(tip - 5, y), (tip, y - 4), (tip + 5, y), (tip, y + 4)], 0)


def sleep(theme, poster, club, location, number):
    page = Image.new("1", (WIDTH, SLEEP), 255)
    draw = ImageDraw.Draw(page)
    caption(draw, "THE PAR FAMILY", 13, 17, SANS, tracking=3)
    flourish(draw, 13, 89)
    caption(draw, "Clubhouse", 66, 74)

    scene = landscape(poster, 400 if theme == "Links" else 426)
    page.paste(scene, ((WIDTH - scene.width) // 2, 117))
    draw.line((0, 115, 399, 115), 0, 2)
    # Sweep the foreground into a white putting green below the original horizon.
    rim = 248 if theme == "Links" else 259
    draw.ellipse((-94, rim, 588, 489), fill=255, outline=0, width=2)
    draw.ellipse((-140, rim + 14, 484, 565), fill=255, outline=0)
    draw.rectangle((0, 420, 399, 671), fill=255)
    for cx, cy, rx in [(86, 449, 47), (314, 449, 47), (200, 506, 55)]:
        draw.ellipse((cx - rx, cy - 5, cx + rx, cy + 5), 0)
    golfer(page, theme, 3, 6, 449, 139, halo=3)
    golfer(page, theme, 5, 257, 449, 137, halo=3)
    golfer(page, theme, 4, 130, 506, 170, halo=3)
    flourish(draw, 549, 135)
    caption(draw, f"NO. {number:02d}", 549, 17, SANS, tracking=2)
    lines = club.replace(" Golf Club of ", "\nGolf Club of ").splitlines()
    for i, title in enumerate(lines):
        caption(draw, title, 598 + (2 * i - len(lines) + 1) * 15, 30)
    caption(draw, location.upper(), 650, 17, SANS, tracking=1)
    return page


def write_header(groups):
    with HEADER.open("w", encoding="ascii", newline="\n") as out:
        out.write("#pragma once\n\n// Generated by tools/golf_par_ink_x4.py. Mask1, MSB first, zero is ink.\n"
                  "#include <cstdint>\n\nnamespace golfart {\n// clang-format off\n")
        for name, height, images in groups:
            out.write(f"inline constexpr uint8_t {name}[12][{WIDTH * height // 8}] = {{\n")
            for theme, image in zip(SCENES, images, strict=True):
                assert image.mode == "1" and image.size == (WIDTH, height)
                data = image.tobytes()
                out.write(f"    {{  // {theme}\n")
                for i in range(0, len(data), 16):
                    out.write("        " + ", ".join(f"0x{v:02x}" for v in data[i:i + 16]) + ",\n")
                out.write("    },\n")
            out.write("};\n")
        out.write("// clang-format on\n}  // namespace golfart\n")


def proofs(groups):
    raw = HEADER.read_text(encoding="ascii")
    for name, height, images in groups:
        folder = PROOFS / ("home" if height == HOME else "sleep")
        folder.mkdir(parents=True, exist_ok=True)
        body = raw.split(f"{name}[12][{WIDTH * height // 8}] = {{\n")[1].split("};")[0]
        entries = re.findall(r"\{  // (\w+)\n([^}]+)\}", body)
        for index, ((theme, entry), original) in enumerate(zip(entries, images, strict=True)):
            assert theme == list(SCENES)[index]
            data = bytes.fromhex("".join(re.findall(r"0x([0-9a-f]{2})", entry)))
            assert data == original.tobytes()
            image = Image.frombytes("1", (WIDTH, height), data)
            if height == SLEEP:
                frame = Image.new("1", (480, 800), 255)
                draw = ImageDraw.Draw(frame)
                for inset, stroke in ((18, 3), (24, 1)):
                    draw.rectangle((inset, inset, 479 - inset, 799 - inset), outline=0, width=stroke)
                frame.paste(image, (40, 64))
                image = frame
            image.save(folder / f"{index+1:02d}-{theme}.png")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--proofs", action="store_true", help="decode and verify the header and save native PNGs")
    args = parser.parse_args()
    clubs = clubhouses()
    homes, sleeps = [], []
    for index, theme in enumerate(SCENES, 1):
        poster, club, location = clubs[theme]
        with asset(poster, "jpg") as image:
            homes.append(home(theme, image))
            sleeps.append(sleep(theme, image, club, location, index))
    groups = [("PAR_HOME", HOME, homes), ("PAR_SLEEP", SLEEP, sleeps)]
    write_header(groups)
    if args.proofs:
        proofs(groups)


if __name__ == "__main__":
    main()
