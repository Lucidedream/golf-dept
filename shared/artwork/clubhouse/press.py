"""Shared printing for the clubhouse artwork: lettering as shapes, and PNG export.

Needs Pillow and fontTools, and rsvg-convert, Chrome or Edge. Georgia comes from
the computer; Nunito Sans is in fonts/. Finished SVGs need no fonts at all.
"""
import io
import re
import shutil
import subprocess
import tempfile
from functools import lru_cache
from html import escape, unescape
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from PIL import Image, ImageChops

HERE = Path(__file__).resolve().parent
BROWSERS = (
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
)
GEORGIA = {(False, False): ('georgia.ttf', 'Georgia.ttf'), (True, False): ('georgiab.ttf', 'Georgia Bold.ttf'),
           (False, True): ('georgiai.ttf', 'Georgia Italic.ttf'), (True, True): ('georgiaz.ttf', 'Georgia Bold Italic.ttf')}


@lru_cache(None)
def face(serif, weight, italic):
    if serif:
        win, mac = GEORGIA[weight >= 600, italic]
        places = [Path('C:/Windows/Fonts', win), Path('/System/Library/Fonts/Supplemental', mac)]
        found = next((p for p in places if p.exists()), None)
        if not found:
            raise SystemExit('Install Georgia to letter the boards')
        font = TTFont(found)
    else:
        font = TTFont(HERE/'fonts'/'NunitoSans.ttf')
        axes = {a.axisTag: a.defaultValue for a in font['fvar'].axes}
        font = instancer.instantiateVariableFont(font, dict(axes, wght=weight))
    return font, font.getGlyphSet(), font.getBestCmap()


def outline(svg):
    """Replace each flat <text> element with the shapes of its letters."""
    def draw(m):
        a = dict(re.findall(r'([\w-]+)="([^"]*)"', m.group(1)))
        words = ' '.join(unescape(m.group(2)).split())
        weight = a.get('font-weight', '400')
        weight = {'normal': 400, 'bold': 700}.get(weight) or int(weight)
        font, glyphs, cmap = face('Georgia' in a['font-family'], weight, a.get('font-style') == 'italic')
        k = float(a['font-size'])/font['head'].unitsPerEm
        gap = float(a.get('letter-spacing', 0))
        names = [cmap[ord(c)] for c in words]
        span = sum(glyphs[n].width*k+gap for n in names)
        x = float(a['x'])-span*{'middle': .5, 'end': 1}.get(a.get('text-anchor'), 0)
        art = ''
        for n in names:
            pen = SVGPathPen(glyphs, ntos=lambda v: f'{v:.0f}')
            glyphs[n].draw(pen)
            if pen.getCommands():
                art += f'<path transform="translate({x:.2f} {a["y"]}) scale({k:.5f} {-k:.5f})" d="{pen.getCommands()}"/>'
            x += glyphs[n].width*k+gap
        return f'<g fill="{a.get("fill", "#000")}" role="img" aria-label="{escape(words)}">{art}</g>'
    svg = re.sub(r'<text ([^>]*)>([^<]*)</text>', draw, svg)
    assert '<text' not in svg
    return svg


def scoped(art, prefix):
    """Give a borrowed drawing its own ids so two can share a sheet."""
    art = re.sub(r'\bid="', f'id="{prefix}', art)
    return re.sub(r'(url\(#|href="#)', rf'\g<1>{prefix}', art)


def png(svg, target, width, small=False):
    """Export at a pixel width. small keeps 256 colors: fine for flat art, too few for grain and shading."""
    w, h = (float(v) for v in re.search(r'width="([\d.]+)" height="([\d.]+)"', svg).groups())
    if shutil.which('rsvg-convert'):
        data = subprocess.run(['rsvg-convert', '-w', str(width)], input=svg.encode(), stdout=subprocess.PIPE, check=True).stdout
    else:
        browser = next((b for b in BROWSERS if Path(b).exists()), None)
        if not browser:
            raise SystemExit('Install rsvg-convert, Chrome or Edge to export the artwork')
        with tempfile.TemporaryDirectory() as folder:
            page, shot = Path(folder, 'page.html'), Path(folder, 'page.png')
            page.write_bytes(('<!DOCTYPE html><meta charset="utf-8"><style>body{margin:0}svg{display:block}</style>'+svg).encode())
            subprocess.run([browser, '--headless', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000',
                            f'--force-device-scale-factor={width/w}', f'--window-size={w:.0f},{h:.0f}',
                            f'--user-data-dir={folder}/profile', f'--screenshot={shot}', page.as_uri()],
                           check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            data = shot.read_bytes()
    art = Image.open(io.BytesIO(data)).convert('RGBA')
    assert abs(art.size[0]-width) < 2, (target, art.size)
    if small:
        if art.getextrema()[3][0] == 255:
            art = art.convert('RGB').quantize(256, method=Image.MEDIANCUT)
        else:
            art = art.quantize(256, method=Image.FASTOCTREE)
    elif width > 100 and art.getextrema()[3][0] == 255:
        # Within 2 of the true color: not visible, and far smaller with grain.
        # The paper itself stays exact, so a board sits cleanly on a page.
        true = art.convert('RGB')
        paper = Image.new('RGB', true.size, true.getpixel((2, 2)))
        away = ImageChops.difference(true, paper).convert('L').point(lambda v: 255 if v else 0)
        art = Image.composite(true.point([min(255, (v+2)//5*5) for v in range(256)]*3), paper, away)
    art.save(target, optimize=True)


def publish(source, svg, exports, small=False):
    """Write an SVG and its PNGs. A drawing that has not changed is left alone."""
    svg = outline(svg)
    source = Path(source)
    targets = [source.with_name(name+'.png') for name, _ in exports]
    if source.exists() and source.read_bytes().replace(b'\r\n', b'\n') == svg.encode() and all(t.exists() for t in targets):
        return
    source.write_bytes(svg.encode())
    for target, (_, width) in zip(targets, exports):
        png(svg, target, width, small)
    print('printed', source.name)
