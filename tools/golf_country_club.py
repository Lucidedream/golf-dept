"""Build the Bellwick Golf Club map and room illustrations with Pillow and rsvg-convert."""

import io
import json
import math
import random
import subprocess
from xml.etree import ElementTree as ET

from golf_club_routing import (
    BURNS,
    PONDS,
    SHORE,
    H,
    W,
    box,
    rotation,
    routing,
    shape,
    smooth,
    tree_mask,
    unit,
)
from golf_import_par_family import artwork
from golf_major_icons import CATALOG, LANCZOS, save_image
from golf_yardage_book import draw_guides
from PIL import Image, ImageDraw

REVISION = "1a5bcf1f68dfe517bc7834cc296ee33bba4a9219"
INK, CREAM, RED, GOLD = "#103e34", "#fff2ce", "#c53e29", "#e8b75c"
HOLES = json.loads((CATALOG / "CountryClub.dataset/CountryClub.json").read_text())


def club_file(path):
    return artwork(REVISION, "shared/artwork/clubhouse/" + path)


def render(name, width, height, content):
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" '
        f'viewBox="0 0 {width} {height}" stroke-linecap="round" stroke-linejoin="round">'
        + content
        + "</svg>"
    )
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
    pieces = [
        oval(111, 144, 105, 9, "#103e3444"),
        path("M49 111L28 22H140L165 95", "none", INK, 7),
        path("M12 26Q17 7 44 7H154L168 26Z", CREAM, INK, 5),
        rect(62, 68, 58, 26, "#bc6136", 10),
        rect(56, 49, 15, 49, INK, 7),
        path("M136 100l-22-40m-11 5 24-12", "none", INK, 6),
        path("M24 84H91L104 105H136L141 76L191 86L209 120H19Z", RED, INK, 6),
        rect(153, 92, 39, 7, CREAM, 3),
        rect(4, 59, 28, 51, INK, 8),
        path("M11 62L6 34h8M23 65V41h9", "none", INK, 6),
    ]
    for x in (56, 169):
        pieces += [
            oval(x, 123, 25, 25, INK),
            oval(x, 123, 13, 13, CREAM),
            oval(x, 123, 6, 6, GOLD),
        ]
    return "".join(pieces)


def bag():
    shafts = "".join(
        path(f"M{x} 103L{end} {y}h{head}", "none", INK, 7)
        for x, end, y, head in [
            (41, 13, 31, 17),
            (58, 40, 11, 18),
            (65, 83, 25, 20),
            (66, 105, 48, 11),
        ]
    )
    return (
        oval(63, 233, 61, 8, "#103e3444")
        + shafts
        + path("M90 96Q141 137 92 198", "none", INK, 8)
        + path("M18 76H101L90 228H32Z", RED, INK, 6)
        + rect(15, 68, 90, 20, INK, 8)
        + rect(27, 100, 68, 16, GOLD)
        + rect(35, 130, 49, 70, INK, 12)
        + rect(42, 139, 35, 4, GOLD)
        + oval(59, 170, 13, 13, CREAM)
        + rect(25, 213, 72, 20, INK, 7)
    )


# fmt: off
PALETTE={
    # Sky, turf, fairway, stripe, green, pines, crowns, sea, mountain, shadow, ridge
    "Summer": ("#93d7dd","#48845e","#89b954","#a0c965","#d4df75","#21654b","#8aaf46","#298ea0","#638e84","#2e6952","#40715f"),
    "Spring": ("#a4d9ce","#73a369","#a5c964","#bdd875","#e3e78d","#377950","#f6b0a8","#479e9b","#78a98c","#4d8155","#498364"),
    "Autumn": ("#f7cd98","#848c4c","#acb156","#c4c564","#e3d67a","#924731","#e78b39","#548f90","#9f8c67","#656f40","#5a7050"),
    "Winter": ("#abcddd","#dae9df","#92afa0","#aec9b5","#bed6a7","#316357","#fff9ec","#548aa0","#7e9ea0","#a4c3c1","#527772")
}

# fmt: on
def coords(p, closed=True):
    return (
        "M"
        + " ".join(f"{z.real:.2f},{z.imag:.2f}" for z in p)
        + ("Z" if closed else "")
    )


def ribbon(p, c, w):
    return path(coords(p, False), "none", c, w)


