# Bellwick: develop on Windows, test on iPhone

**One game, one source of truth: [`apps/planner`](../../apps/planner/README.md).**
The browser opens `index.html` directly. Xcode bundles that same folder, and
**Clubhouse → Play Bellwick** opens it offline in `WKWebView`. Rebuild the app
to pick up changes. There is no separate iOS copy to update or web server to run.

## Where to make a change

| Change | Owner and location |
| --- | --- |
| Gameplay, physics, rendering, UI, touch and desktop input, save format and migrations | Windows / JavaScript: `apps/planner` |
| Clubhouse launcher, full-screen presentation, app lifecycle, native file export and Apple hardware integration | Mac / Swift: [ClubhouseView.swift](../../apps/ios/ScorecardApp/Sources/Views/ClubhouseView.swift) and [BellwickGameView.swift](../../apps/ios/ScorecardApp/Sources/Views/BellwickGameView.swift) |

Design for touch first. Keep the same actions and visual language on desktop,
but use the extra space for panels and support keyboard and mouse shortcuts.
For example, if the swing panel covers the ball on iPhone, fix the shared
camera or `phone.css`, not a second set of controls in Swift. If a feature
needs an Apple API, agree on the JavaScript–Swift interface and browser
fallback before implementing both sides.

## 1. Windows: develop and open a PR

Start each feature from current `main`, which includes the iPhone layout
and bridge. Run these commands from the repository root, replacing the
example branch name on both machines:

```sh
git fetch origin
git switch -c feat/bellwick-putting origin/main
```

1. Open `apps/planner/index.html` in Edge or Chrome. Edit the shared files
   and refresh. Keep scripts, fonts and artwork local, with relative paths.
   The installed app must work from a file URL without a network connection.
2. Exercise the change on desktop and in a touch-enabled browser viewport
   in portrait and landscape. Try 393 × 852 and 852 × 393 CSS pixels. Check
   that actions work without hover, right-click or a keyboard. Use
   `index.html#sandbox` in a separate browser profile for quick access to
   every course under **Play → World Tour**. Turning Free Build off does **not** undo its unlocks.
3. Run `node apps/planner/test.cjs`. Add a focused test for changed rules
   or save migrations. `make test-web` tests the round viewer, not Bellwick.
4. Commit and push the feature branch, then open a PR against `main`.
   Include the commit SHA, steps to exercise the change, expected behavior,
   and any save or native bridge changes. Include screenshots for UI changes.

## 2. Mac: test the same commit in Clubhouse Preview

Fetch the PR branch in a clean checkout. Compare the printed SHA with the PR
head so the phone and browser are testing the same revision.

```sh
git fetch origin
git switch --detach origin/feat/bellwick-putting
git rev-parse HEAD
node apps/planner/test.cjs
make test-ios ios
```

`make ios` builds an **unsigned** Release app. For a physical phone, follow
the [Xcode signing setup](../../apps/ios/README.md#sideload-onto-your-iphone-with-xcode)
and use the separate [Preview configuration](../../apps/ios/ScorecardApp/Preview.xcconfig).
From the repository root, with `TEAM_ID` and `DEVICE_ID` set locally:

```sh
xcodebuild -project apps/ios/ScorecardApp/ScorecardApp.xcodeproj \
  -scheme Scorecard -configuration Debug -destination 'generic/platform=iOS' \
  -derivedDataPath build/ios -xcconfig apps/ios/ScorecardApp/Preview.xcconfig \
  DEVELOPMENT_TEAM="$TEAM_ID" build
xcrun devicectl device install app --device "$DEVICE_ID" \
  build/ios/Build/Products/Debug-iphoneos/Scorecard.app
xcrun devicectl device process launch --device "$DEVICE_ID" com.lucidedream.scorecard.preview
```

Open **Clubhouse Preview → Clubhouse → Play Bellwick** on the unlocked phone.
**Explore Bellwick** is the existing yardage book and real scoring route,
not the game. Browser emulation is useful for layout but cannot verify iOS
WebKit, touch feel or native file handling.

| Check | What to verify on the phone |
| --- | --- |
| Launch and build | Open offline, pan and zoom, build a hole and reach every tool. Rotate both ways; keep controls clear of the cutout and home indicator. |
| Play | Aim, use Flick and Timing, putt and leave the hole. Check that the ball, flag and power bar remain visible, and that **Menu** opens and saves. Try Map view as the fallback to WebGL2. |
| Resume | Tap **Save** and check the game stays open. Background and reopen, then use **Menu → Exit** and return. Confirm the same club, cash and layout. For changes to saves, import an older JSON into a spare slot and export it again. |

## 3. Report, retest and merge

Post results on the same PR with the tested SHA, phone model, iOS version,
orientation and steps to reproduce any issue. Fix shared behavior on the
feature branch rather than patching the Mac build. For a native change,
coordinate a commit on that branch or link the companion PR. Fetch the
updated head, rebuild and retest the affected paths. Merge into `main` once
the browser, device and CI checks pass. Start the next feature from `main`.

## Compatibility to preserve

- Keep `window.App.save()` callable by Swift on backgrounding. The shared toolbar uses `App.saveNow()` for manual saves.
  Show **Menu → Exit** only when `window.webkit.messageHandlers.bellwickExit` is available. Signal it only after saving successfully.
  The game also autosaves once a minute and after key changes. The World Tour
  checkpoints between rounds; unfinished sketches and shots do not resume.
- Keep `window.webkit.messageHandlers.bellwickExport` optional. iOS uses it
  for **Menu → Share → Save file**; the browser downloads JSON directly.
  **Open file** replaces the selected game slot after confirmation.
- Each browser profile and app installation has its own three local slots.
  Use JSON export/import to move a club between Windows and iPhone. Keep
  game saves separate from real scorecards, the course library and X4 sync.
