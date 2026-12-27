# Draws the P-shaped Par and Quadruple Bogey, classic plus twelve monthly outfits. Usage: bash build.sh [season numbers]
# Gloves, shoes, eyes, hats, garments and palettes come from ../../par-family/source and ../../score-family/source.
cd "$(dirname "$0")"; OUT=${OUT:-..}; ART=${ART:-../..}
for f in par-family/source/parts.sh par-family/source/outfits.sh score-family/source/wardrobe.sh score-family/source/build.sh; do [ -f $ART/$f ] || { echo "Missing $ART/$f: it lives on the art/score-family branch" >&2; exit 1; }; . /dev/stdin <<<"$(grep -vE '^(cd |\. |for s in )' $ART/$f)"; done

# Lettering, centred on 0,0 at 100 units per em. Outlines from Yellowtail (Apache License 2.0).
WORD_Quad='M-56.8 29.1Q-56.4 29.5 -55.0 30.6Q-53.5 31.8 -52.9 32.3Q-52.3 32.7 -51.0 33.8Q-49.8 34.8 -49.1 35.2Q-48.4 35.7 -47.3 36.5Q-46.2 37.3 -45.5 37.6Q-44.8 38.0 -43.9 38.4Q-42.3 39.2 -40.9 39.2Q-39.6 39.2 -38.6 38.8Q-37.7 38.5 -37.4 38.1Q-37.1 37.7 -36.8 37.3Q-36.6 37.0 -36.3 37.0Q-35.7 37.0 -35.7 37.7Q-35.7 38.3 -36.4 39.5Q-37.1 40.7 -38.4 42.0Q-39.6 43.3 -42.7 44.6Q-45.7 46.0 -47.9 46.0Q-56.1 46.0 -71.1 28.6Q-75.8 30.8 -79.6 30.8Q-83.5 30.8 -86.6 27.3Q-89.7 23.9 -89.7 18.5Q-89.7 13.1 -85.9 5.1Q-78.9 -9.9 -67.0 -20.9Q-46.4 -39.8 -29.2 -39.8Q-21.3 -39.8 -17.4 -36.0Q-13.4 -32.2 -13.4 -26.7Q-13.4 -21.3 -15.7 -15.1Q-18.0 -8.9 -22.2 -2.3Q-26.4 4.3 -31.7 10.4Q-37.1 16.5 -43.7 21.5Q-50.3 26.5 -56.8 29.1ZM-22.2 -27.6Q-22.2 -31.9 -26.9 -31.9Q-35.5 -31.9 -44.5 -27.1Q-53.5 -22.3 -61.6 -14.4Q-69.6 -6.5 -74.9 3.0Q-80.2 12.4 -80.2 17.9Q-80.2 20.5 -79.0 21.5Q-76.2 21.5 -69.9 18.2Q-63.7 14.9 -58.9 9.5Q-58.4 9.0 -58.2 9.0Q-57.9 9.0 -57.8 9.2Q-57.7 9.3 -57.4 9.9Q-57.0 10.4 -56.7 11.0Q-56.0 12.5 -56.0 14.3Q-56.0 16.1 -57.3 18.2Q-58.6 20.2 -62.7 23.5Q-57.4 21.6 -48.1 12.4Q-38.8 3.1 -33.0 -5.1Q-27.2 -13.3 -24.7 -19.3Q-22.2 -25.3 -22.2 -27.6ZM17.7 14.7Q18.6 14.7 18.8 16.1Q19.0 17.5 19.0 19.0Q19.0 20.5 18.7 21.1Q17.3 23.8 12.5 27.8Q7.7 31.7 3.4 31.7Q0.8 31.7 -1.5 30.1Q-3.7 28.5 -3.7 24.6Q-3.7 20.6 -1.6 16.8Q-13.7 32.0 -20.6 32.0Q-23.3 32.0 -25.0 30.0Q-26.7 28.1 -26.7 26.0Q-26.7 23.9 -26.1 21.7Q-25.5 19.5 -24.9 17.7Q-24.2 16.0 -22.9 13.4Q-21.6 10.8 -21.0 9.6Q-20.4 8.5 -19.0 6.1Q-17.6 3.7 -15.3 -0.3Q-13.0 -4.3 -11.5 -6.2Q-10.1 -8.1 -8.6 -8.2Q-7.2 -8.2 -6.2 -7.0Q-5.1 -5.8 -5.1 -5.1Q-5.1 -4.4 -8.3 1.5Q-18.0 19.0 -18.0 21.8Q-18.0 22.6 -17.5 22.6Q-15.1 22.6 -5.8 12.4Q3.5 2.3 5.0 -0.6Q6.4 -3.4 7.8 -5.4Q9.2 -7.4 9.9 -7.8Q12.0 -9.2 15.3 -9.3Q15.9 -9.3 16.2 -9.2Q16.5 -9.2 16.8 -8.4Q17.2 -7.6 17.2 -7.2Q16.8 -5.8 13.4 0.1Q9.9 6.0 9.5 6.8Q3.8 18.7 3.8 22.3Q3.8 24.4 5.3 24.4Q8.2 24.0 12.2 19.8Q13.6 18.3 15.1 16.8Q16.5 15.2 16.8 14.9Q17.2 14.7 17.7 14.7ZM53.1 -7.1Q56.8 -7.1 56.8 -4.6Q56.8 -3.2 56.2 -2.6Q55.6 -1.9 53.5 1.7Q51.4 5.2 48.9 10.8Q46.4 16.4 45.7 20.4Q45.5 20.9 45.5 21.7Q45.5 24.4 47.0 24.4Q48.4 24.4 50.4 23.0Q52.4 21.7 54.0 20.1Q55.6 18.5 57.1 16.8Q58.5 15.2 58.8 14.9Q59.1 14.7 59.7 14.7Q60.6 14.7 60.8 16.1Q61.0 17.5 61.0 19.0Q61.0 20.5 60.7 21.1Q59.3 23.9 54.5 27.8Q49.7 31.7 45.8 31.7Q41.8 31.7 40.0 29.3Q38.1 26.9 38.1 24.0Q38.1 21.1 39.1 18.9Q35.1 24.2 29.8 27.9Q24.6 31.5 21.2 31.5Q17.9 31.5 15.8 29.5Q13.1 27.0 13.1 22.6Q13.1 18.2 15.1 13.7Q17.1 9.2 20.3 5.6Q23.5 1.9 27.4 -1.2Q35.5 -7.5 42.3 -7.5Q45.0 -7.5 46.6 -6.6Q48.3 -5.7 48.7 -4.4Q49.9 -6.2 50.7 -6.6Q51.5 -7.1 53.1 -7.1ZM46.6 -1.7Q38.3 -1.7 29.3 7.6Q26.2 10.9 23.5 15.5Q20.8 20.2 20.8 21.9Q20.8 23.6 21.8 23.6Q23.2 23.6 29.4 18.2Q35.7 12.8 37.7 10.3Q40.0 7.4 46.6 -1.7ZM109.3 -23.4Q98.2 -5.4 91.9 7.1Q85.6 19.5 85.6 22.1V22.5Q85.6 24.5 87.1 24.5Q88.5 24.5 90.6 23.1Q92.7 21.7 94.2 20.2Q95.8 18.6 97.4 16.9Q99.0 15.3 99.3 15.0Q99.7 14.7 100.2 14.7Q101.0 14.7 101.3 15.7Q101.5 16.8 101.5 18.6Q101.5 20.5 101.2 21.1Q99.8 23.8 95.0 27.8Q90.2 31.7 85.9 31.7Q78.6 31.7 78.6 25.5Q78.6 21.7 81.5 15.4Q77.5 20.5 73.4 24.1Q65.8 30.8 60.2 30.8Q57.1 30.8 55.6 28.6Q54.1 26.4 54.1 22.3Q54.1 18.1 57.3 12.4Q60.5 6.6 65.4 2.0Q70.2 -2.6 76.0 -5.7Q81.9 -8.8 86.8 -8.8Q88.4 -8.8 90.5 -6.9Q91.9 -9.2 95.7 -15.9Q107.7 -36.1 111.5 -40.5Q113.6 -43.2 117.9 -43.2Q118.8 -43.2 119.4 -42.6Q119.9 -42.0 119.9 -41.4Q119.9 -40.8 119.0 -39.2Q118.0 -37.5 114.6 -32.0Q111.2 -26.5 109.3 -23.4ZM87.5 -2.3Q80.5 -0.8 74.4 4.2Q68.4 9.2 65.3 14.6Q62.3 20.1 62.3 21.7Q62.3 23.3 63.0 23.3Q65.9 23.3 77.5 10.2Q83.3 3.8 87.5 -2.3Z'  # 189 wide
WORD_Par='M-43.8 -22.4Q-45.4 -21.2 -45.4 -19.8Q-45.4 -18.3 -43.2 -18.3Q-42.3 -18.3 -40.8 -18.9H-40.8Q-40.6 -18.9 -40.6 -17.9Q-40.6 -16.9 -40.7 -16.7Q-45.8 -13.1 -49.2 -13.1Q-52.7 -13.1 -54.3 -15.1Q-55.8 -17.0 -55.8 -20.2Q-55.8 -23.3 -52.4 -26.9Q-48.9 -30.4 -43.0 -33.4Q-37.2 -36.4 -28.5 -38.4Q-19.8 -40.3 -9.0 -40.3Q1.8 -40.3 9.1 -36.1Q16.3 -31.9 16.3 -26.5Q16.3 -21.1 12.5 -15.5Q8.8 -9.9 3.1 -5.8Q-2.6 -1.7 -9.5 0.9Q-16.5 3.6 -21.9 3.6Q-27.4 3.6 -30.4 -0.8Q-37.9 10.9 -40.5 15.1Q-43.1 19.4 -45.0 22.3Q-46.8 25.2 -47.8 26.9Q-48.8 28.5 -48.9 28.6Q-49.9 29.7 -51.0 29.7L-53.4 30.1L-54.6 30.0H-55.4Q-58.3 30.0 -58.3 28.2Q-58.3 25.9 -48.7 11.0Q-39.1 -4.0 -30.6 -16.2Q-22.0 -28.4 -20.6 -30.0Q-19.2 -31.5 -18.1 -31.7Q-17.0 -32.0 -14.6 -32.0H-12.1Q-11.5 -32.0 -11.5 -31.0Q-11.5 -30.0 -11.7 -29.6Q-16.0 -23.6 -27.3 -5.9Q-26.9 -5.1 -26.0 -4.9Q-25.1 -4.7 -24.0 -4.7H-22.6Q-18.1 -4.7 -12.9 -6.9Q-7.7 -9.1 -3.7 -12.1Q0.2 -15.1 2.9 -18.4Q5.5 -21.7 5.5 -24.1Q5.5 -26.4 4.1 -28.3Q2.6 -30.1 0.1 -31.2Q-4.9 -33.3 -12.0 -33.3Q-19.1 -33.3 -29.2 -29.6Q-39.2 -25.9 -43.8 -22.4ZM38.5 -7.1Q42.3 -7.1 42.3 -4.6Q42.3 -3.2 41.6 -2.6Q41.0 -1.9 38.9 1.7Q36.8 5.2 34.3 10.8Q31.8 16.4 31.1 20.4Q30.9 20.9 30.9 21.7Q30.9 24.4 32.4 24.4Q33.9 24.4 35.9 23.0Q37.9 21.7 39.4 20.1Q41.0 18.5 42.5 16.8Q44.0 15.2 44.3 14.9Q44.6 14.7 45.1 14.7Q46.1 14.7 46.3 16.1Q46.5 17.5 46.5 19.0Q46.5 20.5 46.2 21.1Q44.8 23.9 39.9 27.8Q35.1 31.7 31.2 31.7Q27.3 31.7 25.4 29.3Q23.6 26.9 23.6 24.0Q23.6 21.1 24.5 18.9Q20.5 24.2 15.2 27.9Q10.0 31.5 6.7 31.5Q3.3 31.5 1.2 29.5Q-1.4 27.0 -1.4 22.6Q-1.4 18.2 0.5 13.7Q2.5 9.2 5.7 5.6Q9.0 1.9 12.8 -1.2Q20.9 -7.5 27.8 -7.5Q30.4 -7.5 32.1 -6.6Q33.7 -5.7 34.2 -4.4Q35.3 -6.2 36.1 -6.6Q36.9 -7.1 38.5 -7.1ZM32.1 -1.7Q23.7 -1.7 14.8 7.6Q11.6 10.9 8.9 15.5Q6.3 20.2 6.3 21.9Q6.3 23.6 7.3 23.6Q8.6 23.6 14.9 18.2Q21.1 12.8 23.2 10.3Q25.4 7.4 32.1 -1.7ZM58.0 3.4Q69.5 -9.7 77.6 -9.7Q79.6 -9.7 80.9 -8.5Q82.2 -7.3 82.2 -5.4Q82.2 -3.5 79.5 1.0Q76.8 5.4 74.5 8.5Q73.3 10.1 71.7 10.1Q70.2 10.1 69.3 9.0Q68.5 7.8 68.5 6.3Q68.5 2.9 72.1 -1.3L72.0 -1.4Q70.4 -1.2 64.0 5.0Q57.6 11.2 53.2 16.1Q48.7 21.0 43.5 28.0Q42.0 30.1 40.9 30.1Q39.9 30.1 38.1 29.4Q36.4 28.8 36.0 28.5Q35.7 28.2 35.7 27.5Q35.7 26.8 36.1 25.9Q36.5 25.0 37.5 23.4Q38.5 21.7 40.7 18.0Q42.8 14.3 47.3 6.8Q51.8 -0.8 52.7 -2.3Q54.5 -5.5 55.7 -7.0Q57.9 -9.8 63.1 -9.8Q64.3 -9.8 64.3 -8.3Q64.3 -6.0 60.0 0.3Z'  # 148 wide

