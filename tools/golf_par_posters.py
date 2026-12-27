"""The Clubhouse Almanac: 1440 x 612 travel prints in the Par family style.

Needs Pillow, fontTools and either rsvg-convert, Chrome or Edge. Every run writes
the 39 Par*Poster prints and the ground patches beneath their animated flags. The
original set belongs to golf_almanac_posters.py and is never written here. Foliage
uses fixed local seeds. golf_par_poster_ink.py holds the line, color and lettering.
"""

import math

from golf_almanac_par import CLOVER, HEART, LEAF
import golf_almanac_clubhouses as clubhouses
import golf_par_links_clubhouse
from golf_par_major_clubhouses import azaleas, major_clubhouses
from golf_par_poster_flags import FlagAtlas
from golf_par_poster_ink import CATALOG, PAPER, Print, inked


# Buildings read as one inked object with finer lines inside.
building = inked(4.5, 2.2)
baltusrol = building(clubhouses.baltusrol)
dubai_creek = building(clubhouses.dubai_creek)
medinah = building(clubhouses.medinah)
merion_east = building(clubhouses.merion_east)
riviera = building(clubhouses.riviera)
royal_county_down = building(clubhouses.royal_county_down)
shinnecock_hills = building(clubhouses.shinnecock_hills)
winged_foot = building(clubhouses.winged_foot)
st_andrews = building(golf_par_links_clubhouse.st_andrews)


def frost():
    p = Print("#8EBDDA", "#F8F2D9", "#102C4B", 1)
    p.oval(335, 161, 99, 99, "#FFF4C7")
    p.path("M0 273L176 130L258 203L407 107L569 233L694 158L885 275L1131 145L1440 264V380H0Z", "#6089A6")
    p.path("M0 273L176 130L258 203L407 107L569 233L455 172L491 227L407 146L288 217L292 231L184 165Z", "#F9F8EB")
    p.path("M569 233L694 158L885 275L718 198L738 223L692 190Z M891 273L1131 145L1340 226L1140 177L1159 220L1102 186Z", "#DDEEF1")
    p.firs(-20, 1490, 362, 64, 105, "#436982")
    p.path("M0 256Q202 276 459 326T895 310T1440 302V612H0Z", "#DAE8EC")
    p.firs(825, 1480, 360, 100, 192, "#1E4660", 39)
    p.path("M0 307Q362 451 717 352T1440 337V612H0Z", "#F4F4E9")
    p.path("M0 419Q259 488 554 411Q778 359 1036 389Q702 408 664 450Q600 498 1088 603H0Z", "#A4CBD6")
    p.path("M0 384Q348 448 551 395T1018 376Q633 385 529 444Q399 482 649 612H0Z", "#6FA7AC")
    p.oval(788, 378, 274, 34, "#B8D7BF")
    p.flag(828, 371, 144, "#CB472F")
    p.path("M0 524Q200 406 424 612H0Z M920 612Q1169 452 1440 385V612Z", "#5986A0")
    for x,y,h in [(72,540,493),(184,505,300),(1221,528,282),(1336,506,513),(1429,457,385)]:
        p.pine(x,y,h,p.ink,True)
    p.path("M0 533Q194 461 428 612H0Z M776 612Q1182 424 1440 485V612Z", "#F4F4ED")
    p.path("M885 612Q1204 489 1440 499L1440 537Q1205 503 964 612Z", "#C1DBE6")
    p.save("Frost", "Fresh Start", 823, 85, 62, 10)


def heart():
    p = Print("#ECA5AA", "#FFF0CD", "#5F1731", 2)
    p.oval(1010, 191, 133, 133, "#FFE8B0")
    p.birds(765, 191, p.ink)
    p.path("M0 244Q180 147 420 245T888 238T1440 229V400H0Z", "#BA6173")
    p.path("M0 304Q358 196 635 280T1074 291T1440 271V410H0Z", "#77374B")
    for x in range(-12, 1440, 23):
        h = p.rng.randint(30, 82)
        p.oval(x,320+16*math.sin(x/94),17,h,"#3F4242")
    p.path("M0 329Q397 292 664 343Q917 256 1440 328V612H0Z", "#809069")
    p.rect(0,395,1440,217,"#C0787E")
    p.ripples(130,411,1170,167,"#EAA48D",84)
    p.ripples(885,411,207,120,PAPER,55)
    p.path("M0 406Q229 309 694 361Q815 329 978 341Q1062 349 1037 377Q996 406 813 416H0Z", "#B4BF79")
    p.oval(673,372,258,27,"#DEE098")
    p.flag(694,371,133,"#C82C56")
    p.oval(344,379,83,13,PAPER)
    p.path("M0 511Q428 484 748 612H0Z M666 612Q1077 506 1440 402V612Z", "#455C4C")
    p.oak(1302,523,571,p.ink,"#863449")
    p.oak(47,530,471,p.ink,"#853148")
    for x,y in ((103,562),(279,618),(1232,592),(1356,534)):
        p.gorse(x,y,164,p.ink)
        for _ in range(26):
            p.motif(HEART,x+p.rng.randrange(-130,130),y+p.rng.randrange(-51,45),
                    p.rng.uniform(.12,.38),p.rng.randrange(-55,55),p.rng.choice(["#F49A97","#E25C72",PAPER]))
    p.save("Heart","Love of the Game",616,101,50,7)


def clover():
    p = Print("#97D1B7", "#FAE4AB", "#073F30", 3)
    p.oval(294,180,109,109,"#FFF0BE")
    p.birds(510,167,p.ink)
    p.path("M0 257L178 203L353 248L654 182L859 260L1057 200L1440 272V405H0Z","#629F85")
    p.path("M0 266L196 225L432 278L741 229L1171 287L1440 225V392H0Z","#337B66")
    p.rect(0,277,1440,335,"#278783")
    p.ripples(0,281,790,261,"#95C8AA",98)
    p.path("M1440 200L1048 224L880 267L965 278L755 332L818 357L600 391L500 430L620 504L1440 570Z",p.ink)
    p.path("M1440 222L1100 257L989 292L865 308L1233 312L1366 283L1440 288Z","#60974F")
    p.path("M1440 332Q1061 252 853 338Q594 354 500 430L763 476L900 421L1100 500L1440 484Z","#4D9353")
    p.path("M516 426Q807 330 1046 360Q1143 381 1416 363L1440 453Q1055 418 981 410L760 459Z","#99BB5A")
    p.oval(885,391,236,32,"#D1D977")
    p.oval(1135,412,77,14,PAPER)
    p.flag(865,386,161,"#F7B832")
    p.rect(1154,142,85,109,"#425E48")
    for x in range(1154,1239,21):
        p.rect(x,129,15,16,"#425E48")
    p.rect(1212,158,9,27,p.ink)
    p.rect(1173,195,9,26,p.ink)
    p.path("M0 475Q198 419 431 514Q644 600 971 496T1440 399V612H0Z","#1F6046")
    p.path("M0 525Q315 482 651 612H0Z M763 612Q1075 498 1440 470V612Z",p.ink)
    for x in [43,124,222,365,1131,1254,1360]:
        p.gorse(x,581,102,"#28694B")
        for _ in range(12):
            p.motif(CLOVER, x+p.rng.randrange(-77,77),p.rng.randrange(525,610),p.rng.uniform(.14,.4),
                    p.rng.randrange(-60,60),p.rng.choice(["#6BA658","#E0BD3A","#B8CA69"]))
    p.save("Clover","Lucky Links",743,88,61,11)


def summer():
    p = Print("#57CFC9","#FFE5AE","#063F4A",8)
    p.oval(1059,169,130,130,"#FFDA59")
    p.birds(798,182,p.ink)
    p.path("M0 240L365 162L683 248L841 217L990 258L1440 238V322H0Z","#51A49D")
    p.rect(0,260,1440,352,"#008C9B")
    p.path("M0 315Q401 288 1440 322V612H0Z","#01B8B1")
    p.ripples(690,268,706,217,"#9BE2D0",85)
    p.ripples(947,266,208,146,PAPER,39)
    p.path("M1100 334H1181L1169 346H1111Z M1142 255V324H1154Z",p.ink)
    p.path("M1138 261V328H1104Z M1151 276V329H1179Z",PAPER)
    p.path("M0 273Q356 330 506 319Q777 304 889 363L987 423L620 612H0Z",PAPER)
    p.path("M0 265Q239 264 394 308Q748 289 871 343L965 404Q680 375 434 612H0Z","#369862")
    p.path("M0 342Q254 412 489 349T951 391Q704 340 504 497T460 612H0Z","#ADD059")
    p.oval(584,363,255,41,"#DADE70")
    p.flag(623,360,165,"#F64D37")
    p.oval(311,397,70,18,PAPER)
    p.path("M0 433Q218 400 461 612H0Z M885 612Q1265 489 1440 365V612Z",p.ink)
    for x,y,k in [(88,526,1),(1286,510,-.97)]:
        p.motif("M-26 0 Q-63 -261 77 -398 Q-26 -247 11 0Z",x,y,abs(k),0,p.ink)
        for a in [-137,-100,-73,-30,4,52,91,119]:
            p.motif("M0 0Q163 -119 271 -7Q196 -42 165 -23L143 -38L151 -18L117 -13L89 -16L102 -7Q48 -28 0 0Z",
                    x+70*abs(k),y-388*abs(k),p.rng.uniform(.55,.98),a,p.ink)
    for x in (29,148,266,1190,1313,1392):
        y=p.rng.randint(523,594)
        for a in range(0,360,72):
            p.motif("M0 0 Q-61 -52 0 -50 Q50 -52 0 0",x,y,.82,a,"#FF694C")
        p.oval(x,y,10,10,"#FED351")
    p.save("Summer","Endless Summer",683,94,48,6)


