# Builds the opening-animation layers for Par 3 (body without arms, and hands with putter) for each outfit.
# Also renders the course and seasonal landscapes from putting-course.html.
# Usage: bash par3-putting.sh [Classic | 01 .. 12]. Needs Chrome or Edge; set BROWSER to its path. Reads the iOS ParFigure outfits.
# Body box: x 290..1000, y -150..1110 in Par 3 artwork units. Putter box: x -80..80, y 690..1160, shaft at x 0.
set -eo pipefail
cd "$(dirname "$0")"
ROOT=$(cd ../../../.. && { pwd -W 2>/dev/null || pwd; })
OUT=$ROOT/shared/artwork/Golf.xcassets
FIGURES=$ROOT/apps/ios/ScorecardApp/Resources/Assets.xcassets
for b in "$BROWSER" "/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" "$(command -v chromium)"; do [ -x "$b" ] && break; done
[ -x "$b" ] || { echo "Set BROWSER to a Chrome or Edge executable." >&2; exit 1; }
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT; T=$(cd "$TMP" && { pwd -W 2>/dev/null || pwd; })
PAPER='#fef9f5'
look(){ case $1 in # ParFigure suffix, ink, grip
 Classic) echo Classic '#104a2a' '#d24428';;
 01) echo Frost '#102c4b' '#b5d4e5';; 02) echo Heart '#5f1731' '#ffe2ae';; 03) echo Clover '#073f30' '#f6bc40';;
 04) echo Masters '#073e2d' '#ffe04b';; 05) echo Pga '#081f3a' '#ffda83';; 06) echo Us '#0b274a' '#d92e42';;
 07) echo Links '#032d46' '#ffdd22';; 08) echo Summer '#063f4a' '#ffd349';; 09) echo Club '#102f24' '#eab95e';;
 10) echo Spooky '#261c34' '#ffd388';; 11) echo Harvest '#49261f' '#f9b647';; 12) echo Christmas '#113e32' '#f7c454';;
 *) echo "Expected Classic or an outfit number from 01 through 12, got $1" >&2; return 1;; esac; }
