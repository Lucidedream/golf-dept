# Draws the Caddie as a Whippet: classic plus twelve monthly outfits. Usage: bash whippet.sh [season numbers]
# Gloves, shoes, eyes, hats, garments and palettes come from ../../par-family/source and ../../score-family/source.
cd "$(dirname "$0")"; OUT=${OUT:-..}; ART=${ART:-../..}
for f in par-family/source/parts.sh par-family/source/outfits.sh score-family/source/wardrobe.sh score-family/source/build.sh; do [ -f $ART/$f ] || { echo "Missing $ART/$f: it lives on the art/score-family branch" >&2; exit 1; }; . /dev/stdin <<<"$(grep -vE '^(cd |\. |for s in )' $ART/$f)"; done

# Lettering, centred on 0,0 at 100 units per em. Outlines from Yellowtail (Apache License 2.0).
WORD_Caddie='M-59.4 1.5Q-58.2 1.5 -58.2 3.4Q-58.2 5.3 -59.1 9.9Q-59.7 13.0 -66.1 18.7Q-73.8 25.5 -83.0 28.4Q-88.6 30.2 -93.9 30.2Q-99.2 30.2 -103.6 25.7Q-107.9 21.3 -107.9 15.1Q-107.9 9.0 -105.5 2.4Q-103.0 -4.1 -98.8 -10.1Q-94.7 -16.1 -89.0 -21.6Q-83.3 -27.1 -77.1 -31.2Q-71.0 -35.2 -64.2 -37.6Q-57.5 -40.0 -51.4 -40.0Q-46.7 -40.0 -43.3 -36.6Q-41.5 -34.7 -41.5 -31.9Q-41.5 -29.1 -44.3 -24.8Q-47.0 -20.5 -50.7 -17.0Q-54.5 -13.5 -58.4 -11.1Q-62.4 -8.6 -64.8 -8.6Q-67.2 -8.6 -68.9 -10.1Q-70.6 -11.6 -70.6 -12.8Q-70.6 -13.9 -70.1 -15.4Q-69.6 -16.8 -68.8 -16.8Q-69.0 -16.5 -69.0 -16.3Q-69.0 -15.7 -67.3 -15.7Q-65.6 -15.7 -61.7 -18.7Q-57.7 -21.7 -54.5 -25.4Q-51.3 -29.1 -51.3 -30.9Q-51.3 -32.2 -53.1 -32.2Q-57.6 -32.2 -65.7 -27.9Q-73.8 -23.7 -81.2 -16.9Q-88.5 -10.2 -94.0 -0.9Q-99.4 8.3 -99.4 15.7Q-99.4 18.8 -97.8 20.6Q-96.2 22.5 -92.8 22.5Q-89.4 22.5 -84.7 20.5Q-80.1 18.6 -75.9 15.7Q-71.8 12.9 -68.0 9.9Q-64.3 7.0 -62.1 4.7Q-59.9 2.5 -59.8 2.0Q-59.8 1.5 -59.4 1.5ZM-18.8 -7.1Q-15.1 -7.1 -15.1 -4.6Q-15.1 -3.2 -15.7 -2.6Q-16.4 -1.9 -18.5 1.7Q-20.5 5.2 -23.0 10.8Q-25.6 16.4 -26.3 20.4Q-26.4 20.9 -26.4 21.7Q-26.4 24.4 -25.0 24.4Q-23.5 24.4 -21.5 23.0Q-19.5 21.7 -17.9 20.1Q-16.4 18.5 -14.9 16.8Q-13.4 15.2 -13.1 14.9Q-12.8 14.7 -12.2 14.7Q-11.3 14.7 -11.1 16.1Q-10.9 17.5 -10.9 19.0Q-10.9 20.5 -11.2 21.1Q-12.6 23.9 -17.4 27.8Q-22.2 31.7 -26.2 31.7Q-30.1 31.7 -32.0 29.3Q-33.8 26.9 -33.8 24.0Q-33.8 21.1 -32.8 18.9Q-36.9 24.2 -42.1 27.9Q-47.4 31.5 -50.7 31.5Q-54.0 31.5 -56.1 29.5Q-58.8 27.0 -58.8 22.6Q-58.8 18.2 -56.8 13.7Q-54.9 9.2 -51.6 5.6Q-48.4 1.9 -44.6 -1.2Q-36.5 -7.5 -29.6 -7.5Q-27.0 -7.5 -25.3 -6.6Q-23.7 -5.7 -23.2 -4.4Q-22.0 -6.2 -21.2 -6.6Q-20.4 -7.1 -18.8 -7.1ZM-25.3 -1.7Q-33.7 -1.7 -42.6 7.6Q-45.8 10.9 -48.4 15.5Q-51.1 20.2 -51.1 21.9Q-51.1 23.6 -50.1 23.6Q-48.8 23.6 -42.5 18.2Q-36.3 12.8 -34.2 10.3Q-32.0 7.4 -25.3 -1.7ZM37.3 -23.4Q26.2 -5.4 19.9 7.1Q13.6 19.5 13.6 22.1V22.5Q13.6 24.5 15.1 24.5Q16.6 24.5 18.7 23.1Q20.7 21.7 22.3 20.2Q23.9 18.6 25.4 16.9Q27.0 15.3 27.4 15.0Q27.7 14.7 28.2 14.7Q29.1 14.7 29.3 15.7Q29.6 16.8 29.6 18.6Q29.6 20.5 29.3 21.1Q27.9 23.8 23.0 27.8Q18.2 31.7 13.9 31.7Q6.6 31.7 6.6 25.5Q6.6 21.7 9.5 15.4Q5.6 20.5 1.5 24.1Q-6.1 30.8 -11.7 30.8Q-14.9 30.8 -16.4 28.6Q-17.8 26.4 -17.8 22.3Q-17.8 18.1 -14.6 12.4Q-11.4 6.6 -6.6 2.0Q-1.8 -2.6 4.1 -5.7Q9.9 -8.8 14.9 -8.8Q16.4 -8.8 18.5 -6.9Q19.9 -9.2 23.8 -15.9Q35.7 -36.1 39.6 -40.5Q41.6 -43.2 46.0 -43.2Q46.9 -43.2 47.4 -42.6Q48.0 -42.0 48.0 -41.4Q48.0 -40.8 47.0 -39.2Q46.1 -37.5 42.7 -32.0Q39.2 -26.5 37.3 -23.4ZM15.6 -2.3Q8.5 -0.8 2.5 4.2Q-3.6 9.2 -6.6 14.6Q-9.6 20.1 -9.6 21.7Q-9.6 23.3 -9.0 23.3Q-6.0 23.3 5.5 10.2Q11.3 3.8 15.6 -2.3ZM78.5 -23.4Q67.4 -5.4 61.1 7.1Q54.8 19.5 54.8 22.1V22.5Q54.8 24.5 56.3 24.5Q57.7 24.5 59.8 23.1Q61.9 21.7 63.5 20.2Q65.0 18.6 66.6 16.9Q68.2 15.3 68.5 15.0Q68.9 14.7 69.4 14.7Q70.2 14.7 70.5 15.7Q70.7 16.8 70.7 18.6Q70.7 20.5 70.4 21.1Q69.0 23.8 64.2 27.8Q59.4 31.7 55.1 31.7Q47.8 31.7 47.8 25.5Q47.8 21.7 50.7 15.4Q46.8 20.5 42.7 24.1Q35.0 30.8 29.4 30.8Q26.3 30.8 24.8 28.6Q23.3 26.4 23.3 22.3Q23.3 18.1 26.5 12.4Q29.8 6.6 34.6 2.0Q39.4 -2.6 45.2 -5.7Q51.1 -8.8 56.0 -8.8Q57.6 -8.8 59.7 -6.9Q61.1 -9.2 64.9 -15.9Q76.9 -36.1 80.7 -40.5Q82.8 -43.2 87.1 -43.2Q88.1 -43.2 88.6 -42.6Q89.1 -42.0 89.1 -41.4Q89.1 -40.8 88.2 -39.2Q87.2 -37.5 83.8 -32.0Q80.4 -26.5 78.5 -23.4ZM56.7 -2.3Q49.7 -0.8 43.6 4.2Q37.6 9.2 34.5 14.6Q31.5 20.1 31.5 21.7Q31.5 23.3 32.2 23.3Q35.1 23.3 46.7 10.2Q52.5 3.8 56.7 -2.3ZM98.8 -23.6Q98.8 -20.8 96.2 -18.0Q93.6 -15.2 90.8 -15.2Q88.0 -15.2 88.0 -18.1Q88.0 -21.1 90.4 -23.7Q92.9 -26.4 95.9 -26.4Q97.2 -26.4 98.0 -25.7Q98.8 -24.9 98.8 -23.6ZM90.8 19.0Q90.8 20.5 90.6 21.1Q88.2 26.0 82.9 29.0Q77.7 32.0 73.9 32.0Q70.0 32.0 67.2 29.4Q64.4 26.8 64.4 24.1Q64.4 21.5 67.1 16.3Q69.8 11.2 72.5 6.9Q75.2 2.5 75.2 2.1Q75.2 1.8 74.2 0.7Q73.2 -0.4 73.2 -0.9Q73.2 -1.4 75.2 -3.6Q77.2 -5.7 80.1 -7.9Q83.0 -10.0 84.6 -10.0Q86.1 -10.0 87.3 -8.6Q88.5 -7.3 88.5 -6.1Q88.5 -5.0 76.9 15.0Q76.8 15.3 76.1 16.3Q75.5 17.3 75.1 18.0Q74.7 18.6 74.2 19.6Q73.3 21.5 73.3 22.8Q73.3 24.5 75.5 24.5Q77.8 24.5 80.2 22.9Q82.6 21.4 84.4 19.6Q88.9 14.6 89.6 14.6Q90.8 14.6 90.8 19.0ZM120.8 -6.5Q120.8 -3.3 118.2 -0.9Q115.6 1.6 112.3 1.6Q111.2 1.6 110.9 1.1Q110.5 0.6 110.5 -0.3Q110.5 -1.1 110.7 -1.9Q109.0 -1.3 106.8 -0.1Q104.7 1.1 101.5 3.5Q98.4 5.9 98.4 7.1Q98.4 7.5 99.6 7.5Q100.7 7.5 103.1 6.7Q105.5 5.9 106.4 5.9Q107.4 5.9 107.7 6.0Q108.3 6.3 109.1 7.5Q109.8 8.6 109.8 9.3Q109.8 9.9 108.5 11.0Q107.3 12.1 105.6 12.6Q104.0 13.2 103.5 13.5Q93.2 19.3 93.2 21.4Q93.2 25.2 99.7 25.2Q103.8 25.2 108.0 22.6Q111.6 20.3 114.5 18.0Q117.3 15.7 118.1 15.2Q118.8 14.6 119.2 14.6Q120.5 14.6 120.5 17.5Q120.5 20.3 120.1 21.2Q119.8 22.1 118.2 23.4Q107.7 31.9 98.4 31.9Q93.4 31.9 90.5 30.5Q85.0 28.0 85.0 22.9Q85.0 16.2 94.3 12.7Q92.5 11.9 91.9 10.6Q91.4 9.3 91.4 6.4Q91.4 3.6 94.0 0.4Q96.7 -2.8 100.6 -4.9Q109.2 -9.5 115.9 -9.5Q117.5 -9.5 119.2 -8.7Q120.8 -7.9 120.8 -6.5Z'  # 232 wide

