# Drawing parts for Par 4 and Par 5. Colours: INK PAPER MAIN ALT ACC CREAM HAT BRIM LEG SLEEVE HATACC
SCRIPT='M20 69 Q28 46 40 21 C31 22 30 17 38 13 Q65 -2 70 12 C77 30 54 43 41 47 Q37 48 31 66 Q29 70 20 69Z M43 37 Q49 20 49 19 Q42 17 51 15 Q67 11 59 24 Q53 33 43 37Z M65 58 C54 46 68 26 80 24 Q88 22 97 26 C96 30 84 50 91 48 L105 24 Q121 30 124 39 Q112 61 121 54 Q125 48 129 54 C134 61 115 73 107 67 Q100 62 113 42 Q111 32 105 45 Q87 69 77 58 Q71 62 65 58Z M70 48 Q69 40 79 34 Q86 29 81 41 Q71 55 70 48Z'
FOUR='M496 168 Q610 150 712 156 C742 158 755 172 753 198 Q738 340 748 494 Q782 484 812 486 C836 487 847 500 847 522 Q850 580 838 632 C834 650 822 656 804 656 L746 662 Q742 740 754 812 C756 836 744 846 720 849 Q640 862 562 852 C540 850 530 838 532 816 Q540 740 532 672 Q380 690 236 684 C208 682 194 668 193 646 Q188 604 194 566 C197 546 204 534 214 519 Q340 366 448 196 C462 176 474 170 496 168Z M538 354 Q474 440 401 510 C391 524 395 534 409 534 Q474 537 532 527 C543 525 548 518 547 507 Q546 430 556 359 C557 342 549 340 538 354Z'
FIVE='M322 172 L728 160 C752 160 762 174 760 196 L753 304 C751 324 740 332 720 333 L484 340 C466 341 456 349 454 366 L450 402 C449 420 460 425 477 420 C650 380 808 446 812 604 C816 756 690 832 524 832 C404 832 312 806 256 764 C238 750 238 735 246 718 L282 648 C291 632 307 628 325 638 C400 680 476 694 540 684 C602 674 632 644 629 602 C625 552 566 526 494 536 C446 543 412 562 376 558 C318 550 281 536 280 504 L294 200 C295 180 304 173 322 172Z'
extrude(){ # path dx dy
 echo "<g id=\"depth\" fill=\"$INK\">"; for i in 1 2 3 4 5 6 7 8 9 10 11 12; do echo "<use xlink:href=\"#num\" x=\"$(($2*i/12))\" y=\"$(($3*i/12))\"/>"; done; echo "</g>"; }
eyes(){ # cx cy look(1 right,-1 left)
 if [ -n "$SHADES" ]; then cat <<X
<g id="shades" transform="translate($1 $2)"><path d="M-108 -34 C-60 -44 -30 -42 0 -30 C30 -42 62 -42 110 -26 C112 20 92 46 58 46 C26 46 12 24 4 -4 C-8 22 -26 42 -58 40 C-92 38 -108 10 -108 -34Z" fill="$INK" stroke-width="12"/><path d="M-84 -18 C-60 -24 -36 -24 -18 -16 C-24 10 -38 22 -56 22 C-74 20 -84 4 -84 -18Z M24 -16 C46 -24 70 -22 90 -12 C88 14 76 28 58 28 C40 26 28 8 24 -16Z" fill="$ALT" stroke="none"/><path d="M-66 8 L-46 -14 M44 12 L64 -10 M60 16 L74 0" stroke="$PAPER" stroke-width="6"/></g>
X
 else local p=$((12*$3)); cat <<X
<g id="eyes" transform="translate($1 $2)"><path d="M-20 -8 Q0 -16 20 -6" fill="none" stroke-width="13"/>
<ellipse cx="-47" cy="0" rx="35" ry="49" transform="rotate(4 -47 0)"/><ellipse cx="48" cy="9" rx="35" ry="49" transform="rotate(4 48 9)"/>
<path d="M$((-47+p-4*$3)) -26 C$((-47+p+26)) -28 $((-47+p+24)) 40 $((-47+p-3)) 40 C$((-47+p-30)) 36 $((-47+p-28)) -22 $((-47+p-4*$3)) -26Z M$((48+p-4*$3)) -17 C$((48+p+26)) -19 $((48+p+24)) 49 $((48+p-3)) 49 C$((48+p-30)) 45 $((48+p-28)) -13 $((48+p-4*$3)) -17Z" fill="$INK" stroke="none"/></g>
X
 fi; }
