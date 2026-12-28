"""Screen-print scenery and type at 2x, then apply paper grain and the original Par figures."""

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
from PIL import Image, ImageChops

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


def tone(c):
    if c == "none":
        return c
    rgb = bytes.fromhex(c[1:])
    if min(rgb) > 191 and max(rgb) > 238:
        return "#FFF3D6"
    return "#%02X%02X%02X" % tuple(
        round(v * 0.89 + 0.055 * sum(rgb) / 3 + 0.055 * w) for v, w in zip(rgb, (255, 223, 159))
    )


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
    pool = ThreadPoolExecutor(4)
    sheets = []

    def __init__(self, sky, horizon, ink, seed):
        self.rng = random.Random(seed)
        self.sky, self.horizon, self.ink = sky, horizon, ink
        self.detail, self.grouped = None, False
        self.shapes, self.flags, self.figures = [], [], []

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
        return color if color == self.ink else tone(color)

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
        self.figures.append((number,x,y,height))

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

    def element(self, shape, *, raw=False):
        if "svg" in shape:
            return shape["svg"]
        if raw:
            fill, stroke = shape["fill"], shape["stroke"]
        else:
            fill, stroke = self.print_color(shape["fill"]), self.print_color(shape["stroke"])
        width = shape["width"]
        if stroke == "none" and shape["line"]:
            stroke, width = self.ink, shape["line"]/shape["scale"]
        return f'<{shape["geometry"]} fill="{fill}" stroke="{stroke}" stroke-width="{width:.2f}"/>'

    def sheet_element(self, shape):
        if "svg" in shape:
            return shape["svg"]
        line = shape["line"]
        if line >= 5:
            line = 4.4
        if line and shape["geometry"].startswith('path d="M0 ') and "612" not in shape["geometry"]:
            line = 0
        body = self.element(dict(shape, line=line))
        if (
            shape["geometry"].startswith('path d="M0 ')
            and line == 0
            and shape["fill"] not in ("none", self.ink)
            and "V" in shape["geometry"]
            and len(shape["geometry"]) > 47
        ):
            body += f'<{shape["geometry"]} fill="url(#dots)" opacity=".58"/>'
        return body

    def save(self, key, title, x, y, width, edition=""):
        name = f"Par{key}Poster{edition}"
        board = Plate(key, tone(self.sky), 1000 + sum(map(ord, name)))
        assert board.k == self.ink
        board.path("M0 224Q384 184 717 214T1440 189V612H0Z", tone(self.horizon))
        for shape in self.shapes:
            svg = self.sheet_element(shape)
            if shape.get("cloth"):
                board.cloth.append((len(board.art), len(board.art) + len(svg)))
            board.art += svg
        board.flags = self.flags
        board.art += letters(title, x, y, width, self.ink, board.spot)
        for number, cx, cy, h in self.figures:
            board.oval(cx + (27 if number == 3 else 0), cy - 3, h * (0.32 if number != 5 else 0.4), h * 0.034, self.ink)
        board.queue(name, self.figures)

    @classmethod
    def publish(cls, atlas):
        """Write every finished print, then the ground beneath its flags."""
        for name, flags, ink, job in cls.sheets:
            clean, art = job.result()
            dest = CATALOG / f"{name}.imageset"
            dest.mkdir(exist_ok=True)
            art.save(dest / f"{name}.jpg", quality=96, optimize=True, subsampling=0)
            (dest / "Contents.json").write_bytes(
                (
                    json.dumps(
                        {
                            "images": [{"filename": f"{name}.jpg", "idiom": "universal"}],
                            "info": {"author": "xcode", "version": 1},
                        },
                        indent=2,
                    )
                    + "\n"
                ).encode()
            )
            for flag in flags:
                atlas.add(name, clean, *flag, ink)
        atlas.save()


