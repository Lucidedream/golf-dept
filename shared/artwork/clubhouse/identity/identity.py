"""Run with python3 and rsvg-convert. All artwork is in local coordinates.
The boards use local editorial fonts; the identity masters contain paths only.
"""
from pathlib import Path
import random
import subprocess
import struct
import zlib
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent
G, I, R, B = '#103E34', '#FBF3DF', '#B83D27', '#BD8D47'
J = ''.join


def path(d, c=G, extra=''):
    return f'<path d="{d}" fill="{c}" {extra}/>'


def line(d, c=G, w=1, extra=''):
    return path(d, 'none', f'stroke="{c}" stroke-width="{w}" {extra}')


def rect(x, y, w, h, c, r=0, extra=''):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{c}" {extra}/>'


def circle(x, y, r, c, extra=''):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" {extra}/>'


def ring(x, y, r, c, w):
    return circle(x, y, r, 'none', f'stroke="{c}" stroke-width="{w}"')


def group(body, transform='', extra=''):
    return f'<g transform="{transform}" {extra}>\n{body}\n</g>\n'


def at(x, y, s, body, angle=0):
    return group(body, f'translate({x} {y}) rotate({angle}) scale({s})')


def save(name, w, h, art, title, scale=1, preview=None, box=None):
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
           f'viewBox="{box or f"0 0 {w} {h}"}" role="img">\n<title>{title}</title>\n{art}\n</svg>\n')
    ET.fromstring(svg)
    src = ROOT / (name+'.svg')
    src.write_text(svg)
    for target, width in [(name, w*scale), (preview, w)]:
        if target:
            subprocess.run(['rsvg-convert', '-w', str(width), '-o', ROOT/(target+'.png'), src], check=True)


# Proprietary flared capitals on a 20-unit cap line. Angles are measured
# about the centre of each glyph, not the left edge of a font box.
CAP = {
    'G': (18, 'M17 1V7H15Q13 2 9 2C2 2 2 18 9 18Q12 18 12.5 17V12L11 10H18L17 12V18C14 20 11 20.4 8.8 20.4C-3 20.4-3-.4 9-.4Q13-.4 17 1'),
    'O': (18, 'M9-.4C21.4-.4 21.4 20.4 9 20.4C-3.4 20.4-3.4-.4 9-.4M8.5 1.8C2.2 1.8 3.2 18.2 9.5 18.2C15.8 18.2 14.8 1.8 8.5 1.8'),
    'L': (14, 'M0 0H6L5 2V17.6H10L14 14V20H0L1 18V2Z'),
    'F': (14, 'M0 0H14V5.5L10 2.5H5V9H10L12 7.5V13L10 11.5H5V18L6 20H0L1 18V2Z'),
    'D': (18, 'M0 0H8C21.6 0 21.6 20 8 20H0L1 18V2ZM5 2.3V17.7H7.6C15.7 17.7 15.2 2.3 7.6 2.3Z'),
    'E': (14, 'M0 0H14V5.5L10 2.4H5V8.7H10L12 7.3V12.6L10 11H5V17.6H10L14 14V20H0L1 18V2Z'),
    'P': (16, 'M0 0H8C18.5 0 18 12.4 7.4 12.4H5V18L6 20H0L1 18V2ZM5 2.2V10.3H7C12.5 10.3 12.7 2.2 7 2.2Z'),
    'T': (17, 'M0 0H17V6L13 2.4H10.5V18L11.5 20H5.5L6.5 18V2.4H4L0 6Z'),
    '.': (5, 'M2.5 15.5A2.5 2.5 0 1 0 2.5 20.5A2.5 2.5 0 1 0 2.5 15.5'),
    'C': (17, 'M16 1V7L14.5 6.8C10-3 4.1 2.5 4.7 10.3C5 18.6 11.4 21.6 15.2 13.4H16.6L16 18.8C-4.4 27-6.5-6.1 16 1'),
    'U': (18, 'M0 0H6L5 2V12C5 20 14 19.4 14 12V2L13 0H18L17 2V12C17 23 1 23.3 1 12V2Z'),
    'N': (18, 'M0 0H5L14 12.5V2L13 0H18L17 2V20H14L4 6V18L5 20H0L1 18V2Z'),
    'R': (17, 'M0 0H8C17.5 0 18 9.4 11 11.4L15.7 18L18 20H12L6.8 12H5V18L6 20H0L1 18V2ZM5 2.2V9.8H7C12.5 9.8 12.4 2.2 7 2.2Z'),
    'Y': (18, 'M0 0H6L5.6 1.4L10 9.1L14 1.4L13.5 0H18L11.3 12V18L12.4 20H6.1L7.1 18V12Z'),
    'B': (16, 'M0 0H8C16.2 0 17.5 7.4 11 9.4C19.5 10.5 17 20 8 20H0L1 18V2ZM5 2V8.5H7C11.8 8.5 11.8 2 7 2ZM5 10.7V18H7.5C13.3 18 13.2 10.7 7.5 10.7Z'),
    ' ': (10, ''),
}


