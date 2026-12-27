"""Measured Golf Dept. routing shared by the estate map and the yardage book.

Coordinates are yards east + south * 1j. Stations are measured along the
centreline; a positive lateral offset is to the golfer's right.
"""

import math
import re
from bisect import bisect_right
from itertools import accumulate, pairwise
from xml.etree import ElementTree as ET

from PIL import Image, ImageDraw

W, H, SKY = 1260, 1330, 180


def unit(z):
    return z / abs(z)


def smooth(points, closed=False, steps=12):
    p = list(points)
    p = ([p[-1]] + p + p[:2]) if closed else ([p[0]] + p + [p[-1]])
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for i in range(steps):
            t = i / steps
            out.append(
                b
                + 0.5
                * t
                * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
            )
    return out + [p[-2]]


# Tee, turning points, aim line; fairway stations and half widths; bunkers (station, side, radii, angle).
# fmt: off
DESIGN = [
 ([643+535j, 747+340j, 893+251j], [(81,5),(125,15),(179,19),(222,23),(262,17),(299,20),(349,10),(383,13)],[(218,21,8,12,-34),(245,15,6,10,23),(273,-20,7,5,-10),(367,-14,8,12,-24),(394,16,9,5,25)]),
 ([956+144j, 710+60j,436+95j],[(107,6),(159,17),(214,19),(250,23),(300,14),(354,13),(390,22),(430,18),(466,11),(515,16)],[(236,-18,8,11,-18),(260,-20,5,6,30),(383,18,7,8,40),(452,-9,8,5,0),(507,13,8,12,-20),(533,-16,5,9,0)]),
 ([382+80j,212+121j],[],[(154,-12,6,9,23),(180,15,9,8,15),(194,-8,6,4,-5)]),
 ([152+102j,55+280j,86+485j],[(90,6),(130,16),(186,19),(230,16),(275,23),(337,17),(391,9),(409,13)],[(248,18,6,10,-33),(348,-13,7,10,13),(399,17,6,12,-4),(427,4,12,5,8)]),
 ([139+534j,151+338j,219+184j],[(82,4),(120,15),(173,21),(207,16),(232,22),(251,8)],[(184,19,6,11,-8),(240,-15,8,6,0),(343,13,7,12,27),(373,-10,9,6,-15)]),
 ([292+163j,290+385j,205+643j],[(106,4),(160,14),(192,16),(238,21),(282,19),(322,8),(366,14),(405,19),(462,13),(500,14)],[(218,-17,8,11,20),(274,15,8,7,0),(384,-14,9,10,-37),(475,18,7,8,0),(516,-16,7,14,11)]),
 ([244+699j,366+672j],[],[(110,-11,5,7,-20),(122,-14,4,6,0),(139,2,8,4,-10)]),
 ([404+610j,354+385j,427+210j],[(79,9),(133,19),(200,17),(234,13),(279,17),(340,19),(385,10),(410,14)],[(229,13,6,10,-30),(282,-16,7,7,30),(391,2,9,6,10),(419,17,6,10,17)]),
 ([485+170j,539+353j,488+612j],[(100,7),(155,15),(198,20),(254,22),(310,13),(366,18),(414,12),(444,16)],[(263,-18,6,11,10),(291,-14,5,7,0),(354,18,6,8,0),(439,-15,7,13,-5),(459,11,7,6,0)]),
 ([501+680j,336+761j,116+812j],[(88,5),(143,15),(182,14),(234,22),(289,15),(321,18),(370,9),(400,16)],[(211,20,9,8,40),(244,17,5,8,0),(372,-13,8,9,25),(407,17,6,11,-20)]),
 ([108+878j,330+963j,600+865j],[(83,5),(152,18),(201,17),(249,23),(296,16),(349,20),(382,7)],[(232,20,8,11,20),(266,-15,7,13,40),(365,-19,8,8,0),(514,-16,7,8,-16),(541,13,9,13,-29)]),
 ([584+962j,406+1032j],[],[(165,-10,8,8,35),(184,-17,5,7,0),(203,8,6,4,0)]),
 ([336+1053j,516+1163j,742+1137j],[(92,5),(138,12),(192,18),(239,22),(280,17),(325,21),(390,14),(441,12)],[(239,11,14,12,-24),(283,-19,6,8,0),(337,20,5,7,0),(433,14,7,12,24),(452,-16,5,7,0)]),
 ([795+1183j,999+1072j,1074+916j],[(82,6),(146,18),(194,20),(237,12),(263,14),(296,21),(343,13),(392,14)],[(193,-19,6,8,0),(239,10,6,10,35),(284,-14,5,6,0),(382,11,6,9,11),(407,-14,5,9,0)]),
 ([1118+878j,1136+534j,1053+340j],[(106,7),(161,14),(216,22),(270,18),(319,12),(350,16),(389,20),(438,22),(476,12),(502,14),(545,13)],[(237,19,7,11,20),(265,16,5,7,10),(337,-13,6,10,0),(422,15,9,12,-32),(480,-13,5,9,0),(533,12,7,10,-15),(553,-17,7,12,30)]),
 ([991+458j,925+671j,947+877j],[(87,7),(145,17),(195,20),(242,24),(289,12),(340,17),(390,11),(417,14)],[(207,18,8,12,45),(239,17,5,7,10),(312,-12,5,8,0),(414,-13,8,10,20),(435,15,8,6,-10)]),
 ([904+940j,777+1020j],[],[]),
 ([680+1093j,708+876j,645+699j],[(92,8),(131,17),(186,18),(229,23),(278,19),(321,21),(369,14),(395,16)],[(208,-18,8,14,20),(240,-16,5,7,0),(283,19,5,9,0),(301,20,6,5,0),(390,15,8,12,-25),(411,-16,6,9,0)])]