four(){ # x y rot sx : raised hand, four fingers
 local up="M-34 -86 L-54 -168 M-11 -90 L-18 -186 M13 -90 L20 -184 M35 -86 L56 -162"
 echo "<g transform=\"translate($1 $2) rotate($3) scale($4 1) scale(1.18)\"><path d=\"$up\" fill=\"none\" stroke-width=\"46\"/><path d=\"M-42 -2 C-60 -40 -62 -84 -50 -106 H50 C62 -84 62 -40 42 -2Z\" stroke-width=\"13\"/><path d=\"$up\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"22\"/><path d=\"M-34 -108 L-32 -78 M-11 -108 V-78 M13 -108 V-78 M35 -108 L32 -78\" stroke=\"$PAPER\" stroke-width=\"22\" stroke-linecap=\"butt\"/><path d=\"M42 -34 Q14 -58 -18 -44\" fill=\"none\" stroke-width=\"46\"/><path d=\"M42 -34 Q14 -58 -18 -44\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"22\"/><path d=\"M-42 26 C-56 16 -54 -10 -36 -12 C-12 -4 14 -6 34 -14 C54 -14 54 12 40 22 C14 14 -14 16 -42 26Z\" stroke-width=\"13\"/></g>"; }
grip(){ echo "<path d=\"M-17 $1 Q0 $(($1-14)) 17 $1 L12 $2 Q0 $(($2+8)) -12 $2Z\" fill=\"$INK\" stroke-width=\"12\"/><path d=\"M-8 $(($1+22)) L10 $(($1+30)) M-8 $(($1+46)) L9 $(($1+54))\" stroke=\"$PAPER\" stroke-width=\"7\"/>"; }
shaft(){ echo "<path d=\"$1\" fill=\"none\" stroke-width=\"32\"/><path d=\"$1\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"9\"/>"; }

