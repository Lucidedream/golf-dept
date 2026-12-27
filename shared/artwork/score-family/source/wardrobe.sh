# Monthly outfits for the score family. Palettes, hats and motifs come from the Par family's kit.
# Garments are drawn in one local frame (neckline dips to 0,0; hem near y=290; half width about 280)
# and then fitted to each animal by dress().
NECK='M-340 -110 C-230 -10 -110 4 0 4 C130 4 240 -40 350 -130'

fill(){ echo "<path d=\"M-400 -160 H400 V420 H-400Z\" fill=\"$1\" stroke=\"none\"/>"; }
yoke(){ echo "<path d=\"$NECK\" transform=\"translate(0 $1)\" fill=\"none\" stroke=\"$2\" stroke-width=\"$3\" stroke-linecap=\"butt\"/>"; } # offset colour width
edge(){ echo "<path d=\"M-340 90 C-290 230 -140 290 0 290 C160 290 300 230 350 80\" transform=\"translate(0 -$1)\" fill=\"none\" stroke=\"$2\" stroke-width=\"$3\" stroke-linecap=\"butt\"/>"; }
zip(){ echo "<path d=\"M0 -10 Q8 150 2 330\" fill=\"none\" stroke=\"$1\" stroke-width=\"$2\"/>"; }
studs(){ local y; for y in $1; do echo "<circle cx=\"5\" cy=\"$y\" r=\"11\" fill=\"${2:-$ACC}\" stroke-width=\"7\"/>"; done; }
shirtcollar(){ echo "<g stroke-width=\"12\"><path d=\"M-170 -80 L-136 14 L-66 70 L2 10 L-10 -50Z\" fill=\"$1\"/><path d=\"M190 -110 L158 6 L74 68 L2 10 L10 -50Z\" fill=\"$1\"/></g>"; }
vneck(){ echo "<path d=\"M-160 -90 L0 $3 L170 -110Z\" fill=\"$1\" stroke-width=\"42\"/><path d=\"M-160 -90 L0 $3 L170 -110\" fill=\"$1\" stroke=\"$2\" stroke-width=\"18\"/>"; } # fill trim depth
blazer(){ # lapel shirt tie button
 echo "<g transform=\"translate(0 206)\" stroke-width=\"12\"><path d=\"M-190 -220 L0 0 L200 -240 V-290 H-190Z\" fill=\"$2\"/>"
 [ -n "$3" ] && echo "<path d=\"M-26 -186 L-30 -128 L-15 -104 L-26 -44 L1 -6 L27 -44 L15 -104 L30 -128 L26 -186Z\" fill=\"$3\" stroke-width=\"10\"/>"
 echo "<path d=\"M-340 -300 L-150 -240 L0 -2 L-140 -36 L-166 -84 L-132 -96 L-184 -108Z\" fill=\"$1\"/><path d=\"M180 -340 L248 -220 L186 -156 L212 -122 L3 -2 L84 -134 L158 -246Z\" fill=\"$1\"/><path d=\"M0 0 Q6 60 2 130\" fill=\"none\"/></g><circle cx=\"2\" cy=\"216\" r=\"12\" fill=\"${4:-$ACC}\" stroke-width=\"7\"/>"; }
