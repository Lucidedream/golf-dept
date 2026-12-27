"""Original clubhouse elevations for the seasonal Almanac prints."""


def baltusrol(p):
    # https://commons.wikimedia.org/wiki/File:Baltusrol_Golf_Club_during_PGA_Championship.jpg
    snow, timber, brick, gold = "#ECF1DB", "#172B3B", "#9B4D38", "#FFDB72"
    p.rect(449, 235, 753, 129, brick)
    p.path("M407 243L486 164H1121L1210 243Z", "#57788A")
    p.path("M403 243L485 160H1120L1182 217L1106 189L1082 197L968 180"
           "L926 192L764 178L736 192L514 179L483 209Z", snow)
    for x in (632, 1012):
        p.rect(x-14, 145, 28, 99, "#703C37")
        p.rect(x-14, 145, 9, 99, brick)
        p.rect(x-18, 141, 36, 8, timber)
        p.rect(x-19, 138, 38, 5, snow)
    for x in (577, 685, 770, 855, 940, 1067):
        p.path(f"M{x-29} 231v-33l29 -25l29 25v33Z", timber)
        p.path(f"M{x-35} 201l35 -33l35 33l-35 -23Z", snow)
        p.path(f"M{x-15} 198l15 -13l15 13Z", snow)
        for dx in (-19, 3):
            p.rect(x+dx, 204, 16, 22, gold)
    p.rect(425, 237, 780, 9, snow)
    for x in (491, 1141):
        p.path(f"M{x-70} 270v-33l70 -70l70 70v33Z", timber)
        p.path(f"M{x-79} 241l79 -81l79 81l-79 -67Z", snow)
        p.path(f"M{x-49} 234l49 -51l49 51Z", "#D5D8BC")
        for dx in (-30, -4, 22):
            p.rect(x+dx, 185+abs(dx)*.95, 8, 49-abs(dx)*.95, timber)
        p.rect(x-41, 213, 82, 6, timber)
        p.stroke(f"M{x-49} 234l18 -18 M{x+49} 234l-18 -18", timber, 6)
    for x in range(460, 1176, 50):
        p.rect(x, 249, 31, 22, timber)
        p.rect(x+4, 253, 10, 15, gold)
        p.rect(x+17, 253, 10, 15, "#EB9654")
    p.rect(439, 279, 766, 83, timber)
    p.rect(422, 273, 791, 9, snow)
    for x in range(450, 1200, 64):
        p.rect(x, 282, 9, 52, "#D4DFCD")
        p.rect(x+19, 295, 31, 29, "#A5583A")
        for dx in (21, 37):
            p.rect(x+dx, 297, 11, 25, gold if x not in (514, 706, 1090) else "#BB6540")
    p.rect(433, 330, 765, 7, snow)
    p.rect(439, 337, 767, 52, "#19384A")
    for x in range(456, 827, 64):
        p.rect(x, 342, 41, 26, timber)
    p.path("M313 404Q513 356 568 374T923 341L1223 364V407H386Z", "#BCD4DE")
    p.path("M254 406Q512 357 721 378L884 349Q650 408 254 406Z", snow)


