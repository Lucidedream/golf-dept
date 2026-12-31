# Clubhouse for iOS

Native SwiftUI companion & backup app for the X4 Pro Golf Scorecard firmware. Shares the exact same scoring rules, stats formulas, v6 round JSON, v2 course JSON, and Format 1/2 QR payload codec.

## Structure

- `apps/ios/ScorecardCore/` — Swift 6 package with scoring, stats, storage, imports and exports.
- `apps/ios/ScorecardApp/` — Native SwiftUI iOS 17+ Xcode project (`ScorecardApp.xcodeproj`).
- `shared/artwork/Golf.xcassets` — Home photos, major posters, emblems and print textures. The app catalog holds seasonal posters, Par’s outfits, icons and colors.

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

Home, Clubhouse and Settings each have their own tab and navigation history.
Open **Clubhouse → History** for past rounds or **Clubhouse → Courses** to
browse courses and import JSON. Scan QR stays on Home. On iOS 26 and later,
the floating tabs use a house, a 3:45 clock for Clubhouse and a gear for
Settings. VoiceOver announces the localized tab names.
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

**Settings → Match App Icon to Theme** dresses Par 3 for the effective theme,
whether selected manually or automatically. Warm Heritage, Monochrome and
matching off use the default icon. iOS announces icon changes.

Run `python3 tools/golf_major_icons.py` from the repository root (requires
Pillow and `rsvg-convert`) to rebuild the five opaque icons, portraits and
four uniforms from `ParFigure.imageset/ParFigure.png` in the iOS asset
catalog. The generator leaves the source figure and Preview icon untouched.

## Bellwick Golf Club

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

### Living Bellwick

Open **Explore Bellwick → Living Bellwick** for the optional management game.
It opens on No. 17, where Par 3 practices while Hound and Whippet arrive.
Tap the requests to rake the crescent or roll the shoulder. The first change
shortens the bunker recovery and encourages Whippet to try a longer carry
on the next visit; the second adds four yards of roll to Hound's low line.
Choose **Estate map** to see all 18 holes. Drag to pan, pinch or use the zoom buttons, and use the
camera shortcuts for the whole course, pavilion or No. 17. Tap the club name
to change its name, motto or emblem. Tap a tee or flag to prepare a hole or
pair scenery, and tap a member to see their activity and open their profile.
Six visitors play each day, moving on to putting practice and tea before the
last cart returns at 3:45. Pause the day or use **Next stop** to step through
it. VoiceOver, Reduce Motion, Low Power Mode and disabled Seasonal Effects
use manual progression.

At **Play or coach at No. 17**, play as a visitor or choose a member. Adjust
aim and carry for the illustrated wind, then putt and ring the bell. The
camera cuts to the green for each putt. Choose a distance as a visitor, or
watch the member play out the hole. A miss leaves a new distance to the cup.
The shoulder, bunker and pin settings affect both visitors and lessons.
Club identity and estate progress live in `Application Support/bellwick-living.json`,
not in `Documents/golf/`. The game never starts a scored round, changes the
Bellwick course card or writes to history or X4 exports.

**Design or tend a hole → Design a hole** opens the hole workshop. Tap or drag on
the 9 × 16 grid (30 yards a tile) to lay fairway, greens, sand, water, pines and
heather, or move the tee and cup. Drawing and **Try it free** cost nothing;
**Build** charges only for what changed. Once a day the visitors play the built
hole, aiming straight at the flag. They pay its fee, and guests who leave without
a heart are refunded. Scenery, challenge and four feature pairings raise the fee,
while mowing and raking add upkeep. [HoleDesign](ScorecardCore/Sources/ScorecardCore/Engine/HoleDesign.swift)
holds the rules. The animation draws the same strokes it scores.

`python3 tools/golf_bellwick_estate.py` regenerates the four projected ground
plates, grove coordinates and upright artwork with the same local routing
revision and tools as the printed map. The game uses the original course
coordinates for interaction and projects them with `EstateCamera`.
`python3 tools/golf_pendulum_scene.py` regenerates the four No. 17 scenes
using the same dependencies and the yardage plan's green and bunker contours.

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
sessions use Hound. Both share the same advice, voice and conversations.