def caps(txt, c=G, gap=5, radius=0, arc=0):
    widths = [CAP[a][0] for a in txt]
    span = sum(widths) + (len(txt)-1)*gap
    pos = -span/2
    art = ''
    for char, w in zip(txt, widths):
        if char != ' ':
            x = pos+w/2
            transform = (f'rotate({arc*x/span:.4f}) translate({-w/2} {radius-10})'
                         if arc else f'translate({pos} -10)')
            art += group(path(CAP[char][1], c, 'fill-rule="evenodd"'), transform)
        pos += w+gap
    return art


def word(c=G, dot=R, secondary=True):
    # Upright soft serifs, open counters, a kicked f and an angled e.
    letters = [
        (0, 'M96 3L97 39H91C85 19 74 8 60 8C38 8 27 29 27 57C27 84 39 105 58 105C75 105 78 97 78 87V75C78 67 74 65 61 64V58H112V64C102 65 100 67 100 75V104C89 104 78 113 55 113C22 113 1 91 1 59C1 24 25 0 57 0C77 0 84 11 90 3Z'),
        (113, 'M38 35C60 35 75 50 75 73C75 96 59 113 37 113C14 113 0 97 0 75C0 52 16 35 38 35ZM36 42C13 42 18 106 39 106C62 106 57 42 36 42Z'),
        (192, 'M0 7L31 0V94Q31 104 41 105V111H0V105Q10 104 10 94V23Q10 13 0 13Z'),
        (237, 'M1 40L12 36C12 12 26-2 47-2C64-2 72 6 72 15A10.8 10.8 0 1 1 51 12Q53 5 46 5C35 5 32 18 33 37H53L51 46H33V91Q33 104 50 105V111H1V105Q12 104 12 94V46H1Z'),
        (319, 'M0 3H50C90 3 111 23 111 55C111 91 87 111 51 111H0V105C12 104 14 102 14 92V22Q14 10 0 9ZM38 12V92Q38 103 51 103C75 103 85 84 85 57C85 28 73 11 49 11Z'),
        (435, 'M21 77C24 105 51 107 65 87L70 91C62 106 52 113 35 113C14 113 0 97 0 76C0 52 16 35 37 35C58 35 68 48 69 66ZM20 70L47 63Q47 41 35 42C25 42 20 55 20 70Z'),
        (507, 'M0 42L31 35V46Q40 35 54 35C73 35 84 50 84 72C84 96 69 113 49 113Q38 113 31 108V125Q31 137 49 138V144H0V138Q10 137 10 126V58Q10 48 0 48ZM31 56V90C31 110 61 117 61 74C61 45 45 39 31 56Z'),
        (593, 'M0 40Q17 32 26 14H31V37H52L50 46H31V87Q31 110 51 94L55 99C39 121 10 116 10 92V46H0Z'),
    ]
    art = J(group(path(d, c, 'fill-rule="evenodd"'), f'translate({x} 0)') for x, d in letters)
    art += circle(666, 99, 13.1, dot)
    if secondary:
        art += at(340, 179, 1.34, caps('COUNTRY CLUB', c, 7.5))
        art += path('M38 179L126 177L132 179L126 181ZM642 179L554 177L548 179L554 181Z', c)
    return group(art, 'translate(-340 0)')


