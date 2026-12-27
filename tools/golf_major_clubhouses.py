"""Three original course-side clubhouse studies for the Major travel prints."""


def major_clubhouses(Print):
    _augusta(Print("#A4CBB8", "#FFF2C9", "#103F32", 4102))
    _straits(Print("#E9A567", "#FFE1A0", "#38291F", 5102))
    _oakmont(Print("#71AFC4", "#FFE5AE", "#112E40", 6102))


def _azaleas(p, left, edge, count):
    for _ in range(count):
        x = p.rng.randrange(left, edge)
        y = p.rng.randrange(480 + int(min(x, 1440-x)*.27), 610)
        size = p.rng.uniform(.48, 1.23)
        p.motif("M0 0Q-26 -32 -29 -4Q-16 -7 0 0Q9 -31 29 -23Q19 -10 0 0Z",
                x, y, size, p.rng.randint(-40, 40), "#31704D")
        tint = p.rng.choice(["#B52D42", "#F75B60", "#FF9B82", "#FCD7B2"])
        for angle in range(0, 360, 72):
            p.motif("M0 0Q-10 -9 -6 -14Q3 -19 6 -11L0 0Z", x, y, size, angle, tint)
        p.oval(x, y, 2.9*size, 2.6*size, "#FFD363")


def _augusta(p):
    # Course side: the Crow's Nest, double gallery and umbrella tables by the big oak.
    white, cool, green, roof = "#FFF8D9", "#BFD7BB", "#155441", "#285044"
    p.oval(962, 140, 99, 99, "#FFF1BD")
    p.path("M0 301Q241 171 585 247T1145 236Q1276 159 1440 240V434H0Z", "#79A078")
    for x in range(0, 1441, 40):
        y = p.rng.randint(162, 266)
        p.rect(x-3, y, 7, 380-y, green)
        for j in range(5):
            p.oval(x+p.rng.randint(-23, 23), y+j*27, 25+j*3, 37, "#386D50")
    p.path("M0 347Q488 305 1440 361V612H0Z", "#7EAA59")

    # Low white wings behind the raised central house.
    p.rect(287, 287, 836, 77, cool)
    p.path("M264 294L345 236H1036L1154 294Z", roof)
    p.rect(277, 290, 866, 9, white)
    for x in (301, 350, 399, 953, 1002, 1051, 1100):
        p.rect(x, 302, 23, 48, green)
        p.rect(x+4, 304, 14, 42, "#679886")
        p.rect(x+5, 317, 13, 3, white)
    p.rect(397, 205, 568, 157, cool)
    p.path("M355 214L536 140H830L1004 214Z", roof)
    p.path("M355 214L536 140H556L480 214Z M830 140L1004 214H905Z", "#427760")
    p.rect(375, 207, 609, 10, white)
    for x in (478, 843):
        p.rect(x, 142, 23, 38, white)
        p.rect(x, 142, 7, 38, cool)
        p.rect(x-3, 137, 29, 8, roof)
    p.rect(643, 95, 78, 63, white)
    p.path("M630 100L681 66L735 100Z", roof)
    p.rect(637, 148, 90, 9, cool)
    for x in (650, 673, 696):
        p.rect(x, 106, 17, 35, green)
        p.rect(x+7, 106, 3, 35, white)
        p.rect(x, 121, 17, 3, white)
    for y in (222, 302):
        for x in range(424, 945, 81):
            p.rect(x-11, y, 48, 47, green)
            p.rect(x, y, 26, 47, white)
            p.rect(x+3, y+3, 20, 43, "#284B40")
            p.rect(x+12, y+3, 2, 43, cool)
            p.rect(x+3, y+20, 20, 3, white)
    p.rect(654, 296, 55, 65, white)
    p.path("M661 359V313Q681 293 702 313V359Z", green)
    p.rect(680, 307, 3, 52, cool)
    for x in range(398, 967, 8):
        p.rect(x, 260, 3, 21, white)
    p.rect(391, 257, 581, 5, white)
    p.rect(386, 278, 589, 16, white)
    p.rect(390, 294, 580, 6, "#73917A")
    for x in range(397, 967, 81):
        p.rect(x-6, 213, 13, 146, white)
        p.rect(x-9, 213, 19, 8, white)
        p.rect(x-10, 296, 21, 7, white)
    p.rect(376, 355, 611, 9, white)
    for i in range(3):
        p.rect(628-i*8, 364+i*5, 108+i*16, 4, white)
    for x in (307, 444, 556, 855, 982, 1077):
        p.oval(x, 360, 70, 13, green)
        p.rect(x-2, 322, 4, 43, p.ink)
        p.path(f"M{x-55} 335Q{x} 296 {x+55} 335Z", white)
        p.path(f"M{x-33} 335L{x} 315L{x-12} 335Z M{x+33} 335L{x} 315L{x+12} 335Z", "#21825A")
        p.rect(x-24, 347, 48, 4, white)
    p.path("M0 402Q520 361 1040 409T1440 390V612H0Z", "#A3C566")
    p.path("M0 486Q84 406 408 441T927 459Q596 429 191 554Z", "#6B9B4B")
    p.oval(841, 462, 427, 50, "#CDDC77")
    p.path("M200 461Q246 424 371 442Q388 446 345 454Q311 462 295 477Z", white)
    p.flag(1051, 462, 216, "#FFD034")
    # Long sweeping oak limbs frame the patio rather than crossing the cupola.
    p.path("M1127 416Q1224 349 1211 235L1134 173L1018 155L1138 153L1206 184"
           "L1173 69L1242 175L1361 77L1271 210L1417 155L1262 246Q1239 343 1332 417Z", p.ink)
    for x, y, rx, ry in [(1005,61,150,65),(1181,64,166,91),(1362,85,175,144),
                           (1385,182,132,82),(1222,110,168,58),(1074,117,104,44)]:
        p.oval(x, y, rx, ry, p.ink)
    for x, y, h in [(-38,441,455),(48,407,316),(132,400,252)]:
        p.oak(x, y, h, p.ink, p.ink)
    p.path("M0 417Q238 442 375 553Q940 649 1440 390V612H0Z", p.ink)
    _azaleas(p, 12, 323, 60)
    _azaleas(p, 1138, 1432, 52)
    p.save("Masters", "Augusta", 399, 84, 62, 12, p.ink, 2)


