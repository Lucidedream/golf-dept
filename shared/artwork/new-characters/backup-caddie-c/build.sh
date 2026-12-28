# Draws the backup Caddie, the letter C, classic look only. Usage: bash build.sh
# Shared parts come from ../source/build.sh and the two family sources it needs.
cd "$(dirname "$0")/../source"; HERE=../backup-caddie-c; ART=${ART:-../..}
. /dev/stdin <<<"$(grep -vE '^(cd |for s in )' build.sh | sed 's/OUT=${OUT:-..}//')"; type season >/dev/null || exit 1
C1='M590 150 C716 150 812 200 852 290 C862 312 856 326 836 336 L716 394 C696 404 682 400 668 384 C650 362 626 352 594 352 C512 352 480 412 480 508 C480 604 514 658 596 658 C634 658 662 644 682 616 C694 598 708 594 728 604 L842 662 C862 672 868 686 858 708 C816 806 722 860 588 860 C396 860 276 722 276 506 C276 290 398 150 590 150Z'
golfbag(){ # x y rot : on the caddie's back
 echo "<g id=\"bag\" transform=\"translate($1 $2) rotate($3)\">"
 shaft "M-50 20 L-66 -120"; shaft "M14 20 L22 -150"
 echo "<path d=\"M-92 -90 C-134 -120 -142 -190 -100 -214 C-60 -232 -22 -200 -28 -154 C-30 -126 -36 -106 -42 -90Z\" fill=\"$ACC\" stroke-width=\"13\"/><path d=\"M-117 -166 Q-80 -184 -37 -166\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"12\" stroke-linecap=\"butt\"/><path d=\"M-90 -88 Q-66 -98 -44 -88 L-46 -66 H-88Z\" stroke-width=\"11\"/>"
 echo "<path d=\"M6 -140 L8 -174 L62 -214 Q82 -222 84 -198 L80 -158 Q76 -140 56 -138Z\" stroke-width=\"13\"/><path d=\"M30 -172 L66 -196 M34 -156 L68 -176\" stroke-width=\"7\"/>"
 echo "<path d=\"M-98 20 L-80 566 Q-78 598 -46 600 H46 Q78 598 80 566 L98 20Z\" fill=\"$BAGC\"/><path d=\"M-82 486 L-80 566 Q-78 598 -46 600 H46 Q78 598 80 566 L82 486Z\" fill=\"$INK\" stroke-width=\"10\"/><path d=\"M-110 0 Q0 -26 110 0 L104 58 Q0 80 -104 58Z\" fill=\"$ACC\" stroke-width=\"15\"/></g>"; }
strap(){ echo "<path d=\"$1\" fill=\"none\" stroke-width=\"74\" stroke-linecap=\"butt\"/><path d=\"$1\" fill=\"none\" stroke=\"$ACC\" stroke-width=\"44\" stroke-linecap=\"butt\"/>$(stitch "${2:-$1}")"; }
stitch(){ echo "<path d=\"$1\" fill=\"none\" stroke=\"$STITCH\" stroke-width=\"7\" stroke-dasharray=\"18 20\"/>"; }
clasp(){ echo "<g transform=\"translate($1 $2) rotate($3)\"><rect x=\"-22\" y=\"-42\" width=\"44\" height=\"84\" rx=\"12\" stroke-width=\"14\"/><path d=\"M0 -17 V17\" stroke-width=\"11\"/></g>"; }
TOWEL='M690 606 C700 588 712 594 728 602 L768 624 C782 632 786 642 784 660 L774 880 Q722 894 660 872 L664 660 C666 640 676 628 690 606Z'
caddie(){ core "$C1" "$PAPER"
 if [ $1 = full ]; then golfbag 190 366 -7
 strap "M192 462 Q290 449 400 452" "M234 456 L254 453"; clasp 190 462 -7
 leg 500 850 1225 -1; leg 664 850 1225 1; shoe 500 1225 -1; shoe 664 1225 1; arm "M800 740 Q930 900 1040 790"; arm "M420 780 Q340 930 236 846"
 else golfbag 258 494 -9; fi
 body ""
 if [ $1 = full ]; then # the strap crosses the front, folds over the inner edge and runs back through the gap
 echo "<clipPath id=\"front\"><use xlink:href=\"#num\"/><path d=\"M0 0 H380 V1200 H0Z\"/></clipPath><g id=\"strap\" clip-path=\"url(#front)\">"; strap "M560 462 Q360 446 214 606" "M476 465 Q352 470 246 572"; echo "</g><clipPath id=\"fold\"><path d=\"M440 380 H540 V600 H440Z\"/></clipPath><g clip-path=\"url(#fold)\"><use xlink:href=\"#num\" fill=\"none\"/></g>"; clasp 214 606 -46
 echo "<path id=\"strap-wrap\" d=\"M492 447 C500 446 520 462 530 478 Q526 510 529 546 C516 528 502 514 491 507 Q489 474 492 447Z\" fill=\"$ACC\" stroke=\"none\"/><path d=\"M499 477 L519 501\" stroke=\"$STITCH\" stroke-width=\"7\"/>"; fi
 # towel over the lower lip
 echo "<g id=\"towel\"><clipPath id=\"terry\"><path d=\"$TOWEL\"/></clipPath><path d=\"$TOWEL\" fill=\"$TOWELC\"/><g clip-path=\"url(#terry)\"><path d=\"M640 782 Q720 812 800 796 M640 820 Q720 850 800 834\" fill=\"none\" stroke=\"$ACC\" stroke-width=\"16\"/></g><path d=\"$TOWEL\" fill=\"none\"/><path d=\"M728 632 Q732 690 726 752\" fill=\"none\" stroke-width=\"8\"/></g>"
 if [ $1 = full ]; then
 echo "<g id=\"flagstick\"><path d=\"M1076 40 V1216\" fill=\"none\" stroke-width=\"36\"/><path d=\"M1076 40 V1216\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"11\"/><path d=\"M1076 44 C1130 22 1180 76 1250 46 L1244 204 C1184 232 1130 184 1076 208Z\" fill=\"$ACC\"/></g>"; fist 1076 760 0 -1; openhand 240 846 128 -1; fi
 eyes 622 264 1; bucket 580 160 1.22 -3; word Caddie 580 38 -3 1.12 1.12 "$HATACC"; echo "</g>"; }
wear_caddie(){ MONTH=$1 LIFT=0 SHADES= HATDECO= ALT2=; clearv; season_$1; BAGC=$PAPER TOWELC=$PAPER STITCH=$PAPER; }
wear_caddie 00; s="xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\""
echo "<svg $s viewBox=\"0 0 1200 1200\" width=\"1200\" height=\"1200\"><title>Caddie, the letter C</title><g transform=\"translate(40.7 135) scale(.85)\">$(caddie full)</g></svg>" > $HERE/caddie-c-figure.svg
echo "<svg $s viewBox=\"140 -80 900 900\" width=\"1024\" height=\"1024\"><title>Caddie, the letter C, portrait</title><rect x=\"140\" y=\"-80\" width=\"900\" height=\"900\" fill=\"$BG\"/>$(caddie bust)</svg>" > $HERE/caddie-c-portrait.svg