# ---- Par ----
P1='M352 156 C470 146 560 146 640 156 C772 172 848 262 844 392 C840 528 744 616 610 620 C580 621 556 622 536 622 C524 622 518 630 519 644 C522 710 526 770 534 818 C538 846 526 856 500 858 C440 864 390 864 338 858 C314 855 304 844 304 818 C312 620 312 400 304 204 C303 172 318 158 352 156Z M534 356 C520 356 514 364 514 380 C516 410 516 430 514 452 C514 466 522 474 536 474 C566 476 590 474 610 470 C646 462 660 440 658 412 C654 380 630 360 600 357 C576 355 556 355 534 356Z'
SHIRT='M298 716 C340 752 390 766 440 766 C480 766 512 756 538 736 C600 752 648 794 650 852 C650 930 572 974 450 974 C328 974 252 930 252 852 C252 796 270 750 298 716Z'
tunic(){ # the month's garment, fitted to the stem of the P
 [ -z "$RAIL" ] && return; echo "<g id=\"outfit\"><clipPath id=\"cloth\"><path d=\"$SHIRT\"/></clipPath><g clip-path=\"url(#cloth)\"><g transform=\"translate(446 766) scale(.76 .74)\">$(fill "$MAIN")$(${RAIL}_$MONTH)</g></g><path d=\"$SHIRT\" fill=\"none\"/></g>"; }
