# Rebuilds the score family: Birdie, Eagle, Albatross, Bogey, Double Bogey, Triple Bogey and Double Par. Usage: bash build.sh [season numbers]
# Drawn with the Par family's parts, so every glove, shoe and eye matches Par 4 and Par 5.
cd "$(dirname "$0")"; OUT=${OUT:-..}
. ../../par-family/source/parts.sh; . ../../par-family/source/outfits.sh; . ./lettering.sh; . ./wing.sh; . ./wardrobe.sh

# One silhouette per animal, all facing left in the Par 4 and Par 5 frame.
SONGBIRD='M560 150 C692 150 778 240 774 372 C772 424 792 452 812 504 C856 624 822 764 716 824 C618 876 470 870 384 800 C300 730 294 602 342 504 C366 454 362 424 360 372 C356 240 440 150 560 150Z'
SEABIRD='M556 146 C640 146 694 206 690 286 C686 350 652 384 656 440 C662 500 760 540 776 640 C790 740 720 826 590 828 C450 830 356 742 360 632 C364 540 440 500 452 436 C460 384 424 350 420 286 C416 206 472 146 556 146Z'
GOPHER='M566 166 C692 166 772 250 768 366 L790 398 L770 412 L800 446 L778 456 C800 484 814 520 826 564 C864 706 800 852 566 858 C332 852 268 706 306 564 C318 520 332 484 354 456 L332 446 L362 412 L342 398 L364 366 C360 250 440 166 566 166Z'
GATOR='M590 152 C704 146 784 226 776 352 C774 420 798 452 820 508 C862 630 824 768 716 826 C618 876 470 872 384 802 C300 732 294 604 344 524 C356 504 362 492 366 478 C320 482 254 482 220 460 C182 434 180 378 214 350 C234 334 260 332 284 342 C334 336 388 322 414 288 C424 206 490 158 590 152Z'

EAGLE='M566 120 C704 120 784 216 778 356 C778 420 800 452 820 508 C862 630 824 768 716 826 C618 876 470 872 384 802 C300 732 294 604 342 506 C366 456 360 414 358 356 C354 214 440 120 566 120Z'
RACCOON='M566 150 C692 150 770 236 768 330 L812 396 L782 408 L800 444 L762 458 C808 500 838 580 838 660 C838 790 730 860 562 860 C392 860 290 786 292 660 C292 576 328 500 372 458 L332 440 L354 408 L322 392 L366 330 C362 236 440 150 566 150Z'
TORTOISE='M548 150 C680 140 772 220 760 336 C752 410 716 440 724 490 C846 500 906 590 898 690 C888 806 760 866 566 866 C372 866 250 806 246 690 C242 590 310 504 424 492 C438 470 426 462 400 462 C330 462 294 432 298 388 C302 346 348 332 366 296 C388 206 450 156 548 150Z'
core(){ # silhouette fill
 FUR=$2; echo "<defs><path id=\"num\" d=\"$1\"/><clipPath id=\"coat\"><use xlink:href=\"#num\"/></clipPath></defs><g fill=\"$PAPER\" stroke=\"$INK\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-width=\"17\">"; }
extrude(){ local i; echo "<g id=\"depth\" fill=\"$INK\">"; for i in {1..56}; do echo "<use xlink:href=\"#num\" x=\"$i\" y=\"$((88*i/56))\"/>"; done; echo "</g>"; }
body(){ # markings, clipped to the coat
 extrude; echo "<use xlink:href=\"#num\" fill=\"$FUR\"/><g clip-path=\"url(#coat)\">$1</g><use xlink:href=\"#num\" fill=\"none\"/>"; }
word(){ # name x y rot sx sy colour
 local v="WORD_$1" c=${7:-$PAPER}; echo "<path transform=\"translate($2 $3) rotate($4) scale($5 $6)\" d=\"${!v}\" fill=\"$c\" stroke=\"$c\" stroke-width=\"3.5\"/>"; }
legs(){ leg $1 870 1225 -1; leg $2 870 1225 1; shoe $1 1225 -1; shoe $2 1225 1; }
plaster(){ # x y rot : the "plus" of an over-par score
 echo "<g transform=\"translate($1 $2) rotate($3)\" stroke-width=\"9\"><path d=\"M-15 -44 Q0 -50 15 -44 V-15 H44 Q50 0 44 15 H15 V44 Q0 50 -15 44 V15 H-44 Q-50 0 -44 -15 H-15Z\" fill=\"$ACC\"/><path d=\"M-6 -5 h.1 M7 -5 h.1 M-6 7 h.1 M7 7 h.1\" stroke=\"$PAPER\" stroke-width=\"7\"/></g>"; }
lids(){ # x y dy tilt : heavy lids over eyes()
 echo "<g transform=\"translate($1 $2)\" stroke-width=\"13\"><path d=\"M-84 $3 C-84 -36 -70 -50 -45 -50 C-22 -50 -10 -34 -11 $(($3+$4)) Q-46 $(($3+$4+8)) -84 $3Z\" fill=\"$MAIN\"/><path d=\"M12 $(($3+$4+8)) C12 -26 26 -42 51 -41 C74 -40 86 -24 85 $(($3+10)) Q50 $(($3+18)) 12 $(($3+$4+8))Z\" fill=\"$MAIN\"/></g>"; }