def emblem(x, y, s, angle, body):
    return f'<g transform="translate({x:.2f} {y:.2f}) rotate({angle:.2f}) scale({s:.3f})">{body}</g>'


def svg(w, h, body, view, scale=1):
    code = f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{view}" stroke-linecap="round" stroke-linejoin="round">{body}</svg>'
    raw = subprocess.check_output(
        ["rsvg-convert", "-z", str(scale)], input=code.encode()
    )
    return Image.open(io.BytesIO(raw)).convert("RGB")


def scenery(season, holes):
    sky, turf, grass, stripe, putt, _pine, _crown, sea, range1, dark, ridge = PALETTE[
        season
    ]
    r = random.Random(345)
    a = [
        rect(-300, -450, 1950, 2150, sea),
        rect(-50, -225, 1420, 236, sky),
        oval(998, -86, 73, 73, "#fff0af"),
        path(
            "M-18-48L95-118L165-87L280-123L332-86L461-168L547-103L613-142L793-50L871-86L949-45L1156-118L1320-47V15H-18Z",
            range1,
        ),
        path("M222-14L461-168L381-69L410-87L399-54L620 16H220Z", ridge),
        path(
            "M378-115L461-168L534-113L475-140L465-129L448-141L432-126L430-140ZM562-112L613-142L674-111L622-128L615-121L608-130Z",
            CREAM,
        ),
        path(
            "M-60-68Q160-12 271-58T575-48T880-36Q1012-70 1350-36V0L1060 26H-60Z", ridge
        ),
        path("M-30-23Q142-75 339-20T702-22Q842-45 1015-16L1068 41H-30Z", dark),
    ]
    for x, y, s in [(170, -145, 0.92), (762, -114, 0.66), (1130, -126, 0.72)]:
        a.append(
            at(
                x,
                y,
                s,
                path("M-58 0Q-55-14-36-11Q-19-40 5-16Q30-21 35-10Q51-12 58 0Z", CREAM),
            )
        )
    a.append(
        path(
            "M651-129q11 0 16 9q7-10 17-9M684-145q8 1 12 6q4-7 13-6M702-116q8 0 12 5q4-6 10-6",
            "none",
            INK,
            2.6,
        )
    )
    shore = SHORE
    shore = smooth(
        [1300 - 10j, 1180 - 6j, 1060 + 3j, 1036 + 53j] + shore[60::30], steps=16
    )
    land = shore + [
        -40 - 28j,
        68 - 21j,
        207 - 30j,
        362 - 9j,
        576 - 24j,
        807 - 8j,
        916 - 19j,
        1120 - 26j,
    ]
    a.append(path(coords(land), turf))
    a.append(
        '<clipPath id="boundary">'
        + path(coords(land), turf)
        + '</clipPath><g clip-path="url(#boundary)">'
    )
    for j in range(130):
        x, y = r.uniform(0, W), r.uniform(0, H)
        a.append(
            oval(
                round(x),
                round(y),
                r.randint(22, 136),
                r.randint(8, 31),
                dark if j % 2 else stripe,
            ).replace("/>", ' opacity=".18"/>')
        )
    for i in range(37):
        x, y = (
            (r.uniform(950, 1210), r.uniform(330, 999))
            if i < 15
            else (r.uniform(0, 1090), r.uniform(990, 1270))
        )
        a.append(
            at(
                x,
                y,
                r.uniform(0.6, 1.55),
                path("M-80 12Q-30-18 0-10Q30-8 80 10Q31-1 0 2Z", dark)
                + path(
                    "M-78 13Q-8-10 46 4Q18 4-11 13Z",
                    "#ebce7a" if season != "Winter" else CREAM,
                ),
            )
        )
    a.append("</g>")
    for w, c in [(30, INK), (26, "#dba968"), (20, CREAM)]:
        a.append(ribbon(shore, c, w))
    a.append(path(coords(shore + [-30 + 1350j, 1300 + 1350j]), sea))
    for delta in (15, 29):
        p = [
            z + unit(z - (500 + 510j)) * (delta + 3 * math.sin(i / 13))
            for i, z in enumerate(shore)
        ]
        a.append(ribbon(p, "#a6dfcf", 1.7 if delta < 30 else 1.1))
    waves = Image.new("1", (W, H))
    ImageDraw.Draw(waves).polygon(
        [(z.real, z.imag) for z in shore + [-30 + 1350j, 1300 + 1350j]], 1
    )
    for i in range(550):
        x, y = r.randrange(W), r.randrange(H)
        if (x > 1030 or y > 1185) and waves.getpixel((x, y)):
            a.append(path(f"M{x} {y}h{r.randrange(7, 36)}", "none", "#b2e4dc", 1.4))
    for b in BURNS:
        a.extend([ribbon(b, INK, 10), ribbon(b, sky, 6)])
    for p in PONDS:
        a.append(path(coords(p), sea, INK, 3))
        center = sum(p) / len(p)
        a.append(ribbon([center + 0.91 * (z - center) for z in p], sky, 2))
        for k in range(6):
            x, y = r.uniform(-16, 16), r.uniform(-8, 8)
            a.append(
                path(
                    f"M{center.real + x} {center.imag + y}h{r.uniform(5, 14)}",
                    "none",
                    CREAM,
                    1,
                )
            )
    for h in holes:
        start = h.pin + unit(holes[h.n % 18].tee - h.pin) * 28
        end = holes[h.n % 18].tee
        pts = [start, (start + end) / 2 + unit(end - start) * 13j, end]
        if h.n == 1:
            pts = [911 + 265j, 933 + 233j, 931 + 186j, end]
        a.append(ribbon(smooth(pts), "#edda9c", 4))
    for points in [
        [489 + 674j, 542 + 649j, 623 + 640j, 667 + 606j, 644 + 531j],
        [681 + 607j, 739 + 580j, 762 + 639j, 871 + 677j],
        [584 + 574j, 600 + 485j, 651 + 433j, 700 + 329j, 787 + 233j, 837 + 221j],
        [982 + 159j, 1005 + 320j, 994 + 497j, 1032 + 758j, 923 + 937j],
        [286 + 1057j, 436 + 1110j, 559 + 1101j, 666 + 1112j, 809 + 1178j],
    ]:
        a.append(ribbon(smooth(points), "#edda9c", 4))
    for h in holes:
        for j, (rough, mown) in enumerate(h.cuts):
            key = f"f{h.n}_{j}"
            a.append(path(coords(rough), dark, INK, 1.1))
            a.append(path(coords(mown), grass))
            a.append(
                f'<clipPath id="{key}">'
                + path(coords(mown), grass)
                + "</clipPath>"
                + f'<g clip-path="url(#{key})">'
            )
            d = h.axis * rotation(0.18 if h.n % 2 == 0 else -0.24)
            for station in range(0, h.length + 75, 26):
                a.append(path(coords(box(h.tee + d * station, 380, 13, d)), stripe))
            a.append("</g>")
        center = sum(h.green) / len(h.green)
        a.extend(
            [
                path(
                    coords([center + 1.18 * (z - center) for z in h.green]),
                    grass,
                    INK,
                    1.45,
                ),
                path(coords(h.green), putt, INK, 1.35),
            ]
        )
        for b in h.sands:
            c = sum(b) / len(b)
            a.extend(
                [
                    path(coords(b), "#c98947", INK, 1.4),
                    path(coords([c + (z - c) * 0.83 + 0.63j for z in b]), "#ffe9ac"),
                ]
            )
        for j, (z, axis) in enumerate(h.decks):
            a.append(path(coords(box(z, 13, 16, axis)), stripe, INK, 1.25))
            for dx in (-3.6, 3.6):
                p = z + axis * 1j * dx
                a.append(oval(p.real, p.imag, 1.75, 1.75, [INK, CREAM, RED][j]))
        if h.n in [5, 11]:
            z = h.pt(252, -28) if h.n == 5 else h.pt(403, -21)
            axis = (
                unit(h.pt(262) - h.pt(242)) if h.n == 5 else unit(h.pt(410) - h.pt(390))
            )
            a.append(path(coords(box(z, 11, 38, axis)), CREAM, INK, 1.7))
            for q in range(-16, 18, 4):
                a.append(
                    ribbon([z + axis * (q + 4j), z + axis * (q - 4j)], "#a5754f", 1.2)
                )
    return "".join(a)