lid(){ # the month's hat, brim to the right
 case $CAP in
 snap) hat snap 552 176 1.5 -1 -3;; flat) hat flat 574 184 1.24 -1 -2;; beanie) hat beanie 566 192 1.5 -1 -2;;
 rain) hat rain 566 190 1.42 -1 0;; straw) hat straw 566 190 1.3 -1 0;; santa) hat santa 566 190 1.5 -1 0;;
 witch) echo "<g transform=\"translate(1130 0) scale(-1 1)\">"; NEW=witch swap 566 198 1.32 0; echo "</g>";; esac
 [ -n "$SCRIPTC" ] && case $CAP in snap) word Par ${WX:-566} 76 -5 1.5 1.35 "$SCRIPTC";; flat) word Par 640 96 4 1.2 1.1 "$SCRIPTC";; esac; }
par(){ local shape=$P1; if [ "$CAP" = witch ]; then # tuck the top corner under the brim
 shape=${shape/M352 156 C470 146 560 146 640 156/M420 236 C470 190 560 160 640 156}; shape=${shape/304 204 C303 172 318 158 352 156Z/306 262 C330 250 380 244 420 236Z}; fi
 core "$shape" "$PAPER"
 if [ $1 = full ]; then leg 372 850 1225 -1; leg 512 850 1225 1; shoe 372 1225 -1; shoe 512 1225 1
 arm "M760 560 Q776 780 896 846"; if [ -n "$RAIL" ]; then arm "M330 790 Q214 800 180 650"; else arm "M330 660 Q230 720 176 640"; fi; fi; body ""; tunic
 if [ $1 = full ]; then
 echo "<g transform=\"translate(1142 0) scale(-1 1)\"><g id=\"wedge\" transform=\"translate(-60 60) rotate(9 196 1160)\"><path d=\"M186 760 H206 L204 1062 H188Z\" stroke-width=\"13\"/><path d=\"M176 660 Q196 644 216 660 L210 890 Q196 898 182 890Z\" fill=\"$ACC\" stroke-width=\"13\"/><path d=\"M178 682 L212 700 M182 834 L208 850 M183 858 L207 874\" stroke-width=\"8\"/><path d=\"M184 1034 H208 L218 1064 L282 1068 Q318 1078 312 1122 Q306 1164 266 1166 L186 1156 Q168 1150 172 1122Z\" stroke-width=\"13\"/><path d=\"M214 1088 L290 1096 M208 1108 L292 1118 M206 1128 L282 1138\" stroke-width=\"7\"/></g></g>"
 fist 976 848 -9 -1; count 168 624 -10 -1 2; fi
 echo "<path d=\"M534 356 C520 356 514 364 514 380 C516 410 516 430 514 452 C514 466 522 474 536 474 C566 476 590 474 610 470 C646 462 660 440 658 412 C654 380 630 360 600 357 C576 355 556 355 534 356Z\" fill=\"$INK\"/>"; eyes 580 $EY 1
 lid; echo "</g>"; }
