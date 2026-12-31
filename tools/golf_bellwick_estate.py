"""Render the ground and upright pieces for Living Bellwick, without changing the printed course."""

import io
import json
import random
import subprocess
from pathlib import Path
from xml.etree import ElementTree as ET

from golf_club_routing import H, SKY, W, routing, tree_mask
from golf_country_club import (
    CATALOG, CREAM, HOLES, INK, PALETTE, club_file, oval, path, rect, scenery,
)
from golf_major_icons import save_image
from PIL import Image


def plate(name, w, h, body, scale=2):
    source = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
        f'viewBox="0 0 {w} {h}" stroke-linecap="round" stroke-linejoin="round">{body}</svg>'
    )
    png = subprocess.check_output(["rsvg-convert", "-z", str(scale)], input=source.encode())
    save_image("Estate" + name, Image.open(io.BytesIO(png)))


def ground(season, holes):
    _, _, grass, stripe, putt, _, _, sea, _, _, _ = PALETTE[season]
    # Leave the sky and mountain panorama off the ground plane. The two inland
    # edges become the far shore of the miniature, beyond the playing corridors.
    coast = "M12 70Q34 5 177 6T450 18T730 9T992 25L1255 239V1329H17Q48 985 14 746T18 330Z"
    fields = [
        f'<clipPath id="island">{path(coast, CREAM)}</clipPath>',
        path("M18 1210Q48 985 14 746T18 330L12 70Q34 5 177 6T450 18T730 9T992 25",
             "none", CREAM, 17),
        '<g clip-path="url(#island)">',
        scenery(season, holes),
        rect(768, 374, 112, 294, INK, 26),
        rect(772, 378, 104, 286, grass, 22),
        oval(721, 630, 30, 23, putt),
        oval(607, 646, 83, 31, "#e6c586"),
    ]
    for x in range(780, 867, 19):
        fields.append(rect(x, 394, 10, 248, stripe, 4))
    for x, y in [(798, 578), (836, 518), (789, 475), (841, 426)]:
        fields.extend([oval(x, y, 16, 12, CREAM), oval(x, y, 10, 7, "#bc5238"), oval(x, y, 4, 3, CREAM)])
    fields.append("</g>")
    waves = []
    rng = random.Random(345)
    for _ in range(560):
        x, y = rng.randrange(60, 3140), rng.randrange(50, 1750)
        waves.append(path(f"M{x} {y}l{rng.randrange(5, 36)} 0", "none", "#ffffff45", 2))
    plate("Ground" + season, 3200, 1800,
          rect(0, 0, 3200, 1800, sea) + "".join(waves) +
          f'<g transform="matrix(1 .5 -1 .5 1600 240)">{"".join(fields)}</g>', 1.25)


def grove(holes):
    mask = tree_mask(holes)
    rng = random.Random(1803)
    trees = []
    for _ in range(130):
        x, y = rng.randrange(52, W - 65), rng.randrange(46, H - 60)
        for _ in range(8):
            a, b = round(rng.gauss(x, 30)), round(rng.gauss(y, 25))
            if not (49 < a < W - 12 and 37 < b < H - 12) or mask.getpixel((a, b)):
                continue
            if any((a - t["x"]) ** 2 + (b + SKY - t["y"]) ** 2 < 26**2 for t in trees):
                continue
            trees.append(dict(x=a, y=b + SKY, height=rng.randrange(35, 72)))
    for side in (-38, -23, 31):
        p = holes[16].pt(198, side)
        trees.append(dict(x=round(p.real), y=round(p.imag) + SKY, height=76))
    folder = CATALOG / "EstateGrove.dataset"
    folder.mkdir(exist_ok=True)
    (folder / "EstateGrove.json").write_text(json.dumps(trees, separators=(",", ":")) + "\n")
    (folder / "Contents.json").write_text(json.dumps({
        "data": [{"filename": "EstateGrove.json", "idiom": "universal"}],
        "info": {"author": "xcode", "version": 1},
    }, indent=2) + "\n")


def pieces():
    source = ET.parse(Path(__file__).with_name("bellwick_terrace.svg"))
    house = ET.tostring(source.find(".//*[@id='pavilion']"), encoding="unicode")
    plate("Pavilion", 320, 120, f'<g transform="translate(160 115)">{house}</g>')
    plate("Barn", 120, 80,
          path("M10 44L33 29L110 41V71L86 79L10 64Z", "#edc48b", INK, 3) +
          path("M10 44L86 57V79L10 64Z", CREAM) +
          path("M2 43L29 8L107 21L83 59Z", "#b74f33", INK, 3) +
          path("M83 59L107 21L118 46Z", "#793e2f", INK, 3) +
          path("M21 65V50L42 54V70ZM52 71V56L75 60V76Z", INK))
    for season, colors in PALETTE.items():
        pine, crown = colors[5:7]
        plate("Pine" + season, 80, 80,
              path("M40 78Q47 62 34 32L20 24M39 58L60 43M39 53L21 44", "none", INK, 5) +
              path("M3 30Q9 12 25 15Q33 0 47 8Q61 4 74 24L35 29ZM14 46Q21 28 40 43ZM39 49Q53 27 77 42Z", pine, INK, 2) +
              path("M10 24Q17 13 27 17Q34 1 47 10Q61 5 68 17L42 14L27 21ZM45 45Q59 31 71 40Z", crown))


if __name__ == "__main__":
    course = routing(HOLES, club_file("pendulum/plan.svg"))
    for landscape in PALETTE:
        ground(landscape, course)
    grove(course)
    pieces()