bow(){ echo "<g stroke-width=\"10\"><path d=\"M0 22 L-54 -8 V54Z M0 22 L54 -8 V54Z\" fill=\"$1\"/><circle cy=\"22\" r=\"13\" fill=\"$1\"/></g>"; }
pocket(){ echo "<path d=\"M118 176 L214 148\" stroke=\"$1\" stroke-width=\"13\"/>"; }
diamonds(){ echo "<g transform=\"translate(-560 -600)\">$(argyle "$1" "$2")</g>"; }
bat(){ echo "<path d=\"M-36 -8 Q-24 -26 -10 -10 L-7 -20 L0 -13 L7 -20 L10 -10 Q24 -26 36 -8 Q22 -6 20 6 Q10 0 0 14 Q-10 0 -20 6 Q-22 -6 -36 -8Z\" fill=\"$1\" stroke=\"none\"/>"; }
pinflag(){ echo "<path d=\"M-10 34 V-30\" stroke-width=\"8\"/><path d=\"M-8 -32 L30 -16 L-8 0Z\" fill=\"$1\" stroke-width=\"7\"/>"; }
brolly(){ echo "<path d=\"M-32 2 C-30 -40 30 -40 32 2 Q22 -8 11 2 Q0 -8 -11 2 Q-22 -8 -32 2Z\" fill=\"$1\" stroke-width=\"7\"/><path d=\"M0 2 V24 Q0 34 12 30\" fill=\"none\" stroke-width=\"7\"/>"; }
holly(){ echo "<g stroke-width=\"6\"><path d=\"M-2 4 Q-14 -18 -36 -16 Q-32 8 -2 4Z M2 4 Q14 -18 36 -16 Q32 8 2 4Z\" fill=\"#186446\"/><circle cx=\"-7\" cy=\"12\" r=\"9\" fill=\"#ce303a\"/><circle cx=\"9\" cy=\"14\" r=\"9\" fill=\"#ce303a\"/></g>"; }
ribs(){ local y; echo "<g fill=\"none\" stroke=\"$1\" stroke-width=\"17\"><path d=\"M0 20 V300\"/>"; for y in 60 112 164 216; do echo "<path d=\"M-34 $y Q-120 $((y+6)) -$((230-y/3)) $((y-34)) M34 $y Q130 $((y+2)) $((250-y/3)) $((y-46))\"/>"; done; echo "</g>"; }
lei(){ at x "-262,-14,1.15 -205,20,1.2 -140,38,1.2 74,40,1.2 140,24,1.2 204,-4,1.2 262,-44,1.15" "$(flower "$1" "$3")"; at x "-172,32,1.2 -105,46,1.2 -36,50,1.25 34,48,1.2 108,34,1.2 174,10,1.2 236,-24,1.15" "$(flower "$2" "$3")"; }
SPOT="152,112,1.35,-8"
ROW="-225,74,.9,20 -145,94,.9,10 -60,104,.9,4 25,105,.9,-2 110,94,.9,-10 190,68,.9,-18 262,28,.9,-28"
ALLOVER="-215,60,1 -128,140,.8 -92,30,.7 -56,222,1.05 74,84,1 156,196,1.05 214,76,.9 246,176,.7 62,250,.7 -186,206,.75"
STARS="-226,22,.8 -160,66,.8 -90,38,.8 -22,74,.8 50,42,.8 118,62,.8 186,18,.8 248,-6,.8"