four(){ # x y rot sx : raised hand, four fingers
 local up="M-34 -86 L-54 -168 M-11 -90 L-18 -186 M13 -90 L20 -184 M35 -86 L56 -162"
 echo "<g transform=\"translate($1 $2) rotate($3) scale($4 1) scale(1.18)\"><path d=\"$up\" fill=\"none\" stroke-width=\"46\"/><path d=\"M-42 -2 C-60 -40 -62 -84 -50 -106 H50 C62 -84 62 -40 42 -2Z\" stroke-width=\"13\"/><path d=\"$up\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"22\"/><path d=\"M-34 -108 L-32 -78 M-11 -108 V-78 M13 -108 V-78 M35 -108 L32 -78\" stroke=\"$PAPER\" stroke-width=\"22\" stroke-linecap=\"butt\"/><path d=\"M42 -34 Q14 -58 -18 -44\" fill=\"none\" stroke-width=\"46\"/><path d=\"M42 -34 Q14 -58 -18 -44\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"22\"/><path d=\"M-42 26 C-56 16 -54 -10 -36 -12 C-12 -4 14 -6 34 -14 C54 -14 54 12 40 22 C14 14 -14 16 -42 26Z\" stroke-width=\"13\"/></g>"; }
grip(){ echo "<path d=\"M-17 $1 Q0 $(($1-14)) 17 $1 L12 $2 Q0 $(($2+8)) -12 $2Z\" fill=\"$INK\" stroke-width=\"12\"/><path d=\"M-8 $(($1+22)) L10 $(($1+30)) M-8 $(($1+46)) L9 $(($1+54))\" stroke=\"$PAPER\" stroke-width=\"7\"/>"; }
shaft(){ echo "<path d=\"$1\" fill=\"none\" stroke-width=\"32\"/><path d=\"$1\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"9\"/>"; }

