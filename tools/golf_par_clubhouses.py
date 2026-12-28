"""Course-facing architectural studies. Coordinates local to the centre of the terrace."""

from pathlib import Path
from xml.etree import ElementTree as ET

from golf_par_poster_ink import Plate, STOCK, inked, tone

PAPER = "#FFF3D5"


def panes(p, left, y, count, pitch, h, color, arch=False):
    for i in range(count):
        x = left + i * pitch
        w = pitch - 8
        if arch:
            p.path(f"M{x} {y + h}V{y + 12}q{w / 2} -23 {w} 0V{y + h}Z", color)
        else:
            p.rect(x, y, w, h, color)
        p.stroke(f"M{x + w / 2} {y + 6}v{h - 6}", PAPER, 2)


@inked(4.5, 1.6)
def ranch(p):
    stone, slate, glass = "#DEB580", "#424E53", "#266263"
    p.rect(-254, -81, 508, 81, stone)
    p.path("M-275-77L-211-134H186L277-77Z", slate)
    for x in range(-199, 196, 25):
        p.stroke(f"M{x}-132l-16 51", "#758078", 2)
    panes(p, -248, -65, 15, 34, 59, glass)
    p.rect(-268, -82, 536, 13, "#784934")
    for x in (-244, -127, 98, 210):
        p.rect(x, -76, 15, 76, stone)
    p.rect(135, -166, 36, 161, stone)
    p.rect(131, -169, 44, 9, slate)
    for i in range(9):
        p.rect(135 + i % 2 * 12, -153 + i * 16, 21, 6, "#AB774F")
    p.path("M-121-83L-24-158L73-83V0H-121Z", "#965635")
    p.path("M-101-81L-24-140L53-81V-5H-101Z", glass)
    p.path("M-144-81L-24-174L97-81H76L-24-155L-122-81Z", slate)
    for x in range(-98, 54, 25):
        top = -141 + abs(x + 24) * 0.78
        p.rect(x, top, 5, -top, PAPER)
    p.rect(-112, -83, 174, 8, stone)
    p.rect(-264, -8, 538, 11, "#B38450")