def gd(c=G):
    return group(path(
        'M130 6L132 53H124C117 25 102 11 80 11C49 11 34 41 34 79C34 113 47 144 82 144V157C29 157 1 122 1 81C1 34 33 0 79 0C105 0 114 15 123 6Z'
        'M56 70H143C195 70 225 96 225 139C225 182 193 211 143 211H65V203Q82 202 82 187V98Q82 81 56 80Z'
        'M111 82V186Q111 200 141 200C173 200 192 180 192 141C192 108 179 89 153 84L153 142Q137 142 121 150V137Q128 134 128 125V95Q128 82 111 82Z',
        c, 'fill-rule="evenodd"'), 'translate(-113 -105)')


def hands(c, pivot, size=1):
    return group(line('M-26 0H0', c, 5.5, 'stroke-linecap="round"') +
                 group(line('M0 0H17.5', c, 6, 'stroke-linecap="round"'), 'rotate(22.5)') +
                 circle(0, 0, 4.65, pivot), f'scale({size})')


def dial():
    marks = J(group(line('M0 -36V-32.8' if a % 90 else 'M0 -37V-31', I, 2 if a % 90 else 3.2),
                    f'rotate({a})') for a in range(0, 360, 30))
    return circle(0, 0, 44, B) + circle(0, 0, 41, G) + marks + hands(I, B)


def flag(c, red):
    return (path('M-2.3-148H2.3L3-95H-3Z', c) + circle(0, -149, 3.8, c) +
            path('M2-146C22-152 34-134 65-139C44-124 22-136 2-125Z', red))


def pavilion():
    # The gallery repeats the original upper transoms and four lower arcades.
    wing = (rect(52, -14, 136, 99, I) +
            path('M52-40H162L203-10H52Z', G) +
            path('M162-40L179-10H174Z', I) +
            path('M54-8H202V-3H54ZM56 25H194V30H56Z', B))
    for x in (64, 96, 128, 160):
        wing += (rect(x, 2, 25, 19, G) +
                 line(f'M{x+12.5} 2V21M{x} 10H{x+25}', I, 2.5) +
                 path(f'M{x} 80V47a12.5 12.5 0 0 1 25 0V80Z', G) +
                 rect(x+11.25, 58, 2.5, 22, I) + rect(x, 55, 25, 3, I))
    return (wing + group(wing, 'scale(-1 1)') +
            rect(-56, -55, 112, 142, I) +
            path('M-56-52H-51V86H-56ZM51-52H56V86H51Z', G) +
            flag(G, R) + path('M-70-52L0-106L70-52Z', G) +
            path('M0-106L43-52H38Z', I) +
            path('M-69-50H69V-45H-69ZM-59 41H59V45H-59Z', B) +
            at(0, -2.5, .88, dial()) +
            path('M-16 86V65A16 16 0 0 1 16 65V86ZM-43 51H-24V80H-43ZM24 51H43V80H24Z', G) +
            line('M0 51V86M-43 61H-24M24 61H43', I, 3) +
            path('M-195 84H195V90H-195ZM-53 94H53L61 99H-61Z', G))


def turn(c=G, red=R):
    wing = 'M58-32H151L201 2H188V76H58Z'
    for x in (68, 109, 150):
        wing += f'M{x} 76V34a14 14 0 0 1 28 0V76Z'
    w = path(wing, c, 'fill-rule="evenodd"')
    body = ('M0-107L74-48H56V76H21V61A21 21 0 0 0-21 61V76H-56V-48H-74Z'
            'M-39-6A39 39 0 1 0 39-6A39 39 0 1 0-39-6Z')
    return (flag(c, red) + path(body, c, 'fill-rule="evenodd"') +
            at(0, -6, 1.04, hands(c, c)) +
            group(w, 'translate(7 0) scale(.97 1)') + group(w, 'translate(-7 0) scale(-.97 1)') +
            path('M-198 84H198V94H-198Z', c))