def club():
    p = Print("#E5C481","#FFEBC5","#102F24",9)
    p.oval(1122,201,102,102,"#FFEAB2")
    p.path("M0 307Q201 185 460 262T930 255T1440 240V417H0Z","#9B8653")
    for x in range(-23,1510,60):
        p.oak(x,370,p.rng.randint(112,176),"#253E35","#497152")
    shinnecock_hills(p)
    p.path("M0 368Q347 294 892 329Q1244 354 1440 288V612H0Z","#53804A")
    p.path("M0 402Q801 279 1440 411L1440 511L0 590Z","#B5BC67")
    for x in range(0,1450,155):
        p.path(f"M{x} 396 l93 -9 l-128 152 h-155Z","#A3B45E")
    p.oval(656,438,460,68,"#D0D47C")
    p.oval(1050,468,121,14,PAPER)
    p.oval(1136,463,61,22,PAPER)
    p.flag(479,433,229,"#9B2F38")
    p.path("M0 456Q272 531 722 532T1440 430V612H0Z","#34693F")
    p.path("M0 475Q190 457 501 612H0Z M640 612Q1159 495 1440 460V612Z",p.ink)
    for x,y in [(28,560),(1398,548)]:
        p.oak(x,y,510,p.ink,p.ink)
        p.path(f"M{x-85} {y}l60 -86L{x+13} {y-173}l13 101l61 77Z",p.ink)
    p.oval(572,512,38,6,"#648454")
    p.oval(558,500,13,13,PAPER)
    p.save("Club","The Club Championship",706,82,49,6)


def spooky():
    p = Print("#43375F","#CB7B91","#261C34",10)
    p.oval(941,176,131,131,"#FFB34A")
    for _ in range(70):
        x,y=p.rng.randrange(25,1416),p.rng.randrange(24,250)
        if (x-941)**2+(y-176)**2>19000 and not (232<x<800 and 50<y<156):
            p.oval(x,y,1.6,1.6,PAPER)
    bat="M0 -2L-4 -11L-7 -4Q-22 -19 -43 -13Q-34 -6 -33 2Q-19 -3 -15 7Q-3 4 0 17Q3 4 15 7Q19 -3 33 2Q34 -6 43 -13Q22 -19 7 -4L4 -11Z"
    for x,y,s,a in [(901,137,.9,12),(1012,89,.57,-14),(982,170,.46,11),(754,196,.5,-30)]:
        p.motif(bat,x,y,s,a,p.ink)
    p.path("M0 293Q464 159 659 280T1094 281Q1264 200 1440 259V402H0Z","#614673")
    p.firs(0,1440,388,66,138,"#3F2F52",31)
    p.path("M0 341Q242 376 496 330T1010 336T1440 312V612H0Z","#695477")
    p.path("M0 423Q559 235 1048 372T1440 345V612H0Z","#443A64")
    p.path("M317 612Q304 533 791 453T599 364Q915 334 1091 412Q1204 498 765 612Z","#8A75A0")
    p.oval(690,365,323,40,"#B99CB3")
    p.oval(477,382,82,13,"#E8BC91")
    p.flag(633,362,141,"#FF8833")
    tree="M-84 0L-31 -31L-12 -144L-65 -275L-124 -303L-135 -349L-110 -315L-70 -303L-84 -402L-52 -326L-17 -380L-34 -295L16 -243L71 -313L62 -395L84 -343L137 -415L114 -333L192 -366L100 -302L48 -214L123 -239L166 -291L155 -243L249 -276L196 -232L58 -180L21 -134L16 -25L78 0Z"
    p.motif(tree,91,536,.98,0,p.ink)
    p.motif(tree,1307,517,1.2,-14,p.ink)
    p.path("M0 426Q303 465 472 612H0Z M703 612Q1222 445 1440 454V612Z",p.ink)
    for x,y,s in [(89,520,1.1),(263,554,.74),(1252,526,1),(1382,568,.59)]:
        p.motif("M-12 -32L0 -86L20 -84L12 -41Z",x,y,s,0,"#89915D")
        for dx,ww,shade in [(-33,48,"#D95428"),(32,48,"#D95428"),(0,43,"#FC852B")]:
            p.oval(x+dx*s,y,s*ww,s*53,shade)
        p.motif("M-54 -6L-30 -30L-16 -8Z M16 -8L30 -30L54 -6Z M-46 9L-10 13V22H8V13L46 9Q3 63 -46 9Z",x,y,s,0,p.ink)
    p.save("Spooky","Spooky Links",521,96,59,8)


def harvest():
    p=Print("#F6B468","#FFE3A0","#49261F",11)
    p.oval(413,180,117,117,"#FFEABD")
    p.birds(578,158,p.ink)
    p.path("M0 274L244 200L460 257L671 184L1015 253L1223 220L1440 280V466H0Z","#C17B41")
    p.path("M0 271Q273 326 538 259T912 285T1440 238V612H0Z","#925039")
    for x in range(0,1440,50):
        p.oak(x,353,p.rng.randint(66,115),p.ink,p.rng.choice(["#933B20","#AE5128","#D36C29","#EC9A35"]))
    p.path("M0 321Q277 273 671 341T1440 282V612H0Z","#778043")
    p.path("M0 407Q170 363 455 368Q964 425 987 350Q1250 351 1440 304V612H0Z","#B3A74F")
    p.oval(427,371,298,40,"#D7C86B")
    p.flag(461,366,155,"#B73221")
    p.oval(655,389,55,12,PAPER)
    p.path("M0 492Q276 365 712 424T1440 355V612H0Z","#297572")
    p.ripples(93,441,1279,149,"#ABC29A",111)
    p.ripples(282,435,201,102,"#F7C171",37)
    p.path("M700 337L1099 307V475L1044 475V393H763V463H700Z","#63382B")
    p.path("M675 304L957 267L1082 207L1145 305L1014 336L676 378Z","#502E23")
    p.path("M666 313L765 250L1082 207L1009 275Z","#C34821")
    p.path("M684 320L1013 281L1016 390L685 424Z","#974124")
    p.path("M1013 281L1082 211L1146 286V378L1016 390Z","#E69542")
    p.path("M1042 386L1040 301L1117 293V379Z",p.ink)
    for x in range(709,997,54):
        y=342-(x-709)*.115
        p.rect(x,y,30,25,"#F9CC72")
    p.path("M0 366Q250 433 526 612H0Z M693 612Q1073 405 1440 334V612Z","#763B20")
    p.oak(1280,493,504,p.ink,"#9B391D")
    p.oak(38,503,557,p.ink,"#BC4D20")
    for x in [26,168,343,1041,1200,1363]:
        p.gorse(x,583,155,p.ink)
        for _ in range(11):
            p.motif(LEAF,x+p.rng.randrange(-90,90),p.rng.randrange(512,602),
                    p.rng.uniform(.21,.64),p.rng.randrange(-70,70),p.rng.choice(["#E8772A","#C8441C","#F0AC33"]))
    p.save("Harvest","Thanksgiving",727,86,60,8)


def christmas():
    p=Print("#0B3945","#317268","#113E32",12)
    p.oval(1092,147,88,88,"#FFE1A1")
    p.path("M0 324L233 203L450 321L596 247L748 316L1012 167L1213 242L1440 173V501H0Z","#63988A")
    p.path("M740 319L1012 167L1158 222L1044 206L1087 244L982 196Z","#A3BCB2")
    p.firs(-36,1476,409,98,188,"#24514A",31)
    winged_foot(p)
    p.path("M0 351Q280 432 678 395T1440 376V612H0Z","#BCD1C7")
    p.path("M0 412Q357 462 787 409T1440 440V612H0Z","#FDF1CC")
    p.path("M0 485Q326 567 1062 415Q690 525 658 612H0Z","#94BEAE")
    p.oval(674,451,271,34,"#5D967E")
    p.flag(651,451,155,"#ED3C27")
    p.pine(1367,527,460,p.ink,True)
    p.pine(1231,543,265,"#235048",True)
    p.pine(174,536,487,p.ink,True)
    p.pine(28,481,317,"#2A6153",True)
    star="M0 -29L8 -9L32 -8L14 5L20 29L0 16L-22 29L-15 5L-32 -8L-9 -9Z"
    p.motif(star,174,63,1,0,"#FFD351")
    for row in range(4):
        y=182+row*79
        w=43+row*17
        p.stroke(f"M{174-w} {y}q{w} 41 {w*2} 0","#F4CE79",3)
        for j in range(7):
            u=j/3-1
            p.oval(174+w*u,y+21*(1-u*u),7,7,["#EF5042","#FFE097"][j%2])
    p.path("M0 482Q230 461 568 612H0Z M693 612Q1041 452 1440 509V612Z","#EAF1DB")
    for _ in range(306):
        x,y=p.rng.randrange(19,1421),p.rng.randrange(24,575)
        if 300<x<990 and 32<y<159:
            continue
        radius=p.rng.choice([1,1.5,2,2,3,4])
        p.oval(x,y,radius,radius,PAPER)
    p.save("Christmas","Christmas",654,99,73,13)


@inked(4.5, 0)
def golf_ball(p, x, y, radius, shade, on_tee=False):
    if on_tee:
        p.motif("M-32 75 H32 L11 112 L6 164 H-6 L-11 112Z", x, y, radius/90, 0, "#DC5934")
    p.oval(x, y, radius, radius, shade)
    p.motif("M-72 54 A90 90 0 0 1 73 -53 Q87 12 37 46 Q-8 83 -72 54Z",
            x, y, radius/90, 0, "#FFFBE8")
    for row in range(-3, 4):
        for col in range(-3, 4):
            dx, dy = (col + (row % 2)*.5)*.26, row*.23
            if dx*dx + dy*dy < .68 and dx + dy < .7:
                p.motif("M-6 -2 Q0 5 7 -2 Q0 11 -6 -2Z", x+dx*radius, y+dy*radius, radius/90, 0, shade)