feather(){ # x y rot length width fill
 echo "<path transform=\"translate($1 $2) rotate($3)\" d=\"M-$(($5/2)) -20 C-$(($5*7/10)) $(($4*6/10)) -$(($5/3)) $4 0 $4 C$(($5/3)) $4 $(($5*7/10)) $(($4*6/10)) $(($5/2)) -20Z\" fill=\"$6\" stroke-width=\"14\"/>"; }

count(){ # x y rot sx n : a raised hand with one or two fingers up, wrist at 0,0
 local up="M-28 -84 V-180" curl="M4 -104 V-78 M34 -98 V-74"; [ $5 = 2 ] && up="M-28 -84 L-44 -176 M4 -90 L18 -182" curl="M34 -98 V-74"
 echo "<g transform=\"translate($1 $2) rotate($3) scale($4 1) scale(1.18)\"><path d=\"$up\" fill=\"none\" stroke-width=\"50\"/><path d=\"$up\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"25\"/><path d=\"M-42 -2 C-60 -40 -62 -84 -44 -100 H44 C62 -84 62 -40 42 -2Z\" stroke-width=\"13\"/><path d=\"$curl\" fill=\"none\" stroke-width=\"46\"/><path d=\"$curl\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"22\"/><path d=\"M-28 -110 L-28 -80\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"25\" stroke-linecap=\"butt\"/><path d=\"M-42 -36 Q-14 -58 22 -52\" fill=\"none\" stroke-width=\"48\"/><path d=\"M-42 -36 Q-14 -58 22 -52\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"24\"/><path d=\"M-42 26 C-56 16 -54 -10 -36 -12 C-12 -4 14 -6 34 -14 C54 -14 54 12 40 22 C14 14 -14 16 -42 26Z\" stroke-width=\"13\"/></g>"; }

birdie(){ core "$SONGBIRD" "$COAT"
 if [ $1 = full ]; then legs 510 650
 echo "<g id=\"tail\">"; feather 796 800 -96 190 78 "$PAPER"; feather 796 766 -114 224 82 "$COAT"; feather 786 730 -134 204 78 "$PAPER"; echo "</g>"
 arm "M770 620 Q$((910+NUDGE)) 640 $((932+NUDGE)) 496"; arm "M390 650 Q280 780 182 724"; fi
 if [ -n "$RAIL" ]; then body ""; else body "<path d=\"M300 470 C400 540 580 530 676 470 C760 600 700 800 540 900 L300 900 L240 640Z\"/><path d=\"M386 612 Q412 640 438 614 Q464 640 490 614 Q516 640 542 612 M424 688 Q450 716 476 690 Q502 716 528 688 M462 760 Q488 786 514 760\" fill=\"none\" stroke=\"$ACC\" stroke-width=\"14\"/>"; fi
 dress
 if [ $1 = full ]; then echo "<g id=\"putter\" transform=\"translate(-64 0) rotate(5 206 1160)\"><path d=\"M194 760 H214 L212 1140 H196Z\" stroke-width=\"13\"/><path d=\"M182 566 Q203 552 224 566 L218 806 Q204 814 190 806Z\" fill=\"$ACC\" stroke-width=\"13\"/><path d=\"M186 590 L220 606 M187 618 L219 634 M190 752 L216 768 M191 776 L216 790\" stroke-width=\"8\"/><path d=\"M216 1122 V1160 L100 1164 Q84 1164 84 1180 V1194 Q84 1206 98 1206 H214 Q228 1206 228 1192 V1122Z\" stroke-width=\"13\"/><path d=\"M112 1186 H196\" stroke-width=\"7\"/></g>"
 fist 144 712 5 1; count $((940+NUDGE)) 474 8 1 1; fi
 [ "$NEW" = santa ] || { echo "<g id=\"crest\">"; feather 700 110 -152 120 50 "$ACC"; feather 726 130 -128 130 52 "$PAPER"; feather 742 160 -104 112 48 "$ACC"; echo "</g>"; }
 if [ -n "$NEW" ]; then swap 590 214 1.12 2; else echo "<g id=\"cap\"><path d=\"M430 160 C350 156 276 180 248 216 C248 242 312 250 384 240 C446 232 500 216 552 200Z\" fill=\"$HB\"/><path d=\"M346 214 C324 142 440 76 592 68 C736 62 848 116 840 246 C838 278 810 290 784 272 C690 206 520 182 346 214Z\" fill=\"$HF\"/><path d=\"M366 190 C530 160 696 184 816 256\" fill=\"none\" stroke=\"$HT\" stroke-width=\"6\" stroke-dasharray=\"4 14\"/><path d=\"M576 68 Q596 54 618 67\" fill=\"none\"/></g>"; word Birdie 590 132 4 1.12 1.12 "$HT"; pin 776 212 .9; fi
 eyes 500 290 -1
 echo "<g id=\"beak\"><path d=\"M500 352 C460 336 390 350 312 396 C370 404 400 412 430 424 C470 424 506 410 514 384 C516 366 510 358 500 352Z\"/><path d=\"M322 396 Q420 384 506 380\" fill=\"none\" stroke-width=\"9\"/></g>"
 echo "</g>"; }

