"""Small transparent patches under animated cloth. Called by golf_par_posters.py."""

import json
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter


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
        "tent": polygon([(0, 0), (1, 14/59), (0, 21/59)]),
    }


class FlagAtlas:
    def __init__(self, catalog):
        self.catalog = catalog
        self.outlines = outlines()
        self.flags = {}
        self.patches = []

    def add(self, name, clean, x, y, width, color, style, line, line_ink):
        left = x if style == "tent" else x-width
        box = (math.floor(left)-10, math.floor(y)-10, math.ceil(left+width)+10, math.ceil(y+width*.53)+10)
        patch = clean.crop(box)
        # Feather only the outlined cloth and its JPEG fringe. The source print remains visible elsewhere.
        mask = Image.new("L", patch.size)
        direction = 1 if style == "tent" else -1
        points = [(round(x-box[0]+direction*u*width), round(y-box[1]+v*width)) for u, v in self.outlines[style]]
        ImageDraw.Draw(mask).polygon(points, 255)
        mask = mask.filter(ImageFilter.MaxFilter(15))
        patch.putalpha(mask.filter(ImageFilter.GaussianBlur(1)))
        entry = dict(x=x, y=round(y, 2), width=width, ink=int(color[1:], 16), style=style,
                     line=line, lineInk=int(line_ink[1:], 16),
                     origin=list(box[:2]))
        self.flags.setdefault(name, []).append(entry)
        self.patches.append((patch, entry))

    def save(self):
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
        for kind, filename in [("imageset", "ParFlagGround.png"), ("dataset", "ParFlagPositions.json")]:
            dest = self.catalog / f"{Path(filename).stem}.{kind}"
            dest.mkdir(exist_ok=True)
            if kind == "imageset":
                plate = atlas.crop((0, 0, atlas.width, bottom))
                colors = plate.convert("RGB")
                colors.putalpha(plate.getchannel("A").point(lambda a: round(a/17)*17))
                colors.save(dest/filename, optimize=True)
            else:
                data = {"outlines": self.outlines, "posters": self.flags}
                (dest/filename).write_bytes((json.dumps(data, sort_keys=True, indent=2)+"\n").encode())
            key = "images" if kind == "imageset" else "data"
            (dest/"Contents.json").write_bytes((json.dumps({
                key: [{"filename": filename, "idiom": "universal"}],
                "info": {"author": "xcode", "version": 1}
            }, indent=2)+"\n").encode())
