#!/bin/bash
set -euo pipefail

cd "$(dirname "$0")/.."
output=build/previews/caddie-ux
work=build/caddie-render-$$
app="$work/Preview.app/Contents"
views=apps/ios/ScorecardApp/Sources/Views
mkdir -p build
mkdir "$work"
trap 'rm -rf "$work"' EXIT
export TMPDIR="$PWD/$work"
mkdir -p "$app/MacOS" "$app/Resources" "$output"
cp -R apps/ios/ScorecardApp/Resources/*.lproj "$app/Resources/"
cp shared/artwork/Golf.xcassets/*Stock.imageset/*.jpg "$app/Resources/"

# Reuse the app's palette, typography, stock, rules and Home metrics without
# importing its UIKit navigation bar, generated asset symbols or live app state.
{
    awk '/^import UIKit/ {next}
         /^    var emblem: ImageResource/ {skip=1}
         /^    var palette: ClubPalette/ {skip=0}
         /^    private static func clubTone/ {print "}"; exit}
         !skip {print}' "$views/GolfDesign.swift"
    sed -n '/^extension Font {/,/^}/p' "$views/GolfDesign.swift"
    echo 'extension View {'
    sed -n '/^    func golfSurface(/,/^}/p; /^enum GolfSpace {/,/^}/p' "$views/GolfDesign.swift"
    sed -n '/^struct GolfMetric: View {/,/^}/p' "$views/HomeView.swift"
} > "$work/ClubDesign.swift"

core=$(swift build --package-path apps/ios/ScorecardCore --show-bin-path)
swift build --package-path apps/ios/ScorecardCore --target ScorecardCore
objects=("$core/ScorecardCore.o")
if [[ ! -f "${objects[0]}" ]]; then objects=("$core"/ScorecardCore.build/*.swift.o); fi
swiftc -parse-as-library -I "$core" -I "$core/Modules" "${objects[@]}" \
    "$work/ClubDesign.swift" "$views/../ClubL10n.swift" \
    "$views"/{CaddieDesign,CaddieChatUI,CoachingViews,MyGameView,ParSettings}.swift \
    tools/render_coaching.swift -o "$app/MacOS/render-coaching"
"$app/MacOS/render-coaching" "$output"