@inked(4)
def beacon(p, x, y, s, stripe):
    p.motif("M-56 0 L-30 -206 H30 L56 0Z", x, y, s, 0, PAPER)
    p.motif("M-41 -118 H41 L45 -84 H-45Z M-35 -169 H35 L39 -144 H-39Z", x, y, s, 0, stripe)
    p.motif("M-51 -195 V-207 H-28 V-249 H-41 L0 -278 L41 -249 H28 V-207 H51 V-195Z "
            "M-12 0V-33Q0 -53 12 -33V0Z M-6 -77H6V-60H-6Z", x, y, s, 0, p.ink)
    p.rect(x-18*s, y-240*s, 36*s, 28*s, "#FFCB5D")
    p.rect(x-2*s, y-240*s, 4*s, 28*s, p.ink)


@inked(4)
def cottage(p, x, y, s, wall, roof, window, snow=False):
    p.motif("M-87 0V-73L-41 -119H82V0Z", x, y, s, 0, wall)
    p.motif("M-99 -64L-46 -130H70L102 -62H-2L-46 -113L-86 -64Z "
            "M41 -117V-152H59V-117Z M-57 0V-47H-35V0Z", x, y, s, 0, roof)
    for dx in (7, 45):
        for k in (0, 11):
            p.rect(x+(dx+k)*s, y-47*s, 8*s, 22*s, window)
    if snow:
        p.motif("M-103 -67L-49 -134H73L105 -69H-1L-48 -119Z", x, y, s, 0, PAPER)


@inked(3, 0)
def grasses(p, x, y, width, height, color, count=80):
    for _ in range(count):
        u = p.rng.randint(x, x+width)
        h = p.rng.uniform(.25, 1)*height
        p.path(f"M{u} {y} q0 {-h*.7} {h*.32} {-h} q{-h*.25} {h*.4} 8 {h}Z", color)


@inked(4)
def bridge(p, x, y, s, stone, shadow, edge):
    p.motif("M-300 0Q0 -215 300 0V46H198Q0 -191 -198 46H-300Z", x, y, s, 0, shadow)
    p.motif("M-300 -18Q0 -231 300 -18V23H197Q0 -196 -197 23H-300Z", x, y, s, 0, stone)
    p.motif("M-304 -15Q0 -231 304 -15V-28Q0 -248 -304 -28Z", x, y, s, 0, edge)
    for dx in range(-180, 181, 36):
        p.motif("M-3 3L-6 -18H4L3 4Z", x+dx*s, y+(-87+dx*dx*.0027)*s, s, dx*.22, edge)


def moonlight(p, left, top, w, h, color, count=80):
    for _ in range(count):
        r = p.rng.choice([1.2, 1.5, 2, 3])
        p.oval(p.rng.randint(left, left+w), p.rng.randint(top, top+h), r, r, color)


def frost_series():
    # Low tide: a frost-rimmed headland seen from across the inlet.
    p = Print("#729EBB", "#FEE4C2", "#102C4B", 102)
    p.oval(1121, 188, 105, 105, "#FFD28A")
    p.birds(797, 198, p.ink)
    p.path("M0 301L250 229L486 267L719 205L1003 284L1235 235L1440 266V326H0Z", "#63869D")
    p.rect(0, 285, 1440, 327, "#397797")
    p.ripples(0, 291, 1440, 298, "#84B2C0", 139)
    p.ripples(1023, 295, 200, 265, "#F6CC91", 67)
    p.path("M0 212Q223 260 308 252L490 294L636 280L939 373L862 383L884 402L355 460L0 394Z", p.ink)
    p.path("M0 217L383 269L866 346L929 373L557 391L321 427L0 367Z", "#F1F1DF")
    p.path("M0 286Q311 347 386 330Q732 300 886 366Q583 363 369 404L0 357Z", "#82AD9F")
    p.oval(553, 353, 215, 28, "#C0D7B2")
    p.flag(584, 354, 164, "#D34627")
    beacon(p, 194, 282, .86, "#B0442B")
    cottage(p, 312, 289, .53, "#A34936", p.ink, PAPER, True)
    p.path("M0 512L208 476L454 612H0Z M767 612L995 522L1264 495L1440 410V612Z", p.ink)
    p.path("M0 520L199 470L278 504L229 536L63 511Z M908 563L1170 472L1354 452L1440 384V479L1169 524Z", "#E7F0E8")
    grasses(p, 1109, 581, 332, 111, p.ink)
    p.save("Frost", "Fresh Start", 652, 84, 61, 10, 2)

    # Last light from the long veranda at Baltusrol.
    p = Print("#102941", "#468B96", "#102C4B", 103)
    moonlight(p, 32, 36, 1370, 238, PAPER, 98)
    p.path("M0 257Q173 63 491 198T1110 148L1330 0H1440Q1223 290 822 287T0 379Z", "#3D9191")
    p.path("M0 266Q185 82 473 205T1085 169Q804 360 434 236T0 353Z", "#80C5B0")
    p.path("M0 312L287 188L555 300L882 236L1028 271L1190 184L1440 308V440H0Z", "#35607C")
    p.firs(4, 1450, 413, 100, 162, "#1F405A", 27)
    baltusrol(p)
    p.path("M0 337Q306 456 827 355Q1108 313 1440 392V612H0Z", "#BCD4DE")
    p.path("M0 361Q391 496 830 375Q1129 323 1440 387V612H0Z", "#E6ECE4")
    p.path("M0 572Q135 467 425 458T1188 503Q831 455 547 525T0 612Z", "#7FAABB")
    p.oval(452, 472, 315, 51, "#689B99")
    p.flag(362, 465, 208, "#F9A347")
    for x, h in [(78, 445), (191, 299), (1272, 380), (1410, 504)]:
        p.pine(x, 545, h, p.ink, True)
    p.path("M0 491Q176 501 324 612H0Z M765 612Q1144 473 1440 507V612Z", "#91B8CC")
    p.save("Frost", "Fresh Start", 661, 85, 61, 10, 3)

    # First tee through the birches.
    p = Print("#BCDEEA", "#FDF2D4", "#102C4B", 104)
    p.oval(443, 190, 101, 101, "#FFF9D7")
    p.firs(0, 1440, 319, 87, 146, "#56869C", 22)
    p.path("M0 234Q231 295 557 304Q964 331 1440 232V612H0Z", "#ECF2ED")
    p.path("M0 276Q371 397 838 310T1440 298V612H0Z", "#84B0B5")
    p.path("M438 612Q245 449 766 375L979 329Q876 388 718 440Q553 514 952 612Z", "#B8D3B4")
    p.oval(909, 338, 167, 20, "#D9E3BA")
    p.flag(953, 334, 108, "#BF482D")
    for x, skew in ((82, 92), (184, 95), (1356, -34), (1428, -65)):
        p.motif("M-32 0L-17 -382L-98 -509L-19 -441L-29 -681H23L18 -346L127 -502L23 -293L46 0Z",
                x, 550, 1, skew*.095, p.ink)
        p.motif("M-24 -13L-10 -367L-50 -447L-4 -405L-23 -663H7L4 -271L19 -273L24 -41Z",
                x, 550, 1, skew*.095, "#F0F0D9")
        for k in range(9):
            y = 54 + k*52
            p.motif("M-19 0L7 -2L-8 7H-19Z", x+skew*(550-y)/610, y, 1, 0, p.ink)
    p.path("M0 465Q550 499 844 464T1440 463V612H0Z", "#396978")
    p.oval(568, 544, 257, 10, "#194359")
    golf_ball(p, 443, 420, 76, "#ABBFC9", True)
    grasses(p, 12, 597, 310, 75, p.ink)
    grasses(p, 1106, 590, 340, 91, p.ink)
    p.save("Frost", "Fresh Start", 788, 83, 62, 9, 4)


@inked(3, 0)
def blossom(p, x, y, r, petal, center):
    for angle in range(0, 360, 72):
        p.motif("M0 0Q-45 -46 -8 -55L0 -48L9 -56Q45 -46 0 0", x, y, r/52, angle, petal)
    p.oval(x, y, r*.18, r*.18, center)


@inked(3, 0)
def cup(p, x, y, s, rim):
    p.oval(x, y, s, s*.27, rim)
    p.oval(x, y-3, s*.95, s*.22, p.ink)
    p.oval(x, y+s*.09, s*.69, s*.08, rim)