def riviera(p):
    # https://www.therivieracountryclub.com/our-club
    stucco, shade, tiles, dark = "#FFEDC4", "#E99B7B", "#BF503B", "#652B3D"
    p.rect(689, 183, 610, 128, shade)
    p.path("M674 187L758 143H960L1004 191H1307L1251 157H981L963 183Z", tiles)
    p.path("M690 187L758 143H960L955 151H763Z", "#DC6C41")
    p.path("M713 194H1293V263H713Z", stucco)
    for x in range(733, 1280, 36):
        p.rect(x, 201, 17, 26, dark)
        p.rect(x+7, 201, 3, 26, shade)
    p.rect(801, 141, 13, 42, stucco)
    p.rect(798, 140, 19, 5, dark)
    p.path("M950 170V142H1004V170Q977 180 950 170Z", stucco)
    p.path("M943 144L978 129L1012 144Z", dark)
    for x in (954, 968, 982, 996):
        p.path(f"M{x} 166v-10a4 4 0 0 1 8 0v10Z", dark)
    p.path("M1027 306V188L1103 152L1191 185V305Z", stucco)
    p.stroke("M1018 191L1103 151L1199 187", tiles, 10)
    p.oval(1104, 178, 6, 6, dark)
    for x in (1050, 1094, 1141):
        p.rect(x, 202, 21, 32, dark)
        p.rect(x, 257, 21, 36, dark)
    p.rect(1084, 228, 41, 7, dark)
    p.path("M586 311V253L651 213H856V311Z", shade)
    p.path("M632 218L749 181H817L878 208L717 233Z", tiles)
    p.path("M594 278V227L653 204L717 230V278Z", stucco)
    p.path("M589 226L653 198L723 227V236L653 210L589 236Z", dark)
    for x, y, r in ((653, 275, 34), (751, 268, 15), (791, 264, 15), (831, 260, 15)):
        p.path(f"M{x-r} {y}v-16a{r} {r} 0 0 1 {r*2} 0v16Z", dark)
        p.rect(x-2, y-16-r, 4, r+16, shade)
    p.path("M539 311L581 273L728 278L851 258V312Z", stucco)
    p.path("M838 226L924 203L1011 227Z", tiles)
    p.rect(850, 227, 149, 84, stucco)
    for x in (863, 904, 957):
        p.rect(x, 237, 29, 67, dark)
    p.rect(850, 270, 149, 8, shade)
    for x in (1202, 1257):
        p.rect(x, 268, 39, 36, dark)
        p.path(f"M{x-5} 281q3 -34 49 0Z", stucco)
    p.path("M498 324Q575 284 738 308L883 307Q1178 309 1340 274L1392 340H502Z", "#4C543B")
    for x, y, lean in ((544, 229, 13), (1234, 145, -15), (1322, 172, -18)):
        p.stroke(f"M{x} {y}l{lean} {312-y}", dark, 6)
        for a in (-160, -112, -54, 0, 42, 125):
            p.motif("M0 0Q22 -24 51 -2Q31 -11 26 -3L21 -9L19 -4Z", x, y, .95, a, dark)


def royal_county_down(p):
    # South porch and stair: https://www.royalcountydown.org/visitor_info
    # Listed elevation: https://apps.communities-ni.gov.uk/Buildings/buildview.aspx?id=4995
    lime, stone, tile, dark = "#FFF0C6", "#D1A273", "#B64229", "#213F32"
    p.path("M86 203L226 177L675 203V300L221 318L86 299Z", stone)
    p.path("M86 202L222 177V318L86 299Z", "#997954")
    p.path("M80 191L220 168L680 194V249L221 255L80 239Z", lime)
    p.path("M80 191L220 168V255L80 239Z", "#E3D095")
    p.path("M51 197L160 144L300 134L608 151L702 201L216 197Z", tile)
    p.path("M51 197L160 144L300 134L216 197Z", "#86402B")
    p.path("M61 196L221 194L701 200", "none", dark, 6)
    p.rect(345, 109, 32, 47, lime)
    p.rect(345, 109, 9, 47, "#C3A272")
    p.rect(341, 105, 40, 7, dark)
    for x, y in ((292, 159), (551, 166)):
        p.path(f"M{x-29} {y}h58v24h-58Z", lime)
        p.rect(x-33, y-4, 66, 5, dark)
        for dx in (-23, -8, 10):
            p.rect(x+dx, y+4, 12, 17, dark)
    for x, y in ((107,207), (152,205), (257,206), (316,206), (359,206), (571,208), (620,208)):
        p.path(f"M{x} {y+34}v-31q13 -7 26 0v31Z", dark)
        p.rect(x, y+11, 26, 3, lime)
    for x in (118, 267, 565, 627):
        p.rect(x, 267, 44, 22, dark)
        for dx in (12, 29):
            p.rect(x+dx, 267, 3, 22, lime)
    for x, y in ((172,264), (189,267), (235,283), (326,266), (348,290), (399,277), (594,257)):
        p.rect(x, y, 12, 5, "#B58657")
    # Enclosed timber porch over the stone passage, with the long flight to the right.
    p.rect(407, 206, 113, 105, dark)
    p.path("M390 200L458 149L532 202Z", dark)
    p.stroke("M384 201L458 146L539 201", tile, 10)
    p.path("M423 190L457 163L492 190Z", "#C49658")
    p.rect(455, 159, 5, 36, dark)
    for x in (409, 430, 488, 509):
        p.rect(x, 202, 16, 48, lime)
        p.rect(x+3, 208, 10, 28, "#688274")
    p.path("M451 253V219Q462 205 476 219V253Z", "#865836")
    p.path("M407 252H522L657 312H541Z", "#826045")
    for i in range(7):
        p.rect(439+16*i, 254+i*8, 83+3*i, 3, "#F2D199")
    for x in (441, 521):
        for i in range(7):
            p.rect(x+19*i, 230+9*i, 5, 30, dark)
        p.stroke(f"M{x} 232l131 62 M{x} 253l131 61", dark, 6)
        p.stroke(f"M{x} 228l131 62", lime, 4)
    p.path("M16 333Q124 281 224 305L407 299L475 315Q614 298 733 310Q462 356 16 333Z", "#467444")
    p.path("M55 316Q119 278 157 301Q221 278 241 310L56 326Z", "#205F41")


