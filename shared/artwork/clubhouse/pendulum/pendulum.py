"""Original Golf Dept. print. Run from this directory with python3 and rsvg-convert."""
import math
from pathlib import Path
from random import Random
from subprocess import run
from xml.sax.saxutils import escape

HERE = Path(__file__).resolve().parent
PAPER, INK, RED, GOLD = '#fcf3dc', '#103f35', '#ba4029', '#b48643'
FONT = 'Georgia,serif'
SANS = 'Avenir Next,Helvetica,sans-serif'
W, H = 1800, 900
pin = (10, math.sqrt(150**2-10**2))
landing = (-12, 140.5)
bell = (32, 163)
pines = [(-29,182,1), (-19,185,.72), (21,188,.87)]

def txt(x,y,s,n,fill=INK,face=SANS,weight=500,spacing=0,anchor='start',style='normal'):
    return f'<text x="{x}" y="{y}" fill="{fill}" font-family="{face}" font-size="{n}" font-weight="{weight}" letter-spacing="{spacing}" text-anchor="{anchor}" font-style="{style}">{escape(s)}</text>'

def path(d, color, extra=''):
    return f'<path d="{d}" fill="{color}" {extra}/>'

def line(d, color, width=2, extra=''):
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round" {extra}/>'

def circle(x,y,r,color,extra=''):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color}" {extra}/>'

def use(name, transform):
    return f'<use xlink:href="#{name}" transform="{transform}"/>'

def rect(x,y,w,h,fill,extra=''):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill}" {extra}/>'

def group(name, parts, transform=''):
    return f'<g id="{name}" transform="{transform}">\n' + '\n'.join(parts) + '\n</g>'

def write(name,w,h,content,title,description,scale=1):
    text = f'''<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img">
<title>{title}</title>
<desc>{description}</desc>
{content}
</svg>
'''
    source = HERE / (name+'.svg')
    source.write_text(text)
    run(['rsvg-convert', '-w', str(round(w*scale)), '-o', HERE/(name+'.png'),source],check=True)

def grain():
    rng = Random(345)
    marks = []
    for color in ('#fff7d9', '#473a1c'):
        d = ''.join(f'M{rng.randrange(137)} {rng.randrange(137)}h{rng.choice((1,1,1,2))}' for _ in range(2060))
        marks.append(line(d,color,.8,'opacity=".095"'))
    return '<pattern id="paper" width="137" height="137" patternUnits="userSpaceOnUse">'+''.join(marks)+'</pattern>'

def bell_frame():
    return f'''<g id="bell">
        <path fill="#462f24" d="M-29 0V-66H-21V0ZM21 0V-66H29V0ZM-36-66H36V-59H-36ZM-22-41V-49L-10-62H-2ZM22-41V-49L10-62H2Z"/>
        <path fill="#98612e" d="M-31-65H-28V0H-31ZM19-65H22V0H19ZM-37-68H35V-65H-37Z"/>
        <path d="M0-61v10M0-27v16q7 2 1 6q-5-2-1-6" stroke="#513421" stroke-width="3" fill="none"/>
        <path d="M-14-29Q-9-32-9-41Q-9-50 0-51Q9-50 9-41Q9-32 14-29L15-25H-15Z" fill="#cb8a26" stroke="#372916" stroke-width="1.4"/>
        <path d="M-12-30Q-8-34-8-41Q-8-48-3-48L-5-37L-7-30ZM-14-28H13V-26H-14Z" fill="#ffeb94"/>
        <path d="M3-48Q9-45 8-37L12-30H6Z" fill="#956022"/>
        <circle cy="-23" r="3.2" fill="#50371f"/>
        <path d="M-23-6h-8v6h8M31-6h-8v6h8" fill="#63442e"/>
    </g>'''

def pavilion():
    marks = [
        path("M-143-9H142L169 2H-158Z","#143e34"),
        rect(-130,-63,260,59,"#ffecc6"),
        path("M-144-64L-111-96H109L143-64Z","#225746"),
        path("M-144-64L-111-96H109L97-85H-100Z","#36715b"),
        path("M94-96H111L144-64H72Z","#103e36"),
        line("M-144-64H143","#d8a050",4),
    ]
    for i in [-5,-4,-3,-2,2,3,4,5]:
        x=i*22-9
        marks.extend([path(f"M{x}-7v-22q0-8 9-8t9 8v22Z","#215748"),
                      rect(x,-59,18,15,"#184c40"),
                      line(f"M{x+9}-59v15m-9-8h18","#ffe2a5",1.8),
                      line(f"M{x+4}-29v21","#517963",2)])
    marks.extend([rect(-134,-42,268,3,"#c78d45"),
                  rect(-33,-81,66,77,"#fdf2ce"),
                  path("M-38-82L0-108L38-82Z","#155143"),
                  path("M0-108L38-82H19Z","#0a322c"),
                  line("M-38-82H38M-34-36H34","#ba8544",3),
                  circle(0,-59,18,INK,'stroke="#cd974a" stroke-width="2.8"'),
                  line("M-12-59H0L8.32-55.55","#fff3ce",3.3),
                  circle(0,-59,2.45,"#ffcc70"),
                  path("M-10-4V-21A10 10 0 0 1 10-21V-4ZM-26-4V-30H-15V-4ZM15-4V-30H26V-4Z","#184639"),
                  line("M0-30V-4M-26-20H-15M15-20H26","#ffdd99",2),
                  path("M-14-4H14L23 1H-23Z","#e6bd75"),
                  line("M0-108V-125",INK,2.3),
                  circle(0,-126,2.7,"#d39c43"),
                  line("M-9-118H11M-5-122L-11-118L-5-114",INK,1.9)])
    return group("pavilion",marks)