def heart_series():
    # Par 3 and Par 4 on the long walk home beneath blooming cherries.
    p = Print("#F4BDAC", "#FFE4B0", "#5F1731", 202)
    p.path("M0 275Q318 157 650 257T1440 189V401H0Z", "#C36B79")
    p.path("M0 268Q475 229 897 308T1440 225V612H0Z", "#844456")
    p.path("M0 273Q335 359 966 303Q1143 292 1440 246V612H0Z", "#9CA267")
    p.path("M0 612Q390 393 768 375T1180 319Q1154 393 851 413Q389 453 434 612Z", "#F7D992")
    p.oval(1028, 332, 209, 27, "#D7D485")
    p.flag(1069, 329, 152, "#CE284B")
    for x in [36, 258, 414, 533, 1256, 1416]:
        h = {36: 548, 258: 287, 414: 190, 533: 154, 1256: 227, 1416: 470}[x]
        p.oak(x, 338+h*.34, h, p.ink, "#A33E60")
        for _ in range(52):
            u, v = p.rng.uniform(-.31,.31), p.rng.uniform(-.96,-.68)
            blossom(p, x+h*u, 338+h*(.34+v), h*p.rng.uniform(.014,.048), "#F69EA2", PAPER)
    p.path("M0 506Q403 466 872 504T1440 436V612H0Z", "#4C5350")
    p.path("M0 612L244 489Q357 473 780 507L1182 612Z", "#E6AC74")
    p.birds(876, 183, p.ink)
    p.par(3, 520, 548, 285)
    p.par(4, 800, 548, 315)
    p.save("Heart", "Love of the Game", 754, 92, 52, 7, 2)

    # Riviera above the bridge at sunset.
    p = Print("#8B3F5C", "#FFDB9E", "#5F1731", 203)
    p.oval(309, 217, 110, 110, "#FFD194")
    p.path("M0 274Q440 153 765 255T1440 197V414H0Z", "#A04962")
    for x in range(0, 1440, 47):
        p.oak(x, 349, p.rng.randint(65, 134), p.ink, "#653348")
    riviera(p)
    p.path("M0 330Q755 293 1440 336V612H0Z", "#71805A")
    p.oval(459, 363, 314, 38, "#D4C478")
    p.flag(428, 359, 166, "#8C2041")
    p.path("M0 465Q631 312 1440 411V612H0Z", "#BB7080")
    p.ripples(43, 458, 1360, 141, "#F0A094", 137)
    p.path("M0 564Q385 512 1440 420V612H0Z", "#7D4054")
    bridge(p, 738, 479, 1.13, "#F1BD8C", p.ink, "#9D524C")
    p.path("M0 417Q248 380 555 502L633 612H0Z M911 487Q1147 299 1440 351V612H829Z", "#43574A")
    for x in [28, 181, 340, 1019, 1210, 1380]:
        y = 558 + p.rng.randint(-56, 36)
        p.gorse(x, y+42, 171, p.ink)
        for _ in range(21):
            p.motif(HEART, x+p.rng.randint(-126,126), y+p.rng.randint(-38,40),
                    p.rng.uniform(.18,.5), p.rng.randint(-38,38), p.rng.choice(["#F8AD95","#B93652",PAPER]))
    p.save("Heart", "Love of the Game", 736, 84, 53, 8, 3)

    # Two balls on the green: long shadows and a heart-shaped bunker.
    p = Print("#FFD5B8", "#F09491", "#5F1731", 204)
    p.path("M0 240Q523 295 819 208Q1060 119 1440 203V612H0Z", "#AA5566")
    p.path("M0 291Q512 195 1170 278L1440 307V612H0Z", "#6D815F")
    p.oval(691, 538, 1010, 270, "#B7BA76")
    p.path("M0 418Q464 204 1440 377V612H0Z", "#DCD886")
    p.motif(HEART, 978, 302, 1.34, -9, PAPER)
    p.flag(1144, 508, 380, "#C73D50")
    cup(p, 1144, 508, 51, "#FDF1CF")
    p.path("M1139 516L1260 612H1306L1149 516Z", "#96904F")
    p.oval(607, 515, 158, 12, "#A59B58")
    p.oval(752, 474, 109, 9, "#A59B58")
    golf_ball(p, 473, 451, 66, "#E19D88")
    golf_ball(p, 668, 428, 46, "#D19A91")
    p.motif(HEART, 456, 439, .58, -10, "#C23C50")
    p.motif(HEART, 651, 428, .39, 12, "#C23C50")
    p.path("M0 176L185 438L214 456V501H183V460L0 219Z M114 493L314 481L336 505L325 540L119 544Z", p.ink)
    p.path("M120 501L307 492L324 505L129 516Z", PAPER)
    p.save("Heart", "Love of the Game", 581, 91, 55, 8, 4)


def clover_series():
    p = Print("#85BAA1", "#FFF0BD", "#073F30", 302)
    p.birds(821, 164, p.ink)
    p.path("M0 242L211 158L311 202L459 153L739 268L1090 177L1440 253V430H0Z", "#56886B")
    p.path("M0 204Q453 304 832 252T1440 201V612H0Z", "#337654")
    p.path("M0 351Q233 216 553 275T1440 282V612H0Z", "#88A34B")
    royal_county_down(p)
    p.oval(936, 340, 372, 49, "#C7D775")
    p.flag(1052, 334, 165, "#F6B933")
    p.path("M0 440C403 371 559 413 778 402Q1275 363 1440 445V612H0Z", "#32684C")
    p.path("M0 504Q439 421 986 425Q1242 423 1440 485V612H0Z", "#258782")
    p.ripples(96, 464, 1211, 132, "#C8D791", 88)
    bridge(p, 602, 487, 1.34, "#AA996B", p.ink, "#EAD3A1")
    p.path("M0 404Q272 418 425 612H0Z M939 612Q1072 437 1440 406V612Z", p.ink)
    for x in (51, 182, 1172, 1394):
        p.gorse(x, 524, 141, "#358353")
        for _ in range(55):
            p.oval(x+p.rng.randrange(-96,96), p.rng.randint(466,536), 7, 5, "#E5B93D")
    p.save("Clover", "Lucky Links", 731, 87, 60, 13, 2)

    p = Print("#AAD2B2", "#F9D590", "#073F30", 303)
    for i, color in enumerate(("#D77858", "#EDAC49", "#F9D869", "#79AB78")):
        radius = 318-i*23
        p.stroke(f"M{1191-radius} 353a{radius} {radius} 0 0 1 {2*radius} 0", color, 24)
    p.path("M0 227L334 180L629 247L817 213L1035 275L1210 241L1440 279V370H0Z", "#68977A")
    p.rect(0, 265, 1440, 225, "#498B80")
    p.ripples(0, 270, 1440, 91, "#96CAB1", 75)
    p.path("M0 263Q225 341 578 322Q1011 281 1440 354V612H0Z", "#48864C")
    p.path("M0 392Q612 266 1125 368T1440 356V612H0Z", "#9FBC5F")
    p.oval(485, 365, 256, 30, "#D6D884")
    p.flag(422, 361, 155, "#C44423")
    p.path("M0 452Q237 416 499 487Q905 593 1440 324V612H0Z", "#24654D")
    p.path("M0 558Q519 585 957 493T1440 410V612H0Z", p.ink)
    for x,y,s in ((891,508,.92),(1132,475,1.25),(1307,461,.73)):
        for dx in (-27, 19):
            p.rect(x+dx*s, y-47*s, 8*s, 47*s, "#272F28")
        for dx,dy in [(-33,-50),(-12,-65),(18,-64),(36,-51),(4,-42)]:
            p.oval(x+dx*s, y+dy*s, 30*s, 24*s, PAPER)
        p.oval(x-54*s, y-37*s, 15*s, 23*s, "#272F28")
        p.oval(x-58*s, y-51*s, 25*s, 5*s, "#272F28")
    grasses(p, 9, 566, 431, 136, p.ink)
    p.save("Clover", "Lucky Links", 498, 88, 60, 10, 3)

    p = Print("#F1D795", "#D98F53", "#073F30", 304)
    p.oval(1020, 209, 130, 130, "#FFF1B0")
    p.path("M0 263L177 204L459 272L858 224L1150 301L1440 269V401H0Z", "#698862")
    p.rect(0, 293, 1440, 319, "#34796F")
    p.ripples(50, 300, 1310, 292, "#C5BA6C", 123)
    p.path("M1440 308L1209 302L827 387L672 381L803 442L1440 485Z", p.ink)
    p.path("M1440 298L1197 293L930 342L689 373L916 405L1440 374Z", "#86A852")
    p.oval(1059, 365, 183, 24, "#D2D575")
    p.flag(1106, 366, 106, "#B84023")
    p.path("M0 282C142 246 343 427 514 437L852 612H0Z", "#337049")
    p.path("M0 436Q411 425 771 518L945 612H0Z", "#819D49")
    p.path("M0 510C153 523 190 578 376 576S655 527 795 553L1058 612H0Z", p.ink)
    p.birds(668, 210, p.ink)
    for x in range(17, 1413, 26):
        p.motif(CLOVER, x, p.rng.randint(569,603), p.rng.uniform(.1,.46),
                p.rng.randint(-34,34), "#478B48" if x < 849 else p.ink)
    p.par(5, 372, 556, 372)
    p.save("Clover", "Lucky Links", 632, 80, 63, 11, 4)


@inked(4)
def cart(p, x, y, s, body, roof, shine):
    p.oval(x+14*s, y, 178*s, 12*s, p.ink)
    for dx in (-116, 82):
        p.oval(x+dx*s, y-28*s, 35*s, 35*s, p.ink)
        p.oval(x+dx*s, y-28*s, 17*s, 17*s, shine)
        p.oval(x+dx*s, y-28*s, 8*s, 8*s, p.ink)
    p.motif("M-175 -52L-164 -103H-67L-37 -53H14L56 -115L173 -83L181 -41H126"
            "Q79 -107 43 -34H-76Q-119 -92 -156 -42Z", x, y, s, 0, body)
    p.motif("M-159 -203L-141 -46H-128L-147 -203Z M48 -203L111 -90L96 -92L35 -203Z "
            "M-113 -98L-135 -152H-112L-92 -112H-45V-95Z M47 -93L13 -140L20 -146L56 -99Z "
            "M-174 -73L-199 -166L-164 -176L-143 -85Z", x, y, s, 0, p.ink)
    p.motif("M-193 -193L-174 -218H60L87 -200L81 -193Z", x, y, s, 0, roof)
    p.motif("M128 -83L163 -74V-62H125Z M-142 -94H-95L-90 -85H-142Z", x, y, s, 0, shine)
    p.stroke(f"M{x-6*s} {y-129*s}l{49*s} {-25*s}", p.ink, 7*s)
    for i in range(3):
        p.stroke(f"M{x-177*s} {y-161*s}l{(-45+i*18)*s} {-56*s}", p.ink, 4*s)
        p.oval(x+(-222+18*i)*s, y-217*s, 9*s, 5*s, p.ink)