# a_ is the knitwear and casual rail, b_ the jackets, c_ the Albatross's formal coats.
a_01(){ yoke 22 "$INK" 64; yoke 18 "$CREAM" 46; yoke 104 "$ALT" 84; at x "$ROW" "$(flake "$PAPER")"; edge 6 "$CREAM" 22; }
b_01(){ local y; for y in 60 118 176 234; do yoke $y "$INK" 10; done; yoke 12 "$ALT" 40; zip "$INK" 28; zip "$CREAM" 10; at x "$SPOT" "$(flake "$PAPER")"; edge 4 "$INK" 26; }
a_02(){ diamonds "$ALT" "$CREAM"; vneck "$CREAM" "$ALT" 120; edge 6 "$INK" 44; edge 4 "$ALT" 26; at x "$SPOT" "$(heart "$ACC")"; }
b_02(){ yoke 14 "$INK" 62; yoke 10 "$ALT" 46; edge 6 "$INK" 44; edge 4 "$ALT" 28; zip "$INK" 11; studs "76 134 192"; at x "150,122,1.7,-10" "$(heart "$ACC")"; }
a_03(){ yoke 92 "$CREAM" 46; yoke 92 "$ACC" 14; yoke 158 "$CREAM" 46; yoke 158 "$ACC" 14; edge 8 "$ACC" 16; shirtcollar "$CREAM"; at x "150,226,1.2,-8" "$(shamrock "$ACC")"; }
b_03(){ vneck "$CREAM" "$ACC" 150; echo "<path d=\"M-26 -20 H26 L16 26 L28 92 L0 128 L-28 92 L-16 26Z\" fill=\"$MAIN\" stroke-width=\"10\"/><path d=\"M0 170 V330\" stroke-width=\"10\"/>"; studs "206 248"; edge 10 "$ACC" 14; at x "$SPOT" "$(shamrock "$PAPER")"; }
a_04(){ fill "$PAPER"; yoke 14 "$INK" 56; yoke 10 "$MAIN" 40; edge 10 "$MAIN" 16; zip "$INK" 26; zip "$ACC" 10; echo "<g transform=\"translate(146 112) rotate(-10)\"><rect x=\"-60\" y=\"-26\" width=\"120\" height=\"52\" rx=\"6\" fill=\"$ACC\" stroke-width=\"9\"/><path d=\"M-38 -6 H38 M-38 9 H14\" stroke-width=\"7\"/></g>"; }
b_04(){ blazer "$ALT" "$PAPER" "$ACC"; at x "$SPOT" "$(pinflag "$ACC")"; pocket "$ACC"; }
a_05(){ yoke 14 "$INK" 54; yoke 10 "$ALT" 38; yoke 96 "$INK" 56; yoke 96 "$ACC" 36; zip "$INK" 26; zip "$ACC" 10; edge 8 "$ACC" 14; at x "156,190,1.1,-8" "$(crest "$ACC")"; }
b_05(){ blazer "$ALT" "$PAPER" "$ACC"; at x "$SPOT" "$(crest "$ACC")"; }
a_06(){ local i; fill "$PAPER"; for i in 8 44 80 116; do edge $i "$ALT" 18; done; yoke 40 "$INK" 134; yoke 36 "$MAIN" 118; at x "$STARS" "$(star "$PAPER")"; }
b_06(){ local i; edge 52 "$PAPER" 124; for i in 10 48 86; do edge $i "$ALT" 20; done; vneck "$PAPER" "$ALT" 100; at x "-190,50,.9 -120,110,.9 150,86,1 214,34,.9" "$(star "$PAPER")"; }
a_07(){ yoke 14 "$INK" 66; yoke 10 "$ACC" 50; diamonds2; edge 8 "$ACC" 18; zip "$INK" 26; zip "$ACC" 10; at x "$SPOT" "$(brolly "$ACC")"; }
diamonds2(){ local x; for x in -210 -130 -50 60 140 220; do echo "<path d=\"M$x 128 l24 34 l-24 34 l-24 -34z\" fill=\"$ALT\" stroke=\"$ACC\" stroke-width=\"6\"/>"; done; }
b_07(){ local y; fill "$ACC"; edge 30 "$INK" 10; shirtcollar "$MAIN"; echo "<path d=\"M2 60 V330\" stroke-width=\"10\"/>"; for y in 104 158 212; do echo "<path d=\"M-26 $y H28\" stroke-width=\"14\"/><circle cx=\"-32\" cy=\"$y\" r=\"10\" fill=\"$MAIN\" stroke-width=\"7\"/>"; done; echo "<path d=\"M112 176 L216 150 M-206 158 L-112 180\" stroke-width=\"13\"/>"; }
blooms(){ local i=0 p; for p in $ALLOVER; do i=$((i+1)); case $((i%3)) in 0) at x "$p" "$(flower "$PAPER" "#ffd349")";; 1) at x "$p" "$(flower "#ffd349" "$ACC")";; 2) at x "$p" "$(flower "$ACC" "#ffd349")";; esac; done; }
a_08(){ blooms; zip "$INK" 10; shirtcollar "#ffebaa"; }
b_08(){ local i; fill "$PAPER"; for i in 30 92 154 216; do edge $i "$MAIN" 30; done; lei "$ACC" "#ffd349" "$PAPER"; }
a_09(){ vneck "$CREAM" "$ACC" 150; echo "<path d=\"M-26 -20 H26 L16 26 L28 92 L0 128 L-28 92 L-16 26Z\" fill=\"$ALT\" stroke-width=\"10\"/><path d=\"M-14 60 L14 44 M-14 88 L16 72\" stroke=\"$ACC\" stroke-width=\"7\"/><path d=\"M0 170 V330\" stroke-width=\"10\"/>"; studs "206 248"; edge 10 "$ACC" 14; at x "$SPOT" "$(crest "$ACC")"; }
b_09(){ fill "$ALT"; blazer "#418059" "$CREAM" "#743032"; at x "$SPOT" "$(crest "$ACC")"; pocket "$ACC"; }
a_10(){ ribs "$CREAM"; }
b_10(){ blazer "$ACC" "$PAPER" ""; bow "$ACC"; at x "186,200,1.4,-8" "$(bat "$PAPER")"; }
a_11(){ plaid "$ALT" "$ACC"; zip "$INK" 11; shirtcollar "$CREAM"; studs "96 154 212"; at x "$SPOT" "$(leaf "$CREAM")"; }
b_11(){ yoke 20 "$INK" 56; yoke 16 "$ACC" 40; yoke 108 "$INK" 88; yoke 108 "$ALT" 72; at x "$ROW" "$(leaf "$CREAM")"; edge 6 "$ACC" 24; }
a_12(){ yoke 14 "$CREAM" 38; yoke 104 "$CREAM" 106; yoke 104 "$ALT" 84; at x "$ROW" "$(flake "$PAPER")"; edge 4 "$CREAM" 22; }
b_12(){ fill "$ALT"; yoke 20 "$INK" 72; yoke 16 "$CREAM" 56; zip "$INK" 54; zip "$CREAM" 36; edge 62 "$INK" 60; echo "<rect x=\"-44\" y=\"196\" width=\"92\" height=\"62\" rx=\"8\" fill=\"#f6bc40\" stroke-width=\"11\"/><path d=\"M-14 227 H24\" stroke-width=\"12\"/>"; }
coat(){ # lapel emblem fabric : double-breasted, gold buttons
 echo "$3"; blazer "$1" "$PAPER" "" "$GOLD"; local p; for p in "-70 268" "78 268" "-78 214" "84 214"; do echo "<circle cx=\"${p% *}\" cy=\"${p#* }\" r=\"12\" fill=\"$GOLD\" stroke-width=\"7\"/>"; done; at x "180,150,1.2,-8" "$2"; }