def _straits(p):
    # Pale split-face rubble, slate roof and lower wings on the ridge above the dunes.
    sun, stone, side, slate, glass = "#FFF1C1", "#E2C498", "#AC805C", "#554B43", "#2D3C36"
    p.oval(280, 219, 108, 108, sun)
    p.path("M0 254Q250 224 403 247T869 241V337H0Z", "#BE8050")
    p.path("M0 274Q283 241 480 264L715 321H0Z", "#90533A")
    p.rect(0, 285, 687, 82, "#688281")
    p.ripples(12, 294, 490, 46, "#FFDF9D", 31)
    p.ripples(179, 288, 154, 40, sun, 21)
    p.birds(456, 185, p.ink)
    for x in range(512, 1444, 53):
        p.oak(x, 323, p.rng.randrange(76, 137), "#514630", "#676039")

    def masonry(x, y, w, h, wall):
        p.rect(x, y, w, h, wall)
        for _ in range(int(w*h/185)):
            i = p.rng.randrange(x, x+w-20)
            j = p.rng.randrange(y, y+h-6)
            tint = p.rng.choice(["#D4AF84", "#ECCFA5", "#D6B38A"]) if wall == stone else "#926548"
            p.rect(i, j, p.rng.randrange(7, 20), p.rng.randrange(3, 7), tint)

    def chimney(x, top, width):
        p.rect(x, top, width, 82, stone)
        p.rect(x, top, 7, 82, side)
        p.rect(x-3, top+6, width+6, 7, "#B58C65")
        p.rect(x+4, top-4, width-8, 8, slate)

    def casement(x, y, w, h):
        p.rect(x-3, y-3, w+6, h+7, side)
        p.rect(x, y, w, h, glass)
        p.rect(x+w/2-1, y, 2, h, "#947D61")
        for i in range(1, 4):
            p.rect(x, y+i*h/4-1, w, 2, "#947D61")

    for x in (532, 1048):
        masonry(x, 253, 192, 61, stone)
        p.path(f"M{x-4} 259l26 -70h166l12 70Z", slate)
        p.path(f"M{x+31} 197l-20 54h178l-8 -54Z", "#786450")
        chimney(x+31 if x == 532 else x+161, 169, 18)
        for i in (19, 58, 99, 140):
            casement(x+i, 266, 16, 34)
    p.path("M1233 258L1205 189L1267 251V311H1233Z", side)
    # Tall central volume and paired stacks, as seen in the PgaWeek reference.
    masonry(679, 207, 390, 111, stone)
    p.path("M670 212L707 106H1107L1068 212Z", slate)
    p.path("M678 203L713 113H1098L1063 203Z", "#786755")
    for y in range(121, 201, 12):
        p.stroke(f"M{711-(y-110)*.36} {y}h382", "#645748", 2)
    p.path("M1069 212L1106 106L1133 209V310L1069 318Z", side)
    p.path("M1065 213L1106 105L1137 211L1130 212L1106 124L1073 216Z", stone)
    chimney(692, 78, 24)
    chimney(1093, 72, 25)
    for i in range(8):
        casement(696+48*i, 222, 19, 37 if i in (3, 4) else 43)
        if i not in (3, 4):
            casement(696+48*i, 279, 19, 35)
    for x in (1082, 1112):
        casement(x, 219, 11, 34)
    p.path("M820 319V276L875 240L931 276V319Z", stone)
    p.path("M813 276L875 232L938 276L933 280L875 240L818 281Z", slate)
    p.rect(820, 277, 112, 7, sun)
    p.path("M838 319V292Q875 274 913 292V319Z", "#57392C")
    p.rect(873, 285, 4, 34, p.ink)
    for x in (843, 883):
        p.rect(x, 292, 23, 14, glass)
    p.path("M280 372Q661 305 1141 321Q1322 305 1440 284V612H0Z", "#72683D")
    for x in (533, 589, 670, 752, 983, 1049, 1157, 1266):
        p.gorse(x, 320, 56, "#43442C")
    for x, y, h in [(1307,318,162), (1378,325,224), (1453,344,286)]:
        p.oak(x, y, h, p.ink, "#373624")
    # Wind-cut fescue banks and the ragged edges of the sand traps.
    p.path("M0 294Q253 335 419 378T934 381L1440 321V612H0Z", "#AD8446")
    p.path("M1440 354Q1224 411 990 384C672 346 721 405 444 401Q131 395 0 342V612H1440Z", "#BFAB57")
    p.path("M0 335Q230 435 438 411Q569 408 607 431L900 612H0Z", "#825335")
    p.path("M1440 393Q1209 374 1069 406T918 495Q1000 451 1440 455Z", "#875731")
    p.path("M0 349Q237 452 374 428Q435 421 476 437Q378 435 368 458Q240 439 243 470L0 402Z"
           " M1068 426Q1125 392 1183 404L1265 401Q1232 412 1308 413L1380 431Q1187 410 1171 441Q1096 429 1035 467Z",
           "#F9D491")
    p.oval(650, 445, 272, 41, "#E0CB70")
    p.path("M139 612Q444 472 820 477L572 612Z", "#C8AC55")
    p.flag(467, 443, 177, "#C83623")
    p.path("M0 451Q379 490 583 612H0Z M686 612Q1211 426 1440 466V612Z", "#634128")
    for x in range(2, 1440, 5):
        y = (510 + x*.32 if x < 680 else 832 - x*.24) + p.rng.randrange(-28, 29)
        if y > 655:
            continue
        h = p.rng.randrange(43, 121)
        bend = -p.rng.randrange(6, 54)
        p.path(f"M{x} {y+160}Q{x+5} {y+8} {x+bend} {y-h}Q{x+18} {y+5} {x+10} {y+160}Z",
               p.rng.choice(["#38291F", "#996039", "#ECAD58", "#C18A48"]))
    p.save("Pga", "Whistling Straits", 364, 85, 44, 5, p.ink, 2)