def dubai_creek(p):
    # The clubhouse's interlocking dhow sails: https://www.dubaigolf.com/dcgyc/about/
    ivory, edge, glass = "#FFF8D7", "#FFD278", "#105069"
    p.path("M542 290L658 133L727 197L1046 282V309H542Z", glass)
    p.path("M549 293L658 138L669 293Z", "#117782")
    for x in range(569, 1010, 27):
        p.rect(x, max(171, 266-abs(x-814)*.08), 5, 53, "#54BDB6")
    for y in (241, 261, 281):
        p.rect(616, y, 124, 3, "#55A7A5")
    p.path("M532 288L695 89L730 222L664 163Z", "#F4BC67")
    p.path("M532 288Q606 215 695 89L660 170Z", ivory)
    p.path("M666 143L695 89L713 168Z", "#83BABB")
    p.path("M695 89L702 154L680 126Z", ivory)
    p.path("M602 130Q632 197 533 288Q581 254 609 253Q631 195 602 130Z", ivory)
    p.path("M601 128Q673 204 714 288L704 288Z", edge)
    p.path("M597 83Q716 163 730 285Q769 209 1054 288Z", ivory)
    p.path("M597 83Q749 183 730 285L703 203Z", "#93C2BD")
    p.path("M597 83Q835 235 1054 288Q810 190 763 241Z", "#DDEBD1")
    p.path("M519 288H1044L1036 298H536Z", ivory)
    p.path("M525 298H1044V338H525Z", glass)
    for x in range(554, 1026, 42):
        p.rect(x, 298, 8, 27, edge)
    p.path("M493 309Q569 284 603 308Q705 292 762 318T1065 313V356H493Z", "#207967")


def medinah(p):
    # https://commons.wikimedia.org/wiki/File:Medinah_Country_Club,_Medinah,_Illinois.jpg
    copper, glow, brick, dark = "#42838A", "#FFAA4E", "#9D504C", p.ink
    p.rect(543, 209, 881, 146, brick)
    p.path("M527 225L605 183H1348L1440 216L1440 228Z", "#386474")
    for x in range(654, 1325, 52):
        p.path(f"M{x} 197h34l-7 16h-27Z", "#C78770")
        p.rect(x+5, 200, 18, 9, dark)
        p.rect(x+6, 231, 12, 17, glow)
        p.rect(x+21, 231, 12, 17, "#613645")
    for x in range(649, 1355, 39):
        p.path(f"M{x-16} 327V278Q{x-16} 267 {x} 257Q{x+16} 267 {x+16} 278V327Z", dark)
        p.oval(x, 272, 3, 4, glow)
        p.rect(x-12, 294, 24, 6, "#BA6347")

    def dome(x, y, r):
        p.path(f"M{x-r} {y}a{r} {r*.75} 0 0 1 {2*r} 0Z", copper)
        p.path(f"M{x-r} {y}Q{x-r*.94} {y-r*.69} {x} {y-r*.75}"
               f"Q{x-r*.61} {y-r*.61} {x-r*.65} {y}Z", "#79A7A1")
        p.rect(x-r-2, y, 2*r+4, 6, dark)
        p.rect(x-2, y-r*.75-12, 4, 14, glow)
        p.oval(x, y-r*.75-11, 4, 4, glow)

    for x, y in ((592, 202), (1367, 117)):
        p.rect(x-38, y, 76, 356-y, "#6E3942")
        p.rect(x-34, y, 47, 349-y, brick)
        p.rect(x-28, y-35, 56, 32, "#F5B779")
        for dx in (-21, -5, 11):
            p.path(f"M{x+dx} {y-6}v-15q5 -13 10 0v15Z", dark)
        p.rect(x-45, y-6, 90, 9, dark)
        dome(x, y-39, 32)
        if x == 592:
            p.path(f"M{x-18} {y+50}v-21a18 18 0 0 1 36 0v21Z", "#713147")
            for dx in (-12, 0, 12):
                p.rect(x+dx-3, y+31, 6, 12, glow)
        else:
            for row in range(6):
                for dx in (-23, -7, 9, 25):
                    p.motif("M0 -7L6 0L0 7L-6 0Z", x+dx, y+18+row*17, 1, 0, "#C4795A")
    p.rect(874, 134, 210, 191, "#703E47")
    p.rect(905, 126, 148, 38, "#FFE2A5")
    for x in range(913, 1051, 17):
        p.path(f"M{x} 163v-19a5 5 0 0 1 10 0v19Z", dark)
    dome(979, 127, 77)
    for x in (881, 1077):
        p.rect(x-22, 149, 44, 176, brick)
        p.rect(x+10, 149, 12, 176, "#713147")
        dome(x, 147, 23)
    p.path("M902 226A77 64 0 0 1 1056 226Z", brick)
    for i in range(-7, 8):
        p.motif("M-4 -75H4L3 -64H-3Z", 979, 234, 1, i*11, "#F0AB65")
    for x, y in ((949, 205), (979, 192), (1009, 205)):
        p.path(f"M{x-8} 224V{y}a8 8 0 0 1 16 0V224Z", glow)
    p.path("M850 252L979 225L1108 252V261H850Z", dark)
    p.stroke("M850 252L979 225L1108 252", copper, 6)
    for x, r in ((921, 19), (979, 34), (1037, 19)):
        p.path(f"M{x-r} 336V303a{r} {r} 0 0 1 {r*2} 0V336Z", dark)


