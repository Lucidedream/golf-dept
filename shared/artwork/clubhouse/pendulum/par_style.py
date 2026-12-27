"""The seventeenth in the Par family's style, with Par 3 on the green.

Par 3 is the original artwork, untouched (par3.png, from shared/artwork/par-family).
"""
import base64
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from building import clubhouse  # noqa: E402
from press import publish  # noqa: E402

INK, CREAM, RED = '#12492c', '#fff5dd', '#d34328'
SKY, GOLD, SAND = '#a9d8d2', '#eeb63c', '#ffe3a3'
FAR, ROUGH, FAIR, PUTT = '#5f9d6a', '#4f9a52', '#8fc45a', '#c9e07a'


def shape(d, fill, w=6, extra=''):
    return f'<path d="{d}" fill="{fill}" stroke="{INK}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round" {extra}/>'


def flat(d, fill, extra=''):
    return f'<path d="{d}" fill="{fill}" {extra}/>'


def stroke(d, color, w):
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'


def at(x, y, s, art, flip=1):
    return f'<g transform="translate({x} {y}) scale({s*flip} {s})">{art}</g>'


def outlined(art, w):
    """One thick line around a drawing made of many flat shapes."""
    art = re.sub(r' id="[^"]*"', '', art)
    return f'<g stroke="{INK}" stroke-width="{w}" stroke-linejoin="round">{art}</g>' + art


def pine():
    boughs = [(-26, -150, 62), (42, -172, 60), (-10, -212, 56), (40, -244, 46), (14, -278, 32)]
    art = shape('M-15 0Q-4-60-10-150L-52-178L-46-186L-8-166L0-236L12-280L20-276L8-190L52-200L56-192L8-160Q4-60 18 0Z', '#a5643a', 7)
    for x, y, w in boughs:
        art += shape(f'M{x-w} {y}Q{x-w*.95} {y-25} {x-w*.5} {y-24}Q{x-w*.1} {y-50} {x+w*.4} {y-29}Q{x+w*.95} {y-29} {x+w} {y-2}Q{x} {y+13} {x-w} {y}Z', '#2f7a4c', 7)
        art += stroke(f'M{x-w*.35} {y-19}Q{x} {y-33} {x+w*.3} {y-21}', '#6fae5c', 5)
    return art


def tree(color, light):
    return (shape('M-7 0V-52H7V0Z', '#a5643a', 6) +
            shape('M-44-50C-70-52-68-88-44-90C-42-122-4-128 8-110C34-122 58-98 48-78C62-58 40-42 20-50C4-38-30-38-44-50Z', color, 6) +
            stroke('M-40-78Q-34-104-10-106', light, 6))


def bell():
    return (shape('M-34 0V-70H-24V0ZM24 0V-70H34V0ZM-42-80H42V-68H-42Z', '#a5643a', 5) +
            shape('M-19-26Q-12-32-12-46Q-12-58 0-59Q12-58 12-46Q12-32 19-26V-20H-19Z', GOLD, 4.5) +
            f'<circle cy="-14" r="5.5" fill="{INK}"/>' + stroke('M-5-49V-36', '#fff1b8', 4))


def scene():
    par = base64.b64encode((HERE/'par3.png').read_bytes()).decode()
    # The sun sits low on the right, so shadows fall to the left.
    art = [flat('M0 0H1600V900H0Z', SKY), f'<circle cx="1206" cy="170" r="112" fill="#ffe9a6" stroke="{INK}" stroke-width="6"/>',
           shape('M90 108Q92 82 122 88Q134 58 168 72Q192 58 204 84Q234 82 232 108Z', CREAM, 6),
           shape('M-20 300L110 214L240 290L380 226L560 330H1040L1220 262L1400 312L1620 236V480H-20Z', '#83bfa9'),
           shape('M-20 352Q300 284 640 346T1240 330T1620 330V520H-20Z', FAR)]
    for x, y, s, c, l in ((40, 372, 1.05, '#e0702f', '#f6a45c'), (128, 380, .86, GOLD, '#ffdc84'), (212, 384, .74, RED, '#f08058'),
                          (1322, 372, .8, GOLD, '#ffdc84'), (1386, 366, 1.0, '#e0702f', '#f6a45c'), (1478, 360, 1.12, RED, '#f08058'),
                          (1570, 356, 1.2, GOLD, '#ffdc84')):
        art.append(at(x, y, s, tree(c, l), -1 if x > 1120 else 1))
    art += [at(500, 396, .84, pine()), at(1216, 398, 1.02, pine()),
            shape('M-20 392Q360 350 760 384T1620 366V620H-20Z', ROUGH),
            at(780, 398, 1.36, outlined(clubhouse(), 8)),
            at(585, 402, .66, pine()),
            shape('M752 399H808L842 424H718Z', SAND, 5),
            shape('M1620 392Q1450 398 1392 448Q1356 474 1290 478L1312 494Q1400 488 1438 456Q1500 416 1620 416Z', SAND, 5),
            at(1346, 470, 1.05, bell()),
            shape('M-20 470Q300 420 660 446T1240 480T1620 500V920H-20Z', FAIR),
            shape('M-20 560Q140 470 560 462Q960 452 1240 510Q1500 556 1452 640Q1400 716 1180 706Q980 694 900 756Q800 838 440 830Q100 822-20 740Z', PUTT, 7),
            stroke('M120 560Q420 486 760 520T1240 566', '#e4f0a4', 9), stroke('M80 610Q400 540 700 572T1010 604', '#e4f0a4', 6),
            '<g transform="translate(0 -26)">',
            shape('M820 868Q850 770 980 744Q1090 726 1210 752Q1380 780 1500 716Q1488 800 1380 846Q1180 916 1000 868Q900 846 820 868Z', '#b4703a', 7),
            shape('M838 858Q900 800 1010 792Q1120 786 1220 806Q1360 822 1470 754Q1440 812 1370 838Q1180 902 1004 856Q904 836 838 858Z', SAND, 5),
            stroke('M990 832Q1080 818 1160 836M1210 850Q1280 850 1330 830', '#e8bd6a', 5), '</g>',
            # pin
            flat('M1058 610L880 634L870 642L1060 616Z', INK, 'opacity=".28"'),
            f'<ellipse cx="1060" cy="612" rx="20" ry="7" fill="{INK}"/>', stroke('M1060 612V286', INK, 13), stroke('M1060 604V292', CREAM, 5),
            shape('M1066 288C1106 272 1134 304 1188 290C1162 330 1118 330 1066 352Z', RED, 6),
            f'<circle cx="1060" cy="282" r="9" fill="{GOLD}" stroke="{INK}" stroke-width="5"/>',
            # Par 3
            '<ellipse cx="350" cy="800" rx="236" ry="17" fill="%s" opacity=".28"/>' % INK,
            f'<image x="118" y="240" width="543" height="571" xlink:href="data:image/png;base64,{par}"/>',
            f'<path d="M12 12H1588V888H12Z" fill="none" stroke="{CREAM}" stroke-width="24"/>',
            f'<path d="M27 27H1573V873H27Z" fill="none" stroke="{INK}" stroke-width="6" stroke-linejoin="round"/>']
    return '\n'.join(art)


if __name__ == '__main__':
    publish(HERE/'par-style.svg', '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1600" height="900" '
            'viewBox="0 0 1600 900" role="img">\n<title>Par 3 on The Pendulum</title>\n' + scene() + '\n</svg>\n', [('par-style', 2400)], small=True)