# ---- Caddie ----
WHIPPET='M590 250 C690 250 716 330 712 420 C710 482 728 520 772 556 C838 612 842 700 800 766 C772 812 734 850 690 858 C620 872 530 872 474 850 C410 822 352 760 346 688 C342 616 392 576 440 540 C474 512 478 470 474 420 C470 330 500 250 590 250Z'
tint(){ # ink paper percent : the blue-grey coat, mixed from the month's ink
 local r= i; for i in 1 3 5; do printf -v r '%s%02x' "$r" $(( (0x${1:i:2}*$3 + 0x${2:i:2}*(100-$3))/100 )); done; echo "#$r"; }
eyepair(){ # x y
 if [ -n "$SHADES" ]; then echo "<g transform=\"translate($1 $2) scale(1.24)\">"; eyes 0 0 -1; echo "</g>"; else echo "<g id=\"eyes\" transform=\"translate($1 $2)\"><ellipse cx=\"-62\" cy=\"0\" rx=\"37\" ry=\"48\"/><ellipse cx=\"62\" cy=\"4\" rx=\"37\" ry=\"48\"/><path d=\"M-76 -26 c28 -2 26 66 -2 66 c-30 -4 -28 -62 2 -66Z M48 -22 c28 -2 26 66 -2 66 c-30 -4 -28 -62 2 -66Z\" fill=\"$INK\" stroke=\"none\"/></g>"; fi; }