# fmt: on


class Hole:
    def __init__(self, n, data, spec, plan):
        self.n = n
        self.spec = spec
        self.length = self.spec["yards"]
        raw, self.widths, self.bunkers = data
        self.tee = raw[0]
        p = smooth(raw, steps=90)

        lengths = list(accumulate((abs(a - b) for a, b in pairwise(p)), initial=0))
        ratio = self.length / lengths[-1]
        self.points = [self.tee + (point - self.tee) * ratio for point in p]
        self.stations = [d * ratio for d in lengths]
        self.pin = self.points[-1]
        self.axis = unit(self.pin - self.tee)
        if n == 17:
            # The signed-off plan has its flag ten yards right of the drawing axis.
            self.axis = (self.pin - self.tee) / (149.6663 + 10j)
        draw_hole(self, plan)

    def _center(self, d):
        if d <= 0:
            return self.tee
        if d >= self.length:
            return self.pin
        i = min(len(self.points) - 1, bisect_right(self.stations, d))
        fraction = (d - self.stations[i - 1]) / (
            self.stations[i] - self.stations[i - 1]
        )
        return self.points[i - 1] + fraction * (self.points[i] - self.points[i - 1])

    def pt(self, d, side=0):
        if self.n == 17:
            return self.tee + self.axis * (d + 1j * side)
        if d <= 0:
            direction = unit(self.points[1] - self.tee)
        elif d >= self.length:
            direction = unit(self.pin - self.points[-2])
        else:
            direction = unit(self._center(d + 1) - self._center(d - 1))
        return self._center(d) + direction * (
            1j * side + min(d, 0) + max(0, d - self.length)
        )


def rotation(a):
    return complex(math.cos(a), math.sin(a))


def shape(center, rx, ry, a=0, rough=0.09, seed=0):
    return smooth(
        [
            center
            + rotation(a)
            * complex(rx * math.cos(t), ry * math.sin(t))
            * (
                1
                + rough
                * (
                    0.64 * math.sin(3 * t + seed)
                    + 0.47 * math.cos(5 * t + seed * 0.5)
                    + 0.25 * math.sin(2 * t - seed)
                )
            )
            for t in (i * 0.449 for i in range(14))
        ],
        True,
        4,
    )


def box(z, w, h, axis=-1j):
    return [
        z + axis * complex(y * h / 2, x * w / 2)
        for x, y in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    ]


def bed(h, stations, margin=0):
    edge = []
    for side in [-1, 1]:
        pts = []
        for i, (d, w) in enumerate(stations):
            k = math.sin(h.n * 4 + i * 7.4 + side)
            if i == 0 or i == len(stations) - 1:
                pts.append(h.pt(d, side * (w + margin)))
            else:
                pts.append(h.pt(d + 6 * k, side * (w + margin + 3 * k)))
        edge.append(pts)
    points = (
        edge[0]
        + [h.pt(stations[-1][0] + 8)]
        + edge[1][::-1]
        + [h.pt(stations[0][0] - 7)]
    )
    return smooth(points, True)


def pendulum(hole, svg, key):
    curve = svg.find(f".//*[@id='{key}']")[0].get("d")
    nums = [float(x) for x in re.findall(r"-?\d+(?:\.\d+)?", curve)]
    p = [hole.pt(d, x) for x, d in zip(nums[::2], nums[1::2])]
    out = [p[0]]
    for j in range(1, len(p), 3):
        a, b, c, d = p[j - 1 : j + 3]
        for t in (i / 23 for i in range(24)):
            out.append(
                (1 - t) ** 3 * a
                + 3 * t * (1 - t) ** 2 * b
                + 3 * t * t * (1 - t) * c
                + t**3 * d
            )
    return out


