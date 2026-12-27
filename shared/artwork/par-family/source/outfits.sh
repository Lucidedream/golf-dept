SEASONS="00 01 02 03 04 05 06 07 08 09 10 11 12"
clearv(){ SHADES= OUTFIT4= OUTFIT5= HATDECO= NOSCRIPT= CUFF= ALT2=; PAPER=#fef9f5; CREAM=#fff5dd; HAT4=flat; HAT5=snap; }
pal(){ DIR=$1; NAME=$2; INK=$3; MAIN=$4; ALT=$5; ACC=$6; BG=$7; HAT=$4; BRIM=$5; HATACC=$6; LEG=$6; SLEEVE=$4; CUFF=$6; OUTFIT4=o_$8; OUTFIT5=o_$8; }
season_00(){ DIR=00-classic NAME=Classic INK=#104a2a MAIN=#d24428 ALT=#d24428 ACC=#d24428 HAT=#d24428 BRIM=#d24428 HATACC=#fef9f5 LEG=#d24428 SLEEVE=#d24428 BG=#ffe3a1; }

season_01(){ pal 01-fresh-start "Fresh Start" "#102c4b" "#224e77" "#7fb2d3" "#b5d4e5" "#b4d7ea" 01; HAT4=beanie HAT5=beanie HATACC=#102c4b HATDECO='<path d="M-190 -84 L-150 -108 L-110 -84 L-70 -108 L-30 -84 L10 -108 L50 -84 L90 -108 L130 -80 L170 -100 L200 -70" fill="none" stroke="#fff5dd" stroke-width="10"/>'; }
o_01(){ if [ $1 = 4 ]; then trim 4 22 "$INK" 64; trim 4 18 "$CREAM" 46; trim 4 98 "$ALT" 76; at 4 "$(band 4)" "$(flake "$PAPER")"; hem 4 6 "$CREAM" 20
 else trim 5 30 "$INK" 14; trim 5 66 "$ALT" 12; hem 5 26 "$INK" 10; trim 5 14 "$ALT" 28; front 5 "$INK" 24; front 5 "$CREAM" 9; at 5 "786,800,1.05" "$(flake "$PAPER")"; fi; }

season_02(){ pal 02-love-of-the-game "Love of the Game" "#5f1731" "#9f2946" "#f08c9e" "#ffe2ae" "#f6b9bf" 02; LEG=#f08c9e SLEEVE=#f08c9e HATDECO="$(at x "134,-40,.72,12" "$(heart '#ffe2ae' 9)")"; H5='HATDECO="$(at x "46,-84,1,-8" "$(heart "#ffe2ae" 9)")"'; }
o_02(){ if [ $1 = 4 ]; then argyle "$ALT" "$CREAM"; vee 4 "$CREAM" "$INK"; vee 4 "$CREAM" "$ALT"; hem 4 6 "$INK" 42; hem 4 4 "$ALT" 24; at 4 "808,800,1.2,-8" "$(heart "$ACC")"
 else trim 5 14 "$INK" 58; trim 5 10 "$ALT" 42; hem 5 4 "$INK" 38; hem 5 2 "$ALT" 24; front 5 "$INK" 10; buttons 5 "44 82"; at 5 "776,796,1.35,-10" "$(heart "$ACC")"; fi; }

season_03(){ pal 03-lucky-links "Lucky Links" "#073f30" "#078657" "#0a6b49" "#f6bc40" "#f6dc90" 03; NOSCRIPT=1 HATDECO="$(at x "50,-74,1.35,8" "$(shamrock '#f6bc40')")"; H5='HATDECO="$(at x "-44,-76,1.3,0" "$(shamrock "#f6bc40")")"'; }
o_03(){ if [ $1 = 4 ]; then vee 4 "$CREAM" "$ACC"; geo 4; echo "<path d=\"M612 762 L640 786 L668 762 L662 812 L640 840 L620 812Z\" fill=\"$MAIN\" stroke-width=\"9\"/>"; front4half; buttons 4 "128 160"; hem 4 14 "$ACC" 11; at 4 "806,800,1.35,-10" "$(shamrock "$PAPER")"
 else trim 5 66 "$CREAM" 34; trim 5 66 "$ACC" 11; hem 5 10 "$ACC" 14; collar 5 "$CREAM"; at 5 "822,808,1.1,-12" "$(shamrock "$ACC")"; fi; }
front4half(){ echo "<path d=\"M640 878 L644 960\" stroke-width=\"9\"/>"; }

season_04(){ pal 04-masters "The Masters" "#073e2d" "#008856" "#00a36a" "#ffe04b" "#ffdd54" 04; }
o_04(){ if [ $1 = 4 ]; then lapels 4 "$ALT" "$PAPER" "$ACC"; echo "<path d=\"M790 838 L846 814\" stroke=\"$ACC\" stroke-width=\"11\"/><path d=\"M470 884 L516 912\" stroke=\"$ACC\" stroke-width=\"11\"/>"
 else echo "<path d=\"M200 600 H900 V960 H200Z\" fill=\"$PAPER\" stroke=\"none\"/>"; trim 5 14 "$INK" 50; trim 5 10 "$MAIN" 34; hem 5 16 "$MAIN" 13; front 5 "$INK" 24; front 5 "$ACC" 9; echo "<g transform=\"translate(748 822) rotate(-24)\"><rect x=\"-52\" y=\"-22\" width=\"104\" height=\"44\" rx=\"5\" fill=\"$ACC\" stroke-width=\"9\"/><path d=\"M-32 -4 H32 M-32 9 H12\" stroke-width=\"6\"/></g><path d=\"M366 850 L426 868\" stroke=\"$MAIN\" stroke-width=\"12\"/>"; fi; }

season_05(){ pal 05-pga-championship "PGA Championship" "#081f3a" "#173e67" "#2a5c86" "#e3af53" "#e6bc6a" 05; BRIM=#e3af53; }
o_05(){ if [ $1 = 4 ]; then lapels 4 "$ALT" "$PAPER" "$ACC"; at 4 "820,796,.95,-10" "$(crest "$ACC")"; for p in "560 900" "716 900"; do echo "<circle cx=\"${p% *}\" cy=\"${p#* }\" r=\"10\" fill=\"$ACC\" stroke-width=\"7\"/>"; done
 else trim 5 14 "$INK" 48; trim 5 10 "$ALT" 32; trim 5 72 "$INK" 40; trim 5 72 "$ACC" 22; front 5 "$INK" 24; front 5 "$ACC" 9; at 5 "828,808,.8,-12" "$(crest "$ACC")"; fi; }

season_06(){ pal 06-us-open "U.S. Open" "#0b274a" "#143f75" "#d92e42" "#d92e42" "#acd3f4" 06; HAT=#fdfbf4 HATACC=#143f75; LEG=#d92e42 CUFF=#fdfbf4; }
o_06(){ if [ $1 = 4 ]; then echo "<path d=\"M300 560 H1000 V980 H300Z\" fill=\"$MAIN\" stroke=\"none\"/>"; hem 4 40 "$PAPER" 100; hem 4 16 "$ALT" 18; hem 4 48 "$ALT" 18; hem 4 80 "$ALT" 18; vee 4 "$PAPER" "$INK"; vee 4 "$PAPER" "$ALT"; at 4 "476,796,.75,-6 758,800,.8,8 818,752,.8,-8 864,690,.65,6" "$(star "$PAPER")"
 else echo "<path d=\"M200 600 H900 V960 H200Z\" fill=\"$PAPER\" stroke=\"none\"/>"; hem 5 10 "$ALT" 18; hem 5 44 "$ALT" 16; trim 5 24 "$INK" 90; trim 5 22 "$MAIN" 74; at 5 "330,808,.62 408,832,.62 640,824,.62 712,790,.62 772,738,.62 816,674,.55" "$(star "$PAPER")"; collar 5 "$PAPER"; fi; }

season_07(){ pal 07-the-open "The Open" "#032d46" "#00638a" "#176f92" "#ffdd22" "#69cbd1" 07; HAT=#ffdd22 BRIM=#00638a HATACC=#032d46 HAT4=rain; }
o_07(){ if [ $1 = 4 ]; then echo "<path d=\"M300 560 H1000 V980 H300Z\" fill=\"$ACC\" stroke=\"none\"/>"; trim 4 104 "$INK" 12; collar 4 "$MAIN"; echo "<path d=\"M676 850 Q684 910 678 970\" fill=\"none\" stroke-width=\"9\"/>"; for y in 868 916; do echo "<path d=\"M622 $y H664\" stroke-width=\"13\"/><circle cx=\"616\" cy=\"$y\" r=\"9\" fill=\"$MAIN\" stroke-width=\"7\"/>"; done; echo "<path d=\"M766 900 L842 866\" stroke-width=\"13\"/>"
 else trim 5 14 "$INK" 62; trim 5 10 "$ACC" 46; hem 5 24 "$ACC" 13; front 5 "$INK" 26; front 5 "$ACC" 10; echo "<path d=\"M700 872 L752 846\" stroke=\"$ACC\" stroke-width=\"12\"/>"; fi; SLEEVE=$ACC; }

season_08(){ pal 08-endless-summer "Endless Summer" "#063f4a" "#07b2a6" "#0a8f8c" "#ff7553" "#ffdf6c" 08; SHADES=1 HAT=#ff7553 BRIM=#07b2a6 HATACC=#fef9f5 LEG=#ffd349 HAT5=straw; H5='HAT=#ffebaa BRIM=#c98f2e'; HATDECO="$(at x "144,-34,.95,0" "$(flower '#ffd349' '#fef9f5')")"; }
o_08(){ local l="$(scatter $1)" i=0 p; for p in $l; do i=$((i+1)); case $((i%3)) in 0) at $1 "$p" "$(flower "$PAPER" "#ffd349")";; 1) at $1 "$p" "$(flower "#ffd349" "$ACC")";; 2) at $1 "$p" "$(flower "$ACC" "#ffd349")";; esac; done; front $1 "$INK" 9; collar $1 "#ffebaa"; }

season_09(){ pal 09-club-championship "The Club Championship" "#102f24" "#743032" "#24553c" "#e8b95a" "#ddc288" 09; HAT=#743032 NOSCRIPT=1 SLEEVE=#743032 HATDECO="<path d=\"M-230 4 C-100 -30 100 -20 210 60\" fill=\"none\" stroke=\"#e8b95a\" stroke-width=\"10\"/>$(at x "50,-76,1.05,6" "$(crest '#e8b95a')")"; H5='HATDECO="$(at x "-44,-78,1,0" "$(crest "#e8b95a")")"'; }
o_09(){ if [ $1 = 4 ]; then vee 4 "$CREAM" "$INK"; vee 4 "$CREAM" "$ACC"; echo "<path d=\"M612 762 L668 762 L654 798 L664 836 L640 862 L618 836 L628 798Z\" fill=\"$ALT\" stroke-width=\"9\"/><path d=\"M630 822 L652 808 M634 840 L658 824\" stroke=\"$ACC\" stroke-width=\"6\"/>"; front4half; buttons 4 "130 162"; hem 4 12 "$ACC" 11; at 4 "812,796,1.1,-10" "$(crest "$ACC")"
 else MAIN=$ALT; echo "<path d=\"M200 600 H900 V960 H200Z\" fill=\"$ALT\" stroke=\"none\"/>"; lapels 5 "#418059" "$CREAM" "#743032" "<path d=\"M-12 -52 L14 -66 M-16 -34 L18 -50\" stroke=\"$ACC\" stroke-width=\"7\"/>"; at 5 "806,800,.85,-12" "$(crest "$ACC")"; echo "<path d=\"M650 900 L700 884\" stroke=\"$ACC\" stroke-width=\"11\"/>"; fi; }

season_10(){ pal 10-spooky-links "Spooky Links" "#261c34" "#4a3560" "#372643" "#fe852e" "#b7a2d7" 10; HAT=#fe852e BRIM=#c25a16 ALT2=#5f8a4c HAT4=pumpkin HAT5=pumpkin; }
o_10(){ geo $1; if [ $1 = 4 ]; then lapels 4 "$ACC" "$PAPER" "" ; echo "<path d=\"M640 800 L596 776 V828Z M640 800 L684 776 V828Z\" fill=\"$ACC\" stroke-width=\"10\"/><circle cx=\"640\" cy=\"802\" r=\"11\" fill=\"$ACC\" stroke-width=\"8\"/>"; at 4 "852,836,.85,-10" "<path d=\"M-36 -8 Q-24 -26 -10 -10 L-7 -20 L0 -13 L7 -20 L10 -10 Q24 -26 36 -8 Q22 -6 20 6 Q10 0 0 14 Q-10 0 -20 6 Q-22 -6 -36 -8Z\" fill=\"$PAPER\" stroke=\"none\"/>"
 else trim 5 14 "$INK" 44; trim 5 10 "$ACC" 28; for o in 52 84 114; do echo "<path d=\"M$((CX-22)) $((DIP+o)) C$((CX-90)) $((DIP+o+2)) $((CX-150)) $((DIP+o-12)) $((CX-196)) $((DIP+o-34)) M$((CX+28)) $((DIP+o-1)) C$((CX+110)) $((DIP+o-8)) $((CX+170)) $((DIP+o-40)) $((CX+226)) $((DIP+o-88))\" fill=\"none\" stroke=\"$CREAM\" stroke-width=\"14\"/>"; done; front 5 "$CREAM" 16; fi; }

season_11(){ pal 11-thanksgiving "Thanksgiving" "#49261f" "#b84d28" "#db602f" "#f9b647" "#ffd192" 11; NOSCRIPT=1 HATDECO="$(plaid '#db602f' '#f9b647' 18)$(at x "50,-74,1.2,8" "$(leaf '#fff5dd')")"; H5='HATDECO="$(plaid "#db602f" "#f9b647" 18)$(at x "-44,-78,1.15,0" "$(leaf "#fff5dd")")"'; }
o_11(){ plaid "$ALT" "$ACC"; if [ $1 = 4 ]; then lapels 4 "#873c23" "$CREAM" "$ACC"; at 4 "830,800,1,-10" "$(leaf "$CREAM")"
 else front 5 "$INK" 10; collar 5 "$CREAM"; buttons 5 "44 86"; echo "<path d=\"M716 838 L798 794 L816 836 L776 874 L736 878Z\" fill=\"$MAIN\" stroke-width=\"10\"/>"; at 5 "766,836,.72,-20" "$(leaf "$CREAM")"; fi; }

season_12(){ pal 12-christmas "Christmas" "#113e32" "#186446" "#ce303a" "#ce303a" "#c1e0ce" 12; HAT=#ce303a HAT4=santa HAT5=santa CUFF=#fff5dd; H5="SLEEVE=#ce303a"; }
o_12(){ if [ $1 = 4 ]; then trim 4 12 "$CREAM" 34; trim 4 98 "$CREAM" 100; trim 4 98 "$ALT" 78; at 4 "$(band 4)" "$(flake "$PAPER")"; hem 4 4 "$CREAM" 18
 else echo "<path d=\"M200 600 H900 V960 H200Z\" fill=\"$ALT\" stroke=\"none\"/>"; trim 5 18 "$INK" 66; trim 5 14 "$CREAM" 50; front 5 "$INK" 50; front 5 "$CREAM" 30; hem 5 6 "$INK" 84; echo "<rect x=\"524\" y=\"878\" width=\"80\" height=\"50\" rx=\"7\" fill=\"#f6bc40\" stroke-width=\"10\"/><path d=\"M550 903 H584\" stroke-width=\"11\"/>"; fi; }