body(){ # layer suffix ink ; keeps the original art, minus both arms, the ball and the old putter
 local wh w h figure="ParFigure${2%Classic}"
 local art="$FIGURES/$figure.imageset/$figure.png"
 wh=$(od -An -tu1 -j16 -N8 "$art"); set -- $1 $2 $3 $wh; w=$(($6*256+$7)) h=$((${10}*256+${11})); h=$(awk "BEGIN{print 1046*$h/$w}")
 local right="L703 727 L706 868 H596" left="L575 868 L500 880 L492 846 L487 780 L484 731" side="800 490 Q812 540 808 580" mend=""
 # Blank eyes; the app draws the pupils so they can follow the ball. Endless Summer keeps its sunglasses.
 local eyes="<g fill=\"$PAPER\"><ellipse rx=\"26\" ry=\"44\" transform=\"translate(571 197) rotate(4)\"/><ellipse rx=\"26\" ry=\"45\" transform=\"translate(660 212) rotate(4)\"/></g>"; [ $1 = 08 ] && eyes=
 [ $1 = 07 ] && side="850 480 L836 560 L810 590"
 [ $1 = 09 ] && right="L728 716 L724 762 L702 800 L706 868 H596" left="L575 868 L500 880 L492 846 L487 818 L464 796 L456 760 L462 722" mend="M464 724 Q450 772 484 808"
 cat <<X
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="290 -150 710 1260" width="710" height="1260"><defs>
<image id="art" href="data:image/png;base64,$(base64 < "$art" | tr -d '\r\n')" y="$(awk "BEGIN{print 1100-$h}")" width="1046" height="$h"/>
<clipPath id="body"><path d="M290 -150 H1000 V440 L$side Q812 610 796 642 Q766 694 ${right#L} $left Q440 706 402 672 L290 560Z"/></clipPath>
<clipPath id="shoe"><path d="M612 850 L700 840 L720 900 L900 960 V1090 H657 V958 L612 950Z"/></clipPath>
<g id="foot"><path d="M612 940 H664 V1036 L622 1040 Q600 1036 604 1000Z" fill="$3"/><path d="M622 1006 Q650 1006 672 1016 V1036 Q644 1026 622 1025Z" fill="$PAPER"/><g clip-path="url(#shoe)"><use xlink:href="#art"/></g></g></defs>
<g clip-path="url(#body)"><use xlink:href="#art"/></g><path d="M396 668 Q436 712 487 731 $mend" fill="none" stroke="$3" stroke-width="12" stroke-linecap="round"/><use xlink:href="#foot"/><use xlink:href="#foot" transform="translate(1188 20) scale(-1 1)"/>$eyes</svg>
X
}
putter(){ # ink grip
 cat <<X
<svg xmlns="http://www.w3.org/2000/svg" viewBox="-80 690 160 470" width="160" height="470"><g fill="$PAPER" stroke="$1" stroke-width="12" stroke-linejoin="round" stroke-linecap="round">
<path d="M-5 850 H5 L14 1096 H5Z" stroke-width="8"/><path d="M-11 704 Q0 695 11 704 L9 876 Q0 882 -9 876Z" fill="$2" stroke-width="9"/>
<g stroke-width="7"><path d="M17 1090 V1115 L-13 1155 V1130Z"/><path d="M6 1088 L17 1090 L-13 1130 L-26 1127Z"/><path d="M-26 1127 L-13 1130 V1155 L-26 1152Z"/></g><path d="M6 1115 L-3 1127" stroke="$2" stroke-width="6"/>
<g stroke-width="11"><path d="M-46 742 C-60 756 -60 782 -46 794 C-20 804 14 802 34 792 C50 776 50 752 36 740 C10 730 -22 732 -46 742Z"/><path d="M-14 736 C-24 750 -24 782 -16 798 M12 735 C4 750 4 782 10 799" fill="none" stroke-width="8"/>
<path d="M-36 796 C-52 808 -50 836 -36 846 C-10 854 24 852 44 842 C58 826 56 804 42 792 C14 784 -14 786 -36 796Z"/><path d="M-6 790 C-14 804 -14 834 -8 850 M18 788 C12 804 12 834 18 849" fill="none" stroke-width="8"/><path d="M40 800 C52 782 40 764 22 770 C8 774 6 790 20 796" /></g></g></svg>
X
}
shoot(){ # name w h
 local d="$OUT/$1.imageset"; mkdir -p "$d"
 "$b" --headless --disable-gpu --user-data-dir="$T/u-$1" --hide-scrollbars --default-background-color=00000000 --force-device-scale-factor=${4:-1} --window-size=$2,$3 --screenshot="$d/$1.png" "file:///$T/$1.svg" >/dev/null 2>&1
 [ -s "$d/$1.png" ] || { echo "FAILED $1" >&2; return 1; }
 contents $1.png; }
contents(){ printf '{\n  "images" : [ { "filename" : "%s", "idiom" : "universal" } ],\n  "info" : { "author" : "xcode", "version" : 1 }\n}\n' $1 > "$OUT/${1%.*}.imageset/Contents.json"; }
course(){ # The rendered page embeds each layer as a data URL.
 local f n; "$b" --headless --disable-gpu --user-data-dir="$T/u-course" --dump-dom "file:///$ROOT/shared/artwork/par-family/source/putting-course.html" 2>/dev/null > "$TMP/course.html"
 for f in Putt{,Winter,Heart,Clover,Masters,Us,Links,Summer,Club,Spooky,Harvest,Christmas}Course.jpg \
          PuttWide.jpg Putt{Trees,WinterTrees,CloverTrees,UsTrees,SummerTrees,Blossoms,Autumn,Thaw,LinksDunes,Gold,Bare}.png; do
   n=${f%.*}
   grep -o "id=\"$n\" src=\"[^\"]*" "$TMP/course.html" | sed "s/.*base64,//" | base64 -d > "$TMP/$f"
   [ -s "$TMP/$f" ] || { echo "FAILED $n" >&2; return 1; }
   mkdir -p "$OUT/$n.imageset"; cp "$TMP/$f" "$OUT/$n.imageset/$f"; contents "$f"
 done; }
make(){ local palette; palette=$(look "$1"); set -- "$1" $palette; body "$1" "$2" "$3" > "$TMP/Par3Body$1.svg"; putter "$3" "$4" > "$TMP/Par3Putter$1.svg"; shoot "Par3Body$1" 710 1260; shoot "Par3Putter$1" 160 470 2; }
if [ "$#" = 0 ]; then set -- Classic 01 02 03 04 05 06 07 08 09 10 11 12; fi
course
if [ "$1" = "--course-only" ]; then exit 0; fi
for m in "$@"; do make "$m"; done