def merion_east(p):
    # https://www.kloverinc.com/project-gallery/merion-golf-club-historic-clubhouse-renovation
    white, shade, roof, green = "#FFF1CC", "#E8B77C", "#554039", "#1C5143"
    p.rect(68, 230, 702, 95, white)
    p.path("M44 238L122 175H203L254 148H751L793 239Z", roof)
    p.path("M241 150H753L757 158H232Z", "#874731")
    for x, y in ((259, 117), (613, 130)):
        p.rect(x, y, 27, 67, white)
        p.rect(x+20, y, 9, 67, shade)
        p.rect(x-3, y, 35, 6, roof)
        p.rect(x+4, y+11, 9, 7, roof)
    for x in (689, 742):
        p.path(f"M{x-22} 222v-33l22 -15l22 15v33Z", white)
        p.rect(x-11, 190, 22, 27, green)
        p.stroke(f"M{x-26} 192l26 -20l26 20", "#9E603C", 5)
    p.path("M431 206L462 177H584L616 206Z", "#392D25")
    p.rect(449, 206, 142, 55, white)
    for x in (477, 518, 559):
        p.rect(x, 218, 17, 29, green)
    p.path("M190 319V198L292 135L393 198V322Z", white)
    p.path("M393 198L429 212V322H393Z", shade)
    p.stroke("M182 202L292 132L401 201", roof, 7)
    p.path("M276 180a16 14 0 0 1 32 0Z", green)
    for x in (225, 322):
        for y in (198, 267):
            for dx in (-13, 43):
                p.rect(x+dx, y-2, 11, 38, green)
            for dx in (0, 22):
                p.rect(x+dx, y, 18, 34, roof)
                p.rect(x+dx+2, y+2, 14, 13, "#C38D59")
                p.rect(x+dx, y+15, 18, 3, white)
    for x in (94, 140, 436, 637, 682, 727):
        p.rect(x, 243, 22, 28, green)
    p.path("M407 266H799V326H407Z", "#49362B")
    for x in range(424, 797, 47):
        p.rect(x, 276, 6, 48, white)
        p.rect(x+10, 295, 24, 11, shade)
    p.path("M401 279L431 252H555L573 279Z", "#884633")
    p.path("M537 280L574 254H763L812 283V290H537Z", green)
    p.rect(540, 282, 270, 3, "#41705A")
    p.path("M52 320Q108 294 199 319L408 316Q431 309 534 317Q689 303 814 318L828 332H55Z", "#536232")