bucket(){ # x y scale rot
 echo "<g id=\"hat\" transform=\"translate($1 $2) rotate($4) scale($3)\" stroke-width=\"12\"><path d=\"M-158 0 C-160 -84 -146 -140 -96 -156 Q0 -176 96 -156 C146 -140 162 -84 162 0Z\" fill=\"$HAT\"/><clipPath id=\"hatclip\"><path d=\"M-158 0 C-160 -84 -146 -140 -96 -156 Q0 -176 96 -156 C146 -140 162 -84 162 0Z\"/></clipPath><g clip-path=\"url(#hatclip)\">$HATDECO</g><path d=\"M-158 0 C-160 -84 -146 -140 -96 -156 Q0 -176 96 -156 C146 -140 162 -84 162 0Z\" fill=\"none\"/><path d=\"M-160 -26 Q0 -66 162 -24 C190 0 222 34 238 62 C240 78 226 84 210 78 Q0 10 -206 80 C-222 84 -236 76 -232 62 C-216 32 -190 0 -160 -26Z\" fill=\"$BRIM\"/><path d=\"M-184 28 Q0 -34 188 28 M-204 52 Q0 -14 208 52\" fill=\"none\" stroke=\"$HATACC\" stroke-width=\"6\"/></g>"; }
golfbag(){ # x y rot : on the caddie's back
 echo "<g id=\"bag\" transform=\"translate($1 $2) rotate($3)\">"
 shaft "M-50 20 L-66 -120"; shaft "M14 20 L22 -150"
 echo "<path d=\"M-92 -90 C-134 -120 -142 -190 -100 -214 C-60 -232 -22 -200 -28 -154 C-30 -126 -36 -106 -42 -90Z\" fill=\"$BAGT\" stroke-width=\"13\"/><path d=\"M-117 -166 Q-80 -184 -37 -166\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"12\" stroke-linecap=\"butt\"/><path d=\"M-90 -88 Q-66 -98 -44 -88 L-46 -66 H-88Z\" stroke-width=\"11\"/>"
 echo "<path d=\"M6 -140 L8 -174 L62 -214 Q82 -222 84 -198 L80 -158 Q76 -140 56 -138Z\" stroke-width=\"13\"/><path d=\"M30 -172 L66 -196 M34 -156 L68 -176\" stroke-width=\"7\"/>"
 echo "<path d=\"M-98 20 L-80 566 Q-78 598 -46 600 H46 Q78 598 80 566 L98 20Z\" fill=\"$BAGC\"/><path d=\"M-82 486 L-80 566 Q-78 598 -46 600 H46 Q78 598 80 566 L82 486Z\" fill=\"$INK\" stroke-width=\"10\"/><path d=\"M-110 0 Q0 -26 110 0 L104 58 Q0 80 -104 58Z\" fill=\"$BAGT\" stroke-width=\"15\"/></g>"; }
