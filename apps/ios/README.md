# Clubhouse for iOS

Native SwiftUI companion & backup app for the X4 Pro Golf Scorecard firmware. Shares the exact same scoring rules, stats formulas, v6 round JSON, v2 course JSON, and Format 1/2 QR payload codec.

## Structure

- `apps/ios/ScorecardCore/` — Swift 6 package with scoring, stats, storage, imports and exports.
- `apps/ios/ScorecardApp/` — Native SwiftUI iOS 17+ Xcode project (`ScorecardApp.xcodeproj`).
- `shared/artwork/Golf.xcassets` — Home photos, major posters, emblems and print textures. The app catalog holds seasonal posters, Par’s outfits, icons and colors.

## Bounded golf tools (Phase 7)

Ask Caddie can negotiate read-only, on-device golf functions with an explicitly
enabled bridge. OpenClaw selects only relevant offered zero-argument functions;
the phone returns bounded anonymous local calculations for the selected golfer,
never raw files, names, notes, exact dates, other golfers or model-selected
archives. Memory and performance keep their independent sharing switches;
review/comparison and live-card scopes retain their existing permissions.
Coaching progress requires saved plans, an independent visit permission and
explicit support from the bridge. It is never sent as a legacy summary or
as part of a selected-card review.

The request snapshot is invalidated on golfer/card/chat/visit/destination or
permission changes, including cancellation and retry. Private-evidence answers
and unclassified legacy answers remain visible locally but are not resent as
online history. Opening another chat clears visit sharing. The loop caps at
three distinct tools and 60 seconds total; it preserves answer streaming and
falls back to the existing consented summary wire contract only when tool
support is unavailable, never to a preset answer. The bridge rollout flag is
off by default. See [the native protocol, limits, tests and rollout guide](../caddie/README.md#phase-7-bounded-native-golf-functions-opt-in-rollout-not-deployed).

## Opening animation

Par 3 holes a putt on an island green on a fresh launch or after at least
five minutes in the background. Playing or editing a round skips the automatic
opening, even when the round is minimized. Brief interruptions such as Control
Center or a permission prompt don’t count as time away.

The twelve Almanac scenes change the surroundings as well as Par’s
outfit. The same green changes from mown, dormant turf between snowdrifts
to spring clover and azalea banks, tournament stripes, dry summer rough,
rain-darkened links and a leaf-strewn autumn fringe. The weather is
illustrated, not a live forecast.
Automatic follows the local calendar and brings rain from the start of
Open week, even if the championship crosses months. Warm Heritage and
Monochrome keep red-capped Par 3 against the current seasonal backdrop.
Choose a monthly theme and tap **Settings → Replay Opening** to preview
its scene without affecting a saved round.

Tap to skip the 3.4-second putt. Reduce Motion shows a still instead.
Clubhouse fades in before iOS can announce any pending icon change.

[OpeningPutt](ScorecardApp/Sources/Views/OpeningPutt.swift) draws the stroke;
[PuttWeather](ScorecardApp/Sources/Views/PuttWeather.swift) draws the surroundings.
After changing an iOS `ParFigure` outfit, `putting-course.html` or
`putting-seasons.js`, run
`bash shared/artwork/par-family/source/par3-putting.sh` from the repository
root to regenerate the layers. It requires Chrome or Edge; set `BROWSER`
to the executable path if needed. Use `--course-only` for the twelve baked
course surfaces and their tree and dune layers without touching Par.
Pass `Classic` or outfit IDs `01` through
`12` to regenerate specific layers and the course. The IDs stay fixed even
when a championship moves: `07` is The Open and `08` is Endless Summer.

## Home artwork

All twelve Almanac themes show only illustrated posters on Home, including
tournament week. The Masters, PGA Championship and U.S. Open alternate
between two clubhouse scenes. The Open keeps its
St Andrews print. The eight seasonal themes each shuffle four scenes,
starting with scene one and showing every scene before repeating.
They avoid back-to-back repeats between cycles. Only Warm Heritage and
Monochrome show photographs. Shuffles advance on launch and on return from
the background, whether the theme is selected automatically or manually.

On Home and in **Clubhouse → Travel Posters**, visible illustrations have
moving flags and small details such as reflections, lit windows and curling
steam. All twelve Almanac themes also have distinct, subtle Home backgrounds;
Warm Heritage and Monochrome stay still. Turn off **Settings → Home Effects**
to pause the background without stopping the posters. **Seasonal Effects**
is the master switch for both. Reduce Motion, Low Power Mode and an inactive
app also pause motion.

The original major posters depict the 2027 hosts. **Clubhouse → Personal Majors → Champions & Courses**
keeps four archive photographs for each major: Augusta National (Masters),
Whistling Straits (PGA Championship), Pebble Beach (U.S. Open), and the Old
Course at St Andrews (The Open).
The crops and color grades retain the individual Creative Commons licenses listed alongside
the photographers and original image links in [HomePhotoDeck](ScorecardApp/Sources/Views/HomeView.swift)
and **Settings → Major Photo Credits**.

All 39 vintage Par prints show a clubhouse on Home and in Travel Posters.
Eighteen depict the 17 venues below (Augusta appears twice). The other 21
show the fictional Bellwick Golf Club pavilion with a seasonal subtitle
instead of a location. Captions keep club and place names in English and
translate the scene descriptions. They follow the print, not the current
host or month: in 2028, St Andrews moves to August and summer to July.

| Theme | Scene | Clubhouse and architectural reference | Location |
| --- | --- | --- | --- |
| Fresh Start | 3 | [Baltusrol Golf Club](https://npgallery.nps.gov/AssetDetail/NRIS/05000374) | Springfield, New Jersey |
| Love of the Game | 3 | [The Riviera Country Club](https://www.therivieracountryclub.com/our-club) | Pacific Palisades, California |
| Lucky Links | 2 | [Royal County Down Golf Club](https://apps.communities-ni.gov.uk/Buildings/buildview.aspx?id=4995) | Newcastle, Northern Ireland |
| Lucky Links | 4 | [Royal Birkdale Golf Club](https://royalbirkdale.com/the-clubhouse/) ([location](https://royalbirkdale.com/contact-us/), [Art Deco details](https://kingdom.golf/whitewash-windows/)) | Southport, England |
| The Masters | 1, 2 | [Augusta National Golf Club](https://www.masters.com/en_US/news/articles/2017-04-07/inside_the_iconic_clubhouse.html?external=true) ([archive](https://dlg.usg.edu/record/dlg_larc_jlc0619)) | Augusta, Georgia |
| PGA Championship | 1 | [Fields Ranch at PGA Frisco](https://fieldsranch.com/default.aspx?p=dynamicmodule&ns=true&pageID=16&ssid=100031) ([PGA](https://www.pga.com/story/a-closer-look-at-fields-ranch-host-of-the-2024-pga-professional-championship)) | Frisco, Texas |
| PGA Championship | 2 | [Whistling Straits](https://kohlerarchives.com/places/the-story-of-straits/) | Haven, Wisconsin |
| U.S. Open | 1 | [The Lodge at Pebble Beach](https://www.pebblebeach.com/accommodations/the-lodge-at-pebble-beach/) ([balconies](https://www.pressbeyond.com/hotels/united-states/california/carmel-by-the-sea-california/the-lodge-at-pebble-beach)) | Pebble Beach, California |
| U.S. Open | 2 | [Oakmont Country Club](https://npgallery.nps.gov/GetAsset?assetID=81c4f364-c4e7-4210-ba2c-70b77704d8b8) | Oakmont, Pennsylvania |
| The Open | 1 | [The Royal and Ancient Golf Club of St Andrews](https://scotlandsarchitecture.org/heritage/royal-and-ancient-golf-clubhouse/) | St Andrews, Scotland |
| Endless Summer | 2 | [Harbour Town Golf Links](https://www.seapines.com/golf/information/harbour-town-clubhouse) ([design](https://nicklausdesign.com/2015/04/07/new-harbour-town-clubhouse/), [tour](https://www.bestclubhouse.com/harbour-town-clubhouse-tour/)) | Hilton Head Island, South Carolina |
| Endless Summer | 3 | [Dubai Creek Golf & Yacht Club](https://www.dubaigolf.com/dcgyc/about/) | Dubai, United Arab Emirates |
| The Club Championship | 1 | [Shinnecock Hills Golf Club](https://www.shinnecockhillsgolfclub.org/) | Southampton, New York |
| The Club Championship | 3 | [TPC Sawgrass](https://tpc.com/sawgrass/clubhouse/) ([tour](https://www.bestclubhouse.com/tpc-sawgrass-clubhouse-tour/)) | Ponte Vedra Beach, Florida |
| Spooky Links | 3 | [Medinah Country Club](https://www.medinahcc.org/About.aspx) | Medinah, Illinois |
| Thanksgiving | 3 | [Merion Golf Club (East)](https://www.kloverinc.com/project-gallery/merion-golf-club-historic-clubhouse-renovation) | Ardmore, Pennsylvania |
| Christmas | 1 | [Winged Foot Golf Club](https://wfgc.org/club-history) | Mamaroneck, New York |

The Augusta bridge and clubhouse, Pebble Beach coastal point and Lodge,
Harbour Town shoreline and TPC Sawgrass trophy are illustrative montages,
not views from particular holes. The Frisco gables and terrace are an
interpretation, not a measured elevation.

The R&A drawing uses the west elevation in the credited
[Swilcan Bridge photograph](https://commons.wikimedia.org/wiki/File:R%26A_Clubhouse,_Old_Course,_Swilcan_Burn_bridge.jpg)
and [Historic Environment Scotland listing](https://portal.historicenvironment.scot/apex/f?p=1505:300:::::VIEWTYPE,VIEWREF:designation,LB40820).

`ClubTheme.posters` selects the vintage Par family set. Its 39 `Par…Poster`
IDs keep the same shuffle slots as the originals in `classicPosters`.
The classic artwork keeps its own flag coordinates and only its original
twelve clubhouse captions, one per theme. `tools/golf_par_ink_x4.py` reads
those twelve cases from `ClubAlmanac.swift`; Par-only scenes are separate.

Run `uv run --no-project --with pillow --with fonttools python tools/golf_par_posters.py`
from the repository root to rebuild the Par family set with `ParFlagGround.imageset` and
`ParFlagPositions.dataset`. It renders with `rsvg-convert`, or with Chrome or Edge when
that is missing, and never writes the original set. The lettering is
[Caprasimo](https://github.com/docrepair-fonts/caprasimo-fonts) under the SIL Open Font
License, kept in `tools/fonts` and drawn into the images, so the app does not bundle it.

For the original set, run `uv run --no-project --with pillow python tools/golf_almanac_posters.py`
to rebuild the 32 seasonal and three new major prints. `--numbered-only`
updates only the numbered seasonal prints. After changing a poster or its flag geometry, run
`uv run --no-project --with pillow python tools/golf_almanac_posters.py --flags-only`
from the repository root on macOS with Georgia Bold and `rsvg-convert`.
This refreshes `FlagGround.imageset`, `FlagPositions.dataset` and the small
`LinksClubhouse.imageset` overlay. The iOS renderer uses the same reduced Major
flags and original R&A drawing with motion on or off. `tools/golf_poster_flags.py`
and `tools/golf_links_clubhouse.py` leave the shared X4 JPEGs untouched. Scene details
in `PosterDetails.swift` use the same 1440 × 612 coordinates. `make test-ios`
checks every Par caption, classic coverage and both 39-print flag inventories,
including the July/August switch in 2028.

Warm Heritage and Monochrome share the 12 vintage photographs below. New photos join
the front of an existing shuffle. Each photo appears once per cycle.

- [Pebble Beach, seventh hole](https://commons.wikimedia.org/wiki/File:7th_hole,_Pebble_Beach_Golf_Course,_Del_Monte,_Calif._LCCN98509583.jpg) — Library of Congress, [98509583](https://www.loc.gov/item/98509583/).
- [Waterford, ninth tee](https://commons.wikimedia.org/wiki/File:9th_Tee,_Golf_Club_House,_Waterford,_Ireland_1920s_%285742913178%29.jpg) — National Library of Ireland, P_WP_3612, 1929.
- [Seattle Golf Club, The Highlands](https://commons.wikimedia.org/wiki/File:Golfers_on_Seattle_Golf_Club_course,_The_Highlands,_ca_1925_%28MOHAI_3906%29.jpg) — Seattle Post-Intelligencer, MOHAI 3906, circa 1925.
- [Olympic Golf and Country Club](https://commons.wikimedia.org/wiki/File:Golfers_on_course_at_Olympic_Golf_and_Country_Club,_ca_1925_%28MOHAI_1533%29.jpg) — Webster & Stevens, MOHAI 1533, circa 1925.
- [Adelaide Fairbanks, Seattle](https://commons.wikimedia.org/wiki/File:University_of_Washington_golfer_Adelaide_Fairbanks,_Seattle,_ca_1923_%28MOHAI_3982%29.jpg) — Webster & Stevens, MOHAI 3982, circa 1923.
- [Waterton Lakes, first tee](https://commons.wikimedia.org/wiki/File:Waterton_Lakes_Golf_Course_%283499496962%29.jpg) — Galt Museum & Archives, P19891068070, 1920–25.
- [Seattle Golf and Country Club, putting gallery](https://commons.wikimedia.org/wiki/File:Golfers_and_grounds_at_the_Seattle_Golf_and_Country_Club,_ca_1910_%28SEATTLE_2288%29.jpg) — University of Washington Libraries, SEATTLE 2288, circa 1910.
- [Forest Hill Hotel course, Augusta](https://www.loc.gov/item/2013646107/) — Library of Congress, 1920.
- [La Boulie clubhouse, Versailles](https://gallica.bnf.fr/ark:/12148/btv1b530370853) — Agence Rol, Bibliothèque nationale de France, 1920.
- [Brown's Wells, first tee, Hazlehurst](https://www.loc.gov/item/2013646105/) — Library of Congress, 1920.
- [Guilford, Armour, Ouimet and Jones at the U.S. Amateur](https://commons.wikimedia.org/wiki/File:1921-Guilford-Armour-Ouimet-Jones.jpg) — St. Louis Country Club Archives, 1921.
- [Arnaud Massy at the Grand Omnium, Fourqueux](https://gallica.bnf.fr/ark:/12148/btv1b53220612z) — Agence Rol, Bibliothèque nationale de France, 1929.

## Verify core logic from CLI (no Xcode.app needed)

```bash
cd apps/ios/ScorecardCore
swift run ScorecardCoreCheck
```

Once Xcode is installed, you can also run `swift test` or `Cmd+U` in Xcode for `ScorecardCoreTests`.

## Sideload onto your iPhone with Xcode

1. Install **Xcode** from the Mac App Store, then run:
   ```bash
   sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
   ```
2. Open `apps/ios/ScorecardApp/ScorecardApp.xcodeproj` in Xcode.
3. Select the **Scorecard** target → **Signing & Capabilities**:
   - Check **Automatically manage signing**.
   - Select your personal Apple ID under **Team** (if needed, change **Bundle Identifier** to something unique like `com.<yourname>.scorecard`).
4. Connect your iPhone via USB, enable **Developer Mode** on iPhone (*Settings → Privacy & Security → Developer Mode*), select your iPhone as the run destination, and press **Run (`Cmd+R`)**.
5. On first launch with a free Apple ID, trust your developer profile in *Settings → General → VPN & Device Management*.

> Note: Free Apple ID sideloads remain valid for 7 days and can be refreshed anytime by pressing `Cmd+R` in Xcode (your saved rounds in `Documents/golf/` are preserved across re-installs).

Clubhouse keeps the original `com.lucidedream.scorecard` bundle ID so it updates
Scorecard in place and retains the existing rounds. The Xcode scheme remains `Scorecard`.

For a separate **Clubhouse Preview** install, run `xcodebuild` from `apps/ios/ScorecardApp`
with `-xcconfig Preview.xcconfig`. This selects the gold beta icon, preview name and
separate bundle ID together. Normal builds use Par and keep the original data.

## Navigation

Home, Clubhouse, My Game and Search each have their own tab and navigation history.
Tap the gear at the top right of Clubhouse to open Settings, then Back to return.
Search shows recent courses and past rounds before you type. Search on device
by course, tee, golfer or date, including rounds synced from X4. Tap a course
for details or a golfer for their round menu without starting or editing a round.
Typing also searches the selected golfer’s **Swing Lessons** and **Swing Thoughts**
by either language, tags and cues. Tap a result to read or edit the entry.
These entries stay out of empty searches and are hidden until a golfer or Guest
is selected. Search never contacts the bridge.
Open **Clubhouse → History** for past rounds or **Clubhouse → Courses** to
browse courses and import JSON. My Game’s scan shortcut opens the Home scanner.
On iOS 26 and later,
the floating tabs use a house, a 3:45 clock for Clubhouse, a bar chart for
My Game and a magnifying glass for Search. Scroll down to shrink the bar while
keeping all four tabs available, and scroll up to restore it. VoiceOver announces the localized tab names.
During a round, tap the down chevron to browse without finishing. Tap the
live score to resume from any section. Scrolling down moves the score beside
the selected tab; scroll up or tap that tab to expand the bar. VoiceOver and
accessibility text sizes keep it expanded. Earlier iOS versions keep the
score above the native tabs.

**Settings → Language** defaults to **Follow iPhone** (English for unsupported
languages). Choose **English**, **简体中文** or **繁體中文** to switch immediately.
The choice persists across launches. Caddie advice, speech and dictation stay
in English; iOS controls the language of system permission prompts.

**Settings → Theme → Automatic** (default) follows the local Gregorian month. Tap
the current theme in Settings to see this year's Clubhouse Almanac. Choose any of the
twelve themes, **Warm Heritage** or **Monochrome** to keep a fixed theme.
Existing manual selections stay in effect until you choose Automatic.

| Month | Usual theme | Month | Usual theme |
| --- | --- | --- | --- |
| January | Fresh Start | July | The Open |
| February | Love of the Game | August | Endless Summer |
| March | Lucky Links | September | The Club Championship |
| April | The Masters | October | Spooky Links |
| May | PGA Championship | November | Thanksgiving |
| June | U.S. Open | December | Christmas |

Championships follow the month of their scheduled final in `GolfMajor.swift`.
A moved event swaps with its displaced seasonal theme: in 2028 July is Endless
Summer and [The Open is in August](https://www.theopen.com/latest/dates-announced-the-open-2028).
Seasonal Home headers show today's date and a greeting. Only the four majors
have tournament countdowns, round flags and results.
The in-app emblems are original illustrations, not official logos:
the [Masters Tournament Trophy](https://www.masters.com/news/articles/2016-04-10/a_blueprint_for_sterling_achievement)
with Augusta National’s clubhouse on a tiered silver base,
the Wanamaker Trophy, the U.S. Open trophy with winged Victory, and the Claret Jug.
Home shows the selected
major's dates and counts down to its opening Thursday. The course and location
follow that edition, not the poster. Augusta National hosts the Masters every
year. Other hosts come from the published [PGA Championship](https://www.pgachampionship.com/future-venues),
[U.S. Open](https://www.usopen.com/future-site-locations.html), and
[Open](https://www.theopen.com/venues) schedules. The venue line is omitted
for years without a host in the offline schedule. During play, four flags track
rounds and the final Sunday brings gold accents.

For three days after the final, opening Home with that major selected can fetch
the champion and winning score from ESPN's public PGA scoreboard. Only the
scheduled final date is sent, never a scorecard, player name or location.
The result must match the tournament and date and have a confirmed winner.
Confirmed results are cached locally. If unavailable, Home continues with the
next edition's regular countdown. The calendar and scoring work offline.

Warm Heritage and Monochrome keep today's date. Each installation remembers
its selection and follows iOS light and dark mode. Switching themes keeps the
current round and restores each album's image when you switch back.

The four majors pair a full-width Home header with a matching scoring
navigation bar. Home cards use subtle print textures; scoring counters stay
plain for outdoor readability. All four highlight the current hole and use
red for under par. To Par is unavailable until a hole is scored and the
round has valid pars.

- **The Masters** separates Gross, Thru and cumulative To Par on a ruled board
  on Home and during scoring. Even and over are green on the board.
- **PGA Championship** groups Hole, Par and the active player's tee yardage
  above the tee name and stroke index. Missing measurements are omitted.
- **U.S. Open** emphasizes the par row and reverses the current hole number
  against the navy header on the live card. Shared cards omit the selection.
- **The Open** posts gross strokes and OUT/IN subtotals in navy on yellow.
  “Champion Golfer of the Year” appears on Home only for a confirmed Open winner.

**Settings → Theme → Clubhouse Almanac** assigns four months each to Par 3, Par 4
and Par 5 every local Gregorian year. The installation seed keeps the lineup
stable across theme changes, relaunches and calendar revisits. These assignments
are separate from Caddie, whose outfit follows the selected theme.

**Settings → Match App Icon to Theme** dresses the P-shaped Par for the
current theme, whether selected manually or automatically. Warm Heritage,
Monochrome and matching off use the classic P icon. iOS announces icon changes.

Run `python3 tools/golf_import_par_family.py --par-letter-icons` from the
repository root with Pillow and the pinned `72331d2` artwork revision available
locally to rebuild the classic and 12 themed icons from `par-portrait.png`.
`golf_major_icons.py` and `golf_almanac_par.py` rebuild the in-app Par 3
portraits and outfits without changing the app icons.

## Bellwick Golf Club

**Contributors:** follow the [shared Bellwick development workflow](../../docs/golf/BELLWICK-WORKFLOW.md)
to test a planner branch in Clubhouse Preview without copying the game into Swift.

Open **Clubhouse → Play Bellwick** to build and run a club or play a hole
in full screen. Tap the **Save** disk in the top corner to save the current club and keep playing.
Use **Menu → Exit** to save and return to Clubhouse.
The app bundles `apps/planner` as the `planner` folder and runs it offline in
WebKit. The game uses its own three local save slots, not the scorecard,
course library or X4 sync. The club autosaves once a minute,
after changes and when leaving the game. **Play → World Tour** saves each championship between rounds.
Unbuilt sketches and shots in progress do not resume. Use **Menu → Share →
Save file** to export a JSON backup, or **Open file** to restore it into
the selected slot.

**Menu → Settings → Graphics** offers Auto, Battery Saver, Balanced and High.
Clubhouse passes the iOS thermal state to the game on load, when returning to the
foreground and when it changes. All presets reduce 3D rendering work while the
phone is warm, without changing the saved preference.

Drag to pan, tap **Build** for tools, and swipe the tool and office rows
sideways. In 3D, drag to aim or tap the overhead map. Pull the ball back
to the gold mark and flick up, or choose **Timing** for a three-tap swing.
In **Map view**, tap **Swing**, **Power** at the gold mark and **Strike**
at the red mark.

Open **Clubhouse → Explore Bellwick** for the fictional par-72 course.
Tap a numbered tee or red flag, or use the course directory. Pinch to zoom
and drag the enlarged map. Each guide shows the hole from tee to green, key
carries, and an enlarged green with contours and pin depth. Arcs measure
yards to the pin; red labels show straight-line carries from the Club tee.
No. 17, The Pendulum, shows the running line and direct carry instead of arcs.
**Meet the members** takes you to each of the 14 characters’ home holes.
Find Hound at West Terrace (9), Whippet at The Ladder (6), Quadruple Bogey at Blind Side (13) and
the P-shaped Par at Three Forty-Five (18).

The clubhouse library opens History, the locker room opens Par’s Wardrobe,
and the lounge opens Ask Caddie. Explore the cart barn or try distance drills at
the putting green and range without starting a round. **Tee Off at Bellwick**
uses normal round setup, scoring and history. An existing round takes priority.
The course isn’t added to My Courses. The map follows the seasonal opening
calendar, with weather and cart motion controlled by Seasonal Effects.

`CountryClub.dataset/CountryClub.json` supplies the names, notes, pars and
yardages. The generator updates its tee, flag, carry and green data from the
same routing in `tools/golf_club_routing.py` that draws the maps and guides.
With `art/clubhouse-identity` commit `1a5bcf1` available
locally, run `python3 tools/golf_country_club.py` with Pillow and `rsvg-convert`
to regenerate the maps, guides, rooms and equipment. The cart-barn kit uses
the `ClubWordmark` and `ClubOystercatcher` SVGs in the app catalog as inputs.
The terrace is generated separately by `tools/golf_bellwick_terrace.py`.

## Hole reactions

Leave a scored hole or confirm **Finish Round** to see a short foreground
animation in the selected theme. Eagle flaps its wings and flies up, Birdie
hops and takes off, and Par jumps into a spin. The reaction uses the active player’s gross score
including penalties, or Caddie’s designated golfer when playing with the caddie.
If Clubhouse asks about the fairway, the reaction waits until the prompt closes.
It plays over the hole page, recap or round summary without blocking taps.
Each golfer gets one reaction per hole per round, even after reopening the app.
Editing a score, adding penalties, clearing and re-entering a score or finishing
on a previously visited scored hole won’t replay the animation or still card.
Blank holes and holes without a valid par stay eligible until scored with a
known par. Editing an archive never triggers a reaction.

Even par brings out the P-shaped Par. Under par brings out Birdie, Eagle
or Albatross; over par brings out Bogey, Double Bogey, Triple Bogey or the
Quadruple Bogey ostrich. Exactly twice par always gets the Double Par
tortoise, including a 6 on a par 3 and an 8 on a par 4.
Reduce Motion, Low Power Mode or disabling Seasonal Effects shows a compact still card.

The original seven animal figures come from `art/score-family` at `390ac68`. With that
commit available locally and Pillow installed, regenerate them from the repo
root with `python3 tools/golf_import_par_family.py --score-family`.

## Caddie: Hound and Whippet

Choose Hound (the original default) or grey Whippet in **Settings → Default Caddie**.
This doesn’t opt you in. **Bring Caddie** lets you switch for one round without
changing the default. The private round session keeps that choice through
minimizing, relaunch and final feedback, even if you change Settings. Existing
sessions use Hound. Both use English voice and share the golfer's conversations
and local profile, but each follows its own SOUL strategy.

The selected caddie’s figure and portrait follow the theme on Home, in scoring,
chat, recaps and the clubhouse lounge. Warm Heritage and Monochrome use the
classic outfit. Par 3, 4 and 5 still appear in the wardrobe and on the course.
With the `art/new-characters` revision pinned in the importer available locally,
run `python3 tools/golf_import_par_family.py --new-characters` with Pillow
to regenerate all thirteen outfits for P, Quadruple Bogey and both caddies,
plus the caddies’ portraits.

Outside a round, tap **Ask Caddie** on Home. Select a golfer to ask about
practice or their saved-round performance. In **Round Setup**, enable
**Bring Caddie** for this round, choose the caddie and golfer, and turn tee briefings and
hole feedback on or off separately. Text only is the default. **Mute**
stops playback immediately; you can still type or dictate a question.

Already playing? Use **Round Menu → Bring Caddie** or minimize the round and
tap **Ask Caddie** below **Resume Round** on Home. Confirm the caddie, golfer and
options to start at the current hole, even in a round saved before Caddie
was added. Once enabled, both entries open **Ask Caddie** directly.
Live-round Caddie options are unavailable while editing an archived round. Explicit
saved-card reviews remain separate from any live round.

Caddie uses the chosen player’s score and tee, even if you switch the scoring
cursor. Forward progress is tracked separately in private Application Support,
not in X4 files or QR payloads. The recap follows a confirmed move off a
scored hole. Dismiss it to continue or go back to edit. Revisiting holes and
editing an archive do not replay advice. Finish a scored last hole to see
feedback on the summary.

Tee length is **not** live distance. For example, ask “148 yards to the
flag. My 7-iron carries 150 and my 6 carries 163. Which club?” Caddie has no
GPS, weather feed or course hazard map. The microphone asks for permission
only on first use. Dictation requires on-device English recognition; stop
to edit the transcript before sending, or cancel to discard it.

**Ask Caddie** pushes a full-page conversation onto Home's navigation stack.
The system back button and swipe return Home; the floating tabs and live-round
strip stay out of the conversation. Lounge and scoring entries keep their close
controls. The quiet opening has a floating, expanding composer above the keyboard,
with native glass on iOS 26, material on older iOS and an opaque Reduce Transparency
fallback. Choose
**New Chat** to start fresh. The first sent question creates the chat. Open
**Options → Chat History** to search titles, course names and messages.
Tap a chat to continue, or use its menu to rename, pin, unpin or delete it.
Pinned chats lead in History; recent chats follow the latest activity.
Use the options menu for spoken replies, mute and Caddie Settings.
Home keeps Ask Caddie, the golfer selector, Season Snapshot and Last Round
after the hero or Resume Round card. Tap the last card to view the scorecard,
or **Review round** for that golfer. Recent Courses follows when available,
then the textured Scan QR to Sync card.
Tap the caddie name to choose Hound's steady percentage play or Whippet's scoring
chances. A live round keeps its round-specific choice. Switching does not clear
the conversation: each reply keeps the portrait and name of the caddie who answered;
older unlabelled replies retain the neutral Caddie identity. Advice and voice remain
English regardless of the interface language.

### My Game and coaching

Home, the **My Game** tab and ordinary off-course Ask Caddie share a golfer.
An explicit choice, including Guest, lasts for this app session. Otherwise
Clubhouse uses the live Caddie golfer (or current player), then **Me**, then a
sole known name. With several names and no match it asks instead of guessing.
With no names it starts as Guest. **Change → … → This is me** remembers a name;
**Clear Me** removes that preference. Only Me and X4 receipts persist in
Application Support `my-game-identity-v1.json`. Guest has separate chats, bag
and practice, never a named golfer’s scores. **Ask Caddie → My Game** opens a
sheet for that conversation; browsing another golfer there stays local to the sheet.

Without a scored card, **Scan an X4 card**, **Score a round** (or **Resume Round**)
and **Set up my bag** lead to the existing scanner, scoring flow and bag editor.
**Last Round** uses played date, not import order, with undated cards last.
Only a uniquely matching, scored player qualifies. Partial cards show entered
holes. Tap the round to review it, or use **All rounds** and **Course history**
below it. In Course history, expand a course to see its layouts and drill
into individual holes. A backdated **New from X4** appears separately.
**My Swing** groups **Swing Lessons**, **Swing Videos** and **Swing Thoughts** for the selected golfer.

**Recent Form** uses one scheduled length, normally the most recent dated
9 or 18. It starts on Last 5 when available, otherwise Lifetime. Last 5 and
Last 10 exclude undated and future cards. Gross averages use complete cards;
without one, the panel shows gross per entered hole. Putting and fairways use
valid counters and answered opportunities. Tap the hole and complete-card
count to see the underlying counts and available changes. Last 5 changes require ten complete
cards without tied dates at either five-card boundary. Each rate also needs
complete coverage in both groups (at least 30 valid putting holes or 20 fairway
answers per group). Missing measures are not zeroes. **Full performance**
opens with the same window, separates complete 9/18 scores and explains hole
measures. In **Profile**, expand a club or fact to edit or forget it. Use
**Add club** for quick entry and **Memory & privacy** for clearing options.

Under **Practice**, start a custom plan or choose Putting, Accuracy or Approach
for three 10-minute sessions. **Save to coaching** under a completed reply
creates an editable draft with a short title and the reply as steps. Choose a
focus and session target, then tap **Save**. **Log practice** saves minutes
and an optional private note directly to the displayed active plan on Save.
**All practice plans** includes paused and completed plans.
The plan retains the original caddie attribution; older unattributed replies
stay neutral. Expand **Details** for the recommendation, evidence and removal.
Tap the plan title to log completed sessions,
correct minutes or private notes, remove entries, pause/resume or complete the
plan and reflect on results. In the full editor, add or update a session in the
draft **then save the plan**; resolve pending entries first. Changed drafts
require confirmation before discarding. Reaching a target never completes it automatically.
Removing a plan also removes its practice records; deleting a chat or clearing
Golf Memory does not erase separately saved plans. Both caddies use the same
per-golfer, protected, backup-excluded `caddie-coaching-v1.json` in Application
Support. Coaching never modifies a scorecard or X4 export.

The evidence panel compares earlier vs later dated cards relative to the local
day the plan was created. Same-day, undated and future cards are excluded.
Partial cards contribute only played-hole measures. Complete 9/18 gross averages
stay separate. The current validated archive supplies the observations, including
X4 imports and subsequent edits or deletions. This is not a causal assessment.
Optional prompts open the relevant local plan before scoring, on review of a
dated round later than practice, or between rounds after three days. **Not now**
suppresses that prompt until another practice entry. No notification or
background request is scheduled.

**Coaching progress & privacy** in ordinary or live chat previews the exact
anonymous function result (up to ten newest plans). Its separate switch is off
by default. Enabling it authorizes focus, status, practice minutes and counts,
targets in sessions and the displayed aggregate scorecard measures, not goal
text, recommendations, notes, reflections, names, IDs or dates. This does not
enable broader performance or memory access. Only an explicit send or retry
and a negotiated `coaching_progress` call can transmit these facts. Changing
plans, archived evidence, destination, golfer, chat or visit resets sharing.
The model cannot save or edit anything. Personal text you type into the
composer is still sent as a question.

For native synthetic component proofs on macOS, run `bash tools/render_coaching.sh`
from the repository root. It builds the production SwiftUI dashboard, X4 sync form, plan,
notebook, memory, editor, settings and review components with the app’s palette values,
Home metrics, textures and translations. PNGs under `build/previews/caddie-ux/`
include light and compact dark layouts, both Chinese scripts and an accessibility
layout. These are offscreen macOS renders with synthetic records, inert actions,
and native macOS controls, not an iOS navigation, Dynamic Type or hardware test.
No Keychain access or connection is needed.

### Bilingual swing notebooks

Saved lessons and thoughts open in **Preview** with formatted headings,
emphasis and lists. For bilingual entries, tap **中文** or **English** next
to **Preview** to read the other saved version without changing Settings.
**Preview** returns to the app language. **Edit** edits the app-language text.
Switching modes does not save or send anything.

In **Swing Lessons** and **Swing Thoughts**, write in English or Chinese.
With the updated Caddie bridge connected, **Save** sends a new draft or edits
to a single-language entry for a rewrite in the app’s current language.
Once an entry has both versions, **Save** keeps your edited wording and
Markdown exactly as written and requests only the other language. Choose
**Rewrite with Caddie** instead to review a fresh rewrite before translating.
Editing just a date, tag, reminder or reference setting does not send the text.

Expand **Original draft** to compare, choose **Back to draft** to revise, or
**Approve & translate** to send only the approved rewrite for translation into
the other language. The original is replaced on this device only when both final
texts are ready. The two versions share one entry and one set of metadata.
Changing **Settings → Language** switches the text offline, including in Search
and new local Caddie references. Simplified and Traditional Chinese use the same
Chinese version with on-device script conversion.

**Save Original** keeps a draft local. Without a configured bridge or for
entries over 6,000 Unicode scalars, new drafts and single-language entries
save locally. For bilingual entries, a failed translation leaves both saved
versions intact and your edits open for retry. **Save without translation**
explicitly saves just the edited version and removes the outdated translation.

Notebook editing is separate from online chat permissions: requests contain the
operation, target language and that one text only. They go to the configured
bridge and its model, not into chat history. Discarding the draft locally does
not retract an already sent request. See [bridge rollout](../caddie/README.md#notebook-editing).

### Swing Lessons

Open **My Game → My Swing → Swing Lessons → New swing lesson**. Choose the
lesson date, write your coach’s instructions and check the automatic tags.
Use **Edit tags** to correct the club or technique. **Use as coach reference**
starts on. Turn it off to keep an older lesson without using it for new answers.
Tap a saved lesson to read, edit or delete it. Search and tag filters work offline.

In ordinary and live Ask Caddie chat, Hound and Whippet look for a relevant
enabled lesson first, then a remembered Swing Thoughts cue. Matching uses
on-device golf tags and specific terms such as slice, grip and trail elbow,
not a general language model. More specific matches take priority within a
notebook; equally strong lessons use the newest lesson date. One topic per
lesson works best. Try **What was my last swing lesson?** or “How do I fix
my driver slice?” Expand the dated source above the composer to preview it.

A local answer quotes the lesson or cue as written, with its source and date.
Neither the question nor the reply is sent or replayed online. Without a good
match, the existing online chat and permission rules apply. Saved-round reviews
and ambiguous live golfer slots do not use these references. The separate
per-golfer `Application Support/SwingLessons` archive is protected and excluded
from backups. Lessons are not shareable swing cues or part of Golf Memory.
Editing or deleting a lesson changes future lookups, not earlier local chat replies.

### Swing Videos

Open **My Game → Swing Videos** for the selected golfer, or tap the video camera
in live scoring (not in an archived edit). On a group card choose the golfer
first. Blank or duplicate names cannot identify a player; **Guest** has its own
library, separate even from a player named “Guest”. Check the golfer and hole
above the buttons. Live clips keep a snapshot of the round and printed course
hole, including a back-nine start. A golfer not playing that round sees
off-course practice. Capturing or reviewing never changes the scoring player,
hole, score, or Me selection.

- Before recording or importing, select **Camera angle**. For **Down the Line
  (DTL)** (default), place the camera behind the hands at hand height, clear
  of the swing, looking parallel to the target line. For **Face On**, center
  the golfer from directly opposite at hand height, perpendicular to that line.
  The library shows each clip’s angle. Correct it in replay; this saves locally
  without changing saved or manual markers. Older clips show **Angle not set**
  until you choose a view. Clubhouse never guesses from video orientation.
- **Record swing** opens the system camera for up to one minute. Camera access
  is required; without microphone access a recording may be silent. Replay
  is muted. **Import from Photos** uses the system video picker, not permission
  to browse your library. Download an iCloud-only original first if needed.
  Use a playable, self-contained, single-video-track MOV, MP4 or M4V up to
  three minutes and 512 MB. Leave space for a private copy. Cancel preparation
  to discard an unfinished copy.
- Film one golfer in good light, with the whole body and club in view. Keep the
  camera steady and pause at address before each swing. Apple Vision samples
  poses on this device. Short videos go straight to detailed analysis. For
  longer recordings, a four-sample-per-second survey compares small grayscale
  frames and checks body movement across the full video. Localized motion can
  identify a **Possible swing** even if the wrists are hidden. Clubhouse checks
  likely swings at up to 30 samples per second and rechecks movement in those
  frames. Recordings with activity that fit the detail budget (54 seconds) get
  full coverage even when a practice swing was already found. Longer videos
  share detail frames across overlapping windows, including weaker movement
  later in the recording. At most 1,620 detail frames are checked per scan;
  a partial-scan notice means some movement may have been missed. Leaving replay
  or backgrounding the app cancels unfinished work. Toggle the overlay with the
  eye; gaps mean there is no reliable pose near that frame.
- Reopen a saved video to scan it again; there is no need to import it twice.
  **Playback** lists numbered ranges with original start/end times and tempo
  ratios when available. Motion alone never produces markers or tempo. Automatic
  trims include lead-in and follow-through. Adjacent swings can share a boundary:
  Clubhouse shortens automatic padding, not your trims or markers. An untouched
  replay opens the latest range as a convenience, not a judgment about which
  swing hit a ball. If you started watching, use **Jump to latest swing**.
  Play at 1×, 0.5× or 0.25×, scrub
  or step frames within a swing. Pick **Full video** to watch the original.
- Use **Next swing** to move past a rehearsal. If no later swing is listed,
  **Review after swing** opens the original just past that movement, including
  any remaining padding. Scrub to the next swing and tap **Isolate swing here**.
  **Mark as my shot** remembers one preferred range per video, including a
  manually isolated swing. Mark another to replace it or **Unmark my shot**
  to return to the default. This choice is local; it never changes timing or
  determines what Caddie sees. Switching ranges clears the previous reply.
- Even with no detections, scrub to the start of a swing and tap **Isolate
  swing here**. This pauses playback and selects a nearby range. For example,
  21 seconds in a 27-second recording gives roughly 20–24 seconds. Alternatively,
  set both endpoints under **Adjust trim** in Full video and tap **Use this range**.
  **Remove detection** dismisses a false suggestion on future scans without
  deleting any footage. You can still add a range there manually.
- **Adjust trim** changes the endpoints by dragging or in 0.1-second steps.
  Preview the selection or reset it to its original range, constrained by
  adjacent swings and saved or manual markers. Unsaved estimates can be trimmed
  away. Edits save locally as time ranges, not new movies. They never move
  marker timestamps or modify the source video.
- Locating a **Possible swing** does not guarantee three reliable timestamps.
  After the full scan, Clubhouse automatically checks a selected unedited
  detection without timing in higher detail, once per range and angle in this
  replay (up to 12 automatic attempts or 54 seconds of detail footage). The
  focused check uses at most 12 seconds, including brief context when available,
  without crossing adjacent swings. Only observed times inside the trim can
  become markers. Empty track alignment gaps alone are not speed edits.
- **Re-analyze range** also works on a manually isolated or trimmed swing.
  It fills compatible gaps without replacing your markers, restoring a cleared
  set or erasing earlier estimates on a failed retry. A focused pass replaces
  any unfinished full scan; choose **Scan full video** to restart it.
- Clubhouse looks for a steady address, takeaway, top and the wrists’ return
  near address. This is **not** detected club/ball contact. Face On checks
  for a follow-through across the body. DTL checks for a quick return and
  rising finish, even if the hands appear to stay on the same side. Changing
  the angle replaces unsaved estimates using the same observations. For
  partial tracking, a clear departure or turn can be suggested independently.
  An arm reversal can support a missing wrist peak, but never supplies impact.
  Unclear frames stay **Not set**; incomplete sets have no tempo.
- Use the frame arrows below the movie, then tap the guided **Set** button
  for each missing marker. At a trim between frames, Clubhouse uses an actual
  in-range sample. Tap a marker time to jump and correct it with **Set** or
  the flag menu. Check estimates and tap **Save markers** to keep them and
  enable optional Caddie feedback. Complete manual edits save automatically
  in takeaway/top/impact order, at least 0.1 seconds apart. **Clear markers**
  removes timing only for that swing. Backswing, downswing and their ratio use the movie
  timeline, independent of replay speed. Slow-motion edits can distort even
  the ratio; exported changes in speed may be impossible to detect. Use an
  original, normal-speed clip for tempo.
- In a selected replay with a camera angle, expand **Swing positions**.
  Tap a frame to inspect it and move the player to that source time. **At
  marker** and **Near marker** refer to saved, manual or estimated markers.
  The other images are representative frames or unmarked samples, not inferred
  swing phases. A partially marked swing can still show useful frames.
  On supported frames, **Show angle guides** shows projected torso lean from
  vertical for DTL, or shoulder tilt from horizontal for Face On. A stable
  address can also support angle change and hip/head movement (nose as a proxy)
  as percentages of address hip-to-neck length. Positive shifts are to screen
  right. These are 2D estimates, not 3D movement or a diagnosis. A measurement
  needs tracking at the displayed frame and corroborating nearby samples; a
  missing observation isn't replaced by a different frame's pose.
- **Compare swings** opens a side-by-side view for the same golfer. An older
  same-angle reference is suggested when available. **Choose reference swing**
  also lists other ranges in this recording. Scrub the linked slider or play in
  slow motion. With complete markers on both sides, the phase buttons line up
  takeaway, top and approximate impact using the longer duration for each
  phase. The current swing may use unsaved markers; the reference uses saved
  timing. Otherwise the slider matches trim percentages, **not** swing phases.
  Don't compare geometry across different angles. Back returns to the paused
  replay with its selection, playhead and marker edits.
- Under **Saved swings → Swing trends**, choose an angle and tempo, backswing
  or downswing. Dates are when you **added** each video, not when you filmed
  it. Each video contributes at most one saved set: **My shot** when marked
  (no substitute if that shot is untimed), otherwise the last timed swing.
  Other golfers, missing media, unknown angles and detected speed edits are
  excluded. Tap a sample to reopen that exact swing. These routes are available
  from both My Game and live scoring.

Clubhouse keeps one copy, ranges, dismissed detections and markers under backup-excluded, file-protected
`Application Support/SwingVideos`, outside Photos, Files, scorecards and X4
sync. It does not save pose frames. The trash button deletes the app’s copy
and markers, not the original in Photos. Deleting the app loses this library.

**Ask Caddie** shows a matching local tempo lesson or remembered cue first.
When one is available, expand **Online** to preview the separate measurement
request. This shows the selected golfer’s round caddie when applicable,
otherwise the default, plus the destination and selected swing’s measurements. Only
**Send measurements** or an explicit retry sends a fixed English coaching
question with the caddie profile header and three values (backswing seconds,
downswing seconds, ratio) to the configured HTTPS bridge and its model.
No camera angle, movie, audio, frames, pose measurements, comparisons, trends,
trim ranges, marker timestamps, filenames, golfer or round details,
notes, chat history, tools or memory accompany it. The reply is not saved to
chat. Stopping a request cannot recall data already sent.

### Swing Thoughts

Open **My Game → Swing Thoughts** from the tab or the My Game sheet in Ask
Caddie, even before saving a scorecard. Check the golfer above the notebook.
Guest is separate from a golfer literally named “Guest”. Selecting a notebook
does not set Me or change a live scoring slot. A duplicate name on one card
does not authorize automatic cue lookup for either slot.

Write, search, filter and edit dated notes offline with **Save Original**.
English, Simplified Chinese and Traditional Chinese tags and reminders are extracted on the phone, without
a model request. For example, “I rushed my driver today. Pause at the top.”
suggests Driver, Tempo and Transition, and the cue “Pause at the top.” Correct
the tags or cue, return to automatic suggestions, or save a note without a cue.
**Remember for Hound & Whippet** is on by default **locally**. Both caddies
read the same cues. A matching coach lesson takes precedence over a remembered
cue for swing advice. Notebook-only entries are not used for answers.

Review and edit cues in the notebook or **Golf Memory**. Forget one cue, forget
all cues, or clear the golfer’s full memory to stop recall without removing
notes. Only **Delete thought** removes a note and its cue. The protected,
backup-excluded `Application Support/SwingThoughts` archives are separate from
chat transcripts, scores, exports and X4 sync. `ParChatHistory.memory(for:swingThoughts:)`
projects cues into `CaddieMemory.swing` without copying them into the chat index
or the bag/profile summary.

**Ask Caddie → Options → Golf Memory → Share relevant swing cues online** is
separate and off by default. Inspect the exact eligible previews first. Only
an explicit send or retry of a matching question can add up to two allowlisted
action/topic summaries, for example `cue=pause-at-top,topics=transition+tempo+driver`.
Freeform text, private notes, names, dates and IDs are never added as cues.
Unrecognized cues stay local. The same 2,000-scalar context budget applies to
legacy and negotiated requests; cues add no probe, tool or model call. Selected
saved-card reviews never receive swing cues. Changing the notebook, golfer,
caddie, chat or connection, opening My Game, leaving chat or backgrounding the
app resets cue sharing. Each request rechecks authorization; answers using
private evidence stay visible locally but are not replayed online. As with
any chat, text you explicitly type and send is part of your question.

### Golf memory

**Options → Golf Memory** deliberately reveals the selected golfer's remembered
golf facts. Hound and Whippet share memory for this golfer. Each golfer, including
Guest, has a separate local profile. Confirm **Clear this golfer's memory** to forget
it without deleting saved messages or scorecards. The **Golf bag** section supports
adding, editing and forgetting a club, usual carry with explicit yards or metres,
and optional typical miss and confidence. **My bag** orders driver, woods,
hybrids, irons and wedges by loft within the wedge group. **Save & add next**
saves one carry (20–400) and skips saved clubs. Changing the entry unit does
not convert saved values. Edit a saved club to change its unit and enter the
new distance explicitly. Profile facts, including preferences and
goals, can also be added, corrected and forgotten individually. Conversation-derived
values are labelled unconfirmed; saving an edit marks the value user-confirmed.
Manual values take priority over chat learning and survive relaunch and chat deletion.
Deleting a chat removes its learned contributions; an earlier value from a remaining
chat can become current again unless individually forgotten or manually overridden.
**Forget** persistently blocks that fact from old and future chat learning until it
is manually added again. **Clear** removes all manual and learned bag/profile values,
keeps transcripts and scorecards, and allows new statements to be learned. Old turns
and individually forgotten facts stay blocked.
Memory is not displayed on the ordinary chat screen or shared online by default.
The memory review has a default-off **Share golf summary online** toggle and an exact
preview: at most 600 characters of allowlisted club carries and units, optional
club miss/confidence, confirmation provenance, usual miss, handedness,
handicap, preferences and practice goal, never transcripts, names or golfer IDs.
Consent lasts only for this chat visit and selected golfer and configured destination;
changing golfer, saving connection settings or leaving chat resets it. No token is
stored in defaults: service credentials remain in Keychain.

The local parser reads saved user turns only, never assistant responses, and makes
no network or model calls. It accepts explicit-unit self-reports such as
`My 7i carries 140 metres`, `I usually hit my 7 iron 150 yards carry`, and
`Actually, my 7 iron carries 145 metres, not 140 metres`, plus allowlisted ordinary
preferences and goals. Questions, uncertain/hypothetical/third-party reports,
targets, and unitless or transient carry claims are not promoted to bag facts.
Legacy unitless carries now require explicit units or a manual confirmation.

### Golf profile API (Phase 3)

`ParChatHistory.memory(for:)` reads the bag and profile for both caddies,
including isolated saved-round reviews. Ordinary and live chat can also project
the local notebook using the overload described above. A `nil` golfer
is Guest; a named golfer, even one literally named `guest`, is a different local key.
`CaddieMemory.clubs` exposes validated `Club` values (`name`, integer `carry`,
`unit: .yards/.metres`, optional allowlisted `miss`/`confidence`, and
`source: .conversation/.confirmed`). The compatibility `carries` projection uses
rounded yards; prefer `clubs` to preserve the golfer's actual units.
`profileFacts` exposes stable `id`, normalized `value` and `source`.

Persist edits with `saveClub(_:for:)`, `saveFact(_:value:for:)`,
`forgetFact(_:for:)`, and `clearMemory(for:)`; do not persist a UI snapshot directly.
Fact IDs are `miss`, `handedness`, `handicap`, `strategy`, `transport`, `goal`,
or `club:<canonical-name>` for forgetting an entire club. Choices come from
`clubNames`, `misses`, `confidences`, `factChoices`; invalid free text is rejected.
`saveFact` returns false for invalid values; all persistence methods can throw.
Manual overlays and per-fact suppression are backward-compatible optional fields
in the existing protected, backup-excluded `ParChats/memory.index`, alongside the
existing turn order and clear watermark. Review identity is unchanged; the
optional local `displayQuestion` on a chat turn is backward compatible.
`onlineSummary` revalidates normalized values, includes fixed provenance tokens and
stays within 600 Unicode scalars. Pass memory to `ParAdvice` or `CaddieRoundReview`
only under the existing visit/golfer/destination consent. The OpenClaw bridge request
shape and separate performance consent are unchanged; there are no new endpoints.

Golf Memory also has a separate, default-off **Share performance stats online**
switch, the selected golfer's scored-card count and a representative evidence
preview. The app builds anonymous performance profiles on device from all of that
golfer's saved rounds, including valid partial cards, and refreshes the cache after
finish, sync, archive edits, deletion and import. No analysis runs on each keystroke.
Only the exact selected golfer's profile can be used; Guest never falls back to
another golfer. Enabling personal golf memory does not enable performance sharing,
or vice versa. Both permissions are scoped to this golfer, configured destination
and chat visit, reset on destination/scope changes or exit, and are not stored in
defaults. Clearing personal golf memory does not erase scorecards or their derived
performance; edit or delete the saved cards to change that evidence.

The off-course **How well do you know my golf game?** prompt is available with
scored history. If stats sharing is off, it offers **Share stats and ask**,
**Review stats first** or **Cancel** without silently uploading. Ordinary typed
questions without a local swing match go to the bridge with only consented context. Performance evidence
varies with the question within the existing context budget; the preview is not a
promise that every measure accompanies every question. Raw scorecards, names,
course names, exact dates and transcripts are not added as performance evidence.
OpenClaw gets no background filesystem access and no background requests.

Chats are private to this installation. Sent text, replies and their display
context are stored in protected Application Support, excluded from backup,
not in Documents, round exports or QR links. Audio and unsent drafts are
not saved. A live round shows only that golfer’s chats from this round, even
after relaunch. When the hole changes, earlier messages are still readable
but don’t supply the new hole’s advice. Off the course, choose a golfer to
revisit their chats, including those labeled as past rounds.

**Ask Caddie → Options → Caddie Settings → Caddie bridge** connects chat to your
OpenClaw-backed HTTPS bridge. Enter its full `/v1/caddie` URL and a revocable bridge
token, not a model provider key. The connection and token stay in Keychain; turn the
bridge off and save to remove them. Local swing answers work without this
connection. Other submitted questions use this service, including score, memory
and distance questions, typed questions and reviewed dictation. A question over 2,000 Unicode scalars stays
in the composer for shortening. A negotiated tool exchange may take several
bounded requests. There are no preset chat answers or silent fallback
providers. Without a valid connection, a question needing online help stays unsent in the composer and
Caddie offers Settings; saving settings never sends it automatically.
The bridge and its model can receive the sent text,
up to three successful online exchanges from the same conversation and
endpoint, and current numeric scorecard context. The remembered golf summary,
relevant swing cues and anonymous performance evidence require their separate
explicit consents described above. Legacy local-only exchanges, audio,
player records and full scorecards are not included. Changing live score
facts prevents replay of stale answers, even on the same hole. Deleting a chat
removes the local copy; the online service may have its own retention policy.

Online replies appear as Caddie receives them. Tap Stop to cancel, or scroll up
to read without following each update. The down arrow returns to the latest
message. Only a completed answer is saved, spoken or used in follow-ups.
Stopping, leaving chat or going into the background discards the unfinished
answer but keeps the sent question. A minimal ink dot gently pulses until the first
text arrives; Reduce Motion uses a still dot, VoiceOver has a localized waiting
status, and the animation pauses offscreen or in the background. A failed request
shows a status rather than a made-up answer. Tap **Retry** to explicitly request the
same unanswered turn without adding a duplicate; no automatic retry occurs.
Services that return one JSON reply still work without a second request.
Previously saved local replies and attached round cards remain readable but are
never replayed as online context. Automatic tee briefings, hole feedback and recaps
remain on-device and are not changed by chat routing.

**Review round** on Home, the round row in My Game, **Review my round** after sync and
**Ask Caddie to summarize** on Round Complete or in History open the exact
saved card and player. Round Complete keeps the just-finished caddie; Home,
My Game, sync and History use the default. **Change** lets you switch scored
players or adjust sharing. Opening a review, changing golfers, reopening
history and syncing send nothing. The composer identifies the OpenClaw
destination, selected-card statistics, question and eligible online history;
comparisons and memory are separate and off by default. Tap **Ask Caddie**
or type a question to send. The generated bubble reads “Review my round at
…” locally; the request and eligible replay use the full evidence instruction,
not that local course label. Each review has its own conversation history.

Review context contains only the chosen golfer's scored-hole totals and patterns,
not names, course name, date, archive identifier or a full card. Follow-ups keep
using that reviewed card even while another round is active. Review history is
isolated by saved card and golfer; unrelated chat and live-hole messages are not
replayed. The same bridge setup, pulsing dot, streaming, cancellation, explicit retry,
localized review prompts and default-off golfer-and-destination memory consent apply.
Selected-card-only remains the default. **Earlier comparable rounds** shows local
gross, valid putts and penalty strokes per hole, plus FIR/GIR fractions, signed
deltas and valid-hole sample sizes. Its baseline uses only this exact golfer's
strictly earlier complete cards with the same scheduled length: 9 and 18 never
mix, and the reviewed filename, same-day, later, undated and partial cards are
excluded. An undated or future reviewed card has no baseline. Partial reviews use
scored-hole rates, not projected full-round totals; fewer than five baseline cards
are explicitly limited evidence, and no course/tee adjustment is implied.

The separate, default-off **Share these comparisons with Caddie** switch authorizes
only those anonymous aggregates on the next explicit send/retry, for this card,
golfer, visit and destination. It does not enable personal memory or off-course
performance sharing. Changing archive evidence revokes comparison consent and
cancels a pending reply; edited/deleted selected cards cannot send stale facts.
Historical comparison answers remain readable locally but are not replayed online,
so deleted evidence or revoked consent cannot leak through a previous answer.
The caddie is asked for evidence-supported strengths, avoidable losses, one
practical practice priority and a measurable next-round goal, never a canned answer.

For integration, `CaddieRoundComparison(entry:slot:history:today:)` rebuilds from the
current archive via `GolfPerformanceProfile`; `metrics` exposes optional selected,
baseline and delta rates with valid denominators, while `baselineCards`,
`scoredHoles`, `scheduledHoles`, `hasReliableDate` and `isSmallSample` expose scope.
`CaddieRoundReview.context(caddie:memory:comparison:shareComparison:)` defaults to
no comparison sharing and retains the 2,000-scalar context budget independently of
memory consent. `ParChat.Turn.reviewComparison` is backward-compatible optional
metadata; `answer(...reviewComparison:)` records the actual retry's sharing state.
No endpoint, credential, deployment or installation changes are required.

### Course and hole history

**Course History** is available from course details (choose a golfer), a live
round's menu, an archived round and the golfer's History toolbar. It works
offline and does not contact a service. Scored visits, partial cards, known-par
hole best/average, scoring patterns, pars or better and actual penalty strokes
are rebuilt from the current phone/X4 archive on the existing reload lifecycle.
Editing, removing a golfer, deleting or reimporting a card cannot leave a
separate persisted history cache behind. Only entered holes contribute; OB is
two penalty strokes and a hazard is one, not one stroke per event.

Complete-card best/average versus par are separated by 9/18 holes, selected
nines, exact tee, the full nine's par and the selected golfer's yardages. Played
nines are keyed by actual course-hole numbers, not row positions; reordering
nines does not create new hole histories or mix the front/back. Compatible
9-hole observations can contribute to those same holes on an 18-hole layout,
but their complete-card totals never mix. Partial cards have no complete-card
best/average. Missing par never enters relative-score denominators; percentages
are unavailable without a denominator. Inconsistent/repeated nines retain
pooled scored observations but have no hole mapping or layout comparisons.

Course labels are local, exact archive labels, **not verified venue IDs**.
Similar names are never fuzzy-merged; identical names and identical recorded
metadata may still conceal different venues or layouts. Missing yardage/par is
marked rather than filled from a current course catalog. The archive identifies
golfers by exact name, so distinct golfers must use distinct names; ambiguous
same-name slots on one card and conflicting duplicate archive revisions are
excluded. There is no cross-golfer fallback. Fewer than five visits/observations
is explicitly limited evidence. Trouble/opportunity candidates require at least
three comparable known-par observations and describe recorded results, not
reliable trends, predictions, inferred misses or causes.

Live **Ask Caddie** can answer a relevant question about the current course/hole;
**Ask about this course** opens an off-course chat with a locally selected
course and golfer, even while another golfer's round is active. Opening either
sends nothing. Questions still require a configured bridge and explicit
send/retry. The existing separate, default-off **Share performance stats online**
permission covers these relevant aggregates, only for this golfer, destination
and chat visit. Switching golfer/destination, leaving chat or changing archived
evidence revokes sharing; archive changes also cancel an in-flight performance
reply. Memory permission remains independent. Selected-card review and its
independently consented earlier-card comparison do not gain course history.
Both Hound and Whippet retain their personality.

For My Game and other consumers,
`GolfPerformanceProfile.courseHistory` / `GolfCourseHistory(history:)` expose
course `visits`, `partialCards`, `unmappedCards`, `layouts`, `holes`,
`troubleHoles` and `opportunityHoles`. `Measures` exposes scoring counts and
optional relative scores; `Rate` supplies the count, denominator and optional
percentage. Configuration/hole keys and names are local selection metadata.
`evidence(for:currentRound:slot:courseName:limit:)` resolves course/hole scope
locally and returns only bounded anonymous aggregate facts, never player,
course or tee strings, dates, notes, archive IDs or raw cards. Whole factual
lines are retained with uncertainty warnings, prioritizing the requested hole,
complete-card scores, trouble or opportunity topic within the request budget.
The existing 2,000-scalar caddie context bound includes both optional memory and
performance evidence. This evidence is not an offline canned caddie answer.

## Clubhouse

**Clubhouse → Par’s Wardrobe** shows every outfit, even before its stamp is
earned. Select a golfer and the current year or a year with earned stamps.
Preview Par 3, Par 4 or Par 5 without changing your stamps or live caddie.
Complete 9 or 18 holes in each month of one calendar year to earn a
**Clubhouse Year Grand Slam**. The stored round date, not the selected theme
or import date, determines the month. Existing and imported scores count.
Multiple rounds in one month earn one stamp; partial, undated and future
scores do not count. Progress updates when history changes.

**Clubhouse → Travel Posters** displays all 39 illustrations without advancing
the Home shuffle. Use the list menu to jump to a theme. Vintage Photographs has the
original 12 images. Tap any stamp under Champions & Courses, earned or not, for its emblem,
photographs, host courses and results. The offline collection covers 2021–26
and also shows later results cached by Home. Historical references:
[Masters](https://www.masters.com/en_US/tournament/past_winners.html),
[PGA Championship](https://www.pgachampionship.com/history),
[U.S. Open](https://victory.usopen.com/history-landing/scoring-and-stats/champions.html)
and [The Open](https://www.theopen.com/previous-opens).

Personal Majors counts complete 9- or 18-hole rounds played Monday through
Sunday of a major, regardless of the selected theme. A dated import counts
just like a round played in the app. Each player earns one stamp per distinct
major across all years; collecting all four earns a Personal Grand Slam.
Major Week Scores lists every qualifying score, newest first. Stamps are
derived from archived scores, so edits and deletions update them too.

## Commemorative cards

Finish or import a round to give it a numbered card in the selected theme.
Open **View Card** from Round Complete or History and use the share icon to
save or send an image of the entire scorecard, including every player.
The separate **Share Report** action still provides QR, JSON, CSV and text.
Edition numbers and themes live in `golf/card-editions.json`, outside the
X4 round files. Keep that file with the rounds when backing up the collection.
Edits retain the edition. Older, unnumbered rounds use the current theme.

## Syncing with your X4 Pro

- **X4 Pro → iPhone**: On Home, tap **Scan QR to Sync** and point the camera at the X4 Pro's export QR, or copy the report link and tap **Paste**. Both formats (1 and 2) save immediately, offline, without disturbing a live round or an edit. If a scan fails, point at a different code or tap **Try Again**.
- **Synced / Already synced**: For a group, choose a slot by name, tee and player number; a unique current match can be preselected. **This is me** is optional and unavailable for duplicate names. **Review my round** needs scored holes; **View Card** opens the group card with that player highlighted. **Done** applies the choice without opening the round.
- **New from X4**: My Game shows the newest unopened import for each uniquely named, scored golfer, even after Done and relaunch. Opening that golfer’s card or review clears their receipt, not their partners’. Rescanning does not recreate a cleared badge. Deleting or replacing the card invalidates its receipt.
- **Rescanning**: **Already synced** opens the original card with its number, theme and local edits intact. X4 reports have no unique round ID: identical scorecards are indistinguishable, but changed scores or other round details save as a separate card even at the same course on the same day. Delete the card to sync it afresh. Keep `golf/card-editions.json` with your backup: it also records scan fingerprints and nine names that v6 files omit.
- **Files**: Importing `/golf/rounds/round-*.json` or `/golf/courses/*.json` via the iOS Files picker remains separate from QR sync.
- **iPhone → X4 Pro**: Open any round → **Share / Export** → **Export X4 Pro JSON (v6)** (or copy files directly from the iPhone's **Files → On My iPhone → Clubhouse → golf/** folder onto your X4 Pro SD card).
