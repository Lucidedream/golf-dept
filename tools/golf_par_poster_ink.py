"""The Par family drawing style for the Par family posters.

Scenes call the shape helpers on Print. It adds the dark ink line, brightens the
flat colors, letters the title and frames the sheet, at 1440 x 612 throughout.
"""

import base64
import colorsys
import functools
import io
import json
import math
import random
import re
import shutil
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont
from PIL import Image

from golf_major_icons import CATALOG, LANCZOS


SIZE = 1440, 612
PAPER = "#FFF1CA"
CREAM = "#FFF5DD"
FONT = Path(__file__).with_name("fonts") / "Caprasimo-Regular.ttf"
BROWSERS = (
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
)


def render(svgs):
    """Rasterize sheets at 2x with rsvg-convert, or headless Chrome/Edge without it."""
    width, height = SIZE[0]*2, SIZE[1]*2
    if shutil.which("rsvg-convert"):
        arts = [Image.open(io.BytesIO(subprocess.check_output(["rsvg-convert", "--zoom=2"], input=svg.encode())))
                for svg in svgs]
    else:
        browser = next((b for b in BROWSERS if Path(b).exists()), None)
        if not browser:
            raise SystemExit("Install rsvg-convert, Chrome or Edge to render the posters")
        with tempfile.TemporaryDirectory() as folder:
            page, shot = Path(folder, "print.html"), Path(folder, "print.png")
            page.write_text(f'<!DOCTYPE html><meta charset="utf-8"><body style="margin:0">{"".join(svgs)}', encoding="utf-8")
            subprocess.run([browser, "--headless", "--disable-gpu", "--hide-scrollbars",
                            "--force-device-scale-factor=2", f"--window-size={SIZE[0]},{SIZE[1]*len(svgs)}",
                            f"--user-data-dir={folder}/profile", f"--screenshot={shot}", page.as_uri()],
                           check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            sheet = Image.open(io.BytesIO(shot.read_bytes()))
        assert sheet.size == (width, height*len(svgs))
        arts = [sheet.crop((0, i*height, width, (i+1)*height)) for i in range(len(svgs))]
    assert all(art.size == (width, height) for art in arts)
    return [art.convert("RGB").resize(SIZE, LANCZOS) for art in arts]


def extent(d):
    """Approximate width and height of a path, enough to choose its line weight."""
    counts = dict(M=2, L=2, T=2, H=1, V=1, C=6, S=4, Q=4, A=7)
    x = y = left = top = 0
    xs, ys = [], []
    for command, rest in re.findall(r"([MLHVCSQTAZ])([^MLHVCSQTAZ]*)", d, re.I):
        kind = command.upper()
        if kind == "Z":
            x, y = left, top
            continue
        values = [float(v) for v in re.findall(r"-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?", rest)]
        n = counts[kind]
        for i in range(0, len(values)-n+1, n):
            v = values[i:i+n]
            u, w = (x, y) if command != kind else (0, 0)
            if kind == "H":
                x = u+v[0]
            elif kind == "V":
                y = w+v[0]
            else:
                if kind != "A":
                    # A control point pulls the curve about half way.
                    for j in range(0, n-2, 2):
                        xs.append((x+u+v[j])/2)
                        ys.append((y+w+v[j+1])/2)
                x, y = u+v[-2], w+v[-1]
            if kind == "M" and i == 0:
                left, top = x, y
            xs.append(x)
            ys.append(y)
    return max(xs)-min(xs), max(ys)-min(ys)


def line_weight(width, height):
    area = min(width, SIZE[0]) * min(height, SIZE[1])
    for limit, weight in ((26000, 5.5), (5000, 4), (900, 2.6), (260, 1.7)):
        if area > limit:
            return weight
    return 0


def brighten(color):
    r, g, b = (int(color[i:i+2], 16)/255 for i in (1, 3, 5))
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    if l > .88:
        return color
    rgb = colorsys.hls_to_rgb(h, min(1, l*1.03+.01), min(1, s*1.28+.04))
    return "#%02X%02X%02X" % tuple(round(v*255) for v in rgb)


def inked(weight, detail=None):
    """Draw a helper's shapes as one object with one outer line.

    detail caps the lines inside it: 0 for foliage, None for the usual weights.
    """
    def wrap(draw):
        @functools.wraps(draw)
        def drawn(p, *args, **kwargs):
            if p.detail is not None or p.grouped:
                return draw(p, *args, **kwargs)
            line = weight(*args, **kwargs) if callable(weight) else weight
            before, p.shapes, p.detail, p.grouped = p.shapes, [], detail, True
            try:
                draw(p, *args, **kwargs)
            finally:
                shapes, p.shapes, p.detail, p.grouped = p.shapes, before, None, False
            for s in shapes:
                hollow = s["fill"] == "none"
                p.shapes.append(dict(s, fill="none" if hollow else p.ink, stroke=p.ink, line=0,
                                     width=(s["width"] if hollow else 0) + 2*line/s["scale"]))
            p.shapes += shapes
        return drawn
    return wrap


class Print:
    # Scenes draw in order; their sheets render side by side.
    pool = ThreadPoolExecutor(6)
    sheets = []

    def __init__(self, sky, horizon, ink, seed):
        self.rng = random.Random(seed)
        self.sky, self.horizon, self.ink = sky, horizon, ink
        self.detail, self.grouped = None, False
        self.shapes, self.flags = [], []

    def add(self, geometry, fill, size=(0, 0), stroke="none", width=0, scale=1, cloth=False):
        # Shapes in the ink color are already shadows or silhouettes.
        line = 0 if fill in ("none", self.ink) else line_weight(*size)
        if self.detail is not None:
            line = min(line, self.detail)
        self.shapes.append(dict(geometry=geometry, fill=fill, stroke=stroke, width=width,
                                line=line, scale=scale, cloth=cloth))

    def path(self, d, fill, stroke="none", width=0):
        self.add(f'path d="{d}"', fill, extent(d), stroke, width)

    def stroke(self, d, color, width):
        self.path(d, "none", color, width)

    def oval(self, x, y, w, h, fill):
        self.add(f'ellipse cx="{x}" cy="{y}" rx="{w}" ry="{h}"', fill, (2*w, 2*h))

    def rect(self, x, y, width, height, fill):
        self.add(f'rect x="{x}" y="{y}" width="{width}" height="{height}"', fill, (width, height))

    def motif(self, d, x, y, scale, angle, color):
        w, h = extent(d)
        self.add(f'path transform="translate({x} {y}) rotate({angle}) scale({scale})" d="{d}"',
                 color, (w*scale, h*scale), scale=scale)

    def print_color(self, color):
        return color if color in ("none", self.ink, CREAM) else brighten(color)

    def cloth(self, x, y, width, color, style, d, units):
        """A flag. The app animates it, so the ground beneath is rendered separately."""
        line = 4.2 if style == "pin" else 2.6
        self.flags.append((x, y, width, self.print_color(color), style, line))
        self.add(f'path transform="translate({x} {y}) scale({width/units})" d="{d}"',
                 color, stroke=self.ink, width=line*units/width, cloth=True)

    def flag(self, x, y, height, color):
        shaft = min(7, max(4.5, height*.028))
        self.oval(x, y, height*.075, height*.021, self.ink)
        self.stroke(f"M{x} {y}V{y-height}", self.ink, shaft+5)
        self.stroke(f"M{x} {y}V{y-height}", CREAM, shaft-1.5)
        self.cloth(x, y-height, round(height*.3, 2), color, "pin", "M0 2C-24 0 -36 19 -72 6Q-42 46 0 30Z", 72)

    def par(self, number, x, y, height):
        """One of the family in this month's kit, standing at x, y. Call after the scenery."""
        self.oval(x, y-3, height*.34, height*.035, self.ink)
        self.shapes.append(dict(figure=number, box=(x-height*.68, y-height*1.2, height*1.36, height*1.2)))

    def birds(self, x, y, ink):
        for dx, dy, s in ((0, 0, 1), (48, -25, .73), (72, 4, .54)):
            self.motif("M-23 -7 Q-8 -6 0 0 Q10 -10 24 -8 Q8 -3 0 6Z", x+dx, y+dy, s, 0, ink)

    def ripples(self, x, y, w, h, color, count):
        for _ in range(int(count*.42)):
            u, v = self.rng.uniform(x, x+w), self.rng.uniform(y, y+h)
            reach = self.rng.uniform(9, 34)
            self.stroke(f"M{u-reach:.1f} {v:.1f}q{reach*.5:.1f} -5 {reach:.1f} 0t{reach:.1f} 0", color, 3.2)

    @inked(lambda x, y, h, *_: 2.2 if h < 170 else 4, 0)
    def pine(self, x, y, h, color, snow=False):
        self.rect(x-h*.018, y-h*.86, h*.036, h*.86, color)
        for i in range(4):
            tip = y-h+i*h*.17
            w = h*(.108+.027*i)
            self.path(f"M{x} {tip} l{-w} {h*.37} q{w} {h*-.045} {2*w} 0Z", color)
            if snow:
                self.path(f"M{x} {tip} l{-w} {h*.37} l{w*.65} {-h*.1} l{w*.12} {h*.035} L{x+3} {tip+h*.13}Z", "#E5F0E9")

    def firs(self, left, right, base, lo, hi, color, step=21):
        for x in range(left, right, step):
            self.pine(x, base+8*math.sin(x/60), self.rng.randint(lo, hi), color)

    @inked(lambda x, y, h, *_: 2.6 if h < 200 else 5, 0)
    def oak(self, x, y, h, color, canopy):
        self.motif("M-4 0 L-3 -39 L-26 -63 L-9 -52 L-1 -45 L-2 -80 L4 -55 L29 -73 L6 -46 L4 0Z",
                   x, y, h/100, 0, color)
        for dx, dy, radius in [(-23, 72, 16), (26, 73, 18), (4, 85, 21),
                               (-11, 83, 14), (17, 89, 13), (-3, 70, 10)]:
            self.oval(x+h*dx/100, y-h*dy/100, radius*h/90, radius*h/120, canopy)
        if canopy != self.ink and h > 90:
            t = h/100
            for dx, dy in ((-28, 74), (4, 88), (18, 72)):
                self.stroke(f"M{x+dx*t} {y-dy*t}q{4*t} {6*t} {11*t} {t}", self.ink, max(1.6, 2.2*t))

    @inked(4, 0)
    def gorse(self, x, y, spread, color):
        for _ in range(27):
            u = self.rng.uniform(-1, 1)
            self.oval(x+u*spread, y-self.rng.uniform(0, .44)*spread*(1-u*u),
                      self.rng.uniform(.11, .31)*spread, self.rng.uniform(.06, .24)*spread, color)

    def element(self, shape, key):
        if "figure" in shape:
            number = shape["figure"]
            name = f"Par{'' if number == 3 else number}Figure{key}"
            data = base64.b64encode((CATALOG/f"{name}.imageset/{name}.png").read_bytes()).decode()
            x, y, w, h = shape["box"]
            return (f'<image href="data:image/png;base64,{data}" x="{x}" y="{y}" width="{w}" '
                    f'height="{h}" preserveAspectRatio="xMidYMax meet"/>')
        fill, stroke = self.print_color(shape["fill"]), self.print_color(shape["stroke"])
        width = shape["width"]
        if stroke == "none" and shape["line"]:
            stroke, width = self.ink, shape["line"]/shape["scale"]
        return f'<{shape["geometry"]} fill="{fill}" stroke="{stroke}" stroke-width="{width:.2f}"/>'

    def lettering(self, title, x, y, size, tracking):
        font = TTFont(str(FONT))
        glyphs, names, metrics = font.getGlyphSet(), font.getBestCmap(), font["hmtx"]
        scale = size/font["head"].unitsPerEm
        advances = [metrics[names[ord(c)]][0]*scale + tracking for c in title]
        width = sum(advances)-tracking
        x -= width/2
        assert x >= 34 and x+width <= 1406, title
        letters = ""
        for c, advance in zip(title, advances):
            pen = SVGPathPen(glyphs)
            glyphs[names[ord(c)]].draw(pen)
            letters += f'<path transform="translate({x:.2f} {y+size*.34:.2f}) scale({scale:.5f} {-scale:.5f})" d="{pen.getCommands()}"/>'
            x += advance
        block = f'<g fill="{self.ink}" stroke="{self.ink}" stroke-width="{11/scale:.1f}">{letters}</g>'
        shadow = "".join(f'<g transform="translate({i} {i*1.15:.2f})">{block}</g>' for i in range(0, 9, 2))
        return f'{shadow}<g fill="{CREAM}">{letters}</g>'

    def save(self, key, title, x, y, size, tracking, edition=""):
        name = f"Par{key}Poster{edition}"

        def sheet(cloth):
            scene = "".join(self.element(s, key) for s in self.shapes if cloth or not s.get("cloth"))
            return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 612" width="1440" height="612" style="display:block">
              <rect width="1440" height="612" fill="{brighten(self.sky)}"/>
              <path d="M0 214Q360 176 720 206T1440 190V612H0Z" fill="{brighten(self.horizon)}"/>
              <g stroke-linejoin="round" stroke-linecap="round">{scene}{self.lettering(title, x, y, size*1.1, tracking*.12)}</g>
              <path fill="{CREAM}" fill-rule="evenodd" d="M0 0H1440V612H0Z M34 14H1406Q1426 14 1426 34V578Q1426 598 1406 598H34Q14 598 14 578V34Q14 14 34 14Z"/>
              <rect x="14" y="14" width="1412" height="584" rx="20" fill="none" stroke="{self.ink}" stroke-width="6"/></svg>"""

        self.sheets.append((name, self.flags, self.ink, self.pool.submit(render, [sheet(False), sheet(True)])))

    @classmethod
    def publish(cls, atlas):
        """Write every finished print, then the ground beneath its flags."""
        for name, flags, ink, job in cls.sheets:
            clean, art = job.result()
            dest = CATALOG / f"{name}.imageset"
            dest.mkdir(exist_ok=True)
            art.save(dest/f"{name}.jpg", quality=90, optimize=True, subsampling=0)
            (dest/"Contents.json").write_bytes((json.dumps({
                "images": [{"filename": f"{name}.jpg", "idiom": "universal"}],
                "info": {"author": "xcode", "version": 1}
            }, indent=2)+"\n").encode())
            for flag in flags:
                atlas.add(name, clean, *flag, ink)
        atlas.save()
