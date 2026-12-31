"""Build No. 17's theatre from Bellwick's green contours, terrace and windswept pines."""

import random
from pathlib import Path
from xml.etree import ElementTree as ET

from golf_bellwick_estate import plate
from golf_country_club import CREAM, at, club_file, oval, path, rect

TEE = ET.fromstring(club_file("pendulum/tee-view.svg"))
PLAN = ET.fromstring(club_file("pendulum/plan.svg"))
HOUSE = ET.parse(Path(__file__).with_name("bellwick_terrace.svg"))
NAVY = "#103946"
PAPER = "#fff3cc"
INKS = {
    # Far bluff, shaded rough, sunlit rough, fairway, stripe, putting surface, flower, rim
    "Spring": "439288 236c58 75ad59 9fc957 b5d86a d5e47f f58986 ffd792",
    "Summer": "388e87 1e6354 74a943 98bc43 b1ce57 d2dc68 fd7345 ffce67",
    "Autumn": "498078 445e43 9b9947 b1b44a cec25d e5d56f d74d2f fbb248",
    "Winter": "428788 155955 44836a 70a76a 87ba75 b2d67e d8503a f9da83",
}


def group(source, name):
    return ET.tostring(source.find(f".//*[@id='{name}']"), encoding="unicode")


def cut(name):
    return PLAN.find(f".//*[@id='{name}-cut']")[0].get("d")


def bed(x, y, w, h, rng, flower, rim):
    art = [oval(x, y, w, h * 0.44, "#113f38")]
    for _ in range(round(w * 0.9)):
        dx = rng.uniform(-w, w)
        dy = rng.uniform(-h, h * 0.2) * (1 - (dx / w) ** 2) ** 0.5
        col = rng.choice(["#175548", "#286146", "#467c41", "#0f493d"])
        art.append(oval(x + dx, y + dy, rng.randint(4, 13), rng.randint(4, 10), col))
        if rng.random() < 0.43:
            col = rng.choice([rim, PAPER, flower, flower])
            art.append(oval(x + dx, y + dy - 5, 3.7, 3.1, col))
            art.append(oval(x + dx + 3, y + dy - 7, 2.1, 2.4, col))
    return "".join(art)


def fence(x, y, count, step, slope):
    art = []
    for i in range(count):
        if i:
            art.append(path(f"M{x-step} {y-slope-28}q{step/2} 15 {step} {slope}", "none", "#714f34", 3))
        art.extend([rect(x - 4, y - 36, 8, 36, "#483d2d"), rect(x - 4, y - 37, 3, 36, "#e4af5a"),
                    oval(x, y - 36, 4, 2, CREAM)])
        x, y = x + step, y + slope
    return "".join(art)