c_01(){ coat "$ALT" "$(flake "$PAPER")" "$(at x "-190,150,.8 -230,60,.7 230,190,.8" "$(flake "$ALT")")"; }
c_02(){ coat "$ALT" "$(heart "$ACC")"; }
c_03(){ coat "$ACC" "$(shamrock "$ACC")"; }
c_04(){ coat "$ALT" "$(pinflag "$ACC")"; }
c_05(){ coat "$ACC" "$(crest "$ACC")"; }
c_06(){ coat "$ALT" "$(star "$PAPER")" "$(at x "-190,150,.9 -236,70,.8 220,190,.9" "$(star "$PAPER")")"; }
c_07(){ coat "$ACC" "$(brolly "$ACC")"; }
c_08(){ coat "$ACC" "$(flower "$PAPER" "#ffd349")" "$(blooms)"; }
c_09(){ coat "$ALT" "$(crest "$ACC")"; }
c_10(){ coat "$ACC" "$(bat "$PAPER")"; }
c_11(){ coat "#873c23" "$(leaf "$CREAM")" "$(plaid "$ALT" "$ACC")"; }
c_12(){ fill "$ALT"; coat "$CREAM" "$(holly)"; }

# season_NN comes from the Par family; this adds what only the animals need.
# COAT fur or feathers, PIN hat badge, NEW hats that replace an animal's own
wear(){ # character season
 WHO=$1 MONTH=$2 NUDGE=0 LIFT=0; SHADES= HATDECO= ALT2= H5=; clearv; season_$2; GOLD=#eeb63c
 if [ $2 = 00 ]; then RAIL= PIN= NEW= COAT=$ACC; case $1 in birdie|bogey) HF=$PAPER HB=$PAPER HT=$ACC;; *) HF=$ACC HB=$ACC HT=$PAPER;; esac; RIB=$HF; return; fi
 HATDECO=; HF=$HAT HB=$BRIM HT=$HATACC NEW=
 case $1 in birdie|bogey|triple) RAIL=a;; eagle|double|doublepar) RAIL=b;; albatross) RAIL=c;; esac
 case $2 in # mix the rails so neighbours differ from month to month
 02|05|07|09|11) case $1 in bogey|triple) RAIL=b;; double) RAIL=a;; esac;;
 04|08|10) case $1 in birdie) RAIL=b;; eagle|double) RAIL=a;; esac;; esac
 case $2 in
 01) COAT=$ALT HT=$CREAM PIN=$(flake "$MAIN"); case $1 in birdie|eagle|bogey|double) NEW=beanie HATDECO='<path d="M-190 -84 L-150 -108 L-110 -84 L-70 -108 L-30 -84 L10 -108 L50 -84 L90 -108 L130 -80 L170 -100 L200 -70" fill="none" stroke="#fff5dd" stroke-width="10"/>';; esac;;
 02) COAT=$ALT PIN=$(heart "$MAIN" 6);;
 03) COAT=$ACC PIN=$(shamrock "$MAIN");;
 04) COAT=$ACC PIN=$(pinflag "$ACC"); [ $RAIL = a ] && SLEEVE=$PAPER;;
 05) COAT=$ACC PIN=$(crest "$ACC");;
 06) COAT=$ALT PIN=$(star "$ALT") HB=$ALT BRIM=$ALT;;
 07) COAT=#69cbd1 PIN=$(brolly "$ACC"); case $1 in bogey|double) NEW=rain;; esac; [ $RAIL = b ] && SLEEVE=$ACC;;
 08) COAT=$ACC PIN=$(flower "$ACC" "#ffd349"); case $1 in double|triple|doublepar) NEW=straw HAT=#ffebaa BRIM=#c98f2e;; esac; [ $RAIL = b ] && SLEEVE=$PAPER;;
 09) COAT=$ACC PIN=$(crest "$ACC"); [ $RAIL = b ] && SLEEVE=$ALT;;
 10) COAT=$ACC HT=$INK PIN=$(bat "$INK"); case $1 in eagle|bogey|triple) NEW=pumpkin;; birdie|double) NEW=witch;; esac;;
 11) COAT=$ALT PIN=$(leaf "$ALT");;
 12) COAT=$ACC HT=$PAPER HB=$MAIN PIN=$(holly); case $1 in birdie|eagle|bogey|double) NEW=santa;; triple) NEW=antlers;; esac; [ $RAIL = a ] || SLEEVE=$ALT;;
 esac
 RIB=$HF; [ $2 = 06 ] && RIB=$ALT
 case $NEW in santa|witch) NUDGE=46;; esac
 case $NEW in witch) LIFT=76;; beanie|pumpkin) LIFT=36;; esac; }