def draw_hole(h, plan):
    h.cuts = []
    h.decks = []
    n = h.n
    length = h.length

    def cut(stations):
        h.cuts.append((bed(h, stations, 6), bed(h, stations)))

    stations = h.widths or [
        (length * 0.48, 5),
        (length * 0.65, 12),
        (length - 26, 19),
        (length, 21),
    ]
    if n == 17:
        stations = [(68, 4), (90, 14), (122, 21), (147, 21), (159, 15)]
    elif n in [5, 11]:
        cut(
            [
                (length - (62 if n == 5 else 86), 6),
                (length - 50, 13),
                (length - 33, 18),
                (length - 2, 12),
            ]
        )
    cut(stations)
    theta = math.atan2(h.axis.imag, h.axis.real) + math.radians(
        [18, -26, 0, 33, -35, 11, -3, 39, -5, -17, 25, 13, -10, 16, 25, 45, 0, -31][
            n - 1
        ]
    )
    rx, ry = [
        (16, 11),
        (19, 13),
        (15, 12),
        (18, 10),
        (15, 11),
        (19, 12),
        (10, 9),
        (14, 12),
        (18, 13),
        (17, 12),
        (19, 12),
        (16, 12),
        (16, 13),
        (14, 11),
        (19, 11),
        (15, 13),
        (20, 15),
        (19, 14),
    ][n - 1]
    h.green = (
        pendulum(h, plan, "green-cut")
        if n == 17
        else shape(h.pin, rx, ry, theta, 0.20, n * 3.5)
    )
    center = sum(h.green) / len(h.green)
    h.sands = []
    for d, s, a, b, angle in h.bunkers:
        p = shape(h.pt(d, s), a, b, theta + math.pi / 2 + math.radians(angle), 0.29, d)
        if d > length - 45:
            delta = unit(h.pt(d, s) - center)
            while min(abs(v - u) for v in h.green for u in p) < 3.2:
                p = [q + delta * 0.65 for q in p]
        h.sands.append(p)
    if n == 17:
        h.sands = [pendulum(h, plan, "bunk-cut")]
    for d, s in [
        (0, 0),
        (18, (-1) ** n * 10),
        (max(32, length * 0.13), (-1) ** (n + 1) * 7),
    ]:
        p = h.pt(d, s)
        axis = unit(h.pt(60) - p)
        if n == 17:
            axis = h.axis
        h.decks.append((p, axis))


# fmt: off
SHORE=smooth([1005-10j,1046+99j,1019+154j,1120+222j,1155+361j,1208+486j,1200+570j,
              1221+663j,1200+745j,1195+832j,1154+911j,1105+1039j,1036+1117j,948+1175j,
              873+1231j,796+1259j,711+1235j,606+1265j,486+1224j,394+1199j,242+1237j,
              181+1204j,127+1215j,-15+1182j],steps=60)
PONDS=[smooth(lake,True) for lake in [[361+818j,408+800j,443+809j,487+788j,550+763j,561+779j,518+807j,
              510+831j,479+845j,453+867j,408+865j,381+884j,348+868j,372+841j],
             [97+241j,118+203j,152+198j,163+217j,139+238j,118+264j],
             [814+150j,870+177j,913+212j,916+236j,869+207j,827+186j]]]
BURNS=[smooth(stream) for stream in [[123+247j,143+268j,164+262j,184+258j,207+272j,223+303j,212+340j,229+385j,209+420j,
                187+482j,197+518j,150+595j,123+683j,60+726j,-20+713j],
               [447+865j,478+884j,491+919j,506+940j,531+943j,552+929j,595+921j,625+911j,625+847j,665+796j,666+773j]]]
# fmt: on


def tree_mask(holes):
    blocked = Image.new("1", (W, H))
    mask = ImageDraw.Draw(blocked)

    def points(p):
        return [(round(q.real), round(q.imag)) for q in p]

    mask.polygon(points(SHORE + [-20 + 1350j, 1280 + 1350j, 1280 - 20j]), fill=1)
    mask.line(points(SHORE), 1, 52)
    for p in PONDS:
        mask.polygon(points(p), 1)
        mask.line(points(p), 1, 46)
    for p in BURNS:
        mask.line(points(p), 1, 12)
    for h in holes:
        mask.line(points(h.points), 1, 84)
        for p in [h.green] + h.sands:
            mask.polygon(points(p), 1)
            mask.line(points(p), 1, 55)
    mask.rectangle((540, 458, 710, 664), 1)
    mask.rectangle((755, 360, 891, 689), 1)
    for z in (721 + 630j, 1167 + 431j, 226 + 302j):
        mask.ellipse(points([z - 31 - 31j, z + 31 + 31j]), 1)
    return blocked


def routing(specs, plan):
    svg = ET.fromstring(plan)
    return [
        Hole(i + 1, design, spec, svg)
        for i, (design, spec) in enumerate(zip(DESIGN, specs, strict=True))
    ]
