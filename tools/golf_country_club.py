"""Build the Country Club map and room illustrations with Pillow and rsvg-convert."""

import io
import json
import math
import random
import subprocess
from xml.etree import ElementTree as ET

from PIL import Image

from golf_import_par_family import artwork
from golf_major_icons import CATALOG, LANCZOS, save_image


REVISION = "1a5bcf1f68dfe517bc7834cc296ee33bba4a9219"
INK, CREAM, RED, GOLD = "#103e34", "#fff2ce", "#c53e29", "#e8b75c"
HOLES = json.loads((CATALOG / "CountryClub.dataset/CountryClub.json").read_text())


def club_file(path):
    return artwork(REVISION, "shared/artwork/clubhouse/" + path)


def render(name, width, height, content):
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" '
           f'viewBox="0 0 {width} {height}" stroke-linecap="round" stroke-linejoin="round">'
           + content + '</svg>')
    png = subprocess.check_output(["rsvg-convert", "--zoom=1.5"], input=svg.encode())
    save_image("Club" + name, Image.open(io.BytesIO(png)))


def path(d, fill, stroke="none", width=1):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}"/>'


def oval(x, y, rx, ry, color):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{color}"/>'


def rect(x, y, w, h, color, r=0):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{color}" rx="{r}"/>'


def at(x, y, scale, shapes):
    return f'<g transform="translate({x} {y}) scale({scale})">{shapes}</g>'


def cart():
    pieces = [oval(111, 144, 105, 9, "#103e3444"),
              path("M49 111L28 22H140L165 95", "none", INK, 7),
              path("M12 26Q17 7 44 7H154L168 26Z", CREAM, INK, 5),
              rect(62, 68, 58, 26, "#bc6136", 10), rect(56, 49, 15, 49, INK, 7),
              path("M136 100l-22-40m-11 5 24-12", "none", INK, 6),
              path("M24 84H91L104 105H136L141 76L191 86L209 120H19Z", RED, INK, 6),
              rect(153, 92, 39, 7, CREAM, 3), rect(4, 59, 28, 51, INK, 8),
              path("M11 62L6 34h8M23 65V41h9", "none", INK, 6)]
    for x in (56, 169):
        pieces += [oval(x, 123, 25, 25, INK), oval(x, 123, 13, 13, CREAM), oval(x, 123, 6, 6, GOLD)]
    return "".join(pieces)


def bag():
    shafts = "".join(path(f"M{x} 103L{end} {y}h{head}", "none", INK, 7)
                     for x, end, y, head in [(41, 13, 31, 17), (58, 40, 11, 18),
                                             (65, 83, 25, 20), (66, 105, 48, 11)])
    return (oval(63, 233, 61, 8, "#103e3444") + shafts +
            path("M90 96Q141 137 92 198", "none", INK, 8) +
            path("M18 76H101L90 228H32Z", RED, INK, 6) +
            rect(15, 68, 90, 20, INK, 8) + rect(27, 100, 68, 16, GOLD) +
            rect(35, 130, 49, 70, INK, 12) + rect(42, 139, 35, 4, GOLD) +
            oval(59, 170, 13, 13, CREAM) + rect(25, 213, 72, 20, INK, 7))