The selected caddie’s figure and portrait follow the theme on Home, in scoring,
chat, recaps and the clubhouse lounge. Warm Heritage and Monochrome use the
classic outfit. Par 3, 4 and 5 still appear in the wardrobe and on the course.
With the `art/new-characters` revision pinned in the importer available locally,
run `python3 tools/golf_import_par_family.py --new-characters` with Pillow
to regenerate all thirteen outfits for P, Quadruple Bogey and both caddies,
plus the caddies’ portraits.

Outside a round, tap **Ask Caddie** on Home. Select a golfer to review their
last five complete rounds or ask about practice. In **Round Setup**, enable
**Bring Caddie** for this round, choose the caddie and golfer, and turn tee briefings and
hole feedback on or off separately. Text only is the default. **Mute**
stops playback immediately; you can still type or dictate a question.

Already playing? Use **Round Menu → Bring Caddie** or minimize the round and
tap **Ask Caddie** above **Resume Round** on Home. Confirm the caddie, golfer and
options to start at the current hole, even in a round saved before Caddie
was added. Once enabled, both entries open **Ask Caddie** directly. Caddie is
unavailable while editing an archived round.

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

**Ask Caddie** opens with your latest chats and a ready-to-type composer. Choose
**New Chat** to start fresh. The first sent question creates the chat. Open
**Chat History** at the top left to search titles, course names and messages.
Tap a chat to continue, or use its menu to rename, pin, unpin or delete it.
Pinned chats lead in History; recent chats follow the latest activity.
Use the options menu for spoken replies, mute and Caddie Settings.

Chats are private to this installation. Sent text, replies and their display
context are stored in protected Application Support, excluded from backup,
not in Documents, round exports or QR links. Audio and unsent drafts are
not saved. A live round shows only that golfer’s chats from this round, even
after relaunch. When the hole changes, earlier messages are still readable
but don’t supply the new hole’s advice. Off the course, choose a golfer to
revisit their chats, including those labeled as past rounds.

**Ask Caddie → Options → Caddie Settings → Online chat** is optional. Enter a full HTTPS
`/v1/caddie` URL and a revocable access token for the service, not a model
provider key. The setting and token are stored in Keychain. Save with
online chat off to remove them. Only explicit questions Caddie cannot answer
locally use the service. It and its model can receive the sent text,
up to three successful online exchanges from the same conversation and
endpoint, and a limited numeric golf summary. Local-only exchanges, audio,
player records and full scorecards are not included. Deleting a chat
removes the local copy; the online service may have its own retention policy.

Online replies appear as Caddie receives them. Tap Stop to cancel, or scroll up
to read without following each update. The down arrow returns to the latest
message. Only a completed answer is saved, spoken or used in follow-ups.
Stopping, leaving chat or going into the background discards the unfinished
answer but keeps the sent question. Older services that return a single JSON
reply still work without a second request. Offline answers remain immediate.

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

- **X4 Pro → iPhone**: On Home, tap **Scan QR to Sync** and point the camera at the X4 Pro's export QR, or copy the report link and tap **Paste**. Both formats (1 and 2) save immediately, offline, without disturbing a live round or an edit. After **Synced**, tap **View Card** or find the round in History. If a scan fails, point at a different code or tap **Try Again**.
- **Rescanning**: **Already synced** opens the original card with its number, theme and local edits intact. X4 reports have no unique round ID: identical scorecards are indistinguishable, but changed scores or other round details save as a separate card even at the same course on the same day. Delete the card to sync it afresh. Keep `golf/card-editions.json` with your backup: it also records scan fingerprints and nine names that v6 files omit.
- **Files**: Importing `/golf/rounds/round-*.json` or `/golf/courses/*.json` via the iOS Files picker remains separate from QR sync.
- **iPhone → X4 Pro**: Open any round → **Share / Export** → **Export X4 Pro JSON (v6)** (or copy files directly from the iPhone's **Files → On My iPhone → Clubhouse → golf/** folder onto your X4 Pro SD card).