def _oakmont(p):
    # The ninth green faces Edward Stotz's half-timbered gables and long veranda.
    white, siding, trim, deep = "#FFF6D8", "#338066", "#125744", "#133C39"
    p.oval(1205, 231, 100, 100, "#FFEBB0")
    p.path("M0 104L211 94Q267 67 340 81L516 91Q580 54 622 78L747 91L0 127Z"
           " M939 148Q1135 115 1200 134L1440 121V135Z", "#C6DFD1")
    p.path("M0 244Q207 176 438 224T810 237Q1201 131 1440 227V384H0Z", "#6D9692")
    p.path("M0 288L233 219L576 282Q944 205 1190 252Q1362 290 1440 232V412H0Z", "#487A70")
    for x in range(0, 1441, 36):
        p.oval(x, 294+p.rng.randrange(-14, 14), p.rng.randrange(18, 42), p.rng.randrange(21, 55), "#2A6255")
    p.birds(1043, 177, p.ink)
    p.path("M0 331Q712 292 1440 354V612H0Z", "#80A955")

    p.rect(101, 243, 908, 90, trim)
    p.path("M83 250L146 186H940L1038 252Z", deep)
    p.path("M131 245L230 146H829L931 245Z", siding)
    p.path("M164 240L239 159H812L885 235Z", "#276951")
    p.rect(223, 144, 611, 7, deep)
    for x in (344, 697):
        p.rect(x, 120, 29, 66, "#904C37")
        p.rect(x, 120, 9, 66, "#713E32")
        p.rect(x-3, 116, 35, 7, white)
    # Roof lights and white sash divisions read as one band at phone scale.
    for x in (405, 492, 579):
        p.path(f"M{x-7} 213l5 -40h61l6 40Z", white)
        p.path(f"M{x-10} 177l7 -13h64l7 13Z", deep)
        for i in range(3):
            p.rect(x+i*19, 182, 15, 26, p.ink)

    def gable(cx, y):
        p.rect(cx-94, y+91, 188, 62, siding)
        p.path(f"M{cx-114} {y+99}l114 -105l114 105Z", deep)
        p.path(f"M{cx-91} {y+91}l91 -84l91 84Z", white)
        p.stroke(f"M{cx-107} {y+103}l107 -100l107 100", white, 6)
        p.rect(cx-94, y+86, 188, 9, trim)
        for k in (-2, -1, 0, 1, 2):
            start = y+6+abs(k)*22
            p.rect(cx+k*24-4, start, 8, y+88-start, trim)
        p.stroke(f"M{cx-84} {y+89}l35 -33 M{cx+84} {y+89}l-35 -33", trim, 7)
        p.rect(cx-37, y+53, 74, 47, white)
        for k in (-1, 0, 1):
            p.rect(cx+k*22-9, y+58, 18, 36, deep)
            p.rect(cx+k*22-9, y+71, 18, 3, white)
        for k in (-2, -1, 0, 1, 2):
            p.rect(cx+k*31-13, y+107, 26, 42, white)
            p.rect(cx+k*31-10, y+111, 20, 34, deep)
            p.rect(cx+k*31-10, y+123, 20, 3, white)

    gable(247, 92)
    gable(787, 101)
    p.path("M77 258L126 229H930L1048 263Z", "#21634F")
    p.rect(106, 257, 911, 73, deep)
    p.rect(80, 252, 957, 10, white)
    for i in range(14):
        x = 113+i*68
        p.rect(x, 261, 10, 67, white)
        p.rect(x-5, 262, 20, 7, white)
        if i == 13:
            break
        p.rect(x+20, 270, 31, 46, "#568B7F")
        p.rect(x+34, 270, 3, 45, deep)
        p.rect(x+20, 285, 31, 3, deep)
    p.rect(104, 305, 907, 4, white)
    for x in range(110, 1012, 10):
        p.rect(x, 307, 3, 19, white)
    p.rect(103, 323, 917, 8, white)
    for x in range(112, 1045, 61):
        p.gorse(x, 341, 54, "#28593A")
    for i in range(5):
        p.rect(481-i*4, 322+i*6, 83+i*8, 5, white)
    p.path("M0 357Q453 319 1440 370V612H0Z", "#60914C")
    p.path("M0 394Q712 329 1440 394V612H0Z", "#ACC661")
    for x in range(0, 1440, 217):
        p.path(f"M{x} 612L{x*.65+292} 373L{x*.65+351} 373L{x+130} 612Z", "#92B756")
    p.path("M493 398Q751 353 1185 384Q1424 401 1440 474Q1153 550 717 502Q432 455 493 398Z", "#D0D976")
    p.path("M0 407Q130 385 314 405Q423 424 395 463Q317 429 192 469Q113 526 0 476Z"
           " M1134 513Q1205 466 1440 446V509Q1246 485 1134 513Z", "#426B45")
    p.path("M0 427Q128 395 309 417Q378 421 389 456Q257 433 165 480Q107 505 0 470Z"
           " M1155 508Q1299 459 1440 465V499Q1269 483 1155 508Z", "#F8E4B3")
    p.flag(1118, 433, 197, "#C9362A")
    p.path("M0 530Q446 484 692 563T1440 514V612H0Z", "#356B48")
    p.path("M0 561Q261 528 613 612H0Z M904 612Q1210 527 1440 552V612Z", p.ink)
    p.oval(807, 511, 47, 8, "#4F7843")
    p.oval(790, 494, 19, 19, white)
    p.path("M777 505Q803 508 806 484Q817 512 789 513Z", "#B2CDB0")
    p.save("Us", "Oakmont", 1080, 81, 63, 13, p.ink, 2)