@inked(4)
def golf_bag(p, x, y, s, main, trim):
    p.oval(x, y, 154*s, 10*s, p.ink)
    p.motif("M31 -298L-134 0H-124L38 -270L-48 0H-39L48 -292Z", x, y, s, 0, p.ink)
    for dx, dy, tilt in [(-74, -424, 7), (-108, -397, -8), (-50, -381, 24), (-15, -420, 15)]:
        p.stroke(f"M{x+dx*s} {y+dy*s}L{x-14*s} {y-257*s}", p.ink, 7*s)
        p.motif("M-7 4Q-20 -13 12 -23H48L40 -1L0 5Z", x+dx*s, y+dy*s, s, tilt, p.ink)
    p.motif("M-117 -302L-9 -340L111 -30L-6 2Z", x, y, s, 0, p.ink)
    p.motif("M-99 -303L-13 -327L91 -38L0 -16Z", x, y, s, 0, main)
    p.motif("M-87 -259L3 -284L8 -269L-83 -244Z M-8 -50L85 -75L91 -57L-3 -31Z",
            x, y, s, 0, trim)
    p.motif("M-10 -202Q39 -248 78 -174L110 -78L45 -55Z", x, y, s, 0, p.ink)
    p.motif("M8 -199Q42 -215 63 -167L89 -97L53 -86Z", x, y, s, 0, trim)


@inked(3, 0)
def palm(p, x, y, h, color):
    p.motif("M-14 0Q-11 -120 43 -228Q0 -116 10 0Z", x, y, h/228, 0, color)
    for a in (-140, -99, -48, -15, 31, 72, 135, 178):
        p.motif("M0 0 Q82 -69 146 9Q120 -11 98 -11L86 -24L87 -11L62 -17L57 -25L56 -14Q21 -12 0 0Z",
                x+h*.18, y-h*.98, h*p.rng.uniform(.0027, .0044), a, color)


def summer_series():
    # The beach below a cliff-edge green.
    p = Print("#39B5C4", "#F8E79C", "#063F4A", 802)
    p.oval(258, 175, 103, 103, "#FFE07C")
    p.path("M0 215L270 257L605 195L762 247L899 239L1118 307H0Z", "#209A9C")
    p.rect(0, 267, 1440, 345, "#00AAA8")
    p.ripples(15, 272, 859, 205, "#93DFCC", 95)
    p.ripples(145, 275, 179, 151, PAPER, 63)
    p.birds(489, 191, p.ink)
    p.path("M1440 245Q1130 258 991 302L662 317L760 385L964 424L983 512L1440 544Z", "#15505D")
    p.path("M1440 263L1174 339L761 333L822 392L948 416L1031 477L1440 501Z", "#B56041")
    p.path("M1440 193Q1176 297 1031 276L669 318L932 366Q1163 346 1440 287Z", "#66A73C")
    p.oval(1067, 313, 247, 28, "#CDE267")
    p.flag(1038, 313, 154, "#DA362D")
    p.path("M0 612V539Q691 659 1057 410L1440 380V612Z", PAPER)
    p.path("M257 612Q650 621 1109 426L1440 390V612Z", "#FFC877")
    for x, y, r, shade in [(580, 564, 74, "#F85C3D"), (884, 548, 111, "#068F96"), (1265, 519, 137, "#ED5C3C")]:
        p.oval(x+30, y, r*.84, r*.1, "#CA8456")
        p.rect(x-3, y-r, 6, r, p.ink)
        p.motif("M-100 -67Q0 -166 100 -67Z", x, y, r/100, 0, shade)
        p.motif("M-48 -67Q-21 -123 0 -116L-9 -67Z M26 -67L2 -116Q32 -112 74 -67Z", x, y, r/100, 0, PAPER)
    p.save("Summer", "Endless Summer", 798, 83, 55, 7, 2)

    # The cart path winding through a grove, away from the sea.
    p = Print("#6AD6CC", "#FCE8A7", "#063F4A", 803)
    p.path("M0 264L188 179L267 257L471 155L619 210L706 169L899 256L1192 174L1440 242V400H0Z", "#399C8E")
    p.path("M0 267Q157 227 530 292T1051 279T1440 184V612H0Z", "#207967")
    for x in range(947, 1480, 98):
        palm(p, x, 338, p.rng.randrange(94, 169), p.ink)
    dubai_creek(p)
    p.path("M0 311Q338 258 885 330T1440 269V612H0Z", "#88B949")
    p.path("M0 318Q281 312 650 368Q1058 403 1404 323Q1182 450 538 462T0 550Z", "#BCD553")
    p.oval(409, 344, 188, 29, "#E0E781")
    p.flag(465, 339, 123, "#F44D32")
    p.oval(242, 386, 73, 12, PAPER)
    p.path("M0 612Q207 419 738 433T1114 364Q1456 415 898 464T488 612Z", "#F6DDA2")
    p.path("M0 457Q208 427 354 538L514 612H0Z M535 612Q999 404 1440 431V612Z", "#22694C")
    palm(p, 171, 509, 408, p.ink)
    cart(p, 1060, 557, 1.09, "#F7623C", "#FFDC62", PAPER)
    for x in [31, 78, 172, 246, 1213, 1309, 1410]:
        p.gorse(x, 606, 80, p.ink)
        blossom(p, x, 560, p.rng.randrange(28, 54), "#FF7558", "#FFC233")
    p.save("Summer", "Endless Summer", 1035, 77, 53, 7, 3)

    # Twilight from a shaded terrace above an island green.
    p = Print("#ED7260", "#FFE994", "#063F4A", 804)
    p.oval(878, 262, 122, 122, "#FFE475")
    p.path("M0 240L365 193L671 308L1099 288L1261 221L1440 148V416H0Z", "#985454")
    p.rect(0, 295, 1440, 317, "#287D82")
    p.ripples(109, 306, 1190, 228, "#70B3A0", 95)
    p.ripples(741, 304, 250, 235, "#FFE291", 54)
    p.path("M399 383Q494 339 668 357T987 361Q1106 373 1184 404Q1002 451 759 435T399 383Z", p.ink)
    p.oval(794, 384, 370, 31, "#75AB69")
    p.oval(806, 380, 225, 24, "#BDD67A")
    p.oval(588, 391, 57, 8, PAPER)
    p.flag(809, 383, 139, "#D43628")
    p.birds(1060, 157, p.ink)
    p.path("M0 425L787 590L1440 417V612H0Z", "#19625C")
    p.path("M0 485Q685 562 1440 533V612H0Z", p.ink)
    for x in range(69, 1441, 177):
        p.rect(x, 457, 14, 118, p.ink)
    p.rect(0, 450, 1440, 17, p.ink)
    golf_bag(p, 284, 560, 1.09, "#EA6748", "#FFDB6C")
    palm(p, 1297, 558, 424, p.ink)
    p.save("Summer", "Endless Summer", 725, 83, 55, 7, 4)


def club_series():
    p = Print("#E5D9AB", "#F7B465", "#102F24", 902)
    p.oval(386, 230, 93, 93, PAPER)
    p.path("M0 219Q461 278 776 225T1440 217V380H0Z", "#938755")
    p.firs(-20, 1460, 343, 57, 123, "#3B6648")
    p.path("M0 272Q542 388 938 331T1440 262V612H0Z", "#6B994E")
    p.path("M0 502Q434 388 835 398T1133 327Q1391 393 819 453L497 612H0Z", "#C8CE71")
    p.oval(1026, 333, 196, 23, "#D9D887")
    p.flag(1089, 335, 125, "#952734")
    p.path("M0 506Q624 448 1440 535V612H0Z", "#274F37")
    p.path("M0 524L252 495L786 490L1326 612H0Z", "#95AC5E")
    for start, end in [(6, 333), (976, 1487)]:
        for x in range(start, end, 31):
            y = 439+int(38*abs(717-x)/720)
            h = p.rng.randint(61, 104)
            p.oval(x, y-h, 10, 13, p.ink)
            p.path(f"M{x-13} 496L{x-16} {y-h+20}q12 -20 31 0L{x+12} 496Z", p.rng.choice([p.ink, "#6C3530", "#45543A"]))
        for x in range(start, end, 110):
            p.rect(x, 408, 5, 91, p.ink)
            p.stroke(f"M{x} 414q55 32 110 0", "#E9BB65", 4)
    for x in (289, 884):
        p.oval(x, 538, 29, 10, p.ink)
        p.oval(x, 527, 16, 16, "#BA3330")
    p.par(4, 556, 562, 372)
    p.save("Club", "The Club Championship", 720, 80, 50, 7, 2)

    # The silver cup sits on a terrace overlooking the last water carry.
    p = Print("#0E4239", "#CFA75D", "#102F24", 903)
    p.oval(1159, 256, 136, 136, "#F8CA72")
    p.path("M0 272L238 188L489 279L794 224L1085 283L1440 198V612H0Z", "#335C43")
    p.firs(0, 1440, 353, 53, 94, "#203F30")
    p.rect(0, 338, 1440, 274, "#42796A")
    p.ripples(60, 345, 1314, 150, "#839667", 87)
    p.ripples(1048, 338, 210, 196, "#E7B759", 44)
    p.path("M0 265Q678 279 988 369Q808 408 0 397Z", "#83954A")
    p.oval(679, 351, 258, 28, "#CBCD70")
    p.flag(787, 352, 164, "#CD3D30")
    p.path("M0 412Q869 662 1440 399V612H0Z", p.ink)
    p.rect(0, 533, 1440, 79, "#602E2B")
    p.rect(0, 532, 1440, 10, "#D9AE5C")
    p.oval(369, 549, 229, 13, p.ink)
    for x, sign in [(265, -1), (473, 1)]:
        p.stroke(f"M{x} 245c{sign*132} -81 {sign*121} 106 0 121", "#EFC974", 17)
    p.stroke("M263 366L321 348 M471 366L424 348", "#EFC974", 17)
    p.path("M240 213H498Q481 371 400 391Q370 429 413 449L439 470H299L324 449Q363 423 342 391Q262 363 240 213Z", "#F9EBC2")
    p.path("M328 221H470Q449 376 372 379Q418 318 328 221Z", "#B79456")
    p.rect(224, 200, 290, 21, "#EABD66")
    p.rect(289, 466, 159, 18, "#D5A950")
    p.rect(257, 481, 225, 65, p.ink)
    p.rect(313, 493, 110, 33, "#DDA853")
    p.save("Club", "The Club Championship", 720, 88, 50, 7, 3)

    p = Print("#9FC7B8", "#F9E5A5", "#102F24", 904)
    p.path("M0 184Q286 238 610 204Q993 149 1440 268V612H0Z", "#678961")
    for x in range(0, 1450, 65):
        p.oak(x, 333, p.rng.randint(75, 136), p.ink, "#345C40")
    p.path("M0 335Q624 288 1440 338V612H0Z", "#7BA456")
    for x, w in [(166, 133), (424, 167), (666, 105)]:
        rise = min(w*.68, 96)
        p.rect(x-w+18, 247, 2*w-36, 80, "#F1D993")
        p.rect(x-32, 246, 64, 81, "#793832")
        p.path(f"M{x-w} 256Q{x} 236 {x} {252-rise}Q{x} 233 {x+w} 256Z", PAPER)
        p.rect(x-2, 217-rise, 4, 44, p.ink)
        p.cloth(x, 216-rise, round(w*.25), "#A63832", "tent", "M0 0l59 14l-59 7Z", 59)
    p.path("M0 363Q810 295 1440 415L1440 589L0 514Z", "#ADC264")
    p.oval(854, 418, 389, 60, "#D2D776")
    p.flag(862, 408, 213, "#872733")
    p.oval(483, 461, 88, 14, PAPER)
    p.path("M0 412Q657 629 1440 419V612H0Z", "#24533A")
    golf_bag(p, 1244, 553, .92, "#8C3231", "#E7B253")
    p.rect(30, 482, 16, 129, p.ink)
    p.rect(485, 528, 12, 80, p.ink)
    p.stroke("M42 498Q212 616 491 541T965 586", "#F4CA7D", 7)
    p.save("Club", "The Club Championship", 704, 72, 49, 7, 4)


