"""Small transparent patches under animated cloth. Called by golf_almanac_posters.py --flags-only."""

import json
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

from golf_links_clubhouse import save as save_clubhouse


def outlines():
    # Sample Print.flag's cubic top and quadratic hem, in units of cloth length.
    pin = []
    for i in range(21):
        t = i / 20
        s = 1 - t
        pin.append((s*s*t + 1.5*s*t*t + t**3, (2*s**3 + 57*s*t*t + 6*t**3)/72))
    for i in range(1, 21):
        t = i / 20
        s = 1 - t
        pin.append((s*s + 84*s*t/72, (6*s*s + 92*s*t + 30*t*t)/72))

    def polygon(vertices):
        points = [vertices[0]]
        for (x, y), (u, v) in zip(vertices, vertices[1:]):
            steps = math.ceil(abs(x-u)*20)
            for i in range(1, steps+1):
                t = i / steps
                points.append((x + (u-x)*t, y + (v-y)*t))
        return points

    return {
        "pin": pin,
        "major": polygon([(0, 0), (.69, .14), (1, .05), (.87, .31), (.57, .46), (0, .41)]),
        "tent": polygon([(0, 0), (1, 14/59), (0, 21/59)]),
    }


class FlagAtlas:
    def __init__(self, catalog):
        self.catalog = catalog
        self.outlines = outlines()
        self.flags = {}
        self.patches = []

    def add(self, name, clean, x, y, width, color, style, *, printed_width=None):
        # On iOS the older major prints need a wider mask than the replacement cloth.
        span = printed_width or width
        left = x if style == "tent" else x-span
        box = (math.floor(left)-8, math.floor(y)-8, math.ceil(left+span)+8, math.ceil(y+span*.53)+8)
        patch = clean.crop(box)
        # Feather only the cloth and its JPEG fringe. The source print remains visible elsewhere.
        mask = Image.new("L", patch.size)
        direction = 1 if style == "tent" else -1
        points = [(round(x-box[0]+direction*u*span), round(y-box[1]+v*span)) for u, v in self.outlines[style]]
        ImageDraw.Draw(mask).polygon(points, 255)
        mask = mask.filter(ImageFilter.MaxFilter(11))
        patch.putalpha(mask.filter(ImageFilter.GaussianBlur(1)))
        entry = dict(x=x, y=round(y, 2), width=width, ink=int(color[1:], 16), style=style,
                     origin=list(box[:2]))
        self.flags.setdefault(name, []).append(entry)
        self.patches.append((patch, entry))

    def major(self, name, x, y, width, new_width, color, background, pole):
        # The four older prints have no layered source. Continue the local flat inks
        # across the measured cloth silhouette, including the trees and Links roof.
        size = (1440, 612)
        clean = Image.new("RGB", size, background)
        draw = ImageDraw.Draw(clean)
        if name == "MastersPoster":
            draw.polygon([(844, 234), (863, 234), (854, 258), (846, 253)], "#BFD7BB")
            draw.ellipse((866, 224, 891, 292), "#34614E")
            draw.ellipse((903, 238, 929, 297), "#34614E")
        elif name == "PgaPoster":
            draw.ellipse((534, 242, 587, 292), "#535637")
            draw.ellipse((553, 250, 639, 300), "#535637")
            draw.ellipse((594, 254, 660, 286), "#535637")
        elif name == "LinksPoster" and x == 280:
            draw.polygon([(222, 302), (251, 274), (294, 278), (296, 302)], "#365161")
        draw.rectangle((x-1, y, x+1, y+int(width*.6)), pole)
        rng = random.Random(x)
        pixels = clean.load()
        for j in range(y, y + int(width*.52)):
            for i in range(x-width-2, x+1):
                noise = rng.randrange(-11, 12)
                pixels[i, j] = tuple(c+noise for c in pixels[i, j])
        self.add(name, clean, x, y, new_width, color, "major", printed_width=width)

    def save(self):
        self.major("MastersPoster", 910, 240, 52, 24, "#FCCD31", "#799B74", "#10352D")
        self.major("PgaPoster", 626, 247, 65, 29, "#AD3E2B", "#EEBA76", "#372E25")
        self.major("UsPoster", 774, 206, 65, 29, "#BD382E", "#789D96", "#092E36")
        self.major("LinksPoster", 280, 247, 65, 29, "#EABB2B", "#9CB7C2", "#163343")
        self.major("LinksPoster", 1014, 81, 46, 37, "#B94831", "#9CB7C2", "#143046")
        save_clubhouse(self.catalog)
        assert len(self.flags) == 39 and len(self.patches) == 43
        atlas = Image.new("RGBA", (640, 640))
        x = y = bottom = 0
        for patch, entry in sorted(self.patches, key=lambda item: -item[0].height):
            if x+patch.width > atlas.width:
                x, y = 0, bottom
            entry["crop"] = [[x, y], list(patch.size)]
            atlas.paste(patch, (x, y), patch.getchannel("A").point(lambda a: 255 if a else 0))
            bottom = max(bottom, y+patch.height)
            x += patch.width
        assert bottom <= atlas.height
        for kind, filename in [("imageset", "FlagGround.png"), ("dataset", "FlagPositions.json")]:
            dest = self.catalog / f"{Path(filename).stem}.{kind}"
            dest.mkdir(exist_ok=True)
            if kind == "imageset":
                plate = atlas.crop((0, 0, atlas.width, bottom))
                # Quantize the ink independently so translucent edges cannot skew the palette.
                colors = plate.convert("RGB").quantize(colors=192, dither=Image.Dither.NONE).convert("RGB")
                colors.putalpha(plate.getchannel("A").point(lambda a: round(a/17)*17))
                colors.save(dest/filename, optimize=True)
            else:
                data = {"outlines": self.outlines, "posters": self.flags}
                (dest/filename).write_text(json.dumps(data, sort_keys=True, indent=2)+"\n")
            key = "images" if kind == "imageset" else "data"
            (dest/"Contents.json").write_text(json.dumps({
                key: [{"filename": filename, "idiom": "universal"}],
                "info": {"author": "xcode", "version": 1}
            }, indent=2)+"\n")