hash_(){ echo "<path id=\"stitches\" transform=\"translate($1 $2)\" d=\"M-33 4 Q-6 -16 26 -40 M-14 24 Q8 2 33 -13 M-7 -36 Q12 -12 33 6 M-31 -14 Q2 10 20 39\" fill=\"none\" stroke-width=\"8\"/>"; }
shoe(){ # x y sx ; faces right when sx>0
cat <<X
<g transform="translate($1 $2) scale($3 1)"><path d="M-46 -188 L40 -204 L38 -160 C52 -138 66 -122 82 -112 C120 -106 162 -108 196 -92 C234 -72 238 -42 231 -16 C220 8 170 10 130 2 C92 -8 64 -16 40 -14 C10 -8 -30 -2 -52 -8 C-68 -20 -62 -60 -56 -92Z" fill="$INK" stroke-width="10"/>
<path d="M98 -62 C104 -88 126 -98 152 -97 C192 -94 214 -74 215 -50 C190 -38 130 -50 98 -62Z M-48 -36 C-10 -42 20 -48 46 -46 C100 -34 160 -22 217 -32 C217 -13 200 -6 178 -6 C130 -7 92 -24 52 -30 C20 -28 -20 -16 -47 -19Z" stroke="none"/>
<path d="M2 -160 Q18 -168 32 -156 M8 -138 Q28 -148 46 -134 M22 -117 Q42 -128 62 -112 M40 -98 Q58 -106 74 -94" fill="none" stroke="$PAPER" stroke-width="11"/><path d="M-32 -92 L-8 -64 M-8 -96 L14 -68" stroke="$LEG" stroke-width="11"/></g>
X
}
leg(){ # x top ground mirror
cat <<X
<g transform="translate($1 0) scale($4 1)"><path d="M-34 $2 H34 L30 $(($3-215)) H-28Z" fill="$LEG" stroke-width="15"/><path d="M-14 $(($3-258)) Q2 $(($3-268)) 16 $(($3-259))" fill="none" stroke-width="8"/>
<path d="M-44 $(($3-236)) C-24 $(($3-224)) 16 $(($3-226)) 38 $(($3-238)) C60 $(($3-240)) 62 $(($3-212)) 46 $(($3-202)) C58 $(($3-186)) 52 $(($3-166)) 40 $(($3-160)) L-40 $(($3-160)) C-52 $(($3-170)) -56 $(($3-186)) -44 $(($3-200)) C-62 $(($3-212)) -62 $(($3-236)) -44 $(($3-236))Z" stroke-width="13"/><path d="M-36 $(($3-190)) Q0 $(($3-180)) 40 $(($3-192))" fill="none" stroke="$LEG" stroke-width="10"/></g>
X
}
arm(){ # path  : tube
 echo "<path d=\"$1\" fill=\"none\" stroke-width=\"66\"/><path d=\"$1\" fill=\"none\" stroke=\"$SLEEVE\" stroke-width=\"36\"/>"; [ -n "$2" ] && [ -n "$CUFF" ] && echo "<path d=\"$2\" fill=\"none\" stroke=\"$CUFF\" stroke-width=\"11\" stroke-linecap=\"butt\"/>"; }