def details(season, holes, blocked, pavilion, angle=0):
    _sky, _turf, grass, stripe, putt, pine, crown, _sea, _ridge, _dark, _ = PALETTE[
        season
    ]
    r = random.Random(1803)
    a = []
    trees = []

    def tree(p, s, conifer):
        shadow = oval(-6, 0, 18, 3.8, "#173b2f55")
        stem = rect(-1.9, -18, 3.8, 19, INK)
        if conifer:
            top = path("M-15-8L-8-22H-12L-5-34H-8L0-48L8-34H5L12-22H8L15-8Z", INK)
            top += path(
                "M0-45L6-34H3L10-23H6L13-10H0Z",
                "#2e7256" if season != "Winter" else "#739997",
            )
            if season == "Winter":
                top += path(
                    "M0-47L8-33L0-36L-8-33ZM-10-21L-4-30L0-27L4-29L11-21L1-23Z", CREAM
                )
        else:
            top = path(
                "M-15-8Q-24-18-13-24Q-10-33-2-29Q7-39 14-23Q25-17 15-8Z",
                pine,
                INK,
                1.85,
            )
            top += path("M-12-17Q-10-27-4-23Q4-35 11-22Q18-19 13-14Q2-19-12-14Z", crown)
        return emblem(p.real, p.imag, s, angle, shadow + stem + top)

    for _ in range(157):
        z = complex(r.randrange(W), r.randrange(H))
        near_sea = z.real > 890 or z.imag > 977
        for _ in range(4 if near_sea else 11):
            p = z + complex(r.gauss(0, 29), r.gauss(0, 27))
            if not (8 < p.real < W - 1 and 2 < p.imag < H - 2):
                continue
            if blocked.getpixel((int(p.real), int(p.imag))):
                continue
            s = r.uniform(0.53, 1.03) * (0.74 if near_sea else 1)
            if any(abs(p - q) < 17 * s for q, _, _ in trees):
                continue
            trees.append((p, s, r.random() < 0.55))
    for j in range(58):
        x = j * 18 + r.randrange(10)
        trees.append((x + r.randrange(-6, 23) * 1j, r.uniform(0.45, 0.86), True))
    for p, s, cone in sorted(trees, key=lambda item: item[0].imag):
        height = s * (48 if cone else 32)
        top = p - 1j * rotation(math.radians(angle)) * height
        if any(
            0 <= q.real < W
            and 0 <= q.imag < H
            and blocked.getpixel((int(q.real), int(q.imag)))
            for q in (top, (p + top) / 2)
        ):
            continue
        if any(
            min(
                abs(top - h.tee),
                abs(top - h.pin),
                abs((top + p) / 2 - h.pin),
                abs((top + p) / 2 - h.tee),
            )
            < 34
            for h in holes
        ):
            continue
        a.append(tree(p, s, cone))
    # Three wind-shaped pines behind the seventeenth.
    for idx in [-38, -23, 31]:
        p = holes[16].pt(198, idx)
        a.append(
            emblem(
                p.real,
                p.imag,
                0.8,
                angle,
                path("M-1 1L-2-27L-11-32M1-5L6-22L10-26M-2-15L-14-21", "none", INK, 3)
                + path(
                    "M-20-28Q-11-43-2-34Q10-41 14-29ZM-24-18Q-17-29-4-24L1-18ZM1-18Q9-34 21-19Z",
                    pine,
                    INK,
                    2,
                ),
            )
        )
    a += [rect(768, 374, 112, 294, INK, 26), rect(772, 378, 104, 286, grass, 22)]
    for x in range(780, 867, 19):
        a.append(rect(x, 394, 10, 248, stripe, 4))
    for x, y in [(798, 578), (836, 518), (789, 475), (841, 426)]:
        a += [
            oval(x, y, 16, 12, CREAM),
            oval(x, y, 11, 8, RED),
            oval(x, y, 5, 3, CREAM),
        ]
    for x in range(780, 872, 13):
        a.append(rect(x, 644, 10, 11, INK, 2))
    a.extend(
        [
            path(coords(shape(721 + 630j, 30, 23, -0.45, 0.16, 2)), putt, INK, 2),
            oval(609, 629, 74, 14, "#173b2f55"),
            path("M534 634L585 618H643L679 634Z", "#e6c586", INK, 2),
            emblem(612, 631, 0.46, angle, pavilion),
            emblem(580, 508, 0.235, angle, at(-112, -78, 1, cart())),
            emblem(619, 504, 0.18, angle, at(-64, -122, 1, bag())),
        ]
    )
    for z in [708 + 627j, 730 + 639j, 738 + 619j]:
        a.append(
            emblem(
                z.real,
                z.imag,
                0.7,
                angle,
                oval(0, 0, 4, 1.7, INK)
                + path("M0 0V-20", "none", INK, 2)
                + path("M0-21l12 3-12 4Z", RED),
            )
        )
    for x, y in [(1167, 443), (226, 314)]:
        hut = (
            path("M-15 0V-20H15V0Z", CREAM, INK, 2)
            + path("M-20-20L0-35L20-20Z", RED, INK, 2)
            + rect(-5, -13, 10, 13, INK)
        )
        if x == 226:
            hut += oval(15, -6, 9, 9, "#cd9657") + path(
                "M6-6H24M15-15V3", "none", INK, 2
            )
        a.append(emblem(x, y, 1, angle, hut))
    bell = holes[16].pt(171, 49)
    a.append(
        emblem(
            bell.real,
            bell.imag,
            0.85,
            angle,
            path("M-10 0V-21H10V0M-14-23H14", "none", INK, 3)
            + path("M-7-7Q-3-11-4-14Q0-22 4-14Q3-11 7-7Z", GOLD, INK, 1.4)
            + oval(0, -5, 2, 2, INK),
        )
    )
    return "".join(a)