def terrain(season, colors):
    far, dark, rough, grass, stripe, green, flower, rim = ["#" + c for c in colors.split()]
    rng = random.Random(1717)
    pine = group(TEE, "pine")
    house = group(HOUSE, "pavilion")
    if season == "Winter":
        pine = pine.replace("#62824a", "#d8ecd9").replace("#2e6246", "#428479")
        house = house.replace("#184639", "#ffc35f")
    # The two distant headlands leave a strip of open water behind the flag.
    art = [
        path("M-600 190Q-50 65 80 156T373 223L465 265H-600Z", far),
        path("M-600 169Q-100 265 80 199Q207 148 355 228L443 261H-600Z", dark),
        path("M-600 217Q130 176 408 231L455 264H-600Z", rough),
        path("M-600 241L313 225L430 243L468 268H-600Z", "#a56746"),
        path("M182 260L284 231L275 260L327 232L354 239L331 266L386 240L430 254L441 265H182Z", "#de9b5e"),
        path("M-600 263H473L423 269H-600Z", PAPER),
        at(362, 226, 0.79, path("M-19 0L-11-90H11L19 0Z", PAPER) +
           path("M4-90H11L19 0H6Z", "#c89151") +
           path("M-14-61H14L16-38H-16Z", "#be402f") +
           rect(-14, -110, 28, 23, NAVY) + rect(-9, -107, 16, 13, "#ffd46c") +
           path("M-20-110L0-124L20-110Z", "#be402f") + rect(-21, -91, 42, 5, NAVY) +
           rect(-4, -21, 9, 21, NAVY)),
        path("M758 304Q915 217 1020 228Q1360 46 1800 160V381H800Z", far),
        path("M697 340Q930 229 1099 267L1460 151L1800 181V434H696Z", dark),
        path("M682 342Q942 230 1183 284L1800 210V404H667Z", rough),
        at(1021, 265, 0.56, pine), at(1106, 260, 0.77, pine),
        at(889, 293, 0.71, house),
        path("M698 341Q813 288 963 294Q1117 319 1181 266L1586 254V483H723Z", dark),
        path("M783 349Q980 261 1106 303T1800 167V445H936Z", grass),
        path("M-600 282Q-191 209 114 328Q269 386 422 355Q573 320 720 330Q1140 366 1800 239V1200H-600Z", dark),
        path("M-600 311Q-37 238 165 376Q283 426 427 360Q540 319 736 348T1270 314L1800 401V1200H-600Z", rough),
        path("M-600 447Q-80 303 187 401T534 542L1237 461L1800 337V1200H-600Z", dark),
        path("M-600 390Q-4 268 310 403Q532 336 751 368T1360 305L1800 490V846H-600Z", rough),
        # Wind-cut dunes, recessed sand and a banked approach.
        path("M-600 494Q-110 337 209 417Q316 447 399 393Q573 314 811 388Q919 411 1007 396Q1193 343 1800 412V703H-600Z", grass),
        path("M-600 502Q-36 428 97 481T411 545Q522 506 729 536Q1000 602 1223 431L1800 415V1030H-600Z", dark),
        path("M-600 444Q4 404 185 494Q358 580 520 503Q778 501 816 529Q937 597 1168 433L1800 402V795H-600Z", rough),
        path("M88 424Q235 464 342 390Q464 335 642 361Q870 354 935 451Q939 548 814 578Q717 608 799 704L1034 845H178Q340 659 294 572Q142 508 88 424Z", grass),
        path("M247 488Q367 546 330 589Q279 660 260 733Q360 638 414 592Q465 546 500 503ZM491 583Q377 670 364 777L491 744Q491 666 578 587ZM627 588Q571 667 623 789L766 774Q665 694 701 598Z", stripe),
        path("M337 564Q245 506 290 437Q338 348 568 364Q824 336 888 405Q943 457 811 532L602 545Z", "#648e42"),
        '<g transform="translate(560 1210) scale(12 -5)">',
        path(cut("green"), dark, dark, 3.2),
        path(cut("green"), green, stripe, 1.8),
        f'<clipPath id="mowing">{path(cut("green"), green)}</clipPath>',
        '<g clip-path="url(#mowing)" opacity=".22">',
    ]
    for x in range(-60, 40, 12):
        art.append(path(f"M{x} 122l26 50h5l-26-50Z", PAPER))
    art.extend([
        "</g>", path(cut("bunk"), "#915531", "#4a6734", 1.6),
        path("M-1 126C-2 132 2 137 10 138C17 139 23 137 26 132C21 135 17 132 11 133C3 133 2 124-1 126Z", "#ffd37a"),
        path("M3 130Q10 137 25 133C21 135 17 132 11 133Q6 133 3 130Z", PAPER),
        "</g>",
        path("M-600 448Q3 454 294 609Q386 653 389 732Q366 689 275 684L-600 777Z", dark),
        path("M-600 504Q-65 377 273 605Q226 586 167 589Q303 638 333 677Q191 609-78 698L-600 745Z", rough),
        path("M1800 364Q1333 493 1133 475Q856 460 785 655Q912 569 1077 608L1800 703Z", dark),
        path("M1800 324Q1422 524 1161 468Q971 435 890 551Q1040 526 1081 570Q1269 516 1800 588Z", rough),
        path("M794 659Q1080 513 1257 634T1800 529V1122H-600V740Q48 550 345 702Q600 824 794 659Z", dark),
        path("M-600 732Q52 584 316 697Q461 775 731 706Q1124 533 1800 720V1170H-600Z", rough),
        path("M895 368Q1178 412 1080 522T1108 664Q1338 762 1013 919Q873 971 638 970L-600 862V1073Q262 983 529 1022Q979 1069 1207 857Q1387 703 1150 659Q1013 604 1100 520T895 368Z", "#edc884"),
        path("M-600 863Q62 865 344 954Q456 990 958 930Q1224 890 1120 775Q907 625 644 730Q442 774 253 707Q127 658-600 739Z", dark),
        path("M49 929Q232 756 384 758Q656 735 818 693Q1031 655 1104 834Q1021 962 627 949L298 940Z", grass),
        path("M315 837Q407 773 664 756L961 800Q981 861 917 903L460 934Q331 923 315 837Z", stripe),
        path("M333 828Q365 788 482 782L421 922L339 898ZM556 775L642 768L592 920L504 925ZM742 771L841 786L799 907L696 914Z", grass),
        path("M-600 1065Q116 914 418 1047Q739 1094 1105 961T1800 1015V1200H-600Z", dark),
        path("M-600 1131Q32 1011 301 1047T790 1082Q1051 985 1800 971V1200H-600Z", "#103f3d"),
        at(121, 439, 1.31, pine), at(257, 408, 0.89, pine), at(168, 430, 1.08, pine),
        at(1195, 468, 1.35, pine), at(1293, 487, 1.61, pine),
        at(922, 411, 0.88, group(TEE, "bell")),
        fence(950, 570, 6, 48, -2), fence(42, 680, 6, 44, 10),
        at(4, 772, 1.85, pine), at(1086, 720, 1.22, pine),
    ])
    for x, y, w, h in [(101, 493, 150, 43), (1057, 499, 105, 38), (950, 683, 101, 37),
                       (147, 781, 185, 66), (1119, 921, 144, 60), (51, 1077, 257, 84),
                       (1085, 1076, 284, 102)]:
        art.append(bed(x, y, w, h, rng, flower, rim))
    for _ in range(1050):
        x = rng.randint(-330, 1540)
        y = rng.randint(1078, 1225) + round(64 * (1 - abs(x - 600) / 410))
        height = rng.randint(28, 123)
        color = rng.choice([NAVY, "#0a4b40", "#4a7848", rim, "#82a054"])
        art.append(path(f"M{x} {y}q3 -{height//2} 38 -{height}l-26 {height}Z", color))
        if rng.random() < 0.15:
            art.append(oval(x + 31, y - height, 4, 8, rng.choice([PAPER, flower, rim])))
    return "".join(art)


if __name__ == "__main__":
    for name, palette in INKS.items():
        plate("Pendulum" + name, 2400, 1200, at(600, 0, 1, terrain(name, palette)), scale=1)