fist(){ # x y rot sx : fingers wrap a vertical shaft at x=0, wrist to the right
cat <<X
<g transform="translate($1 $2) rotate($3) scale($4 1)" stroke-width="13"><path d="M-20 -62 C10 -74 48 -66 66 -44 C86 -20 84 34 62 54 C40 74 0 74 -22 64Z"/>
<path d="M22 28 H-26 C-50 29 -50 61 -26 63 L16 62 C34 58 36 32 22 28Z"/><path d="M28 -4 H-34 C-58 -3 -58 29 -34 30 L22 30 C42 26 42 -2 28 -4Z"/><path d="M28 -36 H-36 C-60 -35 -60 -4 -36 -3 L22 -3 C42 -7 42 -34 28 -36Z"/>
<path d="M54 -22 C50 -52 28 -74 0 -84 C-22 -90 -36 -68 -20 -56 C-4 -46 10 -38 18 -20"/>
<path d="M62 -46 C78 -62 102 -50 102 -30 C116 -10 114 22 98 36 C94 58 70 62 60 48 C74 20 74 -14 62 -46Z"/></g>
X
}
openhand(){ # x y rot sx
cat <<X
<g transform="translate($1 $2) rotate($3) scale($4 1)" stroke-width="13"><path d="M-40 24 C-56 44 -60 74 -58 104 C-58 132 -50 146 -34 150 C-32 172 -20 184 -4 178 C6 198 32 198 40 180 C47 164 48 140 46 118 C62 130 82 126 84 108 C84 92 68 84 64 66 C58 44 48 30 38 20Z"/>
<path d="M-34 148 C-36 124 -32 106 -27 92 M-5 176 C-10 146 -8 120 -2 100 M46 118 C36 108 30 96 34 80" fill="none" stroke-width="11"/><path d="M-42 26 C-56 16 -54 -10 -36 -12 C-12 -4 14 -6 34 -14 C54 -14 54 12 40 22 C14 14 -14 16 -42 26Z"/></g>
X
}
# hats: local frame, brow at y=0, head about 320 wide, front to the left
hat(){ # kind x y scale flip rot
 local s=$(awk "BEGIN{print 16/$4}") t=$(awk "BEGIN{print 9/$4}"); 
 echo "<g id=\"hat\" transform=\"translate($2 $3) rotate($6) scale($(awk "BEGIN{print $4*$5}") $4)\" stroke-width=\"$s\">"
 case $1 in
 flat) D='M-214 10 C-236 -40 -130 -112 0 -132 C130 -146 236 -92 232 36 C230 66 204 80 180 62 C110 8 -40 -14 -214 10Z'
 cat <<X
<path d="M-120 -40 C-200 -40 -258 -20 -286 10 C-292 32 -230 42 -170 34 C-110 28 -60 16 -10 2Z" fill="$BRIM"/><path d="$D" fill="$HAT"/><clipPath id="hatclip"><path d="$D"/></clipPath><g clip-path="url(#hatclip)">$HATDECO</g><path d="M-196 4 C-100 -22 -50 -84 4 -132 M4 -132 C120 -122 186 -50 190 62" fill="none" stroke-width="$t"/><path d="$D" fill="none"/><path d="M-12 -134 Q6 -146 26 -134" fill="none"/>
X
 ;;
 snap) D='M-160 14 C-176 -70 -146 -128 -92 -144 C-20 -164 82 -158 132 -108 C172 -66 180 -8 174 52 C60 0 -60 -10 -160 14Z'
 cat <<X