albatross(){ local LEG=$GOLD i; core "$SEABIRD" "$PAPER"
 if [ $1 = full ]; then
 echo "<defs><g id=\"wing\">"; albatross_wing; echo "</g></defs><g id=\"wings\" stroke-width=\"11\"><use xlink:href=\"#wing\" x=\"706\" y=\"580\"/><use xlink:href=\"#wing\" transform=\"translate(424 580) scale(-1 1)\"/></g>"
 echo "<g id=\"tail\">"; feather 730 770 -74 190 62 "$INK"; feather 726 760 -58 206 62 "$PAPER"; feather 706 760 -42 190 62 "$INK"; echo "</g>"
 leg 500 820 1225 -1; leg 644 820 1225 1; shoe 500 1225 -1; shoe 644 1225 1
 arm "M740 680 Q850 840 940 764"; arm "M390 690 Q300 840 194 800"; fi
 body "<path d=\"M410 640 q17 18 34 0 q17 18 34 0 q17 18 34 0 q17 18 34 0 M440 686 q17 18 34 0 q17 18 34 0 q17 18 34 0 M470 732 q17 18 34 0 q17 18 34 0\" fill=\"none\" stroke=\"$GOLD\" stroke-width=\"9\"/>"
 dress
 if [ $1 = full ]; then
 # The driver, carried like a cane.
 echo "<g id=\"driver\" transform=\"translate(148 -16) rotate(3 0 1200)\"><path d=\"M-9 860 H9 L8 1150 H-8Z\" stroke-width=\"12\"/><path d=\"M-17 690 Q0 678 17 690 L13 920 Q0 928 -13 920Z\" fill=\"$ACC\" stroke-width=\"12\"/><path d=\"M-14 874 H14 M-14 898 H14\" stroke=\"$GOLD\" stroke-width=\"8\"/><path d=\"M-22 694 C-22 662 22 662 22 694Z\" fill=\"$GOLD\" stroke-width=\"11\"/><path d=\"M14 1130 H-16 L-28 1160 Q-92 1166 -104 1204 Q-110 1238 -70 1242 H44 Q74 1240 68 1204 Q56 1166 18 1162Z\" fill=\"$INK\" stroke-width=\"12\"/><path d=\"M-86 1206 Q-70 1184 -28 1188 Q-14 1210 -28 1228 H-74 Q-90 1224 -86 1206Z\" fill=\"$GOLD\" stroke=\"none\"/><path d=\"M-72 1204 H-36 M-72 1216 H-38\" stroke-width=\"6\"/></g>"
 fist 172 790 3 1
 echo "<g id=\"ball\" transform=\"translate(16 78)\"><circle cx=\"930\" cy=\"552\" r=\"38\" fill=\"$GOLD\" stroke-width=\"12\"/><path d=\"M912 540 Q918 526 932 524\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"8\"/><path d=\"M936 550 h.1 M950 560 h.1 M932 568 h.1\" stroke-width=\"7\"/></g>"
 fist 942 734 6 -1; fi
 # Silk cravat with a gold pin.
 echo "<g id=\"cravat\"><path d=\"M500 470 C450 500 424 548 436 604 C470 590 488 596 506 622 C534 590 566 552 560 484Z\" fill=\"$ACC\"/><path d=\"M500 506 C478 532 466 556 464 580 M532 510 C526 540 516 566 504 588\" fill=\"none\" stroke-width=\"8\"/><path d=\"M440 414 C500 446 600 446 662 412 C682 430 684 462 664 478 C600 512 500 512 438 480 C420 462 422 430 440 414Z\" fill=\"$ACC\"/><path d=\"M560 474 Q610 472 646 452\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"7\"/><circle cx=\"516\" cy=\"482\" r=\"21\" fill=\"$GOLD\" stroke-width=\"10\"/></g>"
 # Calm eyes, long lashes, long bill.
 eyes 526 286 -1
 [ -z "$SHADES" ] && { MAIN=$PAPER lids 526 286 -41 5
 echo "<path id=\"lashes\" d=\"M602 262 Q624 258 638 238 M612 278 Q636 276 652 260 M614 296 Q636 298 654 286\" fill=\"none\" stroke-width=\"10\"/>"; }
 echo "<path id=\"blush\" d=\"M600 366 L614 346 M622 372 L636 352 M644 374 L658 354\" stroke=\"$ACC\" stroke-width=\"9\"/>"
 echo "<g id=\"beak\"><path d=\"M534 344 C470 324 360 330 262 366 C224 382 212 420 230 460 C242 438 262 426 288 424 C380 426 470 416 526 396 C550 384 552 354 534 344Z\" fill=\"$GOLD\"/><path d=\"M300 356 C270 362 244 372 232 390 C222 412 222 436 230 460 C242 438 262 426 288 424 C300 404 304 380 300 356Z\" fill=\"$ACC\"/><path d=\"M300 394 Q430 394 528 368\" fill=\"none\" stroke-width=\"8\"/><path d=\"M448 350 Q468 346 486 350\" fill=\"none\" stroke-width=\"8\"/></g>"
 # Captain's cap.
 echo "<g id=\"captain\" transform=\"translate(4 -30)\"><path d=\"M418 140 C350 116 344 60 402 40 C500 -4 650 0 740 58 C776 86 752 140 700 166Z\"/><path d=\"M392 72 C480 44 620 46 716 92\" fill=\"none\" stroke-width=\"7\"/><path d=\"M414 128 C510 98 620 104 706 150 L702 226 C620 184 510 176 420 200Z\" fill=\"$HF\"/><path d=\"M420 194 C350 198 298 220 278 254 C282 276 320 270 360 256 C430 234 500 226 566 232 C560 206 490 184 420 194Z\" fill=\"$INK\"/><path d=\"M318 246 C370 222 440 212 510 216\" fill=\"none\" stroke=\"$GOLD\" stroke-width=\"10\"/><path d=\"M420 188 C510 166 616 174 702 214\" fill=\"none\" stroke=\"$GOLD\" stroke-width=\"8\"/></g>"
 echo "<g id=\"badge\" transform=\"translate(524 38) rotate(-3)\" stroke-width=\"8\"><path d=\"M0 -14 C-30 -34 -62 -32 -84 -22 C-68 -4 -40 16 0 14 C40 16 68 -4 84 -22 C62 -32 30 -34 0 -14Z\" fill=\"$GOLD\"/><circle r=\"19\"/></g>"
 word Albatross 571 122 9 .64 .57 "$HT"
 if [ $1 = full ]; then for i in "1090 950 1" "850 180 .9" "240 170 .7"; do set -- $i; echo "<path transform=\"translate($1 $2) scale($3)\" d=\"M0 -44 Q6 -6 40 0 Q6 6 0 44 Q-6 6 -40 0 Q-6 -6 0 -44Z\" fill=\"$GOLD\" stroke-width=\"9\"/>"; done; fi
 echo "</g>"; }