def tiny(c=G):
    return (path('M11 1H12L17 2.5L12 4V5L18 9H17V20H7V9H6L11 5Z'
                 'M8 12.5A4 4 0 1 0 16 12.5A4 4 0 1 0 8 12.5Z'
                 'M0 14L3 11H6V20H5V16H3V20H1V14Z'
                 'M24 14L21 11H18V20H19V16H21V20H23V14Z'
                 'M1 21H23V23H1Z', c, 'fill-rule="evenodd"') +
            line('M9.5 12.5H12', c, 1.17, 'stroke-linecap="round"') +
            group(line('M12 12.5H14', c, 1.35, 'stroke-linecap="round"'), 'rotate(22.5 12 12.5)'))


def seal():
    rim = (circle(0, 0, 245, G) + ring(0, 0, 239, I, 3) + ring(0, 0, 232, B, 2) +
           circle(0, 0, 177, I) + ring(0, 0, 183, B, 2) + ring(0, 0, 169, B, 2))
    upper = at(0, 0, 1.75, caps('GOLF DEPT.', I, 9, -118.5, 117))
    lower = at(0, 0, 1.47, caps('COUNTRY CLUB', I, 7, 141, -109))
    loz = path('M-14 0Q-3-2 0-13Q3-2 14 0Q3 2 0 13Q-3 2-14 0', B)
    ends = J(at(i*207, 0, 1, loz) + group(line('M207-25A208 208 0 0 0 193-79M207 25A208 208 0 0 1 191 86', B, 2.5),
                                            f'scale({i} 1)') for i in (-1, 1))
    steps = path('M-66 84Q0 80 66 84Q0 89-66 84M-38 93Q0 90 38 93Q0 97-38 93', B)
    return rim + upper + lower + ends + at(0, 2, .742, pavilion()) + steps


def masters():
    save('member-seal', 500, 500, at(250, 250, 1, seal()), 'Golf Dept. Country Club / Member seal', 3)
    save('pavilion', 420, 270, at(210, 162, 1, pavilion()), 'Clock pavilion / Engraved elevation', 3)
    for suffix, ink, accent in [('', G, R), ('-ink', G, G), ('-reverse', I, I)]:
        save('the-turn'+suffix, 420, 270, at(210, 162, 1, turn(ink, accent)), 'The Turn / Three forty-five', 3)
        save('wordmark'+suffix, 700, 220, at(350, 12, 1, word(ink, accent)), 'Golf Dept. Country Club', 2)
    save('gd', 240, 224, at(120, 112, 1, gd()), 'GD / Leather stamp', 4)
    save('the-turn-24', 24, 24, tiny(), 'The Turn / Small-size cut')