<path d="$D" fill="$HAT"/><clipPath id="hatclip"><path d="$D"/></clipPath><g clip-path="url(#hatclip)">$HATDECO</g><path d="M84 -132 C112 -110 124 -50 122 26" fill="none" stroke-width="$t"/><ellipse cx="94" cy="-72" rx="5" ry="10" stroke-width="$t"/><path d="$D" fill="none"/>
<path d="M-168 -2 C-204 -14 -252 -2 -284 20 C-296 40 -276 52 -250 48 C-200 36 -90 22 0 30 C70 36 130 52 176 74 L178 34 C70 -14 -60 -26 -168 -2Z" fill="$BRIM"/><path d="M-256 28 Q-190 8 -110 6" fill="none" stroke-width="$t" stroke="$HATACC"/>
X
 ;;
 beanie) D='M-160 -10 C-176 -110 -92 -160 6 -160 C112 -160 184 -96 180 20Z'
 cat <<X
<path d="$D" fill="$HAT"/><clipPath id="hatclip"><path d="$D"/></clipPath><g clip-path="url(#hatclip)">$HATDECO</g><path d="$D" fill="none"/>
<path d="M-176 -46 C-60 -76 90 -66 194 -22 C208 -8 206 26 194 42 C90 0 -60 -10 -170 20 C-188 10 -190 -30 -176 -46Z" fill="$BRIM"/><path d="M-140 -38 L-137 -6 M-100 -46 L-97 -16 M-58 -50 L-56 -22 M-14 -52 L-13 -24 M30 -50 L30 -20 M74 -44 L73 -14 M116 -34 L113 -4 M156 -22 L152 10" stroke="$HATACC" stroke-width="$t"/>
<path d="M-26 -160 C-46 -172 -40 -198 -20 -198 C-14 -220 16 -222 24 -202 C46 -204 54 -178 38 -166 C36 -146 -14 -142 -26 -160Z" fill="$CREAM"/>
X
 ;;
 santa) cat <<X
<path d="M-164 -20 C-130 -130 -40 -204 60 -196 C176 -186 226 -96 244 18 C200 6 184 -26 170 -46 C172 -20 176 10 176 30Z" fill="$HAT"/><path d="M96 -120 C126 -100 146 -74 170 -46" fill="none" stroke-width="$t"/>
<path d="M-182 -34 C-150 -62 -120 -50 -96 -62 C-60 -78 -40 -60 -10 -66 C30 -72 50 -52 84 -52 C120 -54 134 -30 164 -28 C196 -22 206 6 190 26 C176 48 150 32 130 24 C100 26 86 4 56 6 C20 10 6 -8 -26 -4 C-60 6 -80 0 -108 10 C-140 26 -196 24 -192 -2 C-194 -14 -190 -26 -182 -34Z" fill="$CREAM"/>
<path transform="translate(236 24) scale(1.35) translate(-236 -24)" d="M208 22 C196 4 216 -14 234 -6 C250 -20 274 -4 268 14 C286 28 272 52 254 48 C242 66 214 60 214 44 C200 42 198 30 208 22Z" fill="$CREAM"/>
X
 ;;
 pumpkin) cat <<X
<path d="M-6 -140 C-10 -166 -20 -178 -28 -188 L10 -200 C14 -180 18 -160 26 -142Z" fill="$ALT2"/>
<path d="M-178 20 C-192 -60 -160 -130 -90 -134 C-60 -156 -30 -152 0 -142 C40 -156 76 -152 100 -132 C172 -120 200 -50 190 48 L150 16 L118 38 L78 4 L38 24 L0 -2 L-40 20 L-78 0 L-118 26 L-148 4Z" fill="$HAT"/>
<path d="M-90 -132 C-130 -90 -130 -40 -122 6 M100 -130 C140 -90 146 -40 142 6" fill="none" stroke="$BRIM" stroke-width="$t"/>
<path d="M-62 -78 L-34 -108 L-16 -74Z M26 -74 L48 -106 L74 -70Z M-72 -52 C-40 -44 -30 -44 -18 -46 L-10 -32 L6 -45 C40 -44 60 -44 86 -48 C70 -12 30 -6 4 -8 C-30 -6 -60 -18 -72 -52Z" transform="translate(0 -22)" fill="$INK" stroke="none"/>
X
 ;;
 rain) cat <<X
