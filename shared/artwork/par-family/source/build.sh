# Rebuilds every Par 4 and Par 5 SVG. Usage: bash build.sh [season numbers]; OUT defaults to the par-family folder.
cd "$(dirname "$0")"; OUT=${OUT:-..}
. ./parts.sh; . ./outfits.sh
head_(){ echo "<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" viewBox=\"$2\" width=\"$3\" height=\"$4\"><title>$1</title>"; }
core(){ echo "<defs><path id=\"num\" fill-rule=\"evenodd\" d=\"$1\"/></defs><g fill=\"$PAPER\" stroke=\"$INK\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-width=\"17\">"; }
par4(){ # full|bust
 core "$FOUR"; if [ $1 = full ]; then
 leg 588 870 1225 -1; leg 726 870 1225 1; shoe 588 1225 -1; shoe 726 1225 1
 arm "M846 700 Q900 794 984 722" "M919 736 L922 770"; fi
 extrude x 56 88; echo "<path d=\"M540 354 L401 533 L545 526 L554 345Z\" fill=\"$INK\"/><use xlink:href=\"#num\"/>"
 [ $1 = full ] && arm "M500 784 Q390 826 306 756" "M400 782 L394 816"
 [ -n "$OUTFIT4" ] && garment "$G4" "$N4" "$($OUTFIT4 4)"
 if [ $1 = full ]; then 
 echo "<g id=\"iron\" transform=\"translate(0 60) rotate(6 196 1160)\"><path d=\"M186 720 H206 L204 1062 H188Z\" stroke-width=\"13\"/><path d=\"M176 600 Q196 584 216 600 L210 830 Q196 838 182 830Z\" fill=\"$ACC\" stroke-width=\"13\"/><path d=\"M178 622 L212 640 M179 650 L211 668 M182 774 L208 790 M183 798 L207 814\" stroke-width=\"8\"/><path d=\"M184 1040 H208 L216 1074 L292 1098 Q314 1108 308 1138 Q302 1166 276 1164 L186 1150 Q170 1144 174 1122Z\" stroke-width=\"13\"/><path d=\"M212 1094 L284 1116 M206 1112 L284 1134\" stroke-width=\"7\"/></g>"
 fist 230 752 6 1
 echo "<g id=\"scorecard\" transform=\"translate(1066 604) rotate(9)\"><path d=\"M-52 -92 L56 -92 V44 H-52Z\" stroke-width=\"13\"/><path d=\"M-52 -92 H56 V-62 H-52Z\" fill=\"$ACC\" stroke-width=\"10\"/><path d=\"M-34 -38 H38 M-34 -16 H38 M2 -58 V10\" stroke-width=\"6\"/></g>"
 fist 1062 700 -8 -1; fi
 hash_ 672 418; hat ${HAT4} 606 212 1 1 0
 [ $HAT4 = flat ] && [ -z "$NOSCRIPT" ] && echo "<path transform=\"translate(566 98) rotate(2) scale(1.0)\" d=\"$SCRIPT\" fill=\"$HATACC\" stroke=\"none\" fill-rule=\"evenodd\"/>"
 eyes 566 264 1; echo "</g>"; }
par5(){ [ -n "$H5" ] && eval "$H5"; core "$FIVE"; if [ $1 = full ]; then
 leg 478 870 1225 -1; leg 640 870 1225 1; shoe 478 1225 -1; shoe 640 1225 1
 arm "M836 700 Q904 742 970 640" "M896 692 L916 720"; arm "M300 800 Q190 780 186 868" "M180 823 L210 838"; fi
 extrude x 56 88; echo "<path d=\"M336 588 L358 654 Q500 700 630 640 V560Z\" fill=\"$INK\"/><use xlink:href=\"#num\"/>"
 [ -n "$OUTFIT5" ] && garment "$G5" "$N5" "$($OUTFIT5 5)"
 if [ $1 = full ]; then openhand 188 886 8 1
 echo "<g id=\"driver\"><g transform=\"translate(20 -135) rotate(-16.5 1030 745)\" stroke-width=\"13\"><path d=\"M1020 860 H1040 L1038 1276 H1022Z\"/><path d=\"M1010 652 Q1030 638 1050 652 L1046 888 Q1030 898 1014 888Z\" fill=\"$ACC\"/><path d=\"M1012 676 L1047 692 M1015 826 L1045 842 M1015 852 L1045 868\" stroke-width=\"8\"/></g><g transform=\"translate(70 0)\"><path d=\"M1112 1092 L1142 1084 L1156 1122 C1206 1124 1246 1150 1246 1186 C1246 1216 1222 1226 1186 1226 L1096 1226 C1064 1226 1052 1204 1060 1174 C1068 1146 1090 1132 1120 1126Z\" fill=\"$INK\" stroke-width=\"13\"/><path d=\"M1080 1168 C1110 1148 1150 1150 1172 1166 C1180 1186 1172 1204 1160 1212 H1096 C1078 1208 1072 1188 1080 1168Z\" fill=\"$ACC\" stroke=\"none\"/><path d=\"M1092 1174 H1158 M1092 1192 H1156\" stroke-width=\"7\"/><path d=\"M1186 1144 Q1218 1152 1226 1176\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"8\"/></g></g>"
 fist 1050 610 -16.5 -1; fi
 hash_ 366 414; hat ${HAT5} 524 226 1.36 -1 0
 [ $HAT5 = snap ] && [ -z "$NOSCRIPT" ] && echo "<path transform=\"translate(508 64) rotate(3) scale(1.25)\" d=\"$SCRIPT\" fill=\"$HATACC\" stroke=\"none\" fill-rule=\"evenodd\"/>"
 eyes 560 262 -1; echo "</g>"; }
fig(){ head_ "Par $1 / $NAME" "0 0 1120 1200" 1120 1200; local k=.90 dx=46; [ $1 = 5 ] && k=.885 dx=-60; echo "<g transform=\"translate($dx $(awk "BEGIN{print 1190-1234*$k}")) scale($k)\">"; par$1 full; echo "</g></svg>"; }
bust(){ local v="84 -30 900 900"; [ $1 = 5 ] && v="80 -66 940 940"; head_ "Par $1 portrait / $NAME" "$v" 1024 1024; echo "<rect x=\"0\" y=\"-100\" width=\"1200\" height=\"1200\" fill=\"$BG\"/>"; par$1 bust; echo "</g></svg>" | sed 's/<\/g>//'; }
one(){ clearv; H5=; season_$1; mkdir -p $OUT/$DIR; for p in 4 5; do fig $p > $OUT/$DIR/par$p-figure.svg; bust $p > $OUT/$DIR/par$p-portrait.svg; done; }
for s in ${@:-$SEASONS}; do one $s & done; wait