strap(){ echo "<path d=\"$1\" fill=\"none\" stroke-width=\"74\" stroke-linecap=\"butt\"/><path d=\"$1\" fill=\"none\" stroke=\"$STRAPC\" stroke-width=\"44\" stroke-linecap=\"butt\"/>$(stitch "${2:-$1}")"; }
stitch(){ echo "<path d=\"$1\" fill=\"none\" stroke=\"$STITCH\" stroke-width=\"7\" stroke-dasharray=\"18 20\"/>"; }
clasp(){ echo "<g transform=\"translate($1 $2) rotate($3)\"><rect x=\"-22\" y=\"-42\" width=\"44\" height=\"84\" rx=\"12\" stroke-width=\"14\"/><path d=\"M0 -17 V17\" stroke-width=\"11\"/></g>"; }
bagR(){ echo "<g transform=\"translate($1 $2) scale(-1 1)\">$(golfbag 0 0 -7)</g>"; }
sash(){ echo "<g clip-path=\"url(#coat)\">$(strap "$1")</g><use xlink:href=\"#num\" fill=\"none\"/>"; }
trouser(){ echo "<g transform=\"translate($1 0) scale($2 1)\"><path d=\"M-56 830 H56 L58 1040 Q2 1062 -58 1042Z\"/><path d=\"M-56 1010 Q2 1030 57 1008\" fill=\"none\" stroke-width=\"9\"/><path d=\"M22 900 Q28 940 24 984\" fill=\"none\" stroke-width=\"8\"/></g>"; }
suitup(){ # the month's costume, neckline to belly
 local cut="M280 540 Q560 710 870 540"
 echo "<g id=\"outfit\"><clipPath id=\"cloth\"><path d=\"$cut V900 H280Z\"/></clipPath><g clip-path=\"url(#coat)\"><g clip-path=\"url(#cloth)\">"
 case $RAIL in
 bib) bib;; pumpkin) pumpkinsuit;;
 suit) echo "<path d=\"M280 540 H870 V900 H280Z\" fill=\"$PAPER\" stroke=\"none\"/><path d=\"M500 640 Q524 760 506 900\" fill=\"none\" stroke-width=\"11\"/><path d=\"M330 806 Q560 856 800 800\" fill=\"none\" stroke-width=\"9\"/><path d=\"M539 706 h.1 M541 764 h.1\" stroke=\"$MAIN\" stroke-width=\"20\"/>";;
 *) echo "<g transform=\"translate(520 636) scale(1 .82)\">$(fill "$MAIN")$(${RAIL}_$MONTH)</g>";; esac
 [ $RAIL = suit ] && badges
 echo "$(strap "M806 500 Q664 730 900 836")</g><path d=\"$cut\" fill=\"none\"/></g><use xlink:href=\"#num\" fill=\"none\"/>"
 case $RAIL in
 suit) echo "<path d=\"M366 562 L348 616 L434 680 L506 634Z\"/><path d=\"M640 590 L692 634 L590 690 L506 634Z\"/>";;
 pumpkin) echo "<g clip-path=\"url(#coat)\"><path clip-path=\"url(#cloth)\" d=\"M322 540 L352 634 L404 600 L436 676 L496 622 L548 690 L600 624 L668 668 L694 596 L772 618 L806 540 Z\" fill=\"$ALT2\" stroke-width=\"13\"/><path d=\"$cut\" fill=\"none\"/></g>";; esac; echo "</g>"; }