def spooky_series():
    # A spectral caddie passing through the old gates.
    p = Print("#331E48", "#D15C50", "#261C34", 1002)
    p.oval(464, 270, 137, 137, "#FF9945")
    p.path("M0 261Q335 353 708 239T1440 275V612H0Z", "#60416F")
    p.firs(84, 1440, 411, 93, 160, "#372749")
    p.path("M0 375Q314 291 706 384T1440 311V612H0Z", "#887396")
    p.oval(559, 387, 275, 40, "#C1A2A1")
    p.flag(505, 377, 180, p.ink)
    p.path("M0 470Q368 368 850 490Q965 534 1440 403V612H0Z", "#433051")
    for x in (150, 1290):
        p.rect(x-39, 163, 78, 448, p.ink)
        p.rect(x-56, 150, 112, 32, p.ink)
        p.oval(x, 126, 31, 31, p.ink)
        for gap in range(-189, 190, 54):
            p.rect(x+gap, 288, 8, 324, p.ink)
            p.motif("M-16 0L0 -51L16 0Z", x+gap+4, 288, 1, 0, p.ink)
        p.rect(x-202, 290, 410, 13, p.ink)
        p.rect(x-202, 420, 410, 12, p.ink)
    p.path("M0 444L749 612H0Z M714 612Q1190 405 1440 484V612Z", p.ink)
    p.oval(911, 545, 119, 12, p.ink)
    golf_bag(p, 1017, 498, .67, "#F06D31", "#F3BC69")
    p.path("M747 491Q783 438 776 338C760 196 950 176 958 313Q977 445 1021 497"
           "Q974 505 936 472Q891 533 847 475Q803 523 747 491Z", "#FFEBD1")
    p.oval(824, 309, 12, 23, p.ink)
    p.oval(881, 304, 12, 23, p.ink)
    p.oval(855, 361, 16, 24, p.ink)
    p.path("M745 287Q887 240 947 280Q900 175 797 229L774 273Z", "#EC7236")
    p.path("M733 288Q752 266 912 264Q823 259 733 288Z", p.ink)
    p.save("Spooky", "Spooky Links", 727, 84, 64, 10, 2)

    # Twilight at Medinah.
    p = Print("#292339", "#A66A9D", "#261C34", 1003)
    p.path("M0 167L253 183L188 235L410 232L262 392L328 260L118 270L192 206Z", "#FFDE91")
    p.path("M0 358Q241 261 583 337L809 261L1162 312L1440 216V612H0Z", "#835377")
    p.path("M0 368L381 315L696 367L1050 287L1440 322V612H0Z", "#503353")
    medinah(p)
    p.path("M0 489Q364 380 673 388Q1070 262 1440 331V612H0Z", p.ink)
    p.path("M0 448Q481 332 765 431T1440 404V612H0Z", "#785577")
    p.path("M145 612Q420 446 681 455Q397 430 540 412Q1046 485 1382 612Z", "#B08790")
    p.oval(473, 482, 331, 57, "#CAA58F")
    p.flag(516, 475, 228, "#EA6D29")
    p.oval(671, 508, 80, 13, PAPER)
    p.path("M0 462Q184 491 486 612H0Z M736 612L1440 452V612Z", p.ink)
    for x, y, s in ((94, 528, 1), (204, 560, .63), (1192, 554, .61), (1328, 520, 1.13)):
        p.motif("M-11 -30L-3 -68L15 -72L5 -29Z", x, y, s, 0, "#656445")
        for dx, c in ((-30, "#B84B30"), (30, "#B84B30"), (0, "#E36D33")):
            p.oval(x+dx*s, y, 37*s, 44*s, c)
        p.motif("M-43 -5L-24 -24L-15 -5Z M15 -5L24 -24L43 -5Z "
                "M-36 9L-8 13V21H5V13L36 9Q0 50 -36 9Z", x, y, s, 0, "#FFCF74")
    p.save("Spooky", "Spooky Links", 518, 86, 62, 10, 3)

    # An owl on the near bank, a pin across a misty lake.
    p = Print("#5D477A", "#F6AD73", "#261C34", 1004)
    p.oval(1224, 181, 120, 120, "#FFCC81")
    p.path("M0 245Q291 334 697 236T1440 242V375H0Z", "#785773")
    p.firs(276, 1440, 324, 68, 118, "#4A325A", 24)
    p.rect(0, 314, 1440, 298, "#48385B")
    p.ripples(61, 358, 1321, 215, "#8C6D8C", 134)
    p.ripples(1153, 337, 140, 254, "#ED9C59", 62)
    p.path("M1440 333Q1248 263 1014 296Q737 343 597 389Q873 448 1440 405Z", "#9D7396")
    p.oval(974, 373, 306, 36, "#C9A4A0")
    p.flag(985, 373, 178, "#FC742E")
    p.path("M0 0H139L115 202L229 361L446 370L632 290L497 403L192 452L140 612H0Z", p.ink)
    p.motif("M-109 120Q-111 64 -142 -56L-168 -179L-78 -137Q-2 -160 81 -135L153 -175L135 -22"
            "Q129 108 47 128Z", 319, 260, .96, 0, p.ink)
    for x in (259, 365):
        p.oval(x, 214, 48, 53, "#C8733D")
        p.oval(x+11, 216, 29, 40, "#FFCE5C")
        p.oval(x+21, 218, 15, 28, p.ink)
    p.path("M287 249H337L312 290Z", "#F6B53A")
    for x in range(230, 399, 47):
        p.stroke(f"M{x} 308q21 30 37 -2", "#6D4A76", 9)
    p.path("M0 500Q373 506 683 612H0Z M1046 612L1440 503V612Z", p.ink)
    grasses(p, 1015, 607, 425, 115, p.ink)
    p.save("Spooky", "Spooky Links", 786, 87, 60, 9, 4)