<path d="M-128 -10 C-136 -90 -90 -146 4 -150 C98 -150 146 -96 150 10Z" fill="$HAT"/><path d="M4 -150 C-24 -110 -34 -70 -34 -30 M4 -150 C52 -116 66 -70 68 -26" fill="none" stroke-width="$t"/>
<path d="M-134 -46 C-50 -70 70 -66 154 -36 C196 -10 226 40 244 88 C240 104 226 104 212 96 C130 30 -20 0 -140 22 C-180 30 -214 44 -232 44 C-246 34 -240 20 -226 8 C-196 -16 -166 -34 -134 -46Z" fill="$BRIM"/><path d="M-196 14 C-70 -26 100 -14 196 58" fill="none" stroke="$HATACC" stroke-width="$t"/>
X
 ;;
 straw) cat <<X
<g transform="scale(1.4 1)"><path d="M-124 -14 C-130 -90 -116 -138 -70 -146 C-30 -150 -20 -132 6 -132 C34 -134 50 -152 88 -144 C134 -132 146 -80 144 4Z" fill="$HAT"/><path d="M-128 -58 C-40 -80 60 -76 146 -44 L146 0 L-126 -10Z" fill="$MAIN"/></g>
<path d="M-134 -24 C-50 -44 70 -40 150 -8 C200 10 250 26 266 48 C262 68 230 68 200 62 C110 20 -30 4 -150 26 C-190 34 -240 40 -252 24 C-250 4 -190 -12 -134 -24Z" fill="$HAT"/><path d="M-206 16 C-80 -14 90 -6 214 44 M-112 -122 L-84 -100 M-56 -120 L-84 -98 M92 -120 L120 -98 M148 -116 L120 -94" fill="none" stroke="$BRIM" stroke-width="$t"/>
X
 ;; esac; echo "</g>"; }
# garments: outline, neckline
G4='M430 698 C474 750 540 776 632 772 C740 766 830 700 852 604 C894 640 916 700 912 768 C908 866 850 950 640 958 C500 958 442 900 428 820 C420 770 416 726 430 698Z'
N4='M430 698 C474 750 540 776 632 772 C740 766 830 700 852 604'
G5='M250 744 C330 794 420 812 530 808 C680 800 780 740 812 622 C858 660 878 730 872 786 C850 880 740 936 590 936 C450 936 350 902 306 846Z'
N5='M250 744 C330 794 420 812 530 808 C680 800 780 740 812 622'
garment(){ cat <<X
<clipPath id="cloth"><path d="$1"/></clipPath><g id="outfit"><path d="$1" fill="$MAIN"/><g clip-path="url(#cloth)">$3</g><path d="$1" fill="none"/><path d="$2" fill="none"/></g>
X
}
# decoration helpers; every one takes the character number first. Button line cx, dip y, hem y.
geo(){ if [ $1 = 4 ]; then CX=640 DIP=772 HEM=952 NK="$N4"; else CX=560 DIP=808 HEM=932 NK="$N5"; fi; }
trim(){ # char offset colour width : band parallel to neckline
 geo $1; echo "<path d=\"M396 580 L${NK#M} L$([ $1 = 4 ] && echo 884 500 || echo 846 510)\" transform=\"translate(0 $2)\" fill=\"none\" stroke=\"$3\" stroke-width=\"$4\" stroke-linecap=\"butt\"/>"; }
