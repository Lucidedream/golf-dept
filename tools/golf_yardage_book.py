"""Print tee-up hole diagrams and green details from the estate's yard coordinates."""

import math

from golf_club_routing import SKY, H, W, rotation, unit
from golf_major_icons import save_image

INK, RED, CREAM = "#103e34", "#a33422", "#fff5de"
WIDTH, HEIGHT = 720, 1420

# Bunker indices in the routing plan, in order of play. No. 17 has two distinct lines instead.
CALLOUTS = [
    [(0, "Right bunker"), (1, "Second bunker"), (2, "Left bunker")],
    [(1, "Left pair"), (2, "Right bunker"), (3, "Layup bunker")],
    [(0, "Front bunker"), (1, "Right bunker")],
    [(0, "Corner bunker"), (1, "Left bunker"), (2, "Greenside bunker")],
    [(0, "Right bunker"), (1, "Before the burn"), (2, "Greenside bunker")],
    [(0, "Left bunker"), (1, "Right bunker"), (2, "Second shelf")],
    [(0, "Front bunker"), (1, "Left bunker")],
    [(0, "Inside corner"), (1, "Left bunker"), (2, "Front bunker")],
    [(1, "Left pair"), (2, "Right bunker"), (3, "Greenside bunker")],
    [(0, "First bunker"), (1, "Second bunker"), (2, "Left bunker")],
    [(0, "Outside bunker"), (1, "Inside bunker"), (2, "Layup bunker")],
    [(0, "Front bunker"), (1, "Left bunker")],
    [(0, "High sand face"), (1, "Left bunker"), (2, "Right bunker")],
    [(0, "Left bunker"), (1, "Dune bunker"), (2, "Far bunker")],
    [(1, "Coastal pair"), (2, "Inland bunker"), (3, "Right bunker")],
    [(0, "First bunker"), (1, "Second bunker"), (2, "Left bunker")],
    [],
    [(1, "Left pair"), (3, "Right pair"), (4, "Greenside bunker")],
]


def path(points, color, width, dash=""):
    coords = " ".join(f"{p.real:.1f},{p.imag:.1f}" for p in points)
    spacing = f' stroke-dasharray="{dash}"' if dash else ""
    return f'<polyline points="{coords}" fill="none" stroke="{color}" stroke-width="{width}"{spacing}/>'


def place(z, artwork):
    return f'<g transform="translate({z.real:.2f} {z.imag:.2f})">{artwork}</g>'


def flag(z, scale=1):
    return place(
        z,
        f'<g transform="scale({scale})"><circle r="5" fill="{INK}" stroke="{CREAM}" stroke-width="2"/>'
        f'<path d="M0 0V-34" stroke="{INK}" stroke-width="3"/>'
        f'<path d="M0-35Q11-38 23-29Q12-22 0-24Z" fill="#ef452b" stroke="{INK}" stroke-width="1.7"/></g>',
    )


def label(z, text, color=INK):
    width = 108 if text == "CLUB" else 84
    return place(
        z,
        f'<rect x="{-width / 2}" y="-24" width="{width}" height="48" rx="10" '
        f'fill="{CREAM}" stroke="{color}" stroke-width="3"/>'
        f'<text y="11" font-family="Avenir Next,sans-serif" font-weight="bold" font-size="31" '
        f'text-anchor="middle" fill="{color}">{text}</text>',
    )


def project(hole, center, scale, w, height):
    axis = hole.axis * 1j
    bearing = math.degrees(math.atan2(axis.imag, axis.real))
    matrix = (
        f"translate({w / 2} {height / 2}) scale({scale}) rotate({-bearing}) "
        f"translate({-center.real} {-center.imag})"
    )

    def point(z):
        return complex(w / 2, height / 2) + (z - center) / axis * scale

    return point, matrix, bearing


def carry_labels(hole, point):
    items = []
    if hole.n == 17:
        landing = hole.pt(127, -15)
        items.append(
            ("Left shoulder", round(abs(landing - hole.tee)), point(landing), -1, INK)
        )
        items.append(
            (
                "Clear the crescent",
                math.ceil(max(abs(z - hole.tee) for z in hole.sands[0])),
                point(hole.pt(139.9, 9.3)),
                1,
                RED,
            )
        )
    for i, name in CALLOUTS[hole.n - 1]:
        edge = max(hole.sands[i], key=lambda p: abs(p - hole.tee))
        items.append(
            (
                name,
                math.ceil(abs(edge - hole.tee)),
                point(edge),
                1 if hole.bunkers[i][1] > 0 else -1,
                RED,
            )
        )
    return items