wear_par(){ # season
 MONTH=$1 LIFT=0 SHADES= HATDECO= ALT2= H5= WX= NEW= EY=278; clearv; season_$1; CAP=snap; SCRIPTC=$HATACC; RAIL=a
 case $1 in
 00) RAIL=; HATACC=$PAPER SCRIPTC=$PAPER;;
 01) CAP=beanie LIFT=84;;
 02) RAIL=b HATDECO="$(at x "56,-70,.66,10" "$(heart "$ACC" 9)")" WX=606;;
 03) CAP=flat SCRIPTC= HATDECO="$(at x "60,-66,1.3,8" "$(shamrock "$ACC")")";;
 04) RAIL=b;;
 05) CAP=flat;;
 06) RAIL=b HATACC=$MAIN SCRIPTC=$MAIN;;
 07) CAP=rain;;
 08) CAP=straw HAT=#ffebaa BRIM=#c98f2e EY=296;;
 09) RAIL=b CAP=flat SCRIPTC= SLEEVE=$ALT HATDECO="$(at x "60,-66,1.1,-6" "$(crest "$ACC")")";;
 10) CAP=witch LIFT=74 EY=290;;
 11) WX=590 SCRIPTC= HATDECO="$(plaid "$ALT" "$ACC" 18)$(at x "0,-74,1.15,0" "$(leaf "$CREAM")")";;
 12) RAIL=b CAP=santa LIFT=60 SLEEVE=$ALT;;
 esac; }