badges(){ echo "<g transform=\"translate(398 738) rotate(6)\"><rect x=\"-34\" y=\"-40\" width=\"68\" height=\"80\" rx=\"9\" fill=\"$MAIN\" stroke-width=\"11\"/><path d=\"M-12 -12 L4 -22 V22 M-12 22 H18\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"11\"/></g><g transform=\"translate(626 742) rotate(-6)\"><circle r=\"34\" fill=\"$ACC\" stroke-width=\"11\"/><path d=\"M-8 18 V-18 L14 -8 L-8 2\" fill=\"$INK\" stroke-width=\"7\"/></g>"; }
bib(){ # tournament bib over a plain shirt
 local b="M392 500 Q386 700 372 836 Q540 880 706 836 Q690 700 690 500Z"
 echo "<path d=\"M280 520 H870 V900 H280Z\" fill=\"$SLEEVE\" stroke=\"none\"/><clipPath id=\"tabard\"><path d=\"$b\"/></clipPath><path d=\"$b\" fill=\"$BIBC\"/><g clip-path=\"url(#tabard)\">$BIBDECO</g><path d=\"$b\" fill=\"none\"/>"
 word Caddie 540 ${BIBY:-738} -2 1.12 1.12 "$BIBT"; }
pumpkinsuit(){ echo "<path d=\"M280 520 H870 V900 H280Z\" fill=\"$ACC\" stroke=\"none\"/><path d=\"M400 560 Q340 720 430 900 M690 560 Q760 720 660 900 M545 600 V900\" fill=\"none\" stroke=\"$BRIM\" stroke-width=\"11\"/><path d=\"M420 748 L458 694 L488 748Z M584 748 L614 694 L654 748Z M400 778 L444 790 L462 772 L494 796 L520 776 L552 798 L580 776 L610 792 L630 772 L676 778 C650 836 600 850 536 850 C470 850 424 834 400 778Z\" fill=\"$INK\" stroke=\"none\"/>"; }
topit(){ # the month's hat
 case $CAP in
 bucket) bucket 566 190 1.16 2; [ -n "$WC" ] && word Caddie 570 76 2 1.08 1.08 "$WC";;
 snap) hat snap 590 196 1.36 1 3; word Caddie 548 88 7 1.16 1.2 "$HATACC";;
 beanie) hat beanie 566 206 1.3 1 2;; flat) hat flat 570 204 1.1 1 1;; rain) hat rain 566 204 1.5 1 0;; straw) hat straw 562 196 1.24 1 0;; pumpkin) hat pumpkin 566 206 1.24 1 2;;
 antlers) NEW=antlers swap 562 222 1.12 0;; esac; }