def raster():
    """Read the native PNG, retaining every pixel's coverage for the loupe."""
    data = (ROOT/'the-turn-24.png').read_bytes()
    assert struct.unpack('>IIBB', data[16:26]) == (24, 24, 8, 6)
    p, buf = 8, b''
    while p < len(data):
        n = int.from_bytes(data[p:p+4], 'big')
        if data[p+4:p+8] == b'IDAT':
            buf += data[p+8:p+8+n]
        p += n+12
    rows = zlib.decompress(buf)
    prev = [0]*96
    cells = ''
    for y in range(24):
        filt, *row = rows[97*y:97*(y+1)]
        for k in range(3, 96, 4):
            a, b, c = row[k-4] if k >= 4 else 0, prev[k], prev[k-4] if k >= 4 else 0
            paeth = min((a, b, c), key=lambda x: abs(x-(a+b-c)))
            row[k] = (row[k] + (0, a, b, (a+b)//2, paeth)[filt]) % 256
            if row[k]:
                cells += rect(k//4, y, 1, 1, G, extra=f'opacity="{row[k]/255:.5f}"')
        prev = row
    return group(cells, extra='shape-rendering="crispEdges"')


def text(x, y, txt, size=28, c=G, align='middle', italic=False, label=False, tracking=2.7):
    style = (f'font-family="Avenir Next,Helvetica,sans-serif" font-weight="700" letter-spacing="{tracking}"'
             if label else f'font-family="Georgia,serif" font-style="{"italic" if italic else "normal"}"')
    return f'<text x="{x}" y="{y}" text-anchor="{align}" font-size="{size}" fill="{c}" {style}>{txt}</text>'


def label(x, y, txt, c=G, align='middle', size=14, tracking=2.7):
    return text(x, y, txt, size, c, align, label=True, tracking=tracking)


def plate(name, number):
    return (rect(0, 0, 1240, 1160, I) + label(49, 49, 'GOLF DEPT. COUNTRY CLUB', G, 'start') +
            label(1191, 49, name, R, 'end') + line('M48 69H590M650 69H1192', B, 1.5) +
            text(620, 76, number, 21, R, italic=True))


def identity():
    art = (plate('THE CLUB MARKS', 'I') + at(620, 108, 1.04, word()) +
           rect(0, 350, 1240, 513, G) +
           line('M0 360H1240M0 853H1240M608 400V810', B, 1.2) +
           ring(312, 581, 197, B, 2.25) + at(312, 581, .79, seal()) +
           at(921, 613, 1.12, turn(I, I)) +
           text(312, 822, 'The member seal', 29, I, italic=True) +
           text(921, 822, 'The Turn', 29, I, italic=True) +
           line('M376 904V1116M817 904V1116M48 1130H1192', B, 1.3) +
           at(205, 986, .73, gd()) + label(205, 1098, 'THE LEATHER STAMP') +
           at(596, 963, 1.46, dial()) +
           text(596, 1068, 'Par 3, 4 &amp; 5', 33, G, italic=True) +
           label(596, 1101, 'THREE FORTY-FIVE', R) +
           at(914, 955, 1, raster()) +
           at(1010, 892, 6, raster()) +
           label(926, 1062, '24 PX', R) + label(1082, 1062, '6×', R) +
           label(1004, 1101, 'ONE INK / SMALL CUT'))
    save('board', 1240, 1160, art, 'Golf Dept. Country Club / I / The club marks', 2, 'preview')


def gradient(name, stops, xy='x1="0" y1="0" x2="0" y2="1"'):
    return (f'<linearGradient id="{name}" {xy}>' +
            J(f'<stop offset="{a}" stop-color="{c}"/>' for a,c in stops) + '</linearGradient>')


def grain(name, n, length):
    rng = random.Random(name)
    art = ''
    for c in ('#492212', '#FFFCE2'):
        d = ''
        for _ in range(n):
            x, y = rng.uniform(0, 79), rng.uniform(0, 79)
            d += f'M{x:.1f} {y:.1f}l{rng.uniform(.15,length):.1f} {rng.uniform(-.7,.7):.1f}'
        art += line(d, c, .82, 'stroke-linecap="round" opacity=".31"')
    return f'<pattern id="{name}" patternUnits="userSpaceOnUse" width="80" height="80">{art}</pattern>'


def tree(x, y, s, c, flip=1):
    return group(path('M-2 0H3L2-33L27-26L17-39L35-33L22-48L28-45L13-65L23-60L11-79L16-77Q5-95 0-111Q-8-89-19-75L-11-78L-24-58L-14-63L-31-43L-22-46L-36-28L-21-34L-27-25L-3-33Z', c),
                 f'translate({x} {y}) scale({s*flip} {s})')


def pennant():
    # Folded right edge and a turned hem, on a striped flagstick.
    cloth = 'M4 1C39-10 73 19 136 13C102 27 59 55 4 76Z'
    return (path('M-2 0H2L2.45 326H-2.45Z', G) +
            line('M0 83V142M0 200V258', I, 4.6) + circle(0, -4, 4.9, B) +
            path(cloth, 'url(#silk)') + line('M12 4Q38 0 67 10M12 68Q52 55 91 32', '#F4AC79', .9, 'stroke-dasharray="2,2"') +
            at(48, 30, .156, turn(I, I), -8) +
            path('M0 1L7 0L7 75L0 76Z', '#F5D79F') + line('M4 1V76', '#B5854C', 1.25) +
            path('M73 10Q106 18 136 13Q99 24 73 10', '#EF8262') +
            line('M-3 3H8M-3 73H8', G, 2))


def landscape():
    rng = random.Random(17)
    sky = (rect(0, 0, 1144, 447, 'url(#sky)') +
           circle(835, 133, 78, '#FFF0B9') +
           path('M-5 196L165 107L219 134L342 90L570 186L662 163L740 183L887 127L1010 177L1150 107V310H-5Z', '#83A38B') +
           path('M-5 172Q90 127 245 174T552 192T870 186T1150 144V322H-5Z', '#628972') +
           path('M-5 221Q155 166 310 207T650 223Q895 180 1150 195V322H-5Z', '#386C55') +
           line('M194 66q10-2 15 5q5-9 14-9M228 48q7-3 12 2q5-7 12-7M239 74q6-2 9 3q4-6 11-6', G, 2.3))
    trees = ''
    for center, spread, count, high in [(86, 130, 29, 1.25), (280, 71, 14, .64),
                                         (656, 66, 12, .62), (1000, 109, 34, 1.12)]:
        for i in range(count):
            x = rng.randint(center-spread, center+spread)
            trees += tree(x, rng.randint(236, 260), round(rng.uniform(.35, high), 2),
                          rng.choice(['#275F4F', '#447758', '#215646', '#184C40']), (-1)**i)
    trees += (tree(12, 302, 2.57, G) + tree(118, 286, 1.9, '#164939') + tree(73, 298, 2.16, G, -1) +
              tree(1108, 278, 2.32, G) + tree(1036, 265, 1.72, '#164939', -1) +
              at(816, 201, .274, pavilion()))
    land = (path('M-4 263Q174 219 407 240Q591 269 724 233Q810 211 947 234Q1032 248 1148 204V460H-4Z', '#91A44D') +
            path('M-4 241Q244 218 442 259T866 252Q1022 223 1148 254V457H-4Z', '#537D47') +
            path('M-5 302Q143 273 231 282C470 329 765 224 972 279Q1088 309 1150 253V457H-5Z', '#B8BD62') +
            path('M669 301C785 234 879 307 959 281Q934 313 864 301Q772 282 669 301Z', '#92552F') +
            path('M669 301C795 244 870 314 959 281Q928 318 839 304Q762 291 669 301Z', '#FFE9B2') +
            path('M-5 330Q200 239 525 299T1148 287V458H-5Z', '#7E9A4B') +
            path('M-5 368Q127 268 505 303T1148 340V458H-5Z', 'url(#green)'))
    stripes = J(path(f'M{n*175+88} 269l-199 193h91l160-193Z', '#FFF4BD', 'opacity=".105"') for n in range(8))
    land += group(stripes, extra='clip-path="url(#mown)"')
    cup = (path('M382 384L141 409L118 419L230 403L389 388Z', '#537745', 'opacity=".65"') +
           '<ellipse cx="384" cy="386" rx="10" ry="3.4" fill="#103E34"/>' +
           at(384, 60, 1, pennant()) +
           '<ellipse cx="625" cy="414" rx="20" ry="3.6" fill="#596F37"/>' +
           circle(636, 405, 9.8, 'url(#ball)') +
           J(circle(636+x, 405+y, 1.1, '#C2A66C') for x,y in ((-6, 1), (-3, 4), (1, 6), (0, 1), (4, 3), (-4, -3))))
    return (group(sky + trees + land + cup + rect(0, 0, 1144, 447, 'url(#paper)', extra='opacity=".24"') +
                  rect(7, 7, 1130, 433, 'none', extra=f'stroke="{I}" stroke-width="1.5"'),
                  extra='clip-path="url(#scene)"'))


def leather():
    outline = 'M-61-152H61Q70-152 77-145L116-105Q123-98 123-87V114Q123 156 80 156H-80Q-123 156-123 114V-87Q-123-98-116-105L-77-145Q-70-152-61-152Z'
    seam = 'M-62-134H62L105-91V113Q105 138 80 138H-80Q-105 138-105 113V-91Z'
    shadow = J(group(path(outline, '#441B0B', 'opacity=".033"'), f'translate({-n*.47:.1f} {n})') for n in range(6, 26))
    strap = (rect(-29, -338, 53, 218, '#562915', 5) + rect(-26, -338, 51, 211, 'url(#hide)', 5) +
             line('M-21-314V-140M20-314V-140', '#623415', 2) +
             line('M-18-314V-140M17-314V-140', '#D79E62', 1.4) +
             circle(0, -186, 12, '#592914') + circle(0, -188, 10.8, 'url(#rivet)'))
    case = (group(path(outline, '#4B1B0C'), 'translate(-2 7)') +
            group(path(outline, '#783617'), 'translate(-1 4)') +
            path(outline, 'url(#hide)', 'stroke="#582813" stroke-width="2"') +
            group(line(outline, '#FFCE90', 2.6, 'opacity=".68"'), 'scale(.982 .985)') +
            group(line(outline, '#6F2C13', 2.7), 'scale(.941 .953)') +
            line(seam, '#7D3B1A', 5.5, 'stroke-linejoin="round"') +
            line(seam, '#4C230D', 4.8, 'stroke-dasharray="1 8" stroke-linecap="round"') +
            line(seam, '#F2CA8D', 2.4, 'stroke-dasharray="6 3" stroke-linecap="round"') +
            circle(0, -103, 21, '#522313') + circle(0, -104, 20, 'url(#rivet)') +
            circle(0, -104, 12, '#381908') + ring(0, -104, 16, '#99652D', 1.3))
    loop = (path('M-14-97C-28-166-21-179-11-176L11-176Q24-166 13-97Q0-90-14-97', '#60280D') +
            path('M-10-97Q-20-168-9-174L9-174Q18-156 10-97Q0-91-10-97', 'url(#loop)') +
            line('M8-169Q13-150 7-101', '#EDAC65', 1.5))
    stamp = (at(-1, 22, .619, gd('#E5A163')) + at(1, 18, .619, gd('#421B0B')) +
             at(0, 20, .619, gd('#693014')) +
             at(0, 110, .53, caps('COUNTRY CLUB', '#F2BD85', 6)) +
             at(0, 109, .53, caps('COUNTRY CLUB', '#56210C', 6)))
    return shadow + strap + case + stamp + path(outline, 'url(#pebble)', 'opacity=".33"') + loop


def card():
    # ID-1: the 10x drawing is in tenths of a millimetre.
    shadow = J(rect(-.5*i, i, 856, 539.8, '#3C2410', 32, f'opacity="{.035-i*.0008:.3f}"') for i in range(5, 36))
    surface = (rect(-1, 5, 856, 539.8, '#886539', 32) + rect(-1, 2.8, 856, 539.8, I, 32) +
               rect(0, 0, 856, 539.8, 'url(#stock)', 32))
    engraving = ''
    for n in range(16):
        d = f'M-30 {48+10*n}C95 {61+8*n} 82 {160-9*n} {220-5*n} -10'
        engraving += line(d, '#95AB80', 1.35, 'opacity=".29"')
    surface += group(at(0, 0, .71, engraving) + at(856, 540, .71, engraving, 180), extra='clip-path="url(#card)"')
    surface += (rect(18, 18, 820, 503.8, 'none', 18, 'stroke="#DBB16F" stroke-width="2"') +
                rect(25, 25, 806, 489.8, 'none', 13, 'stroke="#DBB16F" stroke-width="1"') +
                at(428, 129, .407, turn('#E7BA76', '#E7BA76')) + at(428, 205, .77, word(I, I)) +
                line('M79 409H777', '#DCB371', 1.5) +
                label(82, 473, 'MEMBER', I, 'start', 23, 6) + text(774, 477, 'No. 0345', 49, I, 'end') +
                rect(0, 0, 856, 539.8, 'url(#paper)', 32, 'opacity=".25"'))
    return shadow + surface


def swing():
    # Only used in the caption for the seventeenth, never in a club lockup.
    node = ET.parse(ROOT.parent/'pendulum'/'mark.svg').getroot()
    ET.register_namespace('', 'http://www.w3.org/2000/svg')
    return ET.tostring(node[-1][0], encoding='unicode').replace('#103f35', G)


def applications():
    horiz = 'x1="0" x2="1" y1="0" y2="0"'
    diag = 'x1="0" x2="1" y1="0" y2="1"'
    defs = ('<defs>' +
            '<clipPath id="scene">'+rect(0, 0, 1144, 447, I)+'</clipPath>' +
            '<clipPath id="mown">'+path('M-5 368Q127 268 505 303T1148 340V458H-5Z')+'</clipPath>' +
            '<clipPath id="table">'+rect(48, 623, 1144, 442, I)+'</clipPath>' +
            '<clipPath id="card">'+rect(0, 0, 856, 539.8, G, 32)+'</clipPath>' +
            gradient('sky', [(0, '#88BFBF'), (.9, '#FDEBC4')]) +
            gradient('green', [(0, '#B9CC73'), (1, '#D9D983')]) +
            gradient('silk', [(0, '#8D1C0F'), (.2, '#DA4D28'), (.49, R), (.66, '#9D2E16'), (1, '#F2633B')], horiz) +
            gradient('ball', [(0, '#FFFEF2'), (.61, '#FFEDBD'), (1, '#BF934B')]) +
            gradient('hide', [(0, '#DF9958'), (.31, '#B86332'), (.74, '#AD5526'), (1, '#813609')], diag) +
            gradient('loop', [(0, '#813B18'), (.47, '#E39857'), (.8, '#AB5427'), (1, '#702E10')]) +
            gradient('rivet', [(0, '#8C5927'), (.36, '#D8A259'), (.57, '#FFE9AF'), (.9, '#A46B32'), (1, '#7D491D')], diag) +
            gradient('stock', [(0, '#204F42'), (.53, G), (1, '#0C322A')], diag) +
            gradient('desk', [(0, '#D4B47F'), (.64, '#F3DFAE'), (1, '#E3C28B')], diag) +
            grain('paper', 880, 1) + grain('pebble', 1250, 2.5) + '</defs>')
    art = (defs + plate('ON THE COURSE', 'II') + at(48, 96, 1, landscape()) +
           text(48, 591, 'The pin on the seventeenth', 28, G, 'start', italic=True) +
           at(917, 580, .245, swing()) + label(1192, 586, 'NO. 17 / THE PENDULUM', R, 'end') +
           group(rect(48, 623, 1144, 442, 'url(#desk)') +
                 rect(48, 623, 1144, 442, 'url(#paper)', extra='opacity=".33"') +
                 at(263, 860, 1.07, leather(), -10) + at(494, 649, .71, card()),
                 extra='clip-path="url(#table)"') +
           text(48, 1110, 'The bag tag', 28, G, 'start', italic=True) +
           text(494, 1110, 'The member card', 28, G, 'start', italic=True) +
           label(1192, 1107, '85.60 × 53.98 MM', G, 'end') +
           line('M48 1130H1192', B, 1.3))
    save('applications', 1240, 1160, art, 'Golf Dept. Country Club / II / On the course', 2, 'applications-preview')


if __name__ == '__main__':
    masters()
    identity()
    applications()