def grounds(season, pavilion):
    sky, grass, turf, light, tree, crown, sea = {
        "Spring": ("#a4d9ce", "#73a369", "#a5c964", "#e3e78d", "#377950", "#f6b0a8", "#479e9b"),
        "Summer": ("#93d7dd", "#48845e", "#89b954", "#d4df75", "#21654b", "#8aaf46", "#298ea0"),
        "Autumn": ("#f7cd98", "#848c4c", "#acb156", "#e3d67a", "#924731", "#e78b39", "#548f90"),
        "Winter": ("#abcddd", "#dae9df", "#92afa0", "#bed6a7", "#316357", "#fff9ec", "#548aa0"),
    }[season]
    rng = random.Random(345)
    a = [rect(0, 0, 1000, 1200, sky), oval(787, 81, 59, 59, "#fff1b1"),
         path("M0 98L132 42L235 86L381 7L454 63L504 28L670 117L910 62L1000 111V240H0Z", "#648c84"),
         path("M296 54L381 7L454 63L402 39L375 47L365 30ZM458 61L504 28L568 62L509 48L493 56Z", CREAM),
         path("M0 120Q145 56 342 119T717 139T1000 69V400H0Z", "#426d59"),
         path("M0 167Q217 97 505 141T1000 127V1200H0Z", grass)]
    for _ in range(72):
        x, y = rng.randrange(1000), rng.randrange(165, 1090)
        a.append(oval(x, y, rng.randrange(20, 150), rng.randrange(4, 36), "#fff9cc16"))
    coast = "M-5 1020Q69 1006 138 1094T354 1111T659 1090Q766 1095 871 1026T1010 981V1210H-5Z"
    a += [path(coast, sea, "#edcf90", 39), path(coast, sea, "#e4f1cd", 9)]
    for i in range(75):
        x = rng.randrange(1000)
        y = rng.randint(1155 if x < 800 else 1100, 1200)
        a.append(path(f"M{x} {y}h{rng.randrange(6, 60)}", "none", "#fcffd57c", 2))
    stream = "M-4 194C237 310 85 365 183 441S145 567 187 669S90 771 159 906Q170 962 78 1090"
    a += [path(stream, "none", INK, 22), path(stream, "none", sky, 15)]
    # Group the trees into groves, leaving the centre of the estate open for the terrace.
    for cx, cy, n in [(54, 160, 20), (189, 174, 10), (938, 220, 26), (660, 232, 11),
                      (392, 290, 9), (42, 560, 17), (196, 382, 11), (600, 440, 9),
                      (930, 600, 14), (359, 678, 8), (52, 822, 9), (490, 818, 12), (956, 866, 18)]:
        for _ in range(n):
            x, y = cx + rng.randrange(-76, 77), cy + rng.randrange(-48, 49)
            evergreen = rng.random() < 0.5
            top = ("M-22-15L-11-34H-17L0-67L17-34H11L22-15Z" if evergreen else
                   "M-22-18Q-36-43-15-45Q-3-69 14-48Q36-46 22-18Z")
            a.append(at(x, y, rng.uniform(.6, 1.15),
                        oval(-13, 1, 25, 5, "#0f392848") + rect(-3, -26, 6, 27, INK) +
                        path(top, INK if evergreen else tree) + at(5, -12, .74, path(top, tree if evergreen else crown))))
    route = "M480 487Q442 400 582 337L800 201 532 164 299 194 102 292 307 364 108 480 104 672 305 585 477 496"
    route += "M477 496L294 783 100 923 220 1060 420 945 603 1031 844 953 833 760 615 794 506 645 480 487"
    a += [path(route, "none", "#e4ce90", 9),
          path("M218 720Q470 677 764 678L819 545 867 377", "none", "#efda9f", 14)]
    for i, hole in enumerate(HOLES):
        x, y = hole["x"], hole["y"]
        prev = HOLES[i-1]
        tx, ty = (475, 495) if i in (0, 9) else (prev["x"], prev["y"])
        dx, dy = x-tx, y-ty
        length = math.hypot(dx, dy)
        nx, ny = dx/length, dy/length
        bend = (1 if i % 2 else -1) * (12 if hole["par"] == 3 else 36)
        sx, sy = tx+nx*70, ty+ny*70
        # Shape the landing zone in local yardage-book coordinates, then turn it toward the green.
        run = length-70
        def point(t, side):
            offset = side + 4*t*(1-t)*bend
            return f"{sx+nx*run*t-ny*offset:.1f} {sy+ny*run*t+nx*offset:.1f}"
        d = (f"M{point(0,0)} C{point(.3,-12)} {point(.42,-52)} {point(.68,-30)} "
             f"S{point(.94,-31)} {point(1,0)} Q{point(.81,19)} {point(.62,32)} "
             f"C{point(.35,45)} {point(.31,12)} {point(0,0)}Z")
        a += [path(d, turf, "#395f39", 2),
              f'<clipPath id="cut{i}">{path(d, turf)}</clipPath>',
              f'<g clip-path="url(#cut{i})">' +
              ''.join(path(f"M{point(j/10,-62)}L{point(j/10,62)}", "none", "#fff8ac40", run/10)
                      for j in range(1,10,2)) + '</g>',
              oval(x, y+4, 54, 33, INK), oval(x, y, 51, 31, light),
              at(x, y, 1, path("M-38 24Q-6 51 42 21Q32 56-14 44T-38 24Z" if i == 16 else
                               "M19 29Q53 19 50-9Q74 17 52 28Q33 36 19 29Z", CREAM, "#826835", 2)),
              oval(sx, sy, 14, 8, turf), oval(sx-6, sy, 2, 2, CREAM), oval(sx+6, sy, 2, 2, CREAM)]
    a += [oval(482, 497, 128, 30, "#c7a762"), oval(482, 493, 117, 22, CREAM),
          at(480, 491, .77, pavilion),
          rect(763, 320, 185, 153, INK, 30), rect(770, 327, 171, 139, turf, 26)]
    for x, y in [(806, 370), (891, 355), (871, 411)]:
        a += [oval(x, y, 26, 15, CREAM), oval(x, y, 17, 10, RED), oval(x, y, 8, 5, CREAM)]
    for x in range(782, 936, 25):
        a.append(rect(x, 443, 17, 11, INK, 2))
    a += [oval(795, 560, 102, 63, INK), oval(795, 557, 98, 60, light),
          at(214, 432, .53, cart()), at(320, 415, .34, bag()),
          path("M910 1030V963H976V1030Z", CREAM, INK, 3),
          path("M898 966L943 932L987 966Z", RED, INK, 4), rect(932, 985, 20, 45, INK)]
    for x,y in [(744,568),(850,591),(813,543)]:
        a += [oval(x,y,9,4,INK),path(f"M{x} {y}v-41","none",INK,3),path(f"M{x} {y-42}l19 6-19 5Z",RED)]
    render("Map"+season, 1000, 1200, "".join(a))