# ---- Quadruple Bogey ----
OST='M566 470 C720 430 860 520 862 670 C862 800 760 880 580 880 C400 880 290 800 296 680 C300 590 380 570 420 520 C446 484 446 420 444 330 C444 250 620 250 620 330 C620 400 540 440 566 470Z'
quad(){ core "$OST" "$INK"
 if [ $1 = full ]; then
 echo "<g id=\"tail\">"; feather 810 760 -70 210 90 "$PAPER"; feather 820 700 -96 250 96 "$ACC"; feather 810 640 -122 240 92 "$PAPER"; feather 790 590 -146 200 84 "$ACC"; echo "</g>"
 legs 510 660; arm "M350 700 Q230 740 178 812"; arm "M800 640 Q950 640 990 540"; fi
 if [ -z "$RAIL" ]; then body "<path d=\"M400 240 H680 V470 Q600 560 520 540 Q440 560 400 470Z\"/><path d=\"M400 520 Q450 566 500 536 Q560 590 620 536 Q680 560 700 480\" fill=\"none\"/><path d=\"M390 660 q25 27 50 0 q25 27 50 0 q25 27 50 0 M440 724 q25 27 50 0 q25 27 50 0 M400 786 q25 27 50 0 q25 27 50 0 M650 620 q25 27 50 0 q25 27 50 0 M680 690 q25 27 50 0 q25 27 50 0\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"11\"/>"
 plaster 600 720 14; plaster 370 720 -12; plaster 740 790 20
 else body "<path d=\"M400 240 H680 V500 Q600 560 520 560 Q440 560 380 520Z\"/>"; dress_quad
 if [ $1 = full ]; then plaster 262 736 -16; plaster 930 612 22; else plaster 356 660 -14; plaster 800 640 20; fi; fi
 plaster 534 476 -10
 # paper bag with eye holes, beak poking out
 echo "<g id=\"bag\"><path d=\"M340 60 L372 36 L404 58 L440 34 L476 56 L512 32 L550 54 L588 32 L626 54 L664 34 L700 58 L732 380 Q540 420 320 384Z\" fill=\"$BAG\"/>$BAGDECO<path d=\"M640 48 L664 390 L732 380 L700 58 L664 34Z\" fill=\"$INK\" stroke-width=\"12\"/><path d=\"M366 90 L352 352 M380 366 L420 330$CREASE\" fill=\"none\" stroke-width=\"8\"/></g>"
 if [ -n "$SHADES" ]; then eyes 484 204 -1; else echo "<path d=\"M416 160 C430 140 462 142 476 160 C486 200 484 250 462 268 C440 276 414 262 410 232 C408 206 408 182 416 160Z M512 166 C526 148 558 150 572 168 C582 208 580 258 558 276 C536 284 510 270 506 240 C504 214 504 190 512 166Z\" fill=\"$INK\"/>";  eyes 492 210 -1; MAIN=$BAG lids 492 210 -10 12; fi
 echo "<path d=\"M480 284 C420 270 320 280 254 316 C240 332 262 344 288 346 C360 356 430 356 484 340 C502 326 500 294 480 284Z\" fill=\"$ACC\"/><path d=\"M262 326 Q380 322 484 312\" fill=\"none\" stroke-width=\"9\"/>"
 word Quad 488 106 0 .95 .8 "$BAGT"; topper
 if [ $1 = full ]; then echo "<g transform=\"translate(166 846) rotate(4)\">"; shaft "M0 40 L-4 130 L-44 180 L12 230 L0 320"; grip -130 60; echo "<path d=\"M-12 280 H12 L22 320 L92 296 Q116 294 114 320 L108 362 Q102 384 76 384 L-6 378 Q-26 372 -22 346Z\" stroke-width=\"13\"/><path d=\"M26 340 L94 322 M20 358 L90 346\" stroke-width=\"7\"/></g>"
 fist 166 846 4 1; four 1000 520 8 1; fi; echo "</g>"; }