wear_caddie(){ # season
 MONTH=$1 LIFT=0 SHADES= HATDECO= ALT2= NEW= BIBY=; clearv; season_$1; local deco=$HATDECO; HATDECO=
 CAP=bucket WC=$HATACC RAIL=a BAGC=$ALT BAGT=$MAIN STRAPC=$CREAM STITCH=$INK TONGUE=#ea7566 NOSE=$INK
 case $1 in
 00) RAIL= BAGC=$PAPER BAGT=$ACC STRAPC=$ACC STITCH=$PAPER TONGUE=$ACC;;
 01) RAIL=b CAP=beanie HATDECO=$deco LIFT=50;;
 02) WC=$ACC;;
 03) RAIL=b CAP=flat HATDECO=$deco SLEEVE=$CREAM BAGC=$ACC;;
 04) RAIL=suit CAP=snap SLEEVE=$PAPER BAGC=$PAPER STRAPC=$ACC;;
 05) RAIL=bib HATACC=$INK WC=$ACC BAGC=$ACC BIBC=$PAPER BIBT=$MAIN BIBDECO="<path d=\"M300 800 Q540 842 780 796\" fill=\"none\" stroke=\"$ACC\" stroke-width=\"26\"/>";;
 06) RAIL=bib BRIM=$ALT HATACC=$PAPER WC=$MAIN BAGC=$PAPER BAGT=$ALT BIBC=$PAPER BIBT=$PAPER BIBY=724 BIBDECO="<path d=\"M300 500 H800 V764 Q540 800 300 768Z\" fill=\"$MAIN\" stroke-width=\"11\"/><path d=\"M300 806 Q540 842 780 802 M300 846 Q540 884 780 842\" fill=\"none\" stroke=\"$ALT\" stroke-width=\"17\"/>" SLEEVE=$ALT;;
 07) RAIL=b CAP=rain SLEEVE=$ACC BAGC=#69cbd1 STRAPC=$PAPER;;
 08) CAP=straw HAT=#ffebaa BRIM=#c98f2e BAGC=$ACC STRAPC=$PAPER;;
 09) RAIL=bib CAP=flat HATDECO=$deco SLEEVE=$ALT BAGC=$ACC BIBC=$MAIN BIBT=$ACC BIBDECO="<path d=\"M300 800 Q540 842 780 796\" fill=\"none\" stroke=\"$ACC\" stroke-width=\"16\"/>";;
 10) RAIL=pumpkin CAP=pumpkin LIFT=10 SLEEVE=$ACC BAGC=$MAIN BAGT=$ACC STRAPC=$MAIN STITCH=$ACC;;
 11) WC= HATDECO="$(plaid "$ALT" "$ACC" 18)$(at x "0,-88,1.3,-6" "$(leaf "$CREAM")")" BAGC=$ACC;;
 12) CAP=antlers BAGC=$PAPER BAGT=$ACC NOSE=$ACC;;
 esac; }
