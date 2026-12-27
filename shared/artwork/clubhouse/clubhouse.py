"""The clubhouse elevation and its three marks. Run with python3; press.py lists what it needs."""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE/'identity'), str(HERE/'pendulum')]
import pendulum  # noqa: E402
from building import clubhouse  # noqa: E402
from identity import B, G, I, R, at, label, line, path, text, turn  # noqa: E402
from pendulum import grove, path as shape, use  # noqa: E402
from press import publish  # noqa: E402

AUTUMN = [('#153d31', '#7e4330', '#ad5830'), ('#274936', '#b66530', '#d09445'), ('#163a2f', '#506d3e', '#8e9148'),
          ('#1b4537', '#bf772c', '#e6a93c'), ('#174b3c', '#8d692e', '#d68634')]
MIST = [('#235645', '#43735b', '#668557'), ('#3c694b', '#7c864b', '#a5a259')]


def scene():
    """From the eighteenth: the same three pines on the home ridge."""
    return '\n'.join([
        '<rect x="45" y="145" width="1410" height="545" fill="url(#sky)"/>',
        '<circle cx="1190" cy="291" r="98" fill="#ffecad"/>',
        shape('M45 398L185 331L246 347L405 231L485 291L533 278L681 378L824 343L906 380L1040 354L1120 379L1367 298L1460 326V530H45Z', '#689c8e'),
        shape('M45 393L211 379L405 231L368 308L452 288L484 292L518 340L686 383L45 524Z', '#548976'),
        shape('M337 281L405 231L472 282L423 261L414 274L396 256L382 266L385 255Z', '#fff0cf'),
        shape('M40 415Q215 372 490 411Q705 441 910 415Q1260 361 1460 427V560H40Z', '#477969'),
        grove(9, 40, 1500, lambda x: 478, 37, .5, MIST),
        grove(17, 30, 150, lambda x: 500, 52, .95, AUTUMN, flip=-1),
        grove(43, 1290, 1480, lambda x: 500, 58, 1.0, AUTUMN),
        use('pine', 'translate(212 506) scale(1.12)'), use('pine', 'translate(330 500) scale(.82)'),
        use('pine', 'translate(1196 502) scale(1.02)'),
        shape('M0 499Q412 472 752 485T1500 487V710H0Z', '#7e9f53'),
        use('pavilion', 'translate(750 494) scale(2.18)'),
        shape('M700 496h100l70 19H630Z', '#d6bc83'),
        shape('M40 522Q251 484 498 508L757 530Q1112 546 1470 496V702H35Z', '#4d834d'),
        shape('M30 594Q307 544 629 566T1060 554T1468 570V697H30Z', '#a8bb63'),
        shape('M304 604C337 563 821 563 907 580C986 597 1232 591 1183 622C1104 664 434 673 304 604', '#d7d987'),
        shape('M1034 578Q1327 514 1439 560Q1338 537 1306 580Q1251 604 1034 578', '#ffebbc'),
        shape('M594 605L500 621L482 627L596 609Z', '#829450'),
        '<ellipse cx="596" cy="606" rx="10" ry="2.5" fill="#103c33"/>',
        line('M596 606V451', '#103c33', 3.2), shape('M598 451C612 448 620 457 636 454Q622 471 598 469Z', '#c64329'),
        shape('M34 648Q140 620 302 659T873 680T1470 631V710H34Z', '#336c43'),
        line('M905 210q12-1 17 8q4-10 15-12M950 188q11 0 15 8q4-8 13-10M948 222q8 0 12 6q3-6 11-7', '#163d32', 3),
        '<rect x="45" y="145" width="1410" height="545" fill="url(#paper)"/>'])


def three_pines():
    """The ridge's wind-shaped pines, cut from one ink."""
    def tree(x, s, flip=1):
        boughs = ''.join(f'M{a-w} {y}Q{a-w*.9} {y-15} {a-w*.45} {y-15}Q{a} {y-32} {a+w*.45} {y-17}Q{a+w*.95} {y-16} {a+w} {y}Q{a} {y+7} {a-w} {y}Z'
                         for a, y, w in ((-20, -66, 44), (28, -88, 42), (-8, -116, 38), (18, -146, 28)))
        trunk = 'M-9 0Q-3-30-7-66L-32-72L-28-78L-5-76L-3-118L6-150L9-148L4-104L26-104L28-99L4-82Q2-30 10 0Z'
        return f'<g transform="translate({x} 92) scale({s*flip} {s})">{path(trunk+boughs, G)}</g>'
    return (tree(-8, 1.12) + tree(-88, .72, -1) + tree(80, .8) + path('M-128 100Q0 76 128 100Q0 92-128 100Z', G) +
            f'<circle cx="44" cy="81" r="8" fill="{R}"/>')


def swing():
    mark = (HERE/'pendulum'/'mark.svg').read_text(encoding='utf-8')
    return mark[mark.index('<g id="pendulum-mark"'):mark.rindex('</g>')].replace('#103f35', G)


def plate():
    defs = pendulum.definitions()[0]
    plain = clubhouse()
    assert plain in defs
    defs = defs.replace(plain, clubhouse(detail=True))
    art = [defs, '<clipPath id="frame"><path d="M45 145h1410v545H45z"/></clipPath>',
           f'<rect width="1500" height="1230" fill="{I}"/>', text(49, 97, 'Golf Dept. Country Club', 68, G, 'start'),
           label(1450, 62, 'DESIGN STUDY / 01', G, 'end', 18, 3.5), label(1450, 96, 'THE VIEW FROM EIGHTEEN', '#a33b29', 'end', 18, 3.5),
           f'<g clip-path="url(#frame)">{scene()}</g>',
           text(49, 745, 'One club, three marks.', 31, G, 'start', italic=True),
           line('M45 771H1455M515 790V1164M985 790V1164M45 1180H1455', '#c3a974', 2),
           at(280, 936, .86, turn()), at(750, 920, 1, three_pines()), at(1220, 912, 1.35, swing())]
    for x, name, one, two in ((280, '01 The Turn', 'Clubhouse clock at 3:45', 'Club crest and member card'),
                              (750, '02 Three Pines', 'A grove on the home ridge', 'Course and trail marker'),
                              (1220, '03 The Pendulum', 'The swing on No. 17', 'Signature hole and souvenir ball')):
        art.append(text(x, 1073, name, 32, G).replace('font-style="normal"', 'font-weight="700"'))
        art += [label(x, y, words, G, size=20, tracking=0).replace('font-weight="700"', 'font-weight="500"')
                for y, words in ((1116, one), (1147, two))]
    return ('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1500" height="1230" '
            'viewBox="0 0 1500 1230" role="img">\n<title>Golf Dept. Country Club: the clubhouse and its three marks</title>\n' +
            '\n'.join(art) + '\n</svg>\n')


if __name__ == '__main__':
    publish(HERE/'clubhouse.svg', plate(), [('clubhouse', 1800)])
