#!/bin/bash
set -euo pipefail

cd "$(dirname "$0")/.."
output=${1:-build/previews/caddie-ux}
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

# Optional translation drafts are applied only to the temporary preview bundle.
if [[ $# -gt 1 ]]; then
    shift
    python3 -c '
import json, pathlib, plistlib, subprocess, sys
drafts = [json.loads(pathlib.Path(p).read_text()) for p in sys.argv[2:]]
for index, locale in enumerate(("en", "zh-Hans", "zh-Hant")):
    path = pathlib.Path(sys.argv[1]) / (locale + ".lproj") / "Localizable.strings"
    table = json.loads(subprocess.check_output(["plutil", "-convert", "json", "-o", "-", path]))
    for draft in drafts:
        table.update({key: values[index] for key, values in draft.items()})
    path.write_bytes(plistlib.dumps(table, fmt=plistlib.FMT_BINARY))
' "$app/Resources" "$@"
fi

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
    sed -n '/^    func golfSurface(/,/^}/p; /^enum GolfSpace {/,/^}/p; /^struct ClubCard</,/^}/p; /^struct ClubPanel</,/^}/p; /^struct ClubRoundRow</,/^}/p' "$views/GolfDesign.swift"
    echo 'extension ClubPalette {'
    sed -n '/^    func scoreInk(/,/^    }/p' "$views/GolfDesign.swift"
    echo '}'
    sed -n '/^extension GolfStats {/,/^}/p' "$views/ScorecardTableView.swift"
    sed -n '/^struct GolfMetric: View {/,/^}/p' "$views/HomeView.swift"
    sed -n '/^struct HomeSyncContent: View {/,/^}/p' "$views/HomeView.swift"
    sed -n '/^struct ParAnswer: View, Equatable {/,/^}/p; /^private struct ParAnswerBlock: View {/,/^}/p' "$views/ParChatView.swift"
} > "$work/ClubDesign.swift"

core_args=(--package-path apps/ios/ScorecardCore --scratch-path "${COACHING_SCRATCH_PATH:-$PWD/$work/core}")
core=$(swift build "${core_args[@]}" --show-bin-path)
swift build "${core_args[@]}" --target ScorecardCore
objects=("$core/ScorecardCore.o")
if [[ ! -f "${objects[0]}" ]]; then objects=("$core"/ScorecardCore.build/*.swift.o); fi
swiftc -parse-as-library -I "$core" -I "$core/Modules" "${objects[@]}" \
    "$work/ClubDesign.swift" "$views/../ClubL10n.swift" \
    "$views"/{CaddieDesign,CaddieChatUI,CoachingViews,MyGameView,SwingThoughtsView,ParSettings}.swift \
    tools/render_coaching.swift -o "$app/MacOS/render-coaching"
"$app/MacOS/render-coaching" "$output"