def room(name):
    wood, walnut = "#854827", "#492d23"
    a = [
        rect(0, 0, 920, 400, wood),
        rect(0, 0, 920, 25, walnut),
        rect(0, 24, 920, 5, GOLD),
    ]
    for x in range(0, 921, 80):
        a += [
            rect(x, 30, 5, 270, walnut),
            path(f"M{x} 305L{x * 2 - 460} 402", "none", walnut, 3),
        ]
    a += [
        rect(0, 284, 920, 26, walnut),
        rect(0, 287, 920, 4, GOLD),
        oval(500, 353, 352, 36, INK),
        oval(500, 353, 316, 29, GOLD),
        oval(500, 353, 303, 26, RED),
    ]
    for x in (56, 235):
        a += [
            at(
                x, 270, 1, path("M0 0V-142a78 78 0 0 1 156 0V0Z", "#b0dcd5", walnut, 12)
            ),
            rect(x, 187, 156, 81, "#87aa55"),
            oval(x + 77, 223, 69, 14, "#d8d880"),
            rect(x + 74, 52, 8, 219, CREAM),
            rect(x, 131, 156, 7, CREAM),
            rect(x, 199, 156, 7, CREAM),
            rect(x - 9, 268, 174, 8, GOLD),
        ]
    if name == "Library":
        rng = random.Random(17)
        a += [rect(445, 48, 437, 280, walnut)]
        for y in [132, 215, 298]:
            for x in range(465, 850, 22):
                h = rng.randint(45, 72)
                a += [
                    rect(
                        x,
                        y - h,
                        20,
                        h,
                        rng.choice([INK, "#517869", RED, "#cb8845", "#253c4b"]),
                        3,
                    ),
                    rect(x, y - 16, 20, 3, GOLD),
                    rect(x, y - h + 7, 20, 2, CREAM),
                ]
            a += [rect(441, y, 444, 10, wood), rect(442, y, 442, 2, GOLD)]
    elif name == "Lockers":
        for x in (449, 590, 731):
            a += [
                rect(x, 51, 136, 274, walnut, 6),
                rect(x + 6, 58, 124, 257, INK, 5),
                rect(x + 48, 124, 39, 17, GOLD, 3),
                oval(x + 106, 197, 6, 6, GOLD),
            ]
            for y in range(82, 110, 8):
                a.append(rect(x + 30, y, 77, 4, walnut))
        a += [
            at(477, 103, 1.08, bag()),
            rect(674, 287, 221, 23, "#c88745", 6),
            rect(683, 310, 17, 41, walnut),
            rect(866, 310, 17, 41, walnut),
        ]
    else:
        a += [
            rect(473, 149, 367, 178, "#d7ad70"),
            rect(493, 170, 327, 161, "#b38054"),
            rect(536, 193, 240, 138, walnut),
            rect(451, 136, 407, 21, walnut),
            oval(655, 80, 49, 49, GOLD),
            oval(655, 80, 43, 43, INK),
            path("M623 80H655L684 92", "none", CREAM, 6),
            path(
                "M564 321Q530 284 604 238L610 272L667 202L693 281L732 256L742 321Z", RED
            ),
            path("M585 321L623 288L637 300L667 259L703 321Z", GOLD),
            rect(739, 222, 155, 133, INK, 37),
            rect(713, 287, 204, 64, "#386757", 23),
        ]
    render(name, 920, 400, "".join(a))