bogey(){ core "$GOPHER" "$COAT"
 if [ $1 = full ]; then legs 510 660
 arm "M790 640 Q900 680 930 810"; arm "M340 700 Q220 720 178 812"; fi
 echo "<g id=\"ears\"><circle cx=\"350\" cy=\"330\" r=\"46\" fill=\"$COAT\"/><circle cx=\"346\" cy=\"334\" r=\"18\" stroke-width=\"9\"/><circle cx=\"806\" cy=\"344\" r=\"46\" fill=\"$COAT\"/><circle cx=\"812\" cy=\"348\" r=\"18\" stroke-width=\"9\"/></g>"
 body "<ellipse cx=\"510\" cy=\"730\" rx=\"168\" ry=\"150\"/><path d=\"M470 660 l16 22 l16 -22 M530 716 l16 22 l16 -22 M460 770 l16 22 l16 -22\" fill=\"none\" stroke=\"$ACC\" stroke-width=\"11\"/>"
 dress
 if [ $1 = full ]; then echo "<g id=\"wedge\" transform=\"translate(-60 60) rotate(9 196 1160)\"><path d=\"M186 760 H206 L204 1062 H188Z\" stroke-width=\"13\"/><path d=\"M176 660 Q196 644 216 660 L210 890 Q196 898 182 890Z\" fill=\"$ACC\" stroke-width=\"13\"/><path d=\"M178 682 L212 700 M182 834 L208 850 M183 858 L207 874\" stroke-width=\"8\"/><path d=\"M184 1034 H208 L218 1064 L282 1068 Q318 1078 312 1122 Q306 1164 266 1166 L186 1156 Q168 1150 172 1122Z\" stroke-width=\"13\"/><path d=\"M214 1088 L290 1096 M208 1108 L292 1118 M206 1128 L282 1138\" stroke-width=\"7\"/></g>"
 fist 166 848 9 1; openhand 936 820 -8 -1; fi
 echo "<g id=\"muzzle\"><path d=\"M448 486 H532 V540 Q532 552 520 552 H496 V500 H486 V552 H460 Q448 552 448 540Z\"/><path d=\"M490 392 C540 376 600 400 598 446 C596 498 524 512 490 474 C456 512 384 498 382 446 C380 400 440 376 490 392Z\"/><path d=\"M456 384 C470 366 510 366 524 384 C528 410 504 424 490 426 C476 424 452 410 456 384Z\" fill=\"$INK\" stroke-width=\"8\"/><path d=\"M474 386 Q486 378 498 382\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"7\"/><path d=\"M418 446 h.1 M436 466 h.1 M546 446 h.1 M562 466 h.1\" stroke-width=\"11\"/></g>"
 if [ -n "$RAIL" ]; then plaster 712 470 14; else plaster 690 690 14; fi
 eyes 508 306 1; [ -z "$SHADES" ] && MAIN=$COAT lids 508 306 -10 12
 if [ -n "$NEW" ]; then swap 566 236 1.16 3; else echo "<g id=\"bucket\"><path d=\"M400 216 C404 90 456 32 564 30 C680 30 730 100 738 244Z\" fill=\"$HF\"/><path d=\"M400 186 C510 160 650 172 736 214 L738 254 C650 208 510 196 398 224Z\" fill=\"$HT\" stroke-width=\"11\"/><path d=\"M400 206 C320 220 276 252 270 282 C272 304 308 304 336 290 C450 236 650 238 784 316 C812 328 836 320 834 298 C822 264 786 234 740 220 C630 176 500 180 400 206Z\" fill=\"$HB\"/><path d=\"M312 272 C440 212 650 212 796 288\" fill=\"none\" stroke=\"$HT\" stroke-width=\"6\" stroke-dasharray=\"4 14\"/></g>"; word Bogey 566 106 3 .92 .98 "$HT"; pin 704 190 .8; fi
 echo "</g>"; }