def shinnecock_hills(p):
    # https://www.shinnecockhillsgolfclub.org/images/dynamic/getImage.gif?ID=100000334
    # https://www.shinnecockhillsgolfclub.org/history
    white, cedar, shade, glass = "#FFF3CF", "#AB7254", "#654A40", "#233F3C"
    roof, sun = "#4D5145", "#F6CF89"
    p.rect(504, 173, 679, 155, shade)
    p.path("M500 168H1172L1213 249H493Z", roof)
    p.path("M500 168H727L768 245H622Z M946 168H1046L1093 237Z", "#293F39")
    p.path("M500 168H1172L1175 173H500Z", "#815B42")
    for x in (506, 966):
        p.rect(x, 136, 19, 52, white)
        p.rect(x, 136, 7, 52, shade)
        p.rect(x-3, 133, 25, 7, glass)

    # Recessed ribbon dormer and the narrower clerestory along the ridge.
    p.path("M740 177H967L991 204H754Z", "#293F39")
    p.rect(757, 197, 214, 47, cedar)
    for x in (767, 818, 869, 920):
        p.rect(x, 203, 44, 33, white)
        p.rect(x+4, 207, 36, 24, glass)
        for offset in (12, 30):
            p.rect(x+offset, 206, 2, 26, white)
    p.rect(832, 168, 100, 16, white)
    for x in range(836, 930, 16):
        p.rect(x, 171, 12, 9, glass)
    p.rect(828, 164, 108, 5, shade)
    for x in (525, 692, 732, 996, 1149):
        p.path(f"M{x-20} 213l19 -12l25 10v28h-44Z", shade)
        p.rect(x-14, 211, 26, 25, white)
        p.rect(x-10, 215, 18, 17, glass)
        p.rect(x-2, 215, 2, 17, sun)

    # Two Palladian windows, each with a round-headed center light and square sidelights.
    for x in (613, 1070):
        p.path(f"M{x-82} 245l82 -77l82 77Z", cedar)
        p.stroke(f"M{x-82} 245l82 -77l82 77", white, 5)
        p.path(f"M{x-31} 241v-31h16a15 15 0 0 1 30 0h16v31Z", white)
        p.path(f"M{x-10} 239v-28a10 10 0 0 1 20 0v28Z", glass)
        for dx in (-26, 16):
            p.rect(x+dx, 215, 10, 24, glass)
        p.rect(x-10, 212, 20, 3, sun)
        p.rect(x-1, 200, 2, 39, sun)

    p.rect(361, 253, 904, 68, glass)
    for x in (376, 438, 790, 1223):
        p.rect(x, 268, 28, 45, "#192F2D")
        p.rect(x+5, 272, 18, 25, "#41605A")
    p.rect(497, 253, 209, 69, cedar)
    for y in range(267, 321, 10):
        p.rect(497, y, 209, 2, "#895640")
    for x in (510, 560, 610, 660, 721, 1014, 1084, 1154):
        p.rect(x, 264, 37, 36, white if x < 715 else shade)
        for dx in (4, 20):
            p.rect(x+dx, 268, 13, 28, glass if x < 715 else "#A67551")
        p.rect(x+3, 276, 31, 2, sun)
    p.rect(845, 251, 126, 68, white)
    for x in (851, 910):
        p.rect(x, 264, 53, 40, glass)
        p.rect(x, 264, 53, 7, "#53706A")
        for dx in (11, 40):
            p.rect(x+dx, 264, 3, 40, white)
    p.path("M345 241H1283L1275 254H350Z", white)
    p.rect(350, 254, 925, 6, shade)
    for x in (360, 422, 492, 706, 777, 841, 972, 1000, 1070, 1140, 1209, 1266):
        p.rect(x-5, 255, 10, 66, white)
        p.rect(x-9, 254, 18, 7, white)
        p.rect(x-7, 313, 14, 8, white)
    p.rect(350, 319, 930, 5, white)
    p.path("M434 318H701V330H419Z M850 313H966V331H850Z M1083 315H1276V336H1083Z", "#304D33")
    for x in (811, 1035):
        for i in range(3):
            p.rect(x-28-4*i, 318+i*5, 56+8*i, 3, sun)