dress_quad(){ echo "<g id=\"outfit\" clip-path=\"url(#coat)\"><g transform=\"translate(566 604) scale(1.04 .94)\"><clipPath id=\"cloth\"><path d=\"$NECK L420 420 H-420Z\"/></clipPath><g clip-path=\"url(#cloth)\">$(fill "$MAIN")$(${RAIL}_$MONTH)</g><path d=\"$NECK\" fill=\"none\"/></g></g><use xlink:href=\"#num\" fill=\"none\"/>"; }
buckle(){ # tall buckled hat: crown band
 echo "<g id=\"hat\" transform=\"translate(510 38) rotate(-2) scale(1 .92)\"><path d=\"M-118 0 L-96 -164 Q0 -184 96 -164 L118 0Z\" fill=\"$1\"/><path d=\"M-116 -14 L-110 -62 Q0 -76 110 -62 L116 -14Z\" fill=\"$2\" stroke-width=\"12\"/><rect x=\"-36\" y=\"-78\" width=\"72\" height=\"64\" rx=\"8\" fill=\"#f6bc40\" stroke-width=\"12\"/><rect x=\"-14\" y=\"-58\" width=\"28\" height=\"24\" fill=\"$2\" stroke-width=\"8\"/><path d=\"M-206 -8 Q0 -34 206 -8 C226 0 222 26 200 26 Q0 4 -200 26 C-222 26 -226 0 -206 -8Z\" fill=\"$1\"/></g>"; }
topper(){ # what sits on the bag
 case $MONTH in
 01) hat beanie 506 46 .86 1 0;; 03) buckle "$MAIN" "$INK";; 07) hat rain 508 34 .92 1 -3;; 11) buckle "$INK" "$MAIN";; 12) hat santa 508 48 .94 1 0;;
 10) echo "<path d=\"M470 44 C476 0 460 -30 436 -48 L488 -66 C510 -36 514 4 520 42Z\" fill=\"$ALT2\"/><path d=\"M520 6 C560 -40 604 -20 590 14 C566 26 540 24 520 6Z\" fill=\"$ALT2\" stroke-width=\"12\"/>";; esac; }