STOCK = "#FFF0CD"
WHITE = "#FFF5DD"
DOT = "url(#dots)"
PIGMENTS = {
    "Masters": ("#073E2D", "#FFE04B", "#008856"),
    "Clover": ("#073F30", "#F6BC40", "#078657"),
    "Summer": ("#063F4A", "#FF7553", "#07B2A6"),
    "Christmas": ("#113E32", "#CE303A", "#186446"),
    "Frost": ("#102C4B", "#7FB2D3", "#224E77"),
    "Heart": ("#5F1731", "#F08C9E", "#9F2946"),
    "Pga": ("#081F3A", "#E3AF53", "#173E67"),
    "Us": ("#0B274A", "#D92E42", "#143F75"),
    "Links": ("#032D46", "#FFDD22", "#00638A"),
    "Club": ("#102F24", "#E8B95A", "#24553C"),
    "Spooky": ("#261C34", "#FE852E", "#4A3560"),
    "Harvest": ("#49261F", "#F9B647", "#B84D28"),
}
CAPRASIMO = TTFont(str(FONT))


def letters(title, x, base, width, dark, spot):
    glyphs, names = CAPRASIMO.getGlyphSet(), CAPRASIMO.getBestCmap()
    adv = [CAPRASIMO["hmtx"][names[ord(c)]][0] for c in title]
    scale = width / sum(adv)
    cursor = -width / 2
    shapes = ""
    for c, step in zip(title, adv):
        pen = SVGPathPen(glyphs)
        glyphs[names[ord(c)]].draw(pen)
        t = 2 * (cursor + step * scale / 2) / width
        shapes += (
            f'<path transform="translate({x + cursor} {base + 17 * t * t - 9 * t}) '
            f'rotate({t * 6 - 2}) skewX(-6) scale({scale} {-scale})" d="{pen.getCommands()}"/>'
        )
        cursor += scale * step
    return "".join(
        f'<g transform="translate({a} {b})" fill="{color}" stroke="{color}" stroke-width="{line / scale}">{shapes}</g>'
        for a, b, color, line in [(5, 10, dark, 11), (3, 5, spot, 8), (0, 0, dark, 8), (0, 0, WHITE, 0)]
    )