def winged_foot(p):
    # https://wfgc.org/images/dynamic/getImage.gif?ID=100165
    stone, shadow, snow = "#AC8D74", "#665A54", "#FFF3D5"
    slate, ink, gold = "#385561", "#142F37", "#FFD273"

    def chimney(x, y):
        p.rect(x, y, 33, 78, stone)
        p.rect(x, y, 11, 78, shadow)
        p.rect(x-3, y, 39, 8, snow)
        for dx in (1, 13, 25):
            p.rect(x+dx, y-8, 8, 9, shadow)
        for dx, dy in ((17, 17), (6, 31), (22, 43)):
            p.rect(x+dx, y+dy, 10, 5, "#856F60")

    def window(x, y, w, h):
        p.path(f"M{x-w} {y+h}v{-h}q{w} -12 {2*w} 0v{h}Z", ink)
        p.rect(x-w+5, y+3, 2*w-10, h-7, gold)
        p.rect(x-2, y, 4, h, "#743F2D")
        p.rect(x-w+3, y+11, 2*w-6, 3, "#B0663B")

    def gable(x, top, radius, base, face):
        p.path(f"M{x-radius} {base}L{x} {top}L{x+radius} {base}Z", face)
        p.stroke(f"M{x-radius-4} {base}L{x} {top-4}L{x+radius+4} {base}", snow, 6)
        p.rect(x-4, top+35, 8, 16, ink)
        window(x, base-41, 23, 32)

    # Lower east wing and the terrace awning recede to the right.
    p.rect(806, 271, 351, 113, shadow)
    p.path("M800 228L1104 210L1176 327H815Z", slate)
    p.path("M817 228L1104 210L1135 266L1087 250L1081 259L982 247L906 265Z", "#BBD2CF")
    p.path("M1053 323L1104 210L1170 323Z", stone)
    chimney(1127, 198)
    window(1103, 284, 15, 31)
    p.rect(321, 274, 615, 126, shadow)
    chimney(366, 157)
    chimney(853, 169)
    p.path("M569 176L867 204L947 307H600Z", "#789291")
    p.path("M576 176L867 204L900 247L839 233L844 246L765 218L754 240L658 219Z", snow)
    p.path("M311 297L380 181L619 153L719 289Z", slate)
    p.path("M312 298L380 181L619 153L592 196L549 211L555 200L479 231L434 212L358 245Z", "#B5D1D1")
    p.path("M358 225L380 181L619 153L607 171L484 195L440 187Z", snow)
    chimney(692, 164)
    for x, y in ((338,247),(375,241),(494,231),(536,221),(794,236),(849,238),(906,248)):
        p.path(f"M{x-25} 294L{x} {y}l20 -2l-18 52Z", ink)
        p.path(f"M{x-21} 304V{y+26}L{x} {y}L{x+20} {y+26}V304Z", stone)
        p.stroke(f"M{x-23} {y+29}l23 -32l23 32", snow, 5)
        window(x,y+28,12,25)
    gable(427, 185, 66, 297, shadow)
    gable(619, 156, 74, 279, stone)
    p.path("M386 391V325Q427 302 468 325V391Z", ink)
    for x in (345, 496, 536):
        window(x, 325, 15, 62)
    for x in range(868, 1150, 42):
        window(x, 323, 17, 57)
    p.path("M802 284L1073 304L1160 347H804Z", snow)
    for n in range(8):
        x = 826+32*n
        p.path(f"M{x} {284+2.4*n}l14 1L{x+92} 347h-17Z", "#415365")
    p.rect(820, 346, 340, 8, ink)

    # Flat parapet and tall banks of arched windows below the great gable.
    p.path("M560 291L702 281L838 290V393L560 403Z", stone)
    p.path("M560 291L702 281V401L560 403Z", "#85695C")
    p.path("M553 283L702 272L845 282V292L702 283L553 293Z", snow)
    p.path("M569 279V270H659V276Z", shadow)
    p.rect(566, 265, 96, 6, snow)
    for x, y in ((575, 318), (605, 318), (635, 318), (666, 315), (689, 312)):
        window(x, y, 11, 71)
    for x in (726, 770, 814):
        window(x, 309, 19, 63)
    for x, y in ((400,305),(455,298),(474,358),(514,315),(555,310),(582,274),
                 (607,266),(633,290),(670,296),(693,337),(718,292),(795,297),(832,315)):
        p.rect(x, y, 10, 5, "#CEB28F")
    for x in (704, 748, 792):
        p.stroke(f"M{x} 290q22 20 44 0", p.ink, 8)
        p.oval(x+22, 300, 5, 5, "#D84133")
    p.path("M304 388Q349 364 396 387L459 388Q534 369 620 390Q682 369 722 385"
           "Q789 369 838 381L944 376Q1060 355 1187 378V406H299Z", p.ink)