bagart(){ echo "<clipPath id=\"bagface\"><path d=\"M340 60 L372 36 L404 58 L440 34 L476 56 L512 32 L550 54 L588 32 L626 54 L664 34 L700 58 L732 380 Q540 420 320 384Z\"/></clipPath><g clip-path=\"url(#bagface)\">$1</g><path d=\"M340 60 L372 36 L404 58 L440 34 L476 56 L512 32 L550 54 L588 32 L626 54 L664 34 L700 58 L732 380 Q540 420 320 384Z\" fill=\"none\"/>"; }
wear_quad(){ # season
 MONTH=$1 LIFT=0 SHADES= HATDECO= ALT2= H5= NEW= WHO=quad; clearv; season_$1; RAIL=a BAG=$PAPER BAGT=$ACC BAGDECO= CREASE=
 local corner="616,338,.95,8 616,116,.7,-8"
 case $1 in
 00) RAIL= CREASE=" M560 370 L600 340";;
 01) RAIL=b LIFT=120 BAG=$ACC BAGT=$MAIN BAGDECO=$(bagart "$(at x "616,330,1 366,372,.6 626,126,.6" "$(flake "$PAPER")")");;
 02) BAG=$ALT BAGT=$PAPER BAGDECO=$(bagart "$(at x "$corner 540,366,.6,-10 370,120,.6,-12" "$(heart "$ACC")")");;
 03) RAIL=b LIFT=120 BAG=$CREAM BAGT=$MAIN BAGDECO=$(bagart "$(at x "$corner 540,364,.55 366,130,.55" "$(shamrock "$MAIN")")");;
 04) BAG=$ALT BAGT=$ACC BAGDECO=$(bagart "$(at x "614,332,1.25" "$(pinflag "$ACC")")<path d=\"M300 372 Q540 404 740 366\" fill=\"none\" stroke=\"$ACC\" stroke-width=\"14\"/>");;
 05) RAIL=b BAG=$ACC BAGT=$MAIN BAGDECO=$(bagart "$(at x "614,326,1.1" "$(crest "$PAPER")")<path d=\"M300 374 Q540 406 740 368\" fill=\"none\" stroke=\"$MAIN\" stroke-width=\"16\"/>");;
 06) BAGT=$PAPER BAGDECO=$(bagart "<path d=\"M300 10 H760 V146 H300Z\" fill=\"$MAIN\" stroke-width=\"11\"/>$(at x "616,114,.8 616,70,.45 372,120,.6" "$(star "$PAPER")")<path d=\"M300 298 Q540 326 760 292 M300 338 Q540 366 760 332 M300 378 Q540 406 760 372\" fill=\"none\" stroke=\"$ALT\" stroke-width=\"20\"/>");;
 07) RAIL=b LIFT=80 SLEEVE=$ACC BAG=#69cbd1 BAGT=$INK BAGDECO=$(bagart "<path d=\"M618 300 l-10 28 M590 336 l-10 28 M632 350 l-8 22 M368 200 l-10 28 M544 354 l-8 22\" stroke=\"$PAPER\" stroke-width=\"11\"/>");;
 08) RAIL=b SLEEVE=$PAPER BAG=#ffebaa BAGDECO=$(bagart "$(at x "616,320,1.1 368,130,.7 548,368,.7" "$(flower "$ACC" "#ffd349")")$(at x "620,116,.75 390,372,.6" "$(flower "$MAIN" "#ffd349")")");;
 09) BAG=$ACC BAGT=$MAIN BAGDECO=$(bagart "<path d=\"M520 420 L760 230 M580 440 L780 280\" stroke=\"$MAIN\" stroke-width=\"26\"/><path d=\"M550 430 L770 255\" stroke=\"$CREAM\" stroke-width=\"8\"/>$(at x "618,122,.75" "$(crest "$PAPER")")");;
 10) RAIL=b LIFT=70 BAG=$ACC BAGT=$INK BAGDECO=$(bagart "<path d=\"M392 40 C352 140 350 280 376 400 M604 40 C648 150 650 290 632 400\" fill=\"none\" stroke=\"#c25a16\" stroke-width=\"9\"/><path d=\"M398 346 L432 366 L452 350 L486 372 L510 344 L540 362 L562 330 L610 316 C600 372 540 398 480 396 C440 392 410 376 398 346Z\" fill=\"$INK\" stroke=\"none\"/>");;
 11) RAIL=b LIFT=120 BAG=$ACC BAGT=$MAIN BAGDECO=$(bagart "$(at x "614,330,1.1,14 616,126,.7,-14" "$(leaf "$ALT")")$(at x "372,130,.6,-10 546,366,.55,20" "$(leaf "$PAPER")")");;
 12) LIFT=120 BAG=$PAPER BAGT=$ACC BAGDECO=$(bagart "<path d=\"M300 364 Q540 396 760 358\" fill=\"none\" stroke=\"$MAIN\" stroke-width=\"26\"/>$(at x "612,310,1.3" "$(holly)")");;
 esac; }

draw(){ # function file title x-centre width portrait-x portrait-y portrait-size season
 wear_$1 $9; mkdir -p $OUT/$DIR; local n= y=$(($7-LIFT)) s="xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\""; [ $9 = 00 ] || n=" / $NAME"
 echo "<svg $s viewBox=\"0 0 $5 1200\" width=\"$5\" height=\"1200\"><title>$3$n</title><g transform=\"translate($(awk "BEGIN{print $5/2-$4*.85}") 135) scale(.85)\">$($1 full)</g></svg>" > $OUT/$DIR/$2-figure.svg
 echo "<svg $s viewBox=\"$6 $y $8 $8\" width=\"1024\" height=\"1024\"><title>${3%%,*} portrait$n</title><rect x=\"$6\" y=\"$y\" width=\"$8\" height=\"$8\" fill=\"$BG\"/>$($1 bust)</svg>" > $OUT/$DIR/$2-portrait.svg; }
season(){ local v="66 -74 1000"; [ $1 = 00 ] && v="100 -90 920"; draw par par "Par" 560 1120 $v $1; draw quad quadruple-bogey "Quadruple Bogey, four over" 585 1200 90 -50 880 $1; }
for s in ${@:-$SEASONS}; do season $s & done; wait