caddie(){ COATC=#a9b3bc EARC=#7b8792; core "$WHIPPET" "$COATC"
 if [ $1 = full ]; then
 echo "<g id=\"tail\"><path d=\"M730 850 C850 990 1050 1030 1140 940 C1190 884 1190 826 1150 790\" fill=\"none\" stroke-width=\"58\"/><path d=\"M730 850 C850 990 1050 1030 1140 940 C1190 884 1190 826 1150 790\" fill=\"none\" stroke=\"$COATC\" stroke-width=\"28\"/><path d=\"M1181 858 Q1180 816 1150 790\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"28\"/><path d=\"M1090 776 Q1098 748 1120 736 M1222 790 Q1236 820 1230 850\" fill=\"none\" stroke-width=\"12\"/></g>"
 bagR 946 410; strap "M946 588 Q850 574 700 580"; clasp 950 588 6
 if [ "$RAIL" = suit ]; then shoe 510 1225 -1; shoe 660 1225 1; trouser 510 -1; trouser 660 1; else legs 510 660; fi; arm "M780 700 Q850 860 934 812"; arm "M360 690 Q230 730 146 776"
 else bagR 900 470; fi
 body "<path d=\"M470 380 C500 520 420 600 440 720 C450 800 480 860 520 900 H620 C690 800 700 680 640 580 C600 520 590 450 600 380Z\" fill=\"$PAPER\" stroke=\"none\"/>"
 if [ -n "$RAIL" ]; then suitup; else [ $1 = full ] && sash "M880 606 Q620 700 250 900"
 echo "<g id=\"collar\"><g clip-path=\"url(#coat)\"><path d=\"M290 540 Q560 700 860 540\" fill=\"none\" stroke-width=\"66\"/><path d=\"M290 540 Q560 700 860 540\" fill=\"none\" stroke=\"$ACC\" stroke-width=\"36\"/></g><use xlink:href=\"#num\" fill=\"none\"/><circle cx=\"520\" cy=\"664\" r=\"30\" stroke-width=\"13\"/><path d=\"M512 678 V652 L532 660 L512 668\" fill=\"$ACC\" stroke-width=\"6\"/></g>"; fi
 # rose ears, slim head with a white blaze, fine muzzle
 echo "<g transform=\"translate(0 -20)\">"
 echo "<g id=\"ears\"><g id=\"ear\"><path d=\"M414 204 C372 172 316 178 288 218 C262 256 274 304 250 336 C244 352 258 360 276 358 C330 356 376 340 400 296Z\" fill=\"$EARC\"/><path d=\"M288 218 C330 220 356 246 362 288\" fill=\"none\" stroke-width=\"11\"/></g><use xlink:href=\"#ear\" transform=\"translate(1132 0) scale(-1 1)\"/></g>"
 echo "<g id=\"head\"><path d=\"M440 580 C440 630 466 658 504 658 C544 658 570 626 570 576Z\"/><path d=\"M460 592 C460 622 478 638 504 638 C530 638 548 618 550 588Z\" fill=\"$INK\" stroke=\"none\"/><path d=\"M471 620 C482 602 524 602 537 617 C528 631 517 638 504 638 C491 638 480 631 471 620Z\" fill=\"$TONGUE\" stroke=\"none\"/><defs><path id=\"skull\" d=\"M566 136 C686 136 762 212 762 316 C762 404 700 446 646 482 C612 506 604 544 588 578 C572 606 544 614 524 608 Q510 606 504 596 Q498 606 484 608 C462 614 432 604 420 576 C408 548 404 508 394 476 C378 434 370 380 370 316 C370 212 446 136 566 136Z\"/></defs><use xlink:href=\"#skull\" fill=\"$COATC\"/><clipPath id=\"skullclip\"><use xlink:href=\"#skull\"/></clipPath><g clip-path=\"url(#skullclip)\" stroke=\"none\"><path d=\"M518 120 H562 C546 240 548 340 562 400 C580 450 620 470 700 480 V640 H340 V480 C420 470 470 450 496 400 C516 340 526 240 518 120Z\" fill=\"$PAPER\"/></g><use xlink:href=\"#skull\" fill=\"none\"/><path d=\"M504 552 V596\" fill=\"none\"/><path d=\"M454 508 C467 482 541 482 554 508 C559 538 528 557 504 561 C480 557 449 538 454 508Z\" fill=\"$NOSE\" stroke-width=\"9\"/><path d=\"M480 505 Q493 496 508 500\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"8\"/><path d=\"M438 556 h.1 M456 574 h.1 M552 574 h.1 M570 556 h.1\" stroke-width=\"9\"/></g>"
 eyepair 526 364; echo "<g transform=\"translate(11 -4) scale(.98)\">"; topit; echo "</g></g>"
 if [ $1 = full ]; then # flagstick, flag flying clear of the hat
 echo "<g id=\"flag\"><path d=\"M120 -56 V1196\" fill=\"none\" stroke-width=\"38\"/><path d=\"M120 -56 V1180\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"13\"/><path d=\"M112 -34 C70 -62 22 -12 -34 -34 C-58 -44 -74 -40 -88 -34 L-84 118 C-70 110 -52 108 -30 118 C24 140 70 92 112 118Z\" fill=\"$ACC\"/></g>"; fist 120 776 0 1; openhand 926 824 -154 1; fi
 echo "</g>"; }
draw(){ # function file title x-centre width portrait-x portrait-y portrait-size season
 wear_$1 $9; mkdir -p $OUT/$DIR; local n= y=$(($7-LIFT)) s="xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\""; [ $9 = 00 ] || n=" / $NAME"
 echo "<svg $s viewBox=\"0 0 $5 1200\" width=\"$5\" height=\"1200\"><title>$3$n</title><g transform=\"translate($(awk "BEGIN{print $5/2-$4*.85}") 135) scale(.85)\">$($1 full)</g></svg>" > $OUT/$DIR/$2-figure.svg
 echo "<svg $s viewBox=\"$6 $y $8 $8\" width=\"1024\" height=\"1024\"><title>${3%%,*} portrait$n</title><rect x=\"$6\" y=\"$y\" width=\"$8\" height=\"$8\" fill=\"$BG\"/>$($1 bust)</svg>" > $OUT/$DIR/$2-portrait.svg; }
season(){ local v="66 -74 1000"; [ $1 = 00 ] && v="100 -90 920"; 
 draw caddie caddie-whippet "Caddie, the Whippet" 582 1200 180 -82 884 $1; }
for s in ${@:-$SEASONS}; do season $s & done; wait