glint(){ # pale rim so sunglasses show on dark fur
 [ -n "$SHADES" ] && echo "<path transform=\"translate($1 $2)\" d=\"M-108 -34 C-60 -44 -30 -42 0 -30 C30 -42 62 -42 110 -26 C112 20 92 46 58 46 C26 46 12 24 4 -4 C-8 22 -26 42 -58 40 C-92 38 -108 10 -108 -34Z\" stroke=\"$PAPER\" stroke-width=\"30\"/>"; }

dress(){ # fit the month's garment: centre, neckline, scale
 [ -z "$RAIL" ] && return; local cx dip sx sy clip=
 case $WHO in birdie) cx=528 dip=532 sx=1 sy=1.12;; eagle) cx=528 dip=560 sx=1 sy=1.02;; bogey) cx=524 dip=580 sx=1 sy=.95;; double) cx=528 dip=556 sx=1 sy=1.04;; triple) cx=536 dip=568 sx=1 sy=1;; doublepar) cx=562 dip=566 sx=.94 sy=1.02;; albatross) cx=536 dip=506 sx=.82 sy=1.1;; esac
 local fit=coat pre= post= shell=$ACC v='M396 532 C346 560 312 630 312 700 C312 800 400 900 560 900 C716 900 792 800 792 690 C792 620 774 566 736 532Z'
 if [ $WHO = doublepar ]; then [ $MONTH = 07 ] && shell=$MAIN; fit=vest; pre="<g clip-path=\"url(#coat)\"><path d=\"M200 520 C330 440 420 520 560 520 C700 520 790 430 960 520 V900 H200Z\" fill=\"$shell\"/><path d=\"M330 646 L230 596 M322 750 L230 776 M400 830 L330 890 M770 646 L920 592 M776 750 L930 780 M720 820 L790 890\" stroke-width=\"12\"/></g><clipPath id=\"vest\"><path d=\"$v\"/></clipPath>"; post="<g clip-path=\"url(#coat)\"><path d=\"$v\" fill=\"none\"/></g>"; fi
 echo "$pre<g id=\"outfit\" clip-path=\"url(#$fit)\"><g transform=\"translate($cx $dip) scale($sx $sy)\"><clipPath id=\"cloth\"><path d=\"$NECK L420 420 H-420Z\"/></clipPath><g clip-path=\"url(#cloth)\">$(fill "$MAIN")$(${RAIL}_$MONTH)</g><path d=\"$NECK\" fill=\"none\"/></g></g>$post<use xlink:href=\"#num\" fill=\"none\"/>"; }