def club_kit():
    def artwork_paths(name, variant="", stamp=False):
        root = ET.parse(CATALOG / f"{name}.imageset/{name}{variant}.svg").getroot()
        if stamp:
            for shape in root:
                shape.set("fill", "#103946")
        return "".join(ET.tostring(shape, encoding="unicode") for shape in root)

    marine, cream, glass = "#103946", "#fff5dd", "#93c9bc"
    book = (
        rect(8, 12, 258, 330, "#477f78", 8)
        + rect(0, 0, 258, 330, marine, 8)
        + rect(10, 0, 3, 330, "#267675")
        + at(30, 32, 0.42, artwork_paths("ClubWordmark", "-dark"))
        + f'<text x="136" y="134" font-family="sans-serif" font-weight="bold" '
        f'font-size="14" letter-spacing="2" text-anchor="middle" fill="{cream}">YARDAGE BOOK</text>'
        + oval(190, 213, 38, 38, cream)
        + path("M0 234Q58 182 168 246T258 248V330H0Z", "#267675")
        + path("M0 295Q84 293 161 256T258 234V330H0Z", glass)
        + path("M28 330Q124 263 211 263Q142 286 112 330Z", cream)
    )
    tag = (
        path("M8 72L68 12H158L218 72V297H8Z", "#477f78")
        + path("M0 60L60 0H150L210 60V285H0Z", cream)
        + oval(105, 30, 13, 13, "#71aa9e")
        + path("M105 30C57 -75 142 -84 105 30", "none", marine, 10)
        + path("M105 30C57 -75 142 -84 105 30", "none", "#eacf9f", 5)
        + at(40, 55, 1.3, artwork_paths("ClubOystercatcher"))
        + at(22, 194, 0.34, artwork_paths("ClubWordmark"))
    )
    ball = (
        oval(8, 82, 88, 16, "#477f78")
        + oval(0, 0, 90, 90, "#c9d9d0")
        + oval(-3, -5, 86, 85, "#fffbf1")
        + at(-51, -53, 1, artwork_paths("ClubOystercatcher", stamp=True))
    )
    return (
        rect(0, 0, 880, 440, "#71aa9e")
        + f'<g transform="translate(49 68) rotate(-6)">{book}</g>'
        + f'<g transform="translate(395 92) rotate(8)">{tag}</g>'
        + f'<g transform="translate(734 233) rotate(-12)">{ball}</g>'
    )