def wind_pine():
    dark="#0b392e"
    boughs=[]
    for x,y,s in [(-26,-155,1.16),(40,-174,1.13),(-11,-210,1.04),(49,-228,.83),
                  (22,-251,.91),(64,-269,.82),(87,-200,.72),(6,-284,.55)]:
        boughs.append(f'''<g transform="translate({x} {y}) scale({s})">
        <path d="M-55 2Q-58-7-49-10Q-45-19-32-18Q-18-36-2-28Q8-37 20-30Q39-34 50-20Q65-20 69-9Q82-7 91 1L67-2L73 4L32 0L2 6Q-28 11-55 2Z" fill="#103e33"/>
        <path d="M-56-2Q-57-11-47-12Q-43-20-32-18Q-18-36-2-28Q8-37 20-30Q39-34 50-20Q32-20 22-14Q11-23-3-17L-18-12L-27-13L-49-4Z" fill="#2e6246"/>
        <path d="M-49-11Q-42-19-32-17Q-18-35-3-29Q-14-28-15-21Q-26-22-30-15Z" fill="#62824a"/>
        </g>''')
    return f'''<g id="pine">
    <path fill="{dark}" d="M-22 3Q-4-6-6-43L-12-113L-4-161Q-8-200 3-228L14-267L26-288L10-219L6-180L2-104L9-39Q8-11 26 0Z"/>
    <path fill="#956232" d="M-13-4L-6-17L-9-110L-4-144L-6-97L-2-24L-2-11Z"/>
    <path d="M-7-91Q-21-119-49-126L-64-149M-8-107Q10-141 60-146L93-174M-4-142L-28-177L-47-195M5-178L28-204L75-227M-7-118L-26-149M20-135L31-154M8-212L45-245" stroke="{dark}" stroke-width="8" stroke-linecap="round" fill="none"/>
    <path d="M19-137L96-155L112-172M-40-124L-79-137M-5-188L-47-213M11-225L-21-245M2-189L104-204M-34-178L-63-186" stroke="{dark}" stroke-width="4" stroke-linecap="round" fill="none"/>
    {''.join(boughs)}</g>'''

def grove(seed, start, end, level, stride, scale, colors):
    rng=Random(seed)
    elements=[]
    for x in range(start,end,stride):
        y=level(x)
        h=rng.uniform(.55,1.16)*scale
        ink, mid, light = rng.choice(colors)
        elements.append(f'''<g transform="translate({x} {round(y,2)}) scale({h:.3f})">
        <path d="M-31 0L-5-4L-7-58L-34-93L-6-67L-4-109L2-107L3-54L41-99L6-43L9-8L67 1Z" fill="{ink}"/>
        <path d="M-55-76C-85-82-79-118-58-123C-55-148-26-156-12-147C3-162 36-158 48-137C78-140 88-103 62-89C58-76 38-72 27-77C16-61-7-61-17-71C-30-65-47-67-55-76Z" fill="{mid}"/>
        <path d="M-70-91C-82-103-76-120-58-123C-52-144-36-153-12-147C0-161 22-157 30-151Q5-150 3-134Q-20-134-22-120Q-41-119-43-103Q-63-104-70-91Z" fill="{light}"/>
        <path d="M-50-74Q-39-79-30-90Q-18-85-12-94Q9-79 26-102Q46-96 64-115L76-110Q78-99 62-89C58-76 38-72 27-77C16-61-7-61-17-71C-33-66-42-69-50-74Z" fill="{ink}" opacity=".34"/>
        </g>''')
    return ''.join(elements)

