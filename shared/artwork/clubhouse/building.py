"""The one Golf Dept. clubhouse for every scene: four arches a side, the clock at
3:45 and a red pennant. identity/pavilion.svg is the same building, engraved."""

INK = '#103f35'


def clubhouse(detail=False):
    """Stands on y=0, about 330 wide and 150 tall. detail adds glazing for close views."""
    p = lambda d, c: f'<path d="{d}" fill="{c}"/>'
    s = lambda d, c, w: f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'
    r = lambda x, y, w, h, c: f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}"/>'
    art = [p('M-158 2L-142-9H142L158 2Z', '#143e34'), r(-130, -63, 260, 59, '#ffecc6'),
           p('M-144-64L-111-96H111L144-64Z', '#225746'), p('M-133-75L-111-96H111L133-75Z', '#36715b'),
           p('M-94-96H-111L-144-64H-72Z', '#103e36'), s('M-144-64H144', '#d8a050', 4)]
    for side in (-1, 1):
        for i in range(4):
            x = side*(48+i*22)
            art += [p(f'M{x-9}-7v-22q0-8 9-8t9 8v22Z', '#215748'), r(x-9, -59, 18, 15, '#184c40'),
                    s(f'M{x}-59v15m-9-8h18', '#ffe2a5', 1.8)]
            art.append(s(f'M{x}-36V-7M{x-9}-24H{x+9}', '#ffe2a5', 1.1) if detail else s(f'M{x-5}-29v21', '#517963', 2))
    art += [r(-134, -42, 268, 3, '#c78d45'), r(-33, -81, 66, 77, '#fdf2ce'),
            p('M-38-82L0-108L38-82Z', '#155143'), p('M0-108L-38-82H-19Z', '#0a322c'),
            s('M-38-82H38M-34-36H34', '#ba8544', 3),
            f'<circle cy="-59" r="18" fill="{INK}" stroke="#cd974a" stroke-width="2.8"/>']
    if detail:
        art += [f'<path d="M0-74v3" stroke="#fff3ce" stroke-width="1.1" transform="rotate({a} 0 -59)"/>' for a in range(0, 360, 30)]
    art += ['<path id="clock-hands" d="M-12-59H0L8.32-55.55" fill="none" stroke="#fff3ce" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round"/>',
            '<circle cy="-59" r="2.45" fill="#ffcc70"/>',
            p('M-10-4V-21A10 10 0 0 1 10-21V-4ZM-26-4V-30H-15V-4ZM15-4V-30H26V-4Z', '#184639'),
            s('M0-30V-4M-26-20H-15M15-20H26', '#ffdd99', 1.3 if detail else 2),
            p('M-14-4H14L23 1H-23Z', '#e6bd75'),
            s('M0-108V-148', INK, 2.6), f'<circle cy="-149" r="2.4" fill="{INK}"/>',
            '<path id="pennant" d="M1-147C12-151 19-140 36-143C25-134 13-141 1-134Z" fill="#c8402a"/>']
    return '<g id="pavilion">'+'\n'.join(art)+'</g>'