def diagram(hole, view):
    # Rotate, never stretch, the map. Leave space either side of the dogleg for leaders.
    offsets = [((p - hole.tee) / hole.axis).imag for p in hole.points]
    center = (hole.tee + hole.pin) / 2 + 1j * hole.axis * (
        max(offsets) + min(offsets)
    ) / 2
    scale = min(6.9, 1160 / abs(hole.pin - hole.tee))
    pt, matrix, angle = project(hole, center, scale, WIDTH, HEIGHT)
    body = [f'<g transform="{matrix}">{view(angle)}</g>']
    tee, pin = pt(hole.tee), pt(hole.pin)
    if hole.n == 17:
        feed = "M0 0L-15 127C-19 139-20 155-8 156C4 157 6 154 10 149.6663"
        body.append(
            f'<g transform="translate({tee.real} {tee.imag}) scale({scale} {-scale})" fill="none">'
            f'<path d="{feed}" stroke="{CREAM}" stroke-width="1.55"/>'
            f'<path d="{feed}" stroke="{INK}" stroke-width=".7"/></g>'
        )
        route = [tee, pin]
    else:
        route = [pt(z) for z in hole.points]
    body += [
        path(route, CREAM, 7, "14 10"),
        path(route, RED if hole.n == 17 else INK, 3, "14 10"),
    ]
    occupied = []
    items = carry_labels(hole, pt)
    hole.spec["carries"] = [
        {"title": name, "yards": value} for name, value, *_ in items
    ]
    for _, value, p, side, color in items:
        y = max(159 if side < 0 else 70, p.imag)
        x = WIDTH - 70 if side > 0 else 70
        while any(abs(x - a) < 100 and abs(y - b) < 63 for a, b in occupied):
            y += 64
        occupied.append((x, y))
        z = complex(x, y)
        body += [
            path([p, z], CREAM, 7),
            path([p, z], color, 3),
            place(
                p, f'<circle r="6" fill="{color}" stroke="{CREAM}" stroke-width="2"/>'
            ),
            label(z, value, color),
        ]
    for left in [50, 100] if hole.spec["par"] == 3 else [100, 150, 200]:
        if hole.n == 17:
            break
        aim = min(route, key=lambda p: abs(abs(pin - p) - left * scale))
        heading = unit(aim - pin)
        spread = min(0.56, 145 / (left * scale))
        arc = [
            pin + heading * left * scale * rotation(spread * i / 20)
            for i in range(-20, 21)
        ]
        x, y = arc[0].real + 42, arc[0].imag
        if x > WIDTH - 55 or any(
            abs(x - a) < 135 and abs(y - b) < 60 for a, b in occupied
        ):
            x, y = arc[-1].real - 42, arc[-1].imag
        x = min(WIDTH - 55, max(55, x))
        body += [path(arc, CREAM, 6), path(arc, INK, 2), label(complex(x, y), left)]
    body += [
        flag(pin, 1.65),
        place(tee, f'<circle r="12" stroke="{CREAM}" stroke-width="4" fill="{INK}"/>'),
        label(tee + 53j, "CLUB"),
    ]
    body.append(
        place(
            69 + 72j,
            f'<circle r="46" fill="{CREAM}" stroke="{INK}" stroke-width="2"/>'
            f'<g transform="rotate({-angle})"><path fill="{RED}" d="M0-25L-9 0H9Z"/>'
            f'<path fill="{INK}" d="M0 25L-9 0H9Z"/></g>',
        )
    )
    north = -1 / hole.axis
    body.append(
        place(
            69 + 72j + 34 * north,
            f'<text y="6" font-size="17" font-weight="bold" text-anchor="middle" fill="{INK}">N</text>',
        )
    )
    dist = 25 if scale > 4 else 50
    body.append(
        place(
            30 + 1370j,
            f'<rect width="{dist * scale}" height="11" fill="{CREAM}" stroke="{INK}"/>'
            f'<rect width="{dist * scale / 2}" height="11" fill="{INK}"/>'
            f'<rect x="-4" y="-41" width="86" height="34" rx="4" fill="{INK}"/>'
            f'<text x="39" y="-15" font-size="24" font-weight="bold" text-anchor="middle" fill="{CREAM}">{dist} yd</text>',
        )
    )
    return "".join(body)


def green(hole, view):
    local = [(p - hole.pin) / (hole.axis * 1j) for p in hole.green]
    xs, ys = [p.real for p in local], [p.imag for p in local]
    width, depth = max(xs) - min(xs), max(ys) - min(ys)
    front = max(
        (a + (b - a) * (-a.real / (b.real - a.real))).imag
        for a, b in zip(local, local[1:] + local[:1])
        if a.real * b.real < 0
    )
    hole.spec["green"] = {
        "width": round(width),
        "depth": round(depth),
        "pinIn": round(front),
    }
    center = (
        hole.pin + hole.axis * 1j * complex(max(xs) + min(xs), max(ys) + min(ys)) / 2
    )
    pt, matrix, angle = project(hole, center, min(536 / width, 350 / depth), WIDTH, 480)
    points = " ".join(f"{pt(p).real:.1f},{pt(p).imag:.1f}" for p in hole.green)
    body = [
        f'<g transform="{matrix}">{view(angle)}</g>',
        f'<clipPath id="surface"><polygon points="{points}"/></clipPath>',
        '<g clip-path="url(#surface)" opacity=".55">',
    ]
    for i in range(-10, 11):
        contour = [
            complex(
                x,
                240
                + i * 30
                + 24 * math.sin(x / 95 + hole.n * 0.52 + i * 0.23)
                + 0.14 * (x - 360) * math.cos(hole.n),
            )
            for x in range(0, WIDTH, 4)
        ]
        body.append(path(contour, INK, 2.4 if i % 3 == 0 else 1.4))
    return "".join(body) + "</g>" + flag(pt(hole.pin), 1.9)


def draw_guides(holes, season, view, svg):
    overview = [view(0)]
    for hole in holes:
        hole.spec.update(
            x=round(hole.tee.real),
            y=round(hole.tee.imag) + SKY,
            pinX=round(hole.pin.real),
            pinY=round(hole.pin.imag) + SKY,
        )
        overview += [
            path(hole.points, INK, 1.7, "4 6"),
            path(hole.points, CREAM, 0.95, "4 6"),
            flag(hole.pin, 0.65),
        ]
    image = svg(W, H + SKY, "".join(overview), f"0 {-SKY} {W} {H + SKY}", 2)
    save_image("ClubMap" + season, image)
    for hole in holes:
        for kind, height, art in [("Guide", HEIGHT, diagram), ("Green", 480, green)]:
            drawing = art(hole, view)
            image = svg(WIDTH, height, drawing, f"0 0 {WIDTH} {height}", 1)
            save_image(f"Club{kind}{hole.n:02}{season}", image)