double(){ core "$GATOR" "$INK"
 if [ $1 = full ]; then legs 510 660
 echo "<g id=\"tail\"><path d=\"M900 846 L934 790 L956 840 L986 768 L1008 806 L1024 724 L1050 760Z\" fill=\"$ACC\" stroke-width=\"13\"/><path d=\"M740 780 C880 850 1010 820 1064 676 C1070 660 1092 664 1092 684 C1100 880 920 980 720 900Z\" fill=\"$INK\"/><path d=\"M900 838 Q920 872 912 906 M968 814 Q994 842 994 874 M1022 770 Q1050 786 1058 812\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"9\"/></g>"
 arm "M770 640 Q960 680 990 566"; arm "M360 690 Q230 730 184 812"; fi
 echo "<path id=\"ridge\" d=\"M800 262 L868 284 L826 330 L888 362 L846 404 L908 446 L862 490Z\" fill=\"$ACC\" stroke-width=\"14\"/>"
 # Dark back, pale jaw and belly.
 body "<use xlink:href=\"#num\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"34\"/><path d=\"M170 414 Q360 452 552 398 C556 470 640 520 676 612 C716 720 660 820 560 900 H240 L160 600Z\"/><path d=\"M392 560 Q520 590 652 562 M340 632 Q520 668 688 638 M334 706 Q520 742 692 712 M364 778 Q520 806 664 780\" fill=\"none\" stroke-width=\"9\"/><path d=\"M716 560 h.1 M744 610 h.1 M728 664 h.1 M756 716 h.1 M716 330 h.1 M736 380 h.1\" stroke=\"$PAPER\" stroke-width=\"13\"/>"
 dress
 echo "<g id=\"jaw\"><path d=\"M232 424 L250 462 L272 430 L294 470 L318 434 L340 474 L364 434 L386 470 L410 430 L430 464 L452 424\" stroke-width=\"11\"/><path d=\"M196 414 Q360 452 536 402 Q556 394 562 376\" fill=\"none\"/><path d=\"M238 372 Q252 358 268 368\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"12\"/></g>"
 if [ $1 = full ]; then
 # A driver snapped in two: one half in hand, the grip on the grass.
 echo "<g id=\"driver\" transform=\"translate(146 -18) rotate(3 0 1200)\"><path d=\"M-10 752 L-3 778 L4 742 L10 772 L8 1150 H-8Z\" stroke-width=\"12\"/><path d=\"M14 1130 H-16 L-28 1160 Q-92 1166 -104 1204 Q-110 1238 -70 1242 H44 Q74 1240 68 1204 Q56 1166 18 1162Z\" fill=\"$INK\" stroke-width=\"12\"/><path d=\"M-86 1206 Q-70 1184 -28 1188 Q-14 1210 -28 1228 H-74 Q-90 1224 -86 1206Z\" fill=\"$ACC\" stroke=\"none\"/><path d=\"M-72 1204 H-36 M-72 1216 H-38\" stroke-width=\"6\"/></g>"
 echo "<g id=\"grip-half\" transform=\"translate(1078 1196) rotate(-84)\"><path d=\"M-9 -60 H9 L8 -146 L1 -126 L-4 -156 L-9 -130Z\" stroke-width=\"12\"/><path d=\"M-13 -70 Q0 -76 13 -70 L18 116 Q0 128 -18 116Z\" fill=\"$ACC\" stroke-width=\"12\"/><path d=\"M-15 -40 L14 -26 M-15 -14 L15 0 M-17 78 L17 94\" stroke-width=\"8\"/></g>"
 fist 168 850 4 1; count 994 540 8 1 2; fi
 plaster 330 344 16; if [ -n "$RAIL" ]; then plaster 716 452 -16; else plaster 596 716 -16; fi
 [ -z "$SHADES" ] && echo "<g id=\"sockets\" stroke=\"none\"><ellipse cx=\"481\" cy=\"262\" rx=\"51\" ry=\"65\"/><ellipse cx=\"576\" cy=\"271\" rx=\"51\" ry=\"65\"/></g>"
 glint 528 262; eyes 528 262 -1
 echo "<path id=\"sweat\" d=\"M676 300 C652 332 650 354 668 362 C690 366 698 344 676 300Z\" stroke-width=\"9\"/>"
 if [ -n "$NEW" ]; then swap 602 172 .92 5; else hat snap 604 160 .84 1 5; word Double 576 87 5 .68 .8 "$HT"; fi
 echo "</g>"; }