class Plate:
    """A spot-color sheet or a transparent scenery layer when sky is None."""

    def __init__(self, key, sky, seed):
        self.key = key
        self.cloth, self.flags = [], []
        self.k, self.spot, self.trim = PIGMENTS[key]
        self.r = random.Random(seed)
        if sky is None:
            self.art = ""
            return
        self.art = f'''<svg xmlns="http://www.w3.org/2000/svg" style="display:block" width="1440" height="612" viewBox="0 0 1440 612">
        <defs><pattern id="dots" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(18)">
        <circle cx="4" cy="4" r="1.65" fill="{self.k}" opacity=".53"/></pattern>
        <clipPath id="frame"><rect x="16" y="16" width="1408" height="580" rx="27"/></clipPath></defs>
        <rect width="1440" height="612" fill="{STOCK}"/>
        <g clip-path="url(#frame)" stroke-linejoin="round" stroke-linecap="round">
        <rect width="1440" height="612" fill="{sky}"/>'''

    def path(self, d, color, w=0):
        self.art += f'<path d="{d}" fill="{color}" stroke="{self.k if w else "none"}" stroke-width="{w}"/>'

    def oval(self, x, y, w, h, color):
        self.art += f'<ellipse cx="{x}" cy="{y}" rx="{w}" ry="{h}" fill="{color}"/>'

    def motif(self, d, x, y, s, color, a=0, w=0):
        self.art += f'<g transform="translate({x} {y}) rotate({a}) scale({s})">'
        self.path(d, color, w)
        self.art += "</g>"

    def cloud(self, x, y, s):
        self.motif(
            "M-175 0Q-163-9-108-9Q-89-32-59-23C-34-83 28-68 46-27Q79-36 96-11Q132-13 154-2Q27 7-175 0M-77 13Q20 8 73 14Q-6 20-77 13",
            x,
            y,
            s,
            WHITE,
        )

    def gulls(self, x, y):
        for u, v, z in [(0, 0, 1), (49, -21, 0.72), (81, 7, 0.52)]:
            self.motif("M-31-11Q-8-13 0-3Q10-16 29-12Q9-9 1 5Q-13-8-31-11", x + u, y + v, z, self.k, -5)

    def tuft(self, x, y, s, color):
        self.motif(
            "M-43 3Q-41-17-28-15Q-33-32-36-39Q-20-34-14-14Q-15-47-6-57Q6-36 1-17Q10-44 32-44L17-13Q29-27 46-20L27 2Z",
            x,
            y,
            s,
            color,
        )

    def hedge(self, x, y, s, color):
        self.motif(
            "M-112 0Q-117-16-94-17Q-93-33-69-28Q-55-56-29-42Q-16-68 13-44Q33-58 53-33Q78-44 84-20Q104-20 112-2Q68 10-112 0",
            x,
            y,
            s,
            color,
            0,
            5,
        )
        self.motif(
            "M-103-4Q-79-7-69-16Q-56-7-35-20Q-20-11-8-18Q-3-7 17-15Q40-6 68-21L100-4Q5 11-103-4", x, y, s, self.k
        )

    def house(self, draw, transform, swaps):
        p = Print(WHITE, WHITE, self.k, 3)
        draw(p)
        svg = "".join(p.element(shape, raw=True) for shape in p.shapes)
        for old, new in swaps.items():
            svg = svg.replace(old, new)
        self.art += f'<g transform="{transform}">{svg}</g>'

    def pin(self, x, y, h, color):
        self.oval(x, y, 17, 4, self.k)
        self.path(f"M{x - 3} {y}l-2 -{h}h9l-1 {h}Z", WHITE, 4)
        start = len(self.art)
        self.motif("M0 2C-24 0-36 19-72 6Q-42 46 0 30Z", x, y - h, h / 240, color, 0, 4.2 * 240 / h)
        self.cloth.append((start, len(self.art)))
        self.flags.append((x, y - h, round(h * 0.3, 2), color, "pin", 4.2))

    def green(self, x, y, s, color):
        self.motif("M-262 4C-230-40 126-47 232-17C358 25 32 40-96 30Q-273 24-262 4", x, y, s, color, 0, 4)
        self.motif("M-236 6Q-177-15-79-14Q-156-8-236 6", x, y, s, WHITE)

    def finish(self, title, tx, ty, tw, figure, x, y, h, edition=""):
        actor = figure_image(self.key, figure, h)
        self.oval(x + (32 if figure == 3 else 0), y - 3, actor.width * (0.31 if figure == 3 else 0.48), 13, self.k)
        self.art += letters(title, tx, ty, tw, self.k, self.spot)
        self.queue(f"Par{self.key}Poster{edition}", [(figure, x, y, h)])

    def queue(self, name, figures):
        self.art += f'</g><rect x="16" y="16" width="1408" height="580" rx="27" fill="none" stroke="{self.k}" stroke-width="7"/></svg>'
        assert len(self.flags) == len(self.cloth) > 0
        ground = self.art
        # Remove only recorded cloth spans, never a building's static pennant.
        for start, end in reversed(self.cloth):
            ground = ground[:start] + ground[end:]
        job = Print.pool.submit(print_pair, [ground, self.art], self.key, figures, self.r)
        Print.sheets.append((name, self.flags, self.k, job))


def figure_image(key, number, height):
    name = f"Par{'' if number == 3 else number}Figure{key}"
    actor = Image.open(CATALOG / f"{name}.imageset/{name}.png").convert("RGBA")
    actor = actor.crop(actor.getbbox())
    return actor.resize((round(actor.width * height / actor.height), height), LANCZOS)


def print_pair(svgs, key, figures, rng):
    # Clean patches must carry the same grain as the finished print under the moving cloth.
    grain = (
        Image.frombytes("L", SIZE, rng.randbytes(math.prod(SIZE)))
        .point(lambda n: 128 + (n - 128) * 0.0625)
        .convert("RGB")
    )
    pair = [ImageChops.add(art, grain, offset=-128) for art in render(svgs)]
    for number, x, y, h in figures:
        actor = figure_image(key, number, h)
        for art in pair:
            art.paste(actor, (x - actor.width // 2, y - h), actor)
    return pair