def fescue(seed,x1,x2,level,count,height,palette):
    rng=Random(seed)
    shapes=[]
    for color in palette:
        blades=[]
        for i in range(count//len(palette)):
            x=rng.uniform(x1,x2)
            y=level(x)+rng.uniform(-8,11)
            h=rng.uniform(.23,1.12)*height
            lean=rng.uniform(-.18,.74)*h
            blades.append(f'M{x:.0f} {y:.0f}q{lean*.25:.0f} {-h*.65:.0f} {lean:.0f} {-h:.0f}q{-lean*.62:.0f} {h*.55:.0f} {-lean+max(1,h*.065):.0f} {h:.0f}Z')
            if i%7==0:
                blades.append(f'M{x+lean:.0f} {y-h:.0f}q-3 -5 6 {-h*.27:.0f}q1 8 -6 {h*.27:.0f}Z')
        shapes.append(path(''.join(blades),color))
    return ''.join(shapes)

def view():
    ridge = lambda x: 348 - (x-850)**2*.00013
    green="M303 536C357 501 404 445 511 420C625 392 683 409 781 419C918 431 1096 386 1202 429C1301 467 1303 519 1195 533C1106 545 1091 484 960 502C889 512 862 549 754 559C581 575 481 549 303 536Z"
    a=[f'''<defs>
    <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#63a7af"/><stop offset=".66" stop-color="#c3d9b1"/><stop offset="1" stop-color="#ffdf93"/></linearGradient>
    <linearGradient id="green" x1=".1" x2=".78" y1=".35" y2=".54"><stop stop-color="#f0e499"/><stop offset=".37" stop-color="#d5d881"/><stop offset="1" stop-color="#bbce73"/></linearGradient>
    <linearGradient id="approach" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#a8c46d"/><stop offset="1" stop-color="#42774d"/></linearGradient>
    <linearGradient id="sand" x2=".2" y2="1"><stop stop-color="#d9924e"/><stop offset=".38" stop-color="#edbd70"/><stop offset="1" stop-color="#ffebaf"/></linearGradient>
    <clipPath id="teeFrame"><rect width="1800" height="900"/></clipPath>
    <clipPath id="putting"><path d="{green}"/></clipPath>
    {pavilion()}{wind_pine()}{bell_frame()}{grain()}
    </defs>''','<g clip-path="url(#teeFrame)">']
    a.extend([rect(0,0,1800,500,"url(#sky)"),
              circle(1180,158,112,"#ffedb0"),
              path("M-10 163L239 147Q323 144 379 126Q451 104 514 127L657 147L772 152L615 159L496 155L371 167Z M1167 208L1468 185L1675 191L1801 165V206Z","#fff3ce",'opacity=".51"'),
              path("M0 292L128 220L238 232L334 185L383 190L617 276L657 261L734 279L825 234L885 230L949 260L1036 209L1249 280L1398 203L1492 176L1721 244L1800 224V435H0Z","#81aba0"),
              path("M67 258L345 193L254 248L461 217L813 302L975 270L1104 219L1293 256L1474 191L1420 248L1600 205L1800 282V379H0Z","#679785"),
              path("M0 254Q283 166 490 281Q736 318 855 310Q1099 295 1310 266Q1566 170 1800 186V472H0Z","#477969"),
              line("M730 105q12-1 19 9q3-11 14-14 M775 79q12 1 17 8q3-9 13-11 M819 112q8 0 13 6q3-6 12-8","#285947",3)])
    a.append(grove(9,0,1800,ridge,39,.49,[("#235645","#43735b","#668557"),("#3c694b","#7c864b","#a5a259")]))
    a.append(path("M-10 342Q380 258 753 351Q1100 365 1519 282L1810 311V518H-10Z","#23624a"))
    a.append(path("M192 349Q478 338 772 321Q915 312 1183 337L1442 326L1434 421L486 451Z","#75974b"))
    a.append(use("pavilion","translate(833 331) scale(1.04)"))
    a.append(path("M805 332L862 332L897 345H754Z","#d3b66e"))
    a.extend([use("pine","translate(607 334) scale(.68)"),use("pine","translate(482 328) scale(.94)"),
              use("pine","translate(1157 326) scale(.89)")])
    a.append(path("M0 321Q342 272 774 357Q1063 409 1420 294L1800 235V477H0Z","#8b9e53"))
    a.append(path("M734 377Q1275 343 1608 222L1800 200V460L1082 446Z","#386849"))
    autumn=[("#153d31","#7e4330","#ad5830"),("#274936","#b66530","#d09445"),("#163a2f","#506d3e","#8e9148"),
            ("#1b4537","#bf772c","#e6a93c"),("#174b3c","#8d692e","#d68634")]
    a.append(grove(43,1186,1850,lambda x:325-(x-1100)*.16,66,.96,autumn))
    a.append(grove(132,-22,355,lambda x:243+x*.18,60,1.15,autumn))
    a.extend([path("M-10 167Q124 270 327 286Q608 362 787 377Q1082 399 1300 339Q1544 276 1810 215V662H0Z","#486e3d"),
              path("M-10 218Q277 357 523 329Q700 344 900 400Q1142 455 1500 330Q1666 289 1802 294V602H0Z","#82a24e"),
              path("M-1 305C325 416 586 292 815 406Q576 341 383 470L0 514Z","#acc263"),
              path("M906 425Q1300 383 1440 348Q1729 246 1810 251V611L1198 551Z","#9faf54"),
              path("M958 409Q1330 385 1517 332Q1676 283 1800 286Q1702 302 1464 368Q1310 413 1054 418Z","#ccbd62"),
              path("M1800 277C1604 285 1590 336 1492 372C1428 397 1340 396 1269 422L1262 441C1349 406 1439 409 1507 382C1600 337 1634 294 1800 284Z","#edd49a"),
              path("M-15 422Q214 462 405 424Q586 351 787 409C937 447 1164 348 1310 438Q1428 491 1536 448L1810 335V906H0Z","#648d47")])
    a.extend([path("M0 495C292 532 318 428 510 401Q648 369 810 429Q650 396 526 439T176 599H0Z","#c7cb71"),
              path("M0 501Q239 521 404 430C325 537 141 538 0 642Z","#8ba248"),
              path("M0 620C276 609 320 448 548 407C887 377 1140 357 1316 468Q1443 585 1800 407V853H0Z","#b3c663"),
              path("M0 900C422 704 428 572 302 542Q469 452 766 451Q1093 480 1406 545Q1531 748 1800 818V900Z","url(#approach)")])
    # Broad mowing ribbons turn with the running approach, never a straight causeway.
    a.append(path("M0 891C401 749 406 595 367 545L430 544C512 648 348 776 163 900Z M354 900C561 761 570 629 528 542L604 550Q760 741 573 900Z M800 900Q835 720 698 548L774 554Q920 697 1065 900Z M1355 900Q1136 709 912 531L984 543Q1559 801 1632 900Z","#c0cf72",'opacity=".25"'))
    a.extend([path("M0 521Q118 467 281 460Q451 390 655 398C363 400 372 558 106 624Z","#d4d478"),
              path(green,"url(#green)"),
              '<g clip-path="url(#putting)">',
              path("M239 549Q451 492 538 405Q449 503 364 552ZM438 576Q636 492 664 391Q677 483 535 579ZM635 586Q809 476 832 393Q825 483 742 591ZM821 580Q974 465 1034 388Q1015 470 951 572ZM1064 573Q1104 466 1230 399L1276 419Q1154 486 1151 571Z","#fff2b3",'opacity=".29"'),
              path("M379 495C580 359 718 450 807 464S974 463 1068 428C918 511 813 479 681 442Q560 415 379 495Z","#fff2ad",'opacity=".62"'),
              path("M418 515Q614 417 764 480T1180 455Q920 548 751 489Q583 428 418 515Z","#9bb458",'opacity=".45"'),
              path("M1009 499Q1131 537 1233 491Q1192 542 1067 539Z","#e5e38b"),
              '</g>'])
    for i in range(4):
        a.append(line(f"M{253+i*26} {524+i*6}Q{457+i*15} {371+i*6} {685+i*21} {418+i*14}","#f7e69c",2,'opacity=".55"'))
    # The maintained hollow on the far right, open on its downhill side.
    a.extend([path("M1226 442Q1363 468 1455 430Q1718 321 1805 340L1800 834Q1538 723 1350 656Q1448 491 1226 442Z","#98ab54"),
              path("M1234 462Q1427 490 1554 419C1524 559 1382 569 1324 536Q1320 487 1234 462Z","#4c804b"),
              path("M1305 479Q1432 506 1531 456Q1463 543 1357 527Z","#71934e"),
              path("M1391 537C1498 540 1532 461 1600 436Q1501 566 1391 537Z","#d4cf70"),
              path("M1252 416L1388 400L1315 421Z","#5e763c"),
              use("bell","translate(1351 404) scale(.94)"),
              path("M1369 405L1461 409L1394 412L1324 402Z","#577442")])
    # The front-right hazard is one crescent. A dark lip and sunlit far face show its depth.
    a.extend([path("M788 642C834 595 828 529 950 496C1054 470 1105 531 1218 520Q1323 505 1368 564C1290 551 1295 580 1167 613Q991 613 788 642Z","#537236"),
              path("M798 627C833 566 834 523 944 503C1075 475 1112 548 1243 523Q1326 510 1361 573C1244 538 1135 549 1032 568C938 577 871 634 798 627Z","#744729"),
              path("M802 627C852 540 937 519 1017 529C1124 544 1181 573 1262 540Q1314 528 1361 573Q1263 554 1216 598Q1027 578 802 627Z","url(#sand)"),
              path("M820 623Q950 555 1040 552T1193 572Q1284 535 1341 569Q1289 558 1227 610Q1028 622 820 623Z","#fff0bd"),
              path("M630 684Q920 593 1009 576C1105 552 1194 600 1358 571Q1415 572 1527 531Q1368 743 1121 667Q886 633 630 684Z","#b4c565"),
              path("M823 626Q1033 535 1190 583C1018 565 986 589 823 626Z","#eee193"),
              path("M828 651Q1023 569 1162 622Q1366 717 1665 472L1800 648L1800 836Q1562 895 1262 709Q1039 590 828 651Z","#679148"),
              path("M1453 630Q1684 438 1800 401V730Q1605 786 1336 674Z","#447343")])
    a.append(group("pin",[
        path("M1056 475L1145 475L1178 481L1059 478Z","#829450"),
        '<ellipse cx="1058" cy="476" rx="9" ry="3.2" fill="#15382e"/>',
        line("M1058 475V330",INK,3.6),
        line("M1058 454V421M1058 391V366","#ffedc0",3.7),
        path("M1060 330C1076 328 1083 338 1096 335Q1083 352 1060 348Z","#d43a21"),
        path("M1060 330C1076 328 1083 338 1096 335L1090 339L1060 335Z","#f05c32")
    ]))
    a.extend([path("M0 493Q167 575 331 521Q262 573 114 643L0 668Z","#9bb452"),
              path("M0 474Q78 542 285 552Q420 586 261 675L0 795Z","#637f38"),
              path("M0 496Q89 564 305 565Q103 593 0 652Z","#c3b45a"),
              path("M0 568Q375 623 492 682Q344 705 0 872Z","#396d43"),
              path("M0 684C235 660 468 758 715 721Q989 677 1211 764Q1476 770 1800 605V900H0Z","#719e4e"),
              path("M0 845Q423 737 626 753Q968 705 1264 807Q1552 856 1800 814V911H0Z","#62904a"),
              path("M0 849C441 708 907 791 1209 826Q1431 851 1800 802V907H0Z","#477f4a"),
              path("M0 850C351 753 887 794 1072 820Q541 805 464 900H0ZM1240 900Q1341 828 1648 827L1800 858V900Z","#356944"),
              path("M0 679Q336 650 516 706Q356 717 259 778Q463 699 716 724Q444 802 391 900H0Z","#9ca94c"),
              path("M0 639Q282 605 524 710Q144 665 0 842Z","#D3AC55"),
              path("M1387 710Q1607 699 1801 533V860L1534 860L1384 790L1206 739Z","#ac9f44"),
              path("M1423 717Q1661 626 1800 625V814L1160 763Z","#c9a653")])
    a.extend([fescue(21,0,427,lambda x:633+x*.148,217,55,["#a68135","#dbbd61","#ecce80"]),
              fescue(22,1425,1805,lambda x:727-(x-1425)*.28,263,65,["#936c32","#cea448","#e7bd61"]),
              path("M0 673Q210 661 532 758L378 820L250 906H0Z","#245a40"),
              path("M1344 822Q1463 720 1802 676V901H1443Z","#1e5337"),
              path("M0 846C413 734 1104 771 1800 896V904H0Z","#75a04f"),
              path("M363 807Q939 729 1511 871Q953 780 363 807Z","#aaca65"),
              path("M0 811Q229 776 563 865L650 901H0ZM1289 868Q1604 681 1800 740V900H1230Z","#123e32"),
              fescue(33,0,494,lambda x:772+x*.18,475,110,["#d8b15a","#819144","#275838","#103d34"]),
              fescue(34,1380,1804,lambda x:836-(x-1380)*.195,526,125,["#cc9842","#848c3b","#1a5435","#103d34"]),
              path("M0 732Q160 743 486 880L575 900H0ZM1294 900Q1593 706 1802 763V900Z","#103e32")])
    # Cut-paper gorse and burnet heads in the frame, not on the short turf.
    rng=Random(455)
    for left in (True,False):
        for _ in range(30):
            x=rng.randrange(-10,339) if left else rng.randrange(1528,1812)
            y=rng.randrange(807,954)
            d=rng.uniform(.68,1.38)
            a.append(f'<g transform="translate({x} {y}) scale({d:.2f})">'+
                     line("M0 0Q-14-66 32-125","#447044",2.9)+
                     path("M-3-35Q-27-42-37-68Q-4-55-3-35M2-60Q16-87 48-90Q33-68 2-60M13-94Q4-124 16-144Q30-119 13-94","#52804a")+
                     path("M25-115Q18-131 36-138Q56-132 42-120Q40-110 25-115Z",rng.choice(["#e7a033","#c35928","#efb043"]))+
                     line("M29-132l6-3","#ffe1a2",3)+'</g>')
    a.append(group("tee",[
        path("M813 849L979 853L1035 849L853 839Z","#416d39"),
        path("M829 822H849L841 852H837Z","#d7a95e"),
        path("M833 829L844 828L842 839Z","#7d6233"),
        circle(839,805,24,"#fef6d7"),
        path("M859 791Q863 819 831 821Q838 837 858 820Q870 805 859 791Z","#dfcca0"),
        *[circle(x,y,2,"#cbb985") for x,y in [(824,811),(830,817),(833,807),(838,815),(842,805),(846,812),(851,802)]]
    ]))
    a.append(rect(0,0,W,H,"url(#paper)"))
    a.append('</g>')
    return '\n'.join(a)

def top_tree(x,y,r,color,seed):
    rng=Random(seed)
    d=[]
    for k in range(24):
        ang=math.pi*2*k/24
        reach=r*rng.uniform(.74,1.17)
        d.append(f"{math.cos(ang)*reach:.2f} {math.sin(ang)*reach:.2f}")
    crown='M'+'L'.join(d)+'Z'
    return f'<g transform="translate({x:.2f} {y:.2f})">'+path(crown,"#224d36",'opacity=".27" transform="translate(2.5 1.6)"')+path(crown,color)+path(crown,"#edc670",'opacity=".40" transform="translate(-.65 -.4) scale(.64)"')+'</g>'

def plan():
    # Coordinates inside the hole group are in yards east / north from the tee.
    s, ox, oy = 4.38, 574, 944
    def point(e,n):
        return f'{ox+s*e:.1f} {oy-s*n:.1f}'
    def draw_label(left,top,header,body,target,side="left",color=INK,dy=0):
        x = 233 if side=="left" else 920
        dotX,dotY = map(float,point(*target).split())
        elbow = x + (38 if side=="left" else -38)
        y=top-7+dy
        body = [txt(left,top+27+24*i,chunk,17,"#395747",weight=500) for i,chunk in enumerate(body)]
        return line(f"M{x} {y}H{elbow}L{dotX} {dotY}",color,1.35)+circle(dotX,dotY,3.4,color)+txt(left,top,header,15.5,color,weight=750,spacing=1.5)+''.join(body)
    green = ("M-23 132C-17 129-12 131-7 134C-2 139 2 143 9 143"
             "C15 142 21 143 23 149C25 155 21 160 14 162C5 165 0 160-9 162"
             "C-22 166-27 159-26 150C-25 143-31 138-23 132Z")
    sand=("M-2 124C-4 132 1 139 9 140C17 141 24 139 27 131"
          "C21 135 17 132 11 133C3 133 2 124-2 124Z")
    a=[f'''<defs>
    <clipPath id="p-cut"><path d="M-58 174C-42 223 23 224 52 185C71 153 43 120 53 90C64 56 41 46 44 20C50-34-55-31-45 25C-37 65-67 81-51 112C-40 137-68 144-58 174Z"/></clipPath>
    <clipPath id="green-cut"><path d="{green}"/></clipPath>
    <clipPath id="bunk-cut"><path d="{sand}"/></clipPath>
    <linearGradient id="p-green" x1="0" y1="0" x2="1" y2=".3"><stop stop-color="#efe18b"/><stop offset="1" stop-color="#96bb6b"/></linearGradient>
    <marker id="feedtip" markerWidth="4" markerHeight="4" refX="2.5" refY="2" orient="auto"><path fill="#356549" d="M0 0L4 2L0 4L.8 2Z"/></marker>
    </defs>''',rect(0,0,1160,1032,PAPER),
    f'<g id="plan-yards" transform="translate({ox} {oy}) scale({s} {-s})">', '<g clip-path="url(#p-cut)">',
    rect(-80,-30,160,259,"#dfd498"),
    path("M-66-14C-30 26 -59 52 -35 76S-56 151-39 173L-59 211L-8 221L-24 183C-31 158-15 143-21 116S-7 70-22 38L-14-11Z","#adc073"),
    path("M64-18C38 50 67 63 40 109C33 121 60 158 37 190L57 212H5C26 162 4 121 20 95S3 34 13-17Z","#aeb66a"),
    path("M-45-18C-35 12-11 42-36 72C-58 104-11 121-31 159C-40 178-11 189 5 182C21 174 50 169 39 140C31 113 48 91 24 68C9 54 35 36 26 21L14-18Z","#58844e"),
    path("M-32 127Q-14 151-39 160Q-24 146-48 141C-59 143-51 115-32 127Z","#b3bc65"),
    path("M-34-23Q-44 13-29 29Q-9 48-33 73C-54 105-7 113-30 152Q-35 178-5 178T35 156C46 133 23 114 29 91C35 74 11 61 15 46Q26 16 14-18Z","#759d50"),
    path("M-36 102C-39 113-20 128-27 142C-42 176-10 175 15 170C42 166 30 150 31 125Q23 87 17 80C2 60 10 41 11 15L-11 15Q-6 40-24 67Q-38 88-36 102Z","#a2bb63"),
    path("M-23 120Q-22 88-1 30Q-18 77-14 127L-14 143L-20 141ZM-6 135Q-11 78 6 33Q-2 78 4 130Z M9 127L7 57L20 114L24 125Z","#c8ce76",'opacity=".54"'),
    path("M-47 5C-20 33-48 56-45 81L-56 62L-64 10Z M54 25Q18 52 50 91L63 79Z","#b88c4f",'opacity=".55"')]
    # A route out on the spectator's right, continuing to eighteen.
    a.append(line("M24 157C33 163 38 162 44 174S55 182 65 185","#f7e3b4",2.1))
    for k in range(5):
        a.append(line(f"M{-51+k*3.55} {7-k*3}C{-54+k*3.5} 31 {-20+k*2} 35 {-39+k*3} 65S{-42+k*3} 98 {-41+k*2} 118Q{-39+k*1.1} 130 {-50+k*3} 142","#fcf0bd",.39,'opacity=".66"'))
        a.append(line(f"M{44-k*3} {13-k*2}Q{23-k*3} 43 {42-k*3} 66T{45-k*3} 110Q{37-k*2} 124 {51-k*3} 135","#fcf0bd",.39,'opacity=".66"'))
    rng=Random(615)
    for side in (-1,1):
        for j in range(61):
            y=rng.uniform(31,194)
            x=side*rng.uniform(38 if y<78 else 44,61)
            if side==1 and 155<y<182: continue
            a.append(top_tree(x,y,rng.uniform(2,6),rng.choice(["#436946","#738439","#9b692f","#974929","#c07e32"]),j+220))
    for k in range(4):
        a.append(line(f"M-23 {193+k*3}Q-5 {172+k*4} 29 {183+k*3}","#b4a369",.53))
    a.extend([path("M-16 193L-7 198L6 195L10 189L-15 189Z","#a9914d"),
              rect(-18,188,28,6,INK),
              path("M-18 188L-15 191H7L10 188Z","#638361"),
              rect(-7,186,6,10,"#f7ecc6",'stroke="#143f35" stroke-width=".65"'),
              circle(-4,191,1.6,INK)])
    for x,y,k in pines:
        a.append(top_tree(x,y,5.7*k,"#164532",69))
    a.extend([path("M-32 148Q-31 168-15 167C-6 171 16 164 20 163C32 157 28 142 21 141C14 141 1 140-6 132C-21 125-34 128-32 148Z","#8fae52"),
              path(green,"url(#p-green)",'stroke="#32664b" stroke-width=".8"'),
              '<g clip-path="url(#green-cut)">'])
    for n in range(-36,28,7):
        a.append(path(f"M{n} 121l18 50h3.5l-18-50Z","#fff9b1",'opacity=".22"'))
    for n in range(5):
        a.append(line(f"M{-28+4*n} 131Q{-11+4*n} 146 {-23+4*n} 164","#93a350",.44))
    a.extend(['</g>',
              path("M-22 147Q-18 157-12 155L-4 152Q-10 153-19 146Z","#f1df8b"),
              path(sand,"#ffeebc",'stroke="#795528" stroke-width=".72"'),
              '<g clip-path="url(#bunk-cut)">',
              path("M-4 123Q-1 134 8 137Q21 139 28 127V149H-4Z","#ac6939"),'</g>',
              path("M26 141Q24 155 32 153C39 151 36 136 30 135Q27 134 26 141Z","#7e9d4a")])
    for j in range(3):
        a.append(line(f"M{26.6+j*1.7} {140-j*1.7}Q{26.9+j} 157 {34-j*1.3} 148Q{36-j} 145 {33-j} {138+j*1.3}","#d7d589",.49))
    a.extend([rect(-6,-6,12,13,"#cbd575",'stroke="#244c36" stroke-width=".72" rx="1"'),
              rect(-4,-3.5,8,7.5,"#96b756",'rx=".4"'),
              '</g>'])
    for x,y in [(-22,151),(-18,155),(-14,149),(-12,140)]:
        a.append(line(f"M{x} {y}l4.5 -2.2","#356549",.67,'marker-end="url(#feedtip)"'))
    # Both lines terminate at the same centre; only the right-hand carry crosses sand.
    target=f"{pin[0]} {pin[1]:.4f}"
    feed=f"M0 0L{landing[0]} {landing[1]}C-13 152-3 158 {target}"
    direct="M0 0L"+target
    a.extend([line(feed,PAPER,1.9),line(feed,INK,1.04),line(direct,PAPER,1.98),
              line(direct,RED,1.12,'stroke-dasharray="1.15 2.1"'),
              circle(*landing,1.78,PAPER,'stroke="#133f33" stroke-width=".85"'),
              circle(*pin,1.95,RED,'stroke="#fff4d2" stroke-width=".65"'),
              line("M10 149.66V159.8",INK,.72),
              path("M10.3 159.7L16.1 158L10.3 156.4Z",RED),
              circle(*bell,1.9,GOLD,'stroke="#153e33" stroke-width=".85"'),
              circle(0,0,1.25,INK,'stroke="#fff2cf" stroke-width=".6"')])
    for distance in [50,100]:
        x,y=map(float,point(0,distance).split())
        a.append(line(f"M-17 {distance}Q0 {distance+3} 17 {distance}","#fff4d7",.55,'opacity=".86"'))
    a.append('</g>')
    a.extend([txt(11,40,"17   /   THE PENDULUM",17,RED,weight=800,spacing=2.3),
              txt(11,85,"The line in.",38,INK,FONT,style="italic"),
              draw_label(12,188,"CLOCK PAVILION",["Three pines on","the home ridge."],(-6,192)),
              draw_label(12,324,"HIGH SHOULDER",["Land left at 141 yd.","Let the slope feed it."],(-14,140.5)),
              draw_label(12,470,"RUNNING LANE",["The left side is open.","Short leaves a long putt."],(-10.08,118)),
              draw_label(12,687,"THE BANK",["Solid line: land left,","then run it in."],(-6.4,75),color=INK),
              draw_label(935,110,"BELL  /  TO 18",["On the walk out."],(32,163),"right"),
              draw_label(935,228,"PIN SHELF",["150 yd from the tee."],(12,149.5),"right",RED),
              draw_label(935,354,"MOWN HOLLOW",["A run-off for the","miss to the right."],(31,144),"right"),
              draw_label(935,477,"CRESCENT",["Deep sand in front.","Clear it at 141 yd."],(16,137),"right"),
              draw_label(935,678,"THE CARRY",["Dotted line: fly","the sand to the pin."],(5,75),"right",RED),
              txt(937,813,"WIND   W → E",15,INK,weight=800,spacing=1.7),
              line("M939 845H1101L1081 836M1101 845L1081 854",INK,3),
              line("M959 835H1012M930 856H997",GOLD,1.8),
              txt(12,897,"YARDS",15,INK,weight=800,spacing=1.7),
              rect(12,917,s*25,9,INK),rect(12+s*25,917,s*25,9,PAPER,'stroke="#103f35" stroke-width="1.5"'),
              txt(12,952,"0",16),txt(12+s*25,952,"25",16,anchor='middle'),txt(12+s*50,952,"50",16,anchor="middle"),
              txt(931,946,"TEE",16,INK,weight=800,spacing=2),line("M911 940L755 940L608 944",INK,1.4)])
    for yards in [50,100]:
        x,y=map(float,point(0,yards).split())
        a.extend([line(f"M{x+71} {y}H{x+113}",INK,1.4),txt(x+119,y+6,str(yards),15,INK,weight=800)])
    return '\n'.join(a)

def badge(color):
    # A hanging ball strikes the end of a single, engraved swing arc.
    return group("pendulum-mark",[
        line("M-90 23A122 122 0 0 0 89 24",color,8),
        line("M-72 14A101 101 0 0 0-12 43",color,4.8),
        line("M-80 5L-91 15M83 4L95 14",color,5.5),
        line("M0-56L35 7",color,9),
        circle(0,-54,11.5,color),
        path("M43-1a21 21 0 1 0 .01 0Z M29 17a3.25 3.25 0 1 0 6.5 0a3.25 3.25 0 1 0-6.5 0Z M39 22a3.25 3.25 0 1 0 6.5 0a3.25 3.25 0 1 0-6.5 0Z M31 28a3.25 3.25 0 1 0 6.5 0a3.25 3.25 0 1 0-6.5 0Z",color,'fill-rule="evenodd"')
    ])

def board(tee, diagram):
    a = [rect(0,0,1920,2210,PAPER),txt(64,53,"GOLF DEPT. COUNTRY CLUB",21,INK,weight=800,spacing=5),
         txt(64,158,"The Pendulum",99,INK,FONT,weight=400,spacing=-3),
         line("M1059 51V153M1356 51V153M1603 51V153","#c99852",1.8)]
    for x,heading,value,color in [(1207,"HOLE","17",RED),(1479,"PAR","3",INK),(1726,"YARDS","150",INK)]:
        a.extend([txt(x,74,heading,16.5,INK,weight=800,spacing=4,anchor='middle'),
                  txt(x,148,value,72,color,FONT,anchor='middle')])
    a.extend([group("tee-view",[tee],"translate(60 196)"),
              rect(71,207,1778,878,"none",'stroke="#fff3cb" stroke-width="3" opacity=".88"'),
              rect(78,214,1764,864,"none",'stroke="#fff3cb" stroke-width="1" opacity=".68"'),
              txt(64,1143,"Across the valley, from the seventeenth tee.",29,INK,FONT,style='italic'),
              txt(1856,1142,"THE LINKS   /   CLUBHOUSE RIDGE",17,INK,weight=700,spacing=3.6,anchor='end'),
              line("M60 1169H1860","#b28c50",2),
              group("yardage-book",[diagram],"translate(59 1193) scale(.94)"),
              line("M1182 1204V2155","#c39f61",1.5),
              txt(1247,1243,"FROM THE TEE",18,RED,weight=800,spacing=4),
              txt(1242,1325,"Borrow the bank.",63,INK,FONT,style="italic",spacing=-2)])
    for i,t in enumerate(["The seventeenth sits in a fold of dry ground",
                           "between the links and the clubhouse ridge.",
                           "Aim left of the sand. A ball landing on the",
                           "high shoulder will gather pace and swing",
                           "right across the green. Leave it short and",
                           "you have a long putt home."]):
        a.append(txt(1248,1385+i*39,t,26,INK,FONT,weight=400))
    a.extend([txt(1248,1649,"Or take on the crescent.",35,INK,FONT,style="italic"),
              txt(1248,1699,"The straight shot needs 141 yards of carry.",26,INK,FONT,weight=400),
              txt(1248,1738,"Miss right and the hollow catches it.",26,INK,FONT,weight=400),
              line("M1248 1788H1855","#bb955a",1.6),
              use("bell","translate(1284 1902) scale(1.12)"),
              txt(1352,1839,"ON THE WALK TO 18",16,RED,weight=800,spacing=2.5),
              txt(1352,1876,"A little brass bell under the ridge,",23,INK,FONT,weight=400),
              txt(1352,1911,"just below the clock at 3:45.",23,INK,FONT,weight=400),
              rect(1248,1962,607,184,INK),
              group("one-ink-sample",[badge(PAPER)],"translate(1382 2060) scale(.94)"),
              line("M1508 2001V2107","#bc9f60",1.4),
              txt(1549,2026,"THE SWING",17,"#efd19b",weight=750,spacing=3.3),
              txt(1548,2070,"Secondary mark",27,PAPER,FONT,weight=400),
              txt(1549,2100,"One ink  /  Pendulum & ball",18,PAPER),
              line("M60 2179H1860","#b88c49",2)])
    return '\n'.join(a)

if __name__ == "__main__":
    tee, diagram = view(), plan()
    write("tee-view",W,H,tee,"The Pendulum — No. 17, Golf Dept. Country Club",
          "A dry, sheltered par three from the tee. A high left shoulder sweeps right to a small red flag, with a single crescent of sand in front. A brass bell marks the walk out.",1.6)
    write("plan",1160,1032,diagram,"The Pendulum — Yardage book",
          "Tee at bottom. Solid route lands on the elevated left shoulder and bends to the flag. The dotted carry crosses a single deep front-right crescent. Both routes end at the same pin.",1.75)
    write("mark",240,180,group("swing",[badge(INK)],"translate(120 94)"),"The Swing","A golf ball swings on a pendulum above an engraved arc.",3)
    write("board",1920,2210,board(tee,diagram),"Golf Dept. Country Club — The Pendulum",
          "The seventeenth hole. Par three, 150 yards. Tee illustration, scaled yardage book and one-color mark.")
    run(["rsvg-convert","-w","1120","-o",HERE/"preview.png",HERE/"board.svg"],check=True)