eagle(){ core "$EAGLE" "$INK"
 if [ $1 = full ]; then legs 510 650
 echo "<g id=\"tail\">"; feather 800 800 -84 200 86 "$PAPER"; feather 800 766 -102 236 90 "$PAPER"; feather 790 730 -122 214 86 "$PAPER"; echo "</g>"
 arm "M770 620 Q$((960+NUDGE)) 640 $((1000+NUDGE)) 510"; arm "M370 680 Q240 740 156 806"; fi
 # White head with a ragged collar, dark feathers below.
 body "<path d=\"M320 100 H820 V470 L772 540 L738 486 L700 582 L656 504 L606 606 L560 514 L500 600 L462 506 L408 566 L378 490 L320 520Z\"/><path d=\"M404 652 Q430 680 458 654 Q486 682 514 656 Q542 684 570 658 Q598 686 626 660 Q654 684 682 656 M430 724 Q458 752 486 726 Q514 754 542 728 Q570 754 598 728 Q626 752 654 724 M486 794 Q514 820 542 796 Q570 820 598 794\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"11\"/><use xlink:href=\"#num\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"34\"/>"
 dress; [ -n "$RAIL" ] && echo "<g clip-path=\"url(#coat)\"><path d=\"M320 100 H820 V470 L772 540 L738 486 L700 582 L656 504 L606 606 L560 514 L500 600 L462 506 L408 566 L378 490 L320 520Z\"/></g><use xlink:href=\"#num\" fill=\"none\"/>"
 if [ $1 = full ]; then echo "<g id=\"iron\" transform=\"translate(-80 60) rotate(9 196 1160)\"><path d=\"M186 700 H206 L204 1062 H188Z\" stroke-width=\"13\"/><path d=\"M176 600 Q196 584 216 600 L210 880 Q196 888 182 880Z\" fill=\"$ACC\" stroke-width=\"13\"/><path d=\"M178 622 L213 640 M179 650 L212 668 M182 826 L208 842 M183 850 L207 866\" stroke-width=\"8\"/><path d=\"M184 1040 H208 L218 1090 L292 1064 Q316 1062 316 1088 L310 1140 Q304 1164 276 1164 L190 1156 Q170 1150 174 1124Z\" stroke-width=\"13\"/><path d=\"M222 1112 L294 1094 M216 1128 L292 1114 M214 1142 L286 1134\" stroke-width=\"7\"/></g>"
 echo "<g id=\"trophy\" transform=\"translate($((1000+NUDGE)) 454) rotate(10)\"><path d=\"M-76 -236 C-136 -246 -138 -150 -58 -138 M76 -236 C136 -246 138 -150 58 -138\" fill=\"none\" stroke-width=\"42\"/><path d=\"M-76 -236 C-136 -246 -138 -150 -58 -138 M76 -236 C136 -246 138 -150 58 -138\" fill=\"none\" stroke=\"$ACC\" stroke-width=\"15\"/><path d=\"M-15 -96 H15 L13 62 H-13Z\" fill=\"$ACC\" stroke-width=\"13\"/><path d=\"M-84 -262 H84 C86 -164 58 -100 0 -92 C-58 -100 -86 -164 -84 -262Z\" fill=\"$ACC\"/><path d=\"M-92 -274 H92 V-248 H-92Z\" stroke-width=\"13\"/><path d=\"M-52 -222 Q-50 -168 -24 -136\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"11\"/><path d=\"M-50 58 H50 L60 92 H-60Z\" fill=\"$ACC\" stroke-width=\"13\"/></g>"
 fist 136 846 9 1; fist $((1000+NUDGE)) 454 14 -1; fi
 # Swept-back head feathers over an open-topped visor.
 if [ -n "$NEW" ]; then swap 572 216 1.16 2; else
 echo "<path id=\"plume\" d=\"M388 190 C392 90 470 34 580 34 L706 22 L664 62 L786 78 L728 108 L838 154 L776 168 L846 232 L770 262Z\"/>"
 echo "<g id=\"visor\"><path d=\"M420 208 C346 200 272 220 238 262 C240 288 306 288 370 272 C440 252 510 246 566 246Z\" fill=\"$HB\"/><path d=\"M364 142 C500 96 690 110 800 184 C812 214 806 250 790 276 C660 210 500 196 366 236 C352 206 352 172 364 142Z\" fill=\"$HF\"/></g>"; word Eagle 580 168 4 .98 .92 "$HT"; pin 752 200 .8; fi
 eyes 500 318 -1
 [ -z "$SHADES" ] && echo "<path id=\"brow\" d=\"M404 262 L506 294 L508 314 L402 288Z M604 268 L508 290 L510 312 L606 296Z\" fill=\"$INK\" stroke-width=\"8\"/>"
 echo "<g id=\"beak\"><path d=\"M500 374 C440 346 350 356 306 396 C276 424 276 470 296 508 C310 478 332 462 364 458 C400 474 460 468 500 442 C526 420 524 388 500 374Z\" fill=\"$ACC\"/><path d=\"M364 458 C400 444 450 440 496 418\" fill=\"none\" stroke-width=\"10\"/><path d=\"M400 392 Q416 386 430 392\" fill=\"none\" stroke-width=\"10\"/></g>"
 echo "</g>"; }