hem(){ local y=0; [ $1 = 5 ] && echo "<path d=\"M290 $((846-$2)) C340 $((902-$2)) 450 $((936-$2)) 590 $((936-$2)) C740 $((936-$2)) 850 $((880-$2)) 890 $((770-$2))\" fill=\"none\" stroke=\"$3\" stroke-width=\"$4\"/>" || echo "<path d=\"M410 $((820-$2)) C450 $((910-$2)) 520 $((958-$2)) 640 $((958-$2)) C840 $((952-$2)) 905 $((870-$2)) 925 $((768-$2))\" fill=\"none\" stroke=\"$3\" stroke-width=\"$4\"/>"; }
front(){ geo $1; echo "<path d=\"M$CX $((DIP-10)) Q$((CX+8)) $(((DIP+HEM)/2)) $((CX+2)) $((HEM+10))\" fill=\"none\" stroke-width=\"$3\" stroke=\"$2\"/>"; }
buttons(){ geo $1; local y; for y in $2; do echo "<circle cx=\"$((CX+5))\" cy=\"$((DIP+y))\" r=\"10\" fill=\"$ACC\" stroke-width=\"7\"/>"; done; }
lapels(){ # char lapelcolour shirt tie
 geo $1; local b=$((HEM-28)) sy=1.0 sx=1; [ $1 = 4 ] && { b=$((HEM-34)); sx=.98 sy=1.12; }; echo "<g transform=\"translate($((CX+2)) $b) scale($sx $sy)\" stroke-width=\"12\"><path d=\"M-160 -190 L0 0 L170 -230 V-260 H-160Z\" fill=\"$3\"/>"
 [ -n "$4" ] && echo "<path d=\"M-26 -140 L-28 -96 L-14 -76 L-24 -32 L1 -2 L25 -32 L14 -76 L28 -96 L26 -140Z\" fill=\"$4\" stroke-width=\"10\"/>$5"
 echo "<path d=\"M-300 -260 L-134 -200 L0 -2 L-128 -34 L-152 -72 L-122 -82 L-168 -92Z\" fill=\"$2\"/><path d=\"M160 -300 L226 -190 L166 -138 L190 -108 L3 -2 L76 -114 L140 -210Z\" fill=\"$2\"/></g><circle cx=\"$((CX+2))\" cy=\"$((b+6))\" r=\"10\" fill=\"$ACC\" stroke-width=\"7\"/>"; }
collar(){ # char colour : open shirt collar
 geo $1; echo "<g transform=\"translate($CX $DIP)\" stroke-width=\"12\"><path d=\"M-150 -80 L-128 8 L-62 60 L2 6 L-10 -40Z\" fill=\"$2\"/><path d=\"M170 -110 L150 -2 L70 58 L2 6 L10 -40Z\" fill=\"$2\"/></g>"; }
vee(){ # char fill trim
 geo $1; local d=66; [ $1 = 4 ] && d=98; echo "<path d=\"M$((CX-140)) $((DIP-70)) L$CX $((DIP+d)) L$((CX+150)) $((DIP-90))Z\" fill=\"$2\" stroke-width=\"40\"/><path d=\"M$((CX-140)) $((DIP-70)) L$CX $((DIP+d)) L$((CX+150)) $((DIP-90))\" fill=\"$2\" stroke=\"$3\" stroke-width=\"17\"/>"; }
at(){ # char list "x,y,scale,rot" motif  -- positions are per-character
 local p; for p in $2; do IFS=, read a b c d <<<"$p"; echo "<g transform=\"translate($a $b) rotate(${d:-0}) scale($c)\">$3</g>"; done; }