def harvest_series():
    p = Print("#FFCD7F", "#BE6234", "#49261F", 1102)
    p.path("M0 205Q543 283 831 198Q1166 132 1440 212V612H0Z", "#AA562E")
    for x in range(-30, 1540, 42):
        p.oak(x, 316, p.rng.randint(76, 148), p.ink, p.rng.choice(["#753227", "#DD7338", "#B34921"]))
    p.path("M0 258Q288 336 712 289T1440 317V612H0Z", "#718044")
    p.oval(678, 563, 1003, 259, "#ADB25D")
    p.path("M0 354Q849 410 1440 304V612H0Z", "#C9BA62")
    p.path("M310 417L989 612H683L294 421Z", "#95924E")
    p.flag(306, 416, 222, "#F5CA69")
    cup(p, 306, 416, 53, PAPER)
    p.oval(1086, 496, 216, 15, "#938047")
    golf_ball(p, 920, 439, 61, "#E6B270")
    for x,y,s,a in [(77, 530, 1.18, 22), (226, 587, .91, -72), (541, 477, .63, 28),
                    (707, 362, .46, -76), (1243, 546, 1.4, 42), (1371, 396, .96, -26)]:
        p.motif(LEAF, x, y, s, a, p.rng.choice(["#D9571C", "#942C18", "#F4A02F"]))
    p.path("M1440 84L1188 388L1180 431H1157V379L1440 46Z M1045 447L1266 415L1285 452L1047 491Z", p.ink)
    p.path("M1057 456L1261 424L1268 435L1061 470Z", PAPER)
    p.save("Harvest", "Thanksgiving", 682, 90, 63, 10, 2)

    p = Print("#D7884C", "#FFE0A1", "#49261F", 1103)
    p.oval(1160, 197, 122, 122, "#FFDE90")
    p.path("M0 272L330 183L550 236L850 194L1123 266L1440 242V612H0Z", "#B04E2D")
    p.birds(883, 212, p.ink)
    for x in range(-22, 1453, 51):
        p.oak(x, 354, p.rng.randint(90, 135), p.ink, p.rng.choice(["#A13F22", "#673421", "#BB5B2C"]))
    p.path("M0 285Q351 341 766 320T1440 283V612H0Z", "#9F984D")
    p.path("M0 335Q404 415 811 343T1440 370V612H0Z", "#6D7E43")
    p.oval(880, 408, 402, 63, "#D6C768")
    p.flag(1018, 409, 191, "#FBD06C")
    p.oval(670, 432, 93, 16, PAPER)
    merion_east(p)
    p.path("M0 304Q279 325 630 612H0Z M435 612Q1054 501 1440 395V612Z", "#984627")
    for x,y in [(46,388),(174,431),(303,478),(443,539)]:
        p.rect(x,y-71,16,138,p.ink)
        p.path(f"M{x} {y-59}l156 48v13l-156 -46Z M{x} {y-16}l156 50v16l-156 -52Z", p.ink)
    grasses(p, 0, 609, 1440, 80, p.ink, 233)
    p.save("Harvest", "Thanksgiving", 739, 80, 62, 9, 3)

    # A high ridge and a cart silhouetted against the valley.
    p = Print("#FBDCA0", "#EC9E56", "#49261F", 1104)
    p.oval(383, 220, 92, 92, "#FFF5C1")
    for y, color in [(143,"#ECAC66"), (214,"#D28342"), (279,"#9D4224")]:
        p.path(f"M0 {y}q311 119 637 46t803 14V612H0Z", color)
    p.path("M0 274Q295 453 671 356T1440 277V612H0Z", "#767D3F")
    p.path("M122 612Q518 464 698 454T774 364Q968 433 737 485T630 612Z", "#C9B55B")
    p.oval(683, 368, 198, 27, "#E7D173")
    p.flag(713, 366, 120, "#AC3521")
    for x,h in [(57,377),(151,265),(297,178),(371,121),(1311,312)]:
        p.oak(x, 505, h, p.ink, "#A13622")
        p.rect(x-6, 499, 12, 60, p.ink)
    p.path("M0 421L342 504L594 612H0Z M492 612Q910 420 1440 447V612Z", p.ink)
    cart(p, 1095, 496, .98, "#D3813A", "#FFE399", "#FDD87A")
    for i in range(8):
        p.motif(LEAF, p.rng.randrange(91,414), p.rng.randrange(472,603), p.rng.uniform(.27,.63),
                p.rng.randint(-80,80), "#D76932")
    p.save("Harvest", "Thanksgiving", 755, 78, 58, 11, 4)


def christmas_series():
    p = Print("#9FBEB9", "#FFF7D2", "#113E32", 1202)
    p.oval(243, 186, 97, 97, "#FFF0BB")
    p.path("M0 328L189 206L375 281L496 238L710 287L943 180L1159 265L1440 180V460H0Z", "#769992")
    p.firs(0, 1480, 378, 69, 143, "#387265")
    p.path("M0 301Q295 361 609 327T1440 326V612H0Z", "#FFF8DC")
    p.oval(495, 374, 305, 37, "#A6BC94")
    p.flag(455, 368, 180, "#C73735")
    p.path("M0 460Q669 546 990 396L1440 389V612H0Z", "#598C8C")
    p.ripples(130, 503, 1257, 105, "#9FC2B9", 70)
    p.path("M0 352Q182 439 864 488L464 612H0Z M1440 397L1228 521L1440 546Z", "#C3DACC")
    p.path("M786 433L814 227L904 164L1289 229L1275 414L997 440Z", "#AF3729")
    p.path("M904 161L1289 229L1326 303L998 265L907 188L790 273L753 268Z", PAPER)
    p.path("M783 270L904 192L999 266L995 440L775 445Z", "#D45436")
    p.path("M812 448V296L903 240L965 296V448Z", p.ink)
    p.path("M857 399V334L905 297L942 335V396Z", "#A8C9B6")
    p.path("M857 394L911 356L926 386L942 368V401Z", PAPER)
    p.path("M854 388L942 386L1116 612H470Z", "#F3E9CC")
    p.path("M784 442L1003 433V477L960 460V453H785Z M1231 417L1274 412V473H1231Z",p.ink)
    p.path("M945 437L1275 411V429L984 461Z", "#532B23")
    p.stroke("M999 438L1026 405L1071 431L1102 398L1144 422L1179 393L1213 414L1246 388", "#EEAE6A", 6)
    p.path("M796 429L966 414L1036 507L697 479Z", "#F3E9CC")
    for x in range(1014, 1260, 51):
        p.rect(x, 303, 29, 55, "#FABB58")
    for x in [77, 119, 1354]:
        p.pine(x, 515, 378 if x!=119 else 243, p.ink, True)
    for r, c in [(34,p.ink),(21,"#CB4837")]:
        p.oval(897, 222, r, r, c)
    p.motif("M0 0L-21 -11V11L0 2L18 11V-11Z",897,247,1,0,"#EBCB49")
    p.save("Christmas", "Christmas", 720, 83, 66, 14, 2)

    # A golf ball bauble hanging from a pine above a snow-dusted town.
    p = Print("#143B34", "#589278", "#113E32", 1203)
    moonlight(p, 35, 149, 1373, 287, "#FFEAAA", 131)
    p.path("M0 381Q271 252 695 329T1440 309V612H0Z", "#2B5E51")
    p.firs(0, 1440, 434, 66, 136, p.ink)
    for x,s in [(572,.7),(729,.96),(876,.6),(1060,.83)]:
        cottage(p,x,423,s,"#A5322D",p.ink,"#FED460",True)
    p.path("M0 433Q477 357 908 429T1440 371V612H0Z", "#C3D1BB")
    p.path("M0 377Q266 532 718 462T1440 483V612H0Z", "#FFF7DD")
    p.oval(877, 480, 273, 30, "#8AAF93")
    p.flag(935, 478, 155, "#E84E30")
    p.path("M0 0H305L549 66L421 82L548 149L292 95L367 147L60 85L0 198Z",p.ink)
    for x,y,r in [(298,317,136),(88,198,45),(491,200,47)]:
        p.rect(x-2, 37, 4, y-r, "#F7D385")
        p.rect(x-r*.21,y-r-12,r*.42,26,"#EDB859")
        if r>60:
            golf_ball(p,x,y,r,"#98B7A4")
            p.motif("M0 0L-44 -29Q-81 -9 -50 22L-9 10L-33 53L-13 48L2 17L24 52L39 44L11 8L52 21Q76 0 52 -28Z",x,y-r-25,1,0,"#D03B2F")
        else:
            p.oval(x,y,r,r,"#D44336")
            p.oval(x-r*.33,y-r*.38,6,11,PAPER)
    p.pine(1370,572,493,p.ink,True)
    p.pine(1230,572,233,p.ink,True)
    p.save("Christmas", "Christmas", 896, 87, 65, 12, 3)

    # A fireside view of the last pin through a mullioned window.
    p = Print("#182F47", "#726088", "#113E32", 1204)
    p.oval(1114, 215, 102, 102, "#FFE494")
    moonlight(p, 52, 149, 1340, 226, PAPER, 103)
    p.path("M0 289L280 187L486 307L735 195L996 268L1429 163V420H0Z", "#435873")
    p.firs(0, 1459, 389, 76, 145, "#143C3D", 32)
    p.path("M0 348Q322 299 676 368T1440 302V612H0Z", "#93B7BB")
    p.path("M0 455Q518 317 920 406T1440 362V612H0Z", "#FAF4D8")
    p.oval(667, 431, 328, 51, "#73A48F")
    p.flag(714, 429, 224, "#E44336")
    for x in (460,892,1108):
        p.rect(x-4,314,9,77,p.ink)
        p.rect(x-14,286,28,32,"#FFC362")
        p.path(f"M{x-24} 290l24 -23l24 23Z",p.ink)
    p.rect(0, 515, 1440, 97, "#572E22")
    p.rect(0, 513, 1440, 14, "#AD6940")
    for x,w in [(0,74),(275,26),(1167,26),(1364,76)]:
        p.rect(x,0,w,520,p.ink)
        p.rect(x+w,0,6,520,"#C68D4A")
    p.stroke("M36 75Q142 192 298 78 M1176 86Q1271 203 1440 77","#174935",37)
    for base in [33,1173]:
        for i in range(6):
            p.oval(base+40*i,90+10*i*(5-i),8,8,"#FFD666" if i%2 else "#D4452D")
    p.rect(341,393,116,146,"#C4442E")
    p.oval(399,393,58,10,PAPER)
    p.oval(399,393,49,7,"#583524")
    p.stroke("M455 412C541 387 535 489 450 485","#C4442E",19)
    p.stroke("M386 371Q358 360 378 322T384 270",PAPER,5)
    golf_ball(p,974,493,44,"#CCB78C")
    p.save("Christmas", "Christmas", 734, 87, 67, 14, 4)


@inked(3, 0)
def conifer(p, x, y, h, color):
    p.rect(x-h*.02, y-h*.3, h*.04, h*.3, color)
    for dy, w, r in ((.32, .16, .13), (.48, .145, .14), (.64, .115, .14), (.8, .08, .13), (.91, .05, .09)):
        p.oval(x+h*p.rng.uniform(-.02, .02), y-h*dy, h*w, h*r, color)