triple(){ core "$RACCOON" "$PAPER"
 if [ $1 = full ]; then legs 510 660
 # Three rings on the tail, one for each dropped shot.
 local t="M780 800 C900 850 1010 790 1010 680 C1010 620 990 580 1000 530"
 echo "<g id=\"tail\"><path d=\"$t\" fill=\"none\" stroke-width=\"112\"/><path d=\"$t\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"80\"/><path d=\"$t\" fill=\"none\" stroke-width=\"84\" stroke-linecap=\"butt\" stroke-dasharray=\"0 178 72 26 72 26 72 900\"/><path d=\"$t\" fill=\"none\" stroke=\"$ACC\" stroke-width=\"80\" stroke-linecap=\"butt\" stroke-dasharray=\"0 190 48 50 48 50 48 900\"/></g>"
 arm "M770 640 Q880 640 900 520"; arm "M350 690 Q220 730 178 812"; fi
 echo "<g id=\"ears\"><path d=\"M392 260 C330 210 316 140 336 96 C392 100 452 140 476 190Z\"/><path d=\"M396 214 C368 186 358 156 362 132 C394 142 420 164 434 186Z\" fill=\"$ACC\" stroke-width=\"9\"/><path d=\"M742 270 C808 226 832 160 818 110 C760 106 700 140 670 186Z\"/><path d=\"M746 224 C778 196 792 166 790 144 C756 150 728 168 712 188Z\" fill=\"$ACC\" stroke-width=\"9\"/></g>"
 body "<path d=\"M330 330 C400 262 460 262 506 292 C560 262 660 262 790 350 L800 420 C720 440 620 420 560 388 H440 C400 416 360 420 320 410Z\" fill=\"$INK\"/><path d=\"M250 560 C330 520 380 560 372 640 C360 740 420 820 520 850 L500 900 H220Z M840 540 C760 540 730 590 736 650 C742 750 690 820 600 856 L640 900 H880Z\" fill=\"$ACC\"/><path d=\"M500 640 l16 22 l16 -22 M600 690 l16 22 l16 -22 M500 760 l16 22 l16 -22\" fill=\"none\" stroke=\"$ACC\" stroke-width=\"11\"/>"
 dress
 if [ $1 = full ]; then
 # An iron with its shaft tied in a knot.
 local k="M196 860 C196 930 130 930 128 980 C128 1024 210 1030 238 992 C258 960 220 934 190 958 C166 980 172 1040 168 1100"
 echo "<g id=\"knot\"><path d=\"$k\" fill=\"none\" stroke-width=\"33\"/><path d=\"$k\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"9\"/><path d=\"M206 948 C196 950 176 970 173 1040\" fill=\"none\" stroke-width=\"33\" stroke-linecap=\"butt\"/><path d=\"M212 947 C190 950 172 980 171 1052\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"9\"/></g>"
 echo "<g transform=\"translate(-36 32)\"><path d=\"M184 1044 H208 L218 1078 L282 1072 Q318 1078 312 1122 Q306 1164 266 1166 L186 1156 Q168 1150 172 1122Z\" stroke-width=\"13\"/><path d=\"M214 1098 L290 1100 M208 1116 L292 1120 M206 1134 L282 1140\" stroke-width=\"7\"/></g><path d=\"M186 690 Q206 674 226 690 L212 880 Q198 888 184 880Z\" fill=\"$ACC\" stroke-width=\"13\"/><path d=\"M188 712 L222 728 M188 740 L220 756\" stroke-width=\"8\"/>"
 fist 186 836 4 1; openhand 900 500 188 -1; fi
 echo "<g id=\"muzzle\"><path d=\"M490 398 C540 384 606 408 602 456 C598 510 530 526 490 488 C450 526 382 510 378 456 C376 408 440 384 490 398Z\"/><path d=\"M452 392 C468 372 512 372 528 392 C532 420 506 436 490 438 C474 436 448 420 452 392Z\" fill=\"$([ "$NEW" = antlers ] && echo "$ALT" || echo "$INK")\" stroke-width=\"8\"/><path d=\"M472 394 Q486 386 500 390\" fill=\"none\" stroke=\"$PAPER\" stroke-width=\"7\"/><path d=\"M412 456 h.1 M430 476 h.1 M550 456 h.1 M568 476 h.1\" stroke-width=\"11\"/></g>"
 if [ -n "$RAIL" ]; then plaster 716 500 14; [ $1 = full ] && { plaster 254 736 -16; plaster 872 616 22; } || { plaster 400 540 -16; plaster 770 590 22; }; else plaster 560 566 14; plaster 420 690 -16; plaster 690 730 22; fi
 glint 506 326; eyes 506 326 1; [ -z "$SHADES" ] && MAIN=$PAPER lids 506 326 -16 10
 echo "<path id=\"tear\" transform=\"translate(2 -22)\" d=\"M392 392 C366 424 362 446 380 456 C402 460 412 438 392 392Z\" stroke-width=\"10\"/>"
 if [ -n "$NEW" ]; then case $NEW in antlers) swap 566 186 1 2;; *) swap 566 214 1.1 2;; esac; else echo "<g id=\"beanie\"><path d=\"M392 214 C388 76 462 6 566 4 C676 4 750 80 744 236Z\" fill=\"$HF\"/><path d=\"M376 186 C500 150 650 156 760 206 Q776 214 772 234 L766 268 Q760 284 742 276 C640 236 500 230 396 258 Q378 262 374 246 L364 210 Q362 192 376 186Z\"/><path d=\"M424 180 L430 244 M476 170 L480 234 M530 166 L532 230 M584 168 L584 232 M638 174 L634 240 M692 186 L686 252\" stroke=\"$RIB\" stroke-width=\"9\"/></g>"; word Triple 566 98 2 1 1 "$HT"; pin 566 208 .9; fi
 echo "</g>"; }