P4a="478 812"; 
band(){ [ $1 = 4 ] && echo "462,812,.8,30 528,858,.8,14 604,876,.8,2 684,868,.8,-10 760,832,.8,-26 830,768,.8,-42" || echo "340,838,.62,22 416,868,.62,10 498,878,.62,2 580,876,.62,-6 662,856,.62,-18 738,816,.62,-32 806,752,.62,-46"; }
scatter(){ [ $1 = 4 ] && echo "470,790,.9 556,900,1 520,830,.62 700,830,1 742,912,.7 800,752,.95 850,850,1 864,690,.65 616,836,.0" || echo "338,834,.9 416,872,.72 490,908,.9 646,846,.95 720,900,.75 744,776,.72 806,828,.95 836,712,.8"; }
chest(){ [ $1 = 4 ] && echo "${2:-794,810,1}" || echo "${3:-776,796,1}"; }
flake(){ echo "<path d=\"M0 -28 V28 M-24 -14 L24 14 M-24 14 L24 -14 M-8 -24 L0 -16 L8 -24 M-8 24 L0 16 L8 24\" fill=\"none\" stroke=\"$1\" stroke-width=\"8\"/>"; }
flower(){ echo "<g fill=\"$1\" stroke=\"none\"><circle cy=\"-17\" r=\"13\"/><circle cx=\"16\" cy=\"-5\" r=\"13\"/><circle cx=\"10\" cy=\"14\" r=\"13\"/><circle cx=\"-10\" cy=\"14\" r=\"13\"/><circle cx=\"-16\" cy=\"-5\" r=\"13\"/><circle r=\"9\" fill=\"$2\"/></g>"; }
heart(){ echo "<path d=\"M0 28 C-50 -6 -30 -38 0 -14 C30 -38 50 -6 0 28Z\" fill=\"$1\" stroke-width=\"${2:-8}\"/>"; }
shamrock(){ echo "<g fill=\"$1\" stroke=\"none\"><circle cy=\"-17\" r=\"15\"/><circle cx=\"-17\" cy=\"5\" r=\"15\"/><circle cx=\"17\" cy=\"5\" r=\"15\"/><path d=\"M-4 0 H4 Q4 22 16 32 L6 36 Q-6 20 -4 0Z\"/></g>"; }
leaf(){ echo "<path d=\"M0 -36 L9 -18 L20 -24 L17 -6 L34 -10 L27 2 L34 9 L12 18 L14 25 L3 22 V40 H-3 V22 L-14 25 L-12 18 L-34 9 L-27 2 L-34 -10 L-17 -6 L-20 -24 L-9 -18Z\" fill=\"$1\" stroke=\"none\"/>"; }
star(){ echo "<path d=\"M0 -28 L8 -9 L28 -8 L12 5 L18 25 L0 13 L-18 25 L-12 5 L-28 -8 L-8 -9Z\" fill=\"$1\" stroke=\"none\"/>"; }
crest(){ echo "<path d=\"M-28 -32 Q0 -24 28 -32 V4 Q24 28 0 38 Q-24 28 -28 4Z\" fill=\"$1\" stroke-width=\"9\"/><path d=\"M-14 -12 L14 14 M14 -12 L-14 14\" stroke-width=\"7\"/>"; }
plaid(){ # colour1 colour2 bbox-ish: diagonal weave
 local i; echo "<g fill=\"none\" stroke=\"$1\" stroke-width=\"${3:-20}\">"; for i in $(seq -400 110 1300); do echo "<path d=\"M$i -300 L$((i+260)) 1000\"/>"; done; for i in $(seq -300 100 1100); do echo "<path d=\"M-400 $((i+130)) L1000 $((i-110))\"/>"; done; echo "</g><g fill=\"none\" stroke=\"$2\" stroke-width=\"5\">"; for i in $(seq -350 110 1300); do echo "<path d=\"M$i -300 L$((i+260)) 1000\"/>"; done; for i in $(seq -250 100 1100); do echo "<path d=\"M-400 $((i+130)) L1000 $((i-110))\"/>"; done; echo "</g>"; }
argyle(){ local x y; echo "<g stroke=\"none\" fill=\"$1\">"; for y in 600 720 840 960; do for x in $(seq 360 90 990); do echo "<path d=\"M$x $((y-60)) l45 60 l-45 60 l-45 -60z\"/>"; done; done; echo "</g><g fill=\"none\" stroke=\"$2\" stroke-width=\"5\">"; for x in $(seq -990 90 1300); do echo "<path d=\"M$x -240 l930 1240\"/>"; done; for x in $(seq -1020 90 1300); do echo "<path d=\"M$x 1000 l930 -1240\"/>"; done; echo "</g>"; }