def room(name):
    wood, walnut = "#854827", "#492d23"
    a = [rect(0, 0, 920, 400, wood), rect(0, 0, 920, 25, walnut), rect(0, 24, 920, 5, GOLD)]
    for x in range(0, 921, 80):
        a += [rect(x, 30, 5, 270, walnut),
              path(f"M{x} 305L{x*2-460} 402", "none", walnut, 3)]
    a += [rect(0, 284, 920, 26, walnut), rect(0, 287, 920, 4, GOLD),
          oval(500, 353, 352, 36, INK), oval(500, 353, 316, 29, GOLD), oval(500, 353, 303, 26, RED)]
    for x in (56, 235):
        a += [at(x, 270, 1, path("M0 0V-142a78 78 0 0 1 156 0V0Z", "#b0dcd5", walnut, 12)),
              rect(x, 187, 156, 81, "#87aa55"), oval(x+77, 223, 69, 14, "#d8d880"),
              rect(x+74, 52, 8, 219, CREAM), rect(x, 131, 156, 7, CREAM),
              rect(x, 199, 156, 7, CREAM), rect(x-9, 268, 174, 8, GOLD)]
    if name == "Library":
        rng = random.Random(17)
        a += [rect(445, 48, 437, 280, walnut)]
        for y in [132, 215, 298]:
            for x in range(465, 850, 22):
                h = rng.randint(45, 72)
                a += [rect(x, y-h, 20, h, rng.choice([INK, "#517869", RED, "#cb8845", "#253c4b"]), 3),
                      rect(x, y-16, 20, 3, GOLD), rect(x, y-h+7, 20, 2, CREAM)]
            a += [rect(441, y, 444, 10, wood), rect(442, y, 442, 2, GOLD)]
    elif name == "Lockers":
        for x in (449, 590, 731):
            a += [rect(x, 51, 136, 274, walnut, 6), rect(x+6, 58, 124, 257, INK, 5),
                  rect(x+48, 124, 39, 17, GOLD, 3), oval(x+106, 197, 6, 6, GOLD)]
            for y in range(82, 110, 8):
                a.append(rect(x+30, y, 77, 4, walnut))
        a += [at(477, 103, 1.08, bag()), rect(674, 287, 221, 23, "#c88745", 6),
              rect(683, 310, 17, 41, walnut), rect(866, 310, 17, 41, walnut)]
    else:
        a += [rect(473, 149, 367, 178, "#d7ad70"), rect(493, 170, 327, 161, "#b38054"),
              rect(536, 193, 240, 138, walnut), rect(451, 136, 407, 21, walnut),
              oval(655, 80, 49, 49, GOLD), oval(655, 80, 43, 43, INK),
              path("M623 80H655L684 92", "none", CREAM, 6),
              path("M564 321Q530 284 604 238L610 272L667 202L693 281L732 256L742 321Z", RED),
              path("M585 321L623 288L637 300L667 259L703 321Z", GOLD),
              rect(739, 222, 155, 133, INK, 37), rect(713, 287, 204, 64, "#386757", 23)]
    render(name, 920, 400, "".join(a))


def generate():
    for name, file, size in [
        ("Turn", "identity/the-turn", 280), ("Wordmark", "identity/wordmark", 820),
        ("Seal", "identity/member-seal", 360), ("Monogram", "identity/gd", 200),
        ("Pendulum", "pendulum/tee-view", 1440), ("Plan", "pendulum/plan", 1680),
        ("ParGreen", "pendulum/par-style", 1200), ("Kit", "identity/applications", 1280),
        ("Terrace", "clubhouse", 1560),
    ]:
        im = Image.open(io.BytesIO(club_file(file+".png"))).convert("RGBA")
        if name == "Terrace":
            im = im.crop((56, 175, 1744, 826))
        im.thumbnail((size, size), LANCZOS)
        save_image("Club"+name, im)
    source = ET.fromstring(club_file("clubhouse.svg"))
    pavilion = ET.tostring(source.find(".//*[@id='pavilion']"), encoding="unicode")
    for season in ("Spring", "Summer", "Autumn", "Winter"):
        grounds(season, pavilion)
    for name in ("Library", "Lockers", "Lounge"):
        room(name)
    render("Cart", 224, 156, cart())
    render("Bag", 128, 244, bag())


if __name__ == "__main__":
    generate()