doublepar(){ core "$TORTOISE" "$PAPER"
 if [ $1 = full ]; then legs 500 670; arm "M830 640 Q960 650 984 520"; arm "M330 690 Q200 720 168 810"; fi
 # Shell rim around a jointed belly plate; the neck and head stay pale.
 body "<path d=\"M200 520 C330 440 420 520 560 520 C700 520 790 430 960 520 V900 H200Z\" fill=\"$ACC\"/><path d=\"M572 560 C690 556 752 610 750 700 C748 790 680 838 566 838 C452 838 392 786 392 700 C392 612 456 560 572 560Z\"/><path d=\"M572 560 V838 M400 652 Q572 690 744 652 M402 752 Q572 780 742 752\" fill=\"none\" stroke-width=\"10\"/><path d=\"M396 648 L270 600 M392 740 L270 760 M440 806 L370 880 M746 648 L870 600 M748 740 L880 760 M700 806 L770 880\" fill=\"none\" stroke-width=\"12\"/>"
 dress
 echo "<path id=\"collar\" d=\"M404 474 C500 524 640 524 730 470 C764 480 770 520 742 544 C640 596 490 596 396 548 C370 526 374 488 404 474Z\"/>"
 if [ $1 = full ]; then
 echo "<g id=\"white-flag\" transform=\"translate(988 464) rotate(6)\"><path d=\"M-10 -400 Q0 -412 10 -400 V120 H-10Z\" fill=\"$ACC\" stroke-width=\"13\"/><path d=\"M10 -390 C70 -424 120 -350 206 -390 C194 -330 200 -290 214 -236 C130 -196 80 -268 10 -232Z\"/><path d=\"M52 -346 Q90 -350 120 -330 M60 -290 Q100 -292 150 -272\" fill=\"none\" stroke-width=\"8\"/></g>"
 fist 988 464 6 -1; openhand 164 820 8 1
 echo "<g id=\"ball\"><circle cx=\"176\" cy=\"1190\" r=\"36\" stroke-width=\"13\"/><path d=\"M164 1180 h.1 M184 1176 h.1 M174 1196 h.1 M194 1194 h.1\" stroke-width=\"8\"/></g>"; fi
 echo "<g id=\"face\"><path d=\"M330 392 h.1 M354 384 h.1\" stroke-width=\"13\"/><path d=\"M316 428 Q400 462 520 424 Q536 420 540 408\" fill=\"none\" stroke-width=\"11\"/></g>"
 eyes 494 296 -1; [ -z "$SHADES" ] && MAIN=$PAPER lids 494 296 4 8
 if [ -n "$NEW" ]; then swap 580 226 1.06 4; else echo "<g id=\"nightcap\"><path d=\"M400 210 C400 90 500 14 640 26 C790 40 868 130 884 268 C850 230 806 214 764 262Z\" fill=\"$HF\"/><path d=\"M806 226 C806 186 794 154 776 130\" fill=\"none\" stroke-width=\"9\"/><circle cx=\"888\" cy=\"300\" r=\"42\"/><path d=\"M872 290 Q888 278 902 290 M876 314 Q890 324 904 312\" fill=\"none\" stroke-width=\"8\"/><path d=\"M390 180 C510 146 660 160 772 226 Q788 236 782 254 L772 282 Q764 298 746 288 C640 232 510 222 402 250 Q384 254 380 238 L374 206 Q372 188 390 180Z\"/></g>"; word DoublePar 594 118 7 .66 .86 "$HT"; pin 712 240 .8; fi
 echo "<path id=\"zzz\" d=\"M196 150 H250 L200 214 H256 M286 74 H354 L290 154 H360\" fill=\"none\" stroke-width=\"15\"/>"
 echo "</g>"; }

figure(){ # file title width dx
 echo "<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" viewBox=\"0 0 $3 1200\" width=\"$3\" height=\"1200\"><title>$2</title><g transform=\"translate($4 79) scale(.90)\">"; $1 full; echo "</g></svg>"; }
portrait(){ # file title x y size
 set -- $1 "$2" $3 $(($4-LIFT)) $5
 echo "<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" viewBox=\"$3 $4 $5 $5\" width=\"1024\" height=\"1024\"><title>$2 portrait</title><rect x=\"$3\" y=\"$4\" width=\"$5\" height=\"$5\" fill=\"$BG\"/>"; $1 bust; echo "</svg>"; }
one(){ # function file title width dx portrait-x portrait-y portrait-size season
 wear $1 $9; mkdir -p $OUT/$DIR; local n=; [ $9 = 00 ] || n=" / $NAME"
 figure $1 "$3$n" $4 $5 > $OUT/$DIR/$2-figure.svg; portrait $1 "${3%%,*}$n" $6 $7 $8 > $OUT/$DIR/$2-portrait.svg; }
season(){
 one albatross albatross "Albatross, three under" 1680 320 170 -40 760 $1; one eagle eagle "Eagle, two under" 1200 70 180 -30 780 $1
 one birdie birdie "Birdie, one under" 1120 100 150 -40 780 $1; one bogey bogey "Bogey, one over" 1120 70 170 -20 780 $1
 one double double-bogey "Double Bogey, two over" 1240 40 160 -30 800 $1; one triple triple-bogey "Triple Bogey, three over" 1200 80 180 -40 780 $1
 one doublepar double-par "Double Par, twice par" 1200 40 160 -30 800 $1; }
for s in ${@:-$SEASONS}; do season $s & done; wait