pin(){ # x y scale : a round badge on an animal's own hat
 [ -z "$PIN" ] && return; echo "<g transform=\"translate($1 $2) scale($3)\"><circle r=\"36\" fill=\"$CREAM\" stroke-width=\"13\"/><g transform=\"scale(.68)\">$PIN</g></g>"; }

swap(){ # x y scale rot : the month's special hat
 case $NEW in
 witch) echo "<g id=\"hat\" transform=\"translate($1 $2) rotate($4) scale($3)\"><path d=\"M-130 -14 C-100 -90 -70 -170 -10 -232 C40 -262 110 -240 150 -190 C110 -196 84 -180 88 -150 C100 -100 130 -40 158 20Z\" fill=\"$MAIN\"/><path d=\"M88 -150 C70 -168 50 -172 30 -170\" fill=\"none\" stroke-width=\"9\"/><path d=\"M-140 -52 C-50 -76 60 -66 142 -30 L162 26 L-150 6Z\" fill=\"$ACC\"/><rect x=\"-36\" y=\"-66\" width=\"62\" height=\"56\" rx=\"7\" fill=\"#f6bc40\" stroke-width=\"11\"/><path d=\"M-150 -20 C-60 -36 80 -28 164 4 C216 22 262 46 276 66 C262 84 230 80 200 72 C110 30 -30 12 -150 32 C-200 40 -250 46 -262 30 C-250 8 -200 -10 -150 -20Z\" fill=\"$MAIN\"/></g>";;
 antlers) echo "<g id=\"hat\" transform=\"translate($1 $2) rotate($4) scale($3)\"><g fill=\"none\" stroke-linecap=\"round\"><path d=\"M-70 -30 C-90 -90 -130 -110 -140 -180 M-104 -92 L-170 -108 M-126 -130 L-84 -176 M80 -24 C100 -84 140 -104 152 -170 M114 -84 L180 -96 M136 -120 L96 -166\" stroke-width=\"52\"/><path d=\"M-70 -30 C-90 -90 -130 -110 -140 -180 M-104 -92 L-170 -108 M-126 -130 L-84 -176 M80 -24 C100 -84 140 -104 152 -170 M114 -84 L180 -96 M136 -120 L96 -166\" stroke=\"#c98f4a\" stroke-width=\"24\"/></g><path d=\"M-190 26 C-110 -40 100 -44 204 40 L196 74 C100 6 -90 2 -184 60Z\" fill=\"$ALT\"/><g transform=\"translate(4 -10) scale(1.5)\">$(holly)</g></g>";;
 *) hat $NEW $1 $2 $3 1 $4;; esac; }