def augusta():
    p = Print("#BFDCC4", "#E4EBC2", "#073E2D", 4101)
    p.oval(970, 170, 116, 116, "#FFF1BD")
    for x in range(330, 1240, 34):
        conifer(p, x, 330, p.rng.randint(96, 158), "#7DA57E")
    for x in range(20, 1440, 47):
        if not 640 < x < 700:
            conifer(p, x, 334, p.rng.randint(88, 146), "#386D50")
    p.path("M0 303Q90 305 210 325Q330 350 480 335Q700 290 790 290Q930 288 1190 330Q1330 345 1440 320V612H0Z", "#66A03F")
    for x, y, h in ((40, 330, 350), (118, 338, 330), (172, 342, 258), (290, 346, 420),
                    (1230, 340, 318), (1300, 340, 380), (1392, 338, 400)):
        conifer(p, x, y, h, "#1D5B41")
    p.oval(900, 336, 230, 22, "#C3D769")
    p.oval(1086, 322, 46, 8, PAPER)
    p.flag(910, 334, 96, "#FCCD31")
    p.path("M0 362Q120 372 215 377L647 374Q780 366 960 368Q1180 380 1310 405L1440 380V612H0Z", "#4E9A8B")
    p.path("M0 362Q120 370 222 378V466Q110 450 0 380Z", p.ink)
    p.ripples(700, 400, 480, 122, "#B0DBBA", 46)
    # Hogan-style stone bridge with three open arches.
    p.path("M217 383L647 345V448H217Z", "#D9C594")
    for x in (288, 428, 568):
        p.path(f"M{x-54} 448a54 54 0 0 1 108 0Z", p.ink)
        p.path(f"M{x-43} 448a43 43 0 0 1 86 0Z", "#4E9A8B")
    p.path("M203 376L657 334L659 347L205 389Z", PAPER)
    p.ripples(262, 455, 380, 20, "#F6EDBD", 34)
    p.path("M925 548L1235 455L1180 540Z", p.ink)
    p.path("M0 372Q60 380 130 430Q200 470 330 480Q420 505 520 525Q660 545 760 543Q960 545 1140 480Q1270 420 1330 390Q1380 375 1440 377V612H0Z", "#1F6B43")
    azaleas(p, 0, 420, 62)
    azaleas(p, 1030, 1440, 60)
    p.save("Masters", "Augusta", 583, 100, 62, 12)


def frisco():
    p = Print("#F1B76B", "#FFE0A0", "#081F3A", 5101)
    p.oval(1030, 195, 124, 124, "#FFF0C4")
    p.birds(738, 141, p.ink)
    p.path("M0 242Q130 205 250 206Q350 208 450 250Q620 290 850 272Q1000 255 1180 262L1440 290V400H0Z", "#CB7440")
    for x in range(8, 1440, 54):
        p.oak(x, 326, p.rng.randint(62, 98), p.ink, p.rng.choice(["#5F6B3C", "#74793F"]))
    p.path("M0 312Q110 270 250 270Q360 272 460 310Q600 350 760 330Q930 300 1060 300Q1220 302 1440 362V612H0Z", "#94A24A")
    p.path("M0 360Q180 330 340 318Q520 330 720 365Q1000 370 1440 350V612H0Z", "#B3BE58")
    p.oval(600, 361, 226, 20, "#E0DC78")
    for x, y, w in ((283, 344, 50), (330, 353, 54), (183, 389, 48), (876, 366, 52)):
        p.oval(x, y-4, w+3, 12, "#8A5229")
        p.oval(x, y, w, 9, PAPER)
    p.flag(626, 361, 114, "#C83623")
    p.path("M0 385Q190 450 480 475Q760 465 1000 425L1440 380V612H0Z", "#E2A23F")
    p.path("M0 420Q200 490 420 480Q700 450 1080 428L1440 400V612H0Z", "#8A5229")
    p.path("M805 420Q950 402 1300 406L1240 440L960 510L850 612H440L1085 444L1075 423Z", "#4D8D93")
    p.ripples(700, 530, 170, 62, "#FFF2C4", 34)

    # The shade tree on the right, trunks first.
    @inked(5, 0)
    def shade_tree(p):
        for x, w in ((1148, 14), (1266, 18), (1326, 18)):
            p.rect(x, 246, w, 100, p.ink)
        for x, y, w, h in ((1100, 222, 55, 40), (1190, 180, 68, 44), (1290, 162, 110, 50), (1400, 178, 90, 58),
                           (1200, 245, 95, 47), (1310, 222, 150, 60), (1430, 245, 80, 45)):
            p.oval(x, y, w, h, "#59602F")
    shade_tree(p)
    for x, y in ((1118, 214), (1206, 170), (1300, 152), (1376, 196), (1222, 254), (1310, 232)):
        p.stroke(f"M{x} {y}q12 17 32 3", p.ink, 5)
    for left, right in ((-20, 520), (1110, 1470)):
        for _ in range(120):
            x, y = p.rng.randint(left, right), p.rng.randint(470, 640)
            h = p.rng.randint(52, 106)
            p.stroke(f"M{x} {y}q{-h*.08:.1f} {-h*.6:.1f} {-h*.42:.1f} {-h}", p.rng.choice(["#F6C95F", p.ink, "#C98A35"]), 4)
    p.save("Pga", "Frisco", 276, 121, 60, 12)


def pebble_beach():
    p = Print("#86C6D3", "#FFE8B5", "#0B274A", 6101)
    p.oval(340, 184, 106, 106, "#FFE394")
    p.birds(482, 194, p.ink)
    p.path("M0 216Q180 215 320 262Q450 280 520 230Q620 178 690 180Q790 185 900 250Q1010 200 1100 202Q1230 215 1440 240V330H0Z", "#7FAFA8")
    p.path("M0 290Q190 255 360 286L600 318H0Z M800 300Q940 205 1040 200Q1180 210 1350 270V320H800Z", "#42808D")
    p.rect(0, 306, 1440, 306, "#1C7390")
    p.ripples(24, 322, 560, 270, "#8FD0CC", 120)
    p.ripples(560, 470, 380, 92, "#8FD0CC", 36)
    # Cliff shadow, warm rock face, then the seventh green on the point.
    p.path("M484 352L534 440L741 428L792 474L930 478L985 530Q930 555 830 574Q600 590 60 612H1440V330Z", p.ink)
    p.path("M487 354L538 410L592 420L632 392L718 428L798 372L838 440L970 454L1088 372L760 336Z", "#CC7440")
    p.path("M476 352Q660 300 800 286L1180 287L1440 262V368L1300 395L1180 380L1080 375L760 346L600 362Z", "#7DB04A")
    p.oval(818, 318, 155, 20, "#D3DB76")
    p.oval(656, 344, 48, 10, PAPER)
    p.oval(996, 326, 56, 11, PAPER)
    p.flag(774, 319, 113, "#D43A2B")
    for x, y in ((198, 503), (432, 456), (344, 565), (678, 534)):
        p.oval(x, y, 98, 9, "#BDE3DA")
        p.motif("M-66 0L-38 -20L0 -31L45 -15L58 0Z", x, y, 1, 0, "#33587A")

    @inked(5, 0)
    def cypress(p):
        p.path("M1218 150L1254 150Q1262 280 1318 392L1280 397Q1234 270 1218 150Z", "#7B4B3A")
        for branch in ("M1246 290L1050 205", "M1236 262L1168 204L1160 170", "M1262 300L1384 226", "M1372 120V176"):
            p.stroke(branch, "#7B4B3A", 12)
        for x, y, w, h in ((980, 170, 90, 32), (1075, 135, 98, 44), (1180, 150, 112, 35),
                           (1310, 90, 106, 30), (1404, 98, 74, 34), (1394, 180, 88, 30), (1408, 212, 86, 28)):
            p.oval(x, y, w, h, "#1F6660")
    cypress(p)
    for x, y in ((956, 166), (1050, 124), (1150, 146), (1290, 82), (1370, 96), (1370, 190)):
        p.stroke(f"M{x} {y}q12 17 32 3", p.ink, 5)
    for x, y, s in ((1130, 508, 78), (1296, 494, 92), (1190, 588, 104), (1396, 590, 112)):
        p.gorse(x, y, s, "#3E8A4C")
    p.save("Us", "Pebble Beach", 573, 84, 62, 10)


def old_course():
    p = Print("#8FBCD2", "#FFE6B0", "#032D46", 7101)
    p.oval(520, 196, 102, 102, "#FFE394")
    p.birds(704, 150, p.ink)
    for x in range(-14, 830, 74):
        y = 282+p.rng.randint(-22, 4)
        p.rect(x, y, 72, 330-y, "#8FA3A6")
        p.path(f"M{x-5} {y}l20 -25h50l17 25Z", p.rng.choice(["#3E6079", "#A9563E", "#4C7288"]))
        p.rect(x+16, y+13, 10, 13, "#FFD98C")
        p.rect(x+44, y+13, 10, 13, "#FFD98C")
    p.flag(1014, 172, 91, "#D9482F")
    st_andrews(p)
    p.path("M0 308Q400 325 800 314L1440 306V612H0Z", "#8DAA4A")
    p.path("M0 330Q240 345 400 380Q700 400 1010 340Q1220 320 1440 335V402Q900 420 440 405Q200 400 0 370Z", "#C8D768")
    p.path("M0 372Q200 405 440 406Q900 420 1440 402V612H0Z", "#5F8A3C")
    p.flag(280, 361, 114, "#F6C02F")
    p.path("M0 612V590L350 520L560 470H930L1010 440L1000 500L720 560L540 612Z", "#4798A8")
    p.ripples(300, 536, 250, 62, "#FFF8D8", 40)
    # Swilcan Bridge.
    bridge(p, 740, 462, .88, "#C9AE82", p.ink, "#F2DDB0")
    p.path("M0 425L390 435Q470 440 532 506L200 585L0 612Z", "#2C6A4D")
    p.path("M540 612Q620 575 740 550Q880 528 950 460Q1030 410 1100 418Q1300 425 1440 418V612Z", "#2C6A4D")
    p.save("Links", "St Andrews", 293, 98, 62, 10)


if __name__ == "__main__":
    for scene in (frost, heart, clover, summer, club, spooky, harvest, christmas,
                  augusta, frisco, pebble_beach, old_course,
                  frost_series, heart_series, clover_series, summer_series,
                  club_series, spooky_series, harvest_series, christmas_series):
        scene()
    major_clubhouses(Print)
    Print.publish(FlagAtlas(CATALOG))