def generate():
    for name, file, size in [
        ("Turn", "identity/the-turn", 280),
        ("Pendulum", "pendulum/tee-view", 1440),
        ("Plan", "pendulum/plan", 1680),
        ("ParGreen", "pendulum/par-style", 1200),
    ]:
        im = Image.open(io.BytesIO(club_file(file + ".png"))).convert("RGBA")
        im.thumbnail((size, size), LANCZOS)
        save_image("Club" + name, im)
    source = ET.fromstring(club_file("clubhouse.svg"))
    pavilion = ET.tostring(source.find(".//*[@id='pavilion']"), encoding="unicode")
    holes = routing(HOLES, club_file("pendulum/plan.svg"))
    blocked = tree_mask(holes)

    def print_season(season):
        fields = scenery(season, holes)

        def view(angle):
            return fields + details(season, holes, blocked, pavilion, angle)

        draw_guides(holes, season, view, svg)

    for season in PALETTE:
        print_season(season)
    (CATALOG / "CountryClub.dataset/CountryClub.json").write_text(
        json.dumps(HOLES, indent=2, ensure_ascii=False) + "\n"
    )
    for name in ("Library", "Lockers", "Lounge"):
        room(name)
    render("Cart", 224, 156, cart())
    render("Bag", 128, 244, bag())
    render("Kit", 880, 440, club_kit())


if __name__ == "__main__":
    generate()