@inked(4.5, 1.5)
def pebble(p):
    # The Lodge's stepped wings, balconies, chimneys and central plate glass.
    roof, shadow, glass = "#9C5140", "#5F4036", "#286474"
    for x, y, w in [(-275, -64, 174), (64, -89, 203), (-144, -116, 263)]:
        p.rect(x, y, w, -y, PAPER)
        p.path(f"M{x - 13} {y}l39 -36h{w - 50}l36 36Z", roof)
        p.rect(x + 26, y - 47, 16, 27, PAPER)
        p.rect(x + 23, y - 50, 22, 7, shadow)
        for v in range(y + 8, -14, 51):
            panes(p, x + 9, v, (w - 10) // 31, 31, 39, glass)
            p.rect(x - 5, v + 29, w + 10, 9, shadow)
            for u in range(x + 4, x + w, 12):
                p.stroke(f"M{u} {v + 18}v11", shadow, 2)
            p.stroke(f"M{x} {v + 18}h{w}", shadow, 3)
    p.path("M-82-88L-15-141L56-88V-3H-82Z", PAPER)
    p.path("M-94-89L-15-153L68-89H55L-15-137L-80-89Z", roof)
    p.path("M-70-84L-14-126L44-84V-8H-70Z", glass)
    for x in range(-65, 44, 19):
        p.stroke(f"M{x} {-125 + abs(x + 14) * 0.76}V-6", PAPER, 4)
    p.stroke("M-74-81H48M-74-44H48", PAPER, 5)
    p.rect(-289, -6, 570, 10, shadow)


@inked(4, 1.6)
def harbour(p):
    slate, glass, shade = "#324F5D", "#225762", "#E5CCA3"
    p.rect(-190, -114, 380, 113, shade)
    p.path("M-217-111L-152-161H152L217-111Z", slate)
    for y in (-103, -48):
        panes(p, -180, y, 12, 31, 43, glass)
        p.rect(-201, y - 9, 402, 12, PAPER)
        for x in range(-190, 191, 38):
            p.rect(x, y, 8, 46, PAPER)
    for x in range(-190, 191, 9):
        p.stroke(f"M{x}-55V-75", PAPER, 3)
    p.stroke("M-190-75H190", PAPER, 4)
    p.rect(-48, -190, 96, 188, PAPER)
    p.path("M-64-188L-20-231H20L64-188Z", slate)
    p.stroke("M0-231V-265M-14-253H14", p.ink, 4)
    p.oval(0, -151, 26, 26, slate)
    p.oval(0, -151, 20, 20, PAPER)
    p.stroke("M-12-151H0V-165", p.ink, 4)
    panes(p, -38, -111, 3, 28, 53, glass)
    p.path("M-27 0V-34Q0-63 27-34V0Z", slate)
    p.rect(-200, -6, 400, 10, shade)


@inked(4.5, 1.7)
def sawgrass(p):
    clay, wall, glass = "#B45031", "#F8D196", "#36534B"
    p.rect(-242, -112, 484, 110, wall)
    p.path("M-258-110L-202-157H202L258-110Z", clay)
    panes(p, -230, -101, 13, 36, 50, glass, True)
    panes(p, -230, -47, 13, 36, 45, glass, True)
    p.rect(-251, -55, 502, 8, PAPER)
    for x in (-171, 171):
        p.rect(x - 34, -180, 68, 180, PAPER)
        p.path(f"M{x - 46}-179l46 -48l46 48Z", clay)
        p.rect(x - 38, -180, 76, 9, wall)
        panes(p, x - 24, -166, 2, 28, 44, glass, True)
        p.rect(x - 34, -117, 68, 8, wall)
        p.rect(x - 22, -88, 44, 82, wall)
        panes(p, x - 15, -72, 1, 38, 64, glass, True)
    p.path("M-84-92L0-154L84-92V0H-84Z", PAPER)
    p.path("M-98-90L0-162L98-90H81L0-146L-80-90Z", clay)
    p.oval(0, -111, 14, 14, glass)
    panes(p, -68, -85, 3, 48, 74, glass, True)
    for i in range(3):
        p.rect(-76 - 8 * i, -12 + 6 * i, 152 + 16 * i, 6, wall)


@inked(4, 1.6)
def redmond(p):
    # https://dlg.usg.edu/record/dlg_larc_jlc0619
    # https://www.masters.com/en_US/news/articles/2017-04-07/inside_the_iconic_clubhouse.html
    white, shade, green, glass = "#FFF9DF", "#BBD7BE", "#15533D", "#478870"
    p.rect(334, 263, 478, 47, shade)
    p.path("M313 265L382 225H758L832 265Z", green)
    for x in (348, 377, 406, 745, 774):
        p.rect(x, 271, 16, 36, green)
        p.rect(x + 4, 275, 8, 24, glass)
    p.rect(425, 201, 312, 111, shade)
    p.path("M393 204L540 144H618L768 204Z", green)
    p.path("M393 204L540 144H565L482 204Z", "#397B55")
    p.path("M618 144L768 204H695Z", p.ink)
    for x in (469, 675):
        p.rect(x, 154, 14, 30, white)
        p.rect(x - 3, 152, 20, 6, green)
    p.rect(553, 111, 51, 43, white)
    p.path("M545 114L579 91L612 114Z", green)
    for x in (559, 573, 587):
        p.rect(x, 119, 11, 26, green)
        p.stroke(f"M{x + 5} 120v24m-5-12h10", white, 1.5)
    p.rect(548, 148, 61, 6, white)
    for y in (214, 265):
        for x in range(447, 720, 44):
            p.rect(x - 15, y, 30, 38, green)
            p.rect(x - 9, y, 18, 38, white)
            p.rect(x - 7, y + 2, 14, 34, glass)
            p.stroke(f"M{x} {y + 2}v34m-7-17h14", white, 1.7)
    p.path("M565 307V276Q579 254 593 276V307Z", green)
    p.stroke("M579 267V305", shade, 2)
    for x in range(424, 735, 6):
        p.stroke(f"M{x} 238v14", white, 2.7)
    for x in range(425, 735, 44):
        p.rect(x - 4, 205, 8, 103, white)
        p.rect(x - 6, 207, 12, 6, white)
    for x, y, w, h in [(407, 200, 345, 8), (417, 236, 324, 4), (413, 250, 332, 10), (413, 305, 332, 8)]:
        p.rect(x, y, w, h, white)
    for i in range(3):
        p.rect(550 - 6 * i, 313 + 4 * i, 58 + 12 * i, 4, white)


@inked(4.5, 1.8)
def birkdale(p):
    # https://royalbirkdale.com/the-clubhouse/ and https://kingdom.golf/whitewash-windows/
    ivory, cool, glass = "#FFF9E6", "#C3D5B9", "#23574F"
    p.rect(859, 218, 469, 82, cool)
    p.rect(846, 211, 495, 12, ivory)
    p.rect(899, 174, 389, 112, ivory)
    p.rect(891, 167, 405, 12, ivory)
    p.rect(1054, 140, 80, 35, ivory)
    p.rect(1048, 135, 92, 7, ivory)
    p.stroke("M1094 134V54", p.ink, 5)
    p.path("M1095 56L1144 67L1095 80Z", "#D2472C")
    for x in (1063, 1086, 1109):
        p.rect(x, 149, 15, 13, glass)
    for x in (866, 1302):
        p.rect(x, 234, 21, 42, glass)
    for x in (915, 1030, 1145):
        w = 126
        p.path(f"M{x} 180l14-10h98l14 10v112h-126Z", ivory)
        p.path(f"M{x - 4} 180l18-13h98l18 13Z", cool)
        for y, h in [(188, 35), (244, 39)]:
            p.rect(x + 7, y, w - 14, h, glass)
            for u in range(x + 12, x + 117, 18):
                p.rect(u, y + 3, 12, h - 6, "#568E80")
                p.stroke(f"M{u - 3} {y}v{h}", ivory, 2.5)
            p.stroke(f"M{x + 7} {y + 10}h112", ivory, 2.4)
        p.path(f"M{x - 4} 226h134l-12 10H{x + 8}Z", cool)
        p.rect(x - 4, 223, 134, 7, ivory)
    p.rect(1074, 242, 40, 50, ivory)
    p.rect(1080, 247, 28, 44, glass)
    p.stroke("M1094 248V290", ivory, 3)
    for i in range(3):
        p.rect(1054 - i * 6, 291 + 4 * i, 80 + i * 12, 4, ivory)


ET.register_namespace("", "http://www.w3.org/2000/svg")
PAVILION = ET.parse(Path(__file__).with_name("golf_par_pavilion.svg")).find(".//*[@id='pavilion']")


def lodge(p, x, y, scale, snow=False):
    body = ET.tostring(PAVILION, encoding="unicode")
    body = body.replace("#103f35", p.ink).replace("#143e34", p.ink)
    if snow:
        body = body.replace("#215748", "#ED8E38").replace("#184c40", "#FFD673")
        body = body.replace("#ffe2a5", "#153E39").replace("#184639", "#FDAD43")
        body = body.replace("#36715b", "#99C8B7").replace("#225746", "#588D80")
        body += '<path d="M-141-67L-111-97H-15L-36-83H-80L-89-78L-115-81Z M15-97H111L138-70L104-81L88-78L72-84H34Z M-38-82L0-109L38-82L8-94L-3-92L-9-95Z" fill="#FFF8DF" stroke="#153E39" stroke-width="1.5"/>'
    else:
        body = body.replace("#36715b", "#408F7D").replace("#225746", "#207269")
    outline = f'<path d="M-130-5V-63H-144L-111-96H-17L0-108L17-96H111L144-63H130V-5Z" fill="{p.ink}" stroke="{p.ink}" stroke-width="6"/>'
    p.shapes.append(dict(svg=f'<g transform="translate({x} {y}) scale({scale})">{outline}{body}</g>'))


def place(p, key, x, y, s, building=None, *, seed=0, island=False, daylight=False, parasols=False, lights=False):
    board = Plate(key, None, seed)
    assert p.ink == board.k
    is_real = callable(building)
    snow = key in ("Frost", "Christmas")
    base = {
        "Heart": "#74855D",
        "Spooky": "#675276",
        "Harvest": "#8D843E",
        "Pga": "#A8A153",
        "Us": "#65965D",
        "Summer": "#49916D",
    }.get(key, "#679451")
    if snow:
        base = "#D4E5D4"
    if island:
        board.motif("M-263-4Q-182-19 20-21Q220-24 280 4Q198 26-192 19Z", x, y, s, p.ink)
    spread = s * (1.76 if is_real else 1.03)
    board.motif("M-191 1Q-130-22-17-18Q145-26 191 4Q127 24-81 16Q-155 18-191 1", x, y, spread, base)
    board.oval(x + 2, y + 3, 149 * spread, 7 * s, p.ink)
    if is_real:
        board.house(building, f"translate({x} {y}) scale({s})", {})
    else:
        wall = {"Heart": "#FFDFB3", "Spooky": "#EDAF61", "Harvest": "#FFD39C"}.get(key, STOCK)
        roof = {
            "Frost": "#365A74",
            "Heart": "#8B3747",
            "Spooky": "#483357",
            "Harvest": "#963E2D",
            "Summer": "#256667",
            "Clover": "#326849",
        }.get(key, "#215548")
        swaps = {
            "#ffecc6": wall,
            "#207269": roof,
            "#408F7D": tone(roof),
            "#103e36": p.ink,
            "#155143": roof,
            "#215748": p.ink,
            "#184c40": p.ink,
            "#c8402a": "#E44632",
        }
        if key == "Spooky" or island:
            swaps.update({"#215748": "#F1873F", "#184c40": "#FFD370", "#ffe2a5": p.ink, "#184639": "#FEAD45"})
        if daylight:
            swaps.update({"#ED8E38": "#426888", "#FFD673": "#578395", "#153E39": "#FBE8CB", "#FDAD43": p.ink})
        board.house(lambda q: lodge(q, x, y, s, snow), "", swaps)
        board.motif("M-12 1H12L39 19L-35 16Z", x, y, s, "#FFE1A2" if not snow else "#F7C577")
        if parasols:
            for dx in (-83, 83):
                u = x + dx * s
                board.motif("M-2 3V-22H2V3ZM-17-10H17V-7H-17Z", u, y + 4, s, p.ink)
                board.motif("M-31-17Q-2-43 31-17Z", u, y + 4, s, STOCK, 0, 2)
                board.motif("M-18-17Q-12-26 0-29L-8-17ZM6-17L0-29Q13-26 18-17Z", u, y + 4, s, board.trim)
        if lights:
            for dx in (-116, -93, -70, -47, 47, 70, 93, 116):
                board.oval(x + dx * s, y - 42 * s, 3 * s, 3 * s, "#B72C2D" if abs(dx) % 2 else "#FFE774")
    for side in (-1, 1):
        u = x + side * 131 * spread
        board.hedge(u, y + 8, s * 0.39, board.trim)
        if snow:
            board.oval(u, y - 5 * s, 26 * s, 4 * s, STOCK)
        elif key in ("Harvest", "Heart", "Clover"):
            for _ in range(7):
                board.oval(u + board.r.randint(-27, 27), y - board.r.randint(0, 8), 4, 3, board.spot)
    p.shapes.append(dict(svg=board.art))
