# Bellwick Course Planner

The browser and **Clubhouse → Play Bellwick** on iPhone run the same game from
this folder. Build holes, look after guests, earn stars, and play every hole
you build. The browser version needs no install or build step.

**Contributors:** [Develop on Windows and test on iPhone](../../docs/golf/BELLWICK-WORKFLOW.md).

**Play:** open `index.html` in Edge or Chrome. The course saves itself in that browser.

**Change something:** edit a file and press F5. Your course is kept. Open
`index.html#sandbox`, or use Menu → Free build, to have everything unlocked and free.
Turning it off keeps the land and unlocks, so start a new course to go back to normal play.
The Menu keeps three courses side by side, and can save one as a file to share.
A new course can be at the Harbour, in the Highlands or on the Dunes. **Sketch** stops the
clock so you can try things out and only pay if you keep them.

The land is 60 × 60 tiles in 25 plots. You start with four and buy outwards from there. Clubs saved on the older, smaller
land keep everything and get the new plots around it.

**Running the club:** *Home* lists what needs doing, most pressing first, with a button that does it or takes you there, and how close the next
star is. The number on Home counts what is going wrong now. Everything else is in four places: *Course* (holes, combos, projects), *Club* (clubhouse,
staff, books, story), *People* (customers, promotion, festivals) and *Play* (your holes, contests, World Tour). What counts as needing doing is decided in `todo.js`.

**Time:** each month has four equal weeks. The hourglass shows how much of the month remains. Pause stops the clock;
2x runs it twice as fast. *Menu → Settings → Developer speeds* adds 3x and 8x on this device.

**Playing a hole:** there are five clubs: driver, wood, iron, wedge and putter. The right one is picked for the distance. In 3D, tap the club on either
side to change, or the one in the middle for shot details and all five choices. Keys 1 to 5 select directly.
Each covers a range of yards, and how far you pull sets the distance. Scroll, or press + and −, to zoom. Rough, sand and trees make
a shot less certain: it can come out long or short, drift off line, and spin or bend less. Long clubs suffer most.
With *Terrain* on, darts point downhill. In Map view, pale is gentle, yellow is clear, red is steep.

**Holes are played in 3D**, on the same land you built; running the club stays on the map. Drag to turn, or tap the small map, to
aim. Pull the ball back to the yellow arrows and flick up straight. The lowest point of the pull sets the power.
Pull past the top of the gauge and the ball can go anywhere. For a three-tap swing instead, turn on *Menu → Settings → Timing swing*.
The choice applies to both 3D and Map view and is saved on this device.

The power bar fills as you pull, and leans over when the shot will bend. Its four dots are the four on the small map: a quarter,
half, three quarters and a full swing. The wind arrow is blue when light, yellow when stronger and pink when strong, and points where the ball
will be pushed. While you swing and while the ball flies, everything else steps aside. *Zoom* opens the small map. *Menu* has the scores, the
pixel map, *Save* and the way out.

**The flick shapes the shot.** Flick straight up for a straight ball, or at a slant to bend it that way. The small map previews
the aim and traces the shot. In 3D, a fading line follows the ball after contact, except on putts.
With the putter, the golfer turns translucent and a dotted line shows your aim. The line disappears at contact.
The camera looks straight down the putting line and stays still for putts starting within 10 feet of the cup.
From farther away it follows the ball low across the green. The roll plays more slowly so you can read the break,
without changing the power, distance or speed the game uses to decide whether the ball drops.
Pace at the hole matters: a soft putt can drop at the edge, a firmer one can lip out, and a fast straight putt can
hit the back rim and hop past. The same stroke arrives faster downhill than uphill.
A quick flick puts on backspin, so the ball climbs, lands softly and stops, or even comes back. A slow one stays low and
runs: with a wedge that’s a chip and run. In *Timing*, tapping early or late on the red mark bends the ball, and the spin is always normal.

**How far it runs** comes from the spin, the angle it lands at, and the ground: far on a green, less on a fairway, hardly at all in the rough or
sand, further when it’s hot or frosty, and much less after rain. `bounce` in `ball.js` is where this happens, for you and for every guest.

**Look around** before you swing, from the ball or from above the green (V and G, or hold the right mouse button). On the green, *Terrain* (H) colours it by height:
blue is low, red is high, and the small map shows the same. Turn *Terrain* off to hide the colours, grid, arrows and putting advice.
The ball still rolls downhill.

**Landscaping:** pick a Course or Nature tool and draw a translucent preview. Add as many strokes as you like, or tap *Brush* to
cycle through Natural, Round and Square areas. *Erase* edits only the preview. Connected surfaces join diagonal strokes
and fill single-tile pockets where there is room. Gold plus signs mark automatic additions, including land needed to support
a slope. They are included in the price. Deliberately erased gaps stay open. Trees and other individual objects are not auto-planted.
The clock pauses while you edit. *Cancel* discards the preview. *Build* pays for it once; one Undo reverses the whole edit.
In a sketch, *Add* puts the edit into the sketch instead. Unconfirmed previews are never saved.

**On a phone** the layout comes from `phone.css`. One finger looks around or draws, two fingers move and zoom the map. Tap *Build* for the
tools. The places run along the bottom, and step aside while the tools are open. For a hole, a shop or furniture, the first tap shows what it costs and changes, and the second
tap or the green button pays for it. Hold a button to read what it does.

**Saving:** *Save* writes the current club to its slot without leaving the game. On a hole in 3D it is in *Menu*. *Menu → Share → Save file* exports a separate JSON backup.
The club also saves once a minute, after changes and when you leave the page. On iPhone, *Menu → Exit* saves and returns to Clubhouse.
The app runs this same folder offline. It uses `App.save()` for background saves, `App.saveNow()` for the Save button,
`bellwickExport` for files and `bellwickExit` to dismiss the game.

**Anything added here has to work on desktop and iPhone.** Who does what, and how a change reaches the phone, is in the [workflow](../../docs/golf/BELLWICK-WORKFLOW.md). While you build:
- Start from a phone screen, upright and sideways, and keep clear of the notch and the home indicator, and outside 3D holes of the app’s Save button. Controls go inside `#hud`.
- Everything can be done by touch. Keys, hovering and the right button are only ever shortcuts. Write hints for the mouse and pass them through `words()`.
- Use only what Safari and WKWebView can do, and expect iOS to take away the 3D view and the sound while the game is in the background.
- Nothing comes from the network: art is code, and fonts are files in this folder.
- Saves made by older versions must still open, and what the app relies on (above) keeps its name.
- Before every push, run `node test.cjs` and `node phone.cjs`. The second one plays with real touches at four iPhone sizes in Edge or Chrome. It can’t
  replace Safari or a real phone.

**Play → World Tour** lists five 18-hole, par-72 destinations. Choose **Visit** to see the
course, enter its four-round championship yourself or send a golfer. The flags move each
day. Go home between rounds and resume during the invitation month. For practice, pick a
day’s flags and play one hole or the whole course. Free build opens all five year-round.

| Month | Course | Yards | What to expect |
| --- | --- | ---: | --- |
| April | Azalea Hollow | 7,565 | The Azalea Invitational, a winding creek among the pines and a blazer for the champion. |
| May | Heron Marsh | 7,352 | A [Sawgrass](https://www.pgatour.com/tournaments/2026/the-players-championship/R2026011/course-stats) tribute. Carry the lake to the island on 17, then follow its edge home. |
| June | Pacific Bluffs | 6,817 | Pebble Beach’s blue tees. Climb the bluff on six, drop a wedge onto the point on seven and carry the inlet on eight. |
| July | King’s Links | 6,721 | [St Andrews](https://www.thecaddy.co.uk/courses/st-andrews-golf-links-old) white tees. Wind, firm turf and seven double greens. The two hole numbers on each add up to 18. |
| August | Whispering Pines | 6,966 | A [Pinehurst No. 2](https://course.bluegolf.com/bluegolf/course/course/pinehurst2/detailedscorecard.htm) tribute. Pick your way through the sand and keep approaches on top of the crowned greens. |

**Bellwick remembers.** Holes keep plaques for what happened on them, rivals practise after a defeat and may turn up
for a private match, and each year ends with a front page and an awards evening. The museum keeps it all.

| File | What it holds |
| --- | --- |
| `rules.js` | Tile prices, combos, wishes, contests, stars, fees. Most tuning happens here |
| `design.js` | Hole grades from D to S, advice, and what-if previews |
| `land.js` | Curved holes, hills, the smooth edges of the ground, and the classic outlines of greens and fairways |
| `club.js` | Projects, festivals and their playoffs, ageing turf, monthly history, the story and shared files |
| `career.js` | The three places, sister clubs, the five chapters after five stars, the forecast, turf policies and the museum |
| `plan.js` | Area painting, copies, moving buildings, hole names and order, heatmap data |
| `town.js` | The customer base: six groups of townsfolk, hole styles, invitations and word of mouth |
| `people.js` | The 14 club golfers: talents, limits, tastes, wishes, training |
| `todo.js` | What Home suggests, and how close the next star is |
| `manage.js` | Staff, wages, worn turf, shop stock and events |
| `hall.js` | The clubhouse: furniture, prices, sizes, doors and combos |
| `ball.js` | Clubs, lies, ball flight, putting and the computer golfers |
| `live.js` | Guests walking, playing and shopping; length of a month |
| `crew.js` | The staff: who they are, where they walk, how tired they get |
| `sky.js` | Weather, the forecast, what it does to play, and course records |
| `bonds.js` | Friendships, rivalries and grudges between golfers |
| `grounds.js` | The buildings finished projects put beside the drive, and the golfers who use them |
| `range.js` | The practice range: its field, what each shot did, the eleven lessons, the coach’s advice and your records |
| `tour.js` | Visiting course terrain, daily flags, four-round tournaments, playoffs, prizes and saved records |
| `azalea.js`, `heron.js`, `pacific.js`, `links.js`, `pines.js` | Each destination’s routing, hazards, elevations, green contours, conditions and invitation |
| `legacy.js` | What the club remembers: plaques, holes with a reputation, champions and their scorecards, rivals’ voices, grudges and private matches, hosting, statues, members’ ideas and the yearly paper. Also the sums under the profit goal, and what a new hole does to the others |
| `golfers.js` | The club golfers, townsfolk, staff and rivals, one letter per pixel. Edit the letters to change a face |
| `pixel.js` | Poses, trees, flowers, buildings, signs and icons, all drawn in code |
| `hallart.js` | Clubhouse stalls, furniture, walls, porch and floors |
| `groundsart.js` | The grandstand, museum, golf school, guest rooms and building sites |
| `look.js` | How 3D holes look: sunlight, shadows, sky, grass, leaves, water, sand, and the hills and woods beyond the course, for each season, site, weather and time of day. A round goes from morning to evening; "Light on single holes" in Settings picks the light for one hole and the range. Small screens get a lighter version, and it eases off by itself when frames come slowly. Land, hills, woods and grass are cut into patches, and only those in view are drawn |
| `figure.js` | How golfers in 3D are built and how they move: the swing, a putt, waiting, happy or sad. Everyone shares the same shoes, gloves and five clubs, and the crowd gets a lighter version |
| `cast.js` | What each golfer, rival, member of staff and villager looks like in 3D: shape, colours, hat and face |
| `buildings.js` | The clubhouse and the stalls in 3D |
| `scenery.js` | What lies beyond each course: its open sea, hills, mountains, woods and landmarks such as lighthouses, villages and boats. `PLACES` describes each site |
| `finish.js` | Glow, soft backgrounds in close-ups, softer hills while you aim, and water that mirrors what's round it. A device that can't keep up loses the mirror and the soft hills first, then the rest, and starts that way for a week. "Reflections and glow" in Settings turns it all off |
| `cameras.js` | Which view to show during a full shot in 3D: the strike, the chase, the landing by the flag and the golfer's face. Putts, the practice range and "Camera cuts" turned off keep the usual view |
| `stage.js` | The course, golfers and camera in 3D. It only draws: shots come from `ball.js`, colours and light from `look.js`. Near things go first and the sky last, so nothing is painted twice |
| `draw.js` | Ground textures, seasons, the scene from four sides, the map and heatmaps |
| `controls.js`, `play.css` | What lies over a 3D hole, on every screen: the power bar, clubs, wind, big calls and menu. `controls.js` works out what to show, `play.css` says where and how. `restOf` decides how often the 3D picture is drawn, to keep phones cool: 30 times a second while only grass and leaves move, 15 behind a window, and as often as the screen allows during touches, camera moves, swings and shots |
| `index.html`, `style.css`, `phone.css` | Shared controls, desktop styling and phone layouts in both orientations |
| `app.js` | Touch, mouse, keys, panels, saving and swing controls |
| `phone.cjs` | Plays the game by touch at iPhone sizes: `node phone.cjs`. Needs Node 22 and Edge or Chrome |
| `test.cjs` | Rule checks that need no browser: `node test.cjs`, or `node test.cjs 1/4` for the first quarter |

Guests, contest rivals and you all use the same ball physics. A tile is 30 yards, and a
step of height makes a hole play about 7 yards longer or shorter.

Everything is painted at low resolution and enlarged by whole numbers, so pixels stay
square. Azalea Hollow’s routing is based on map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, under the ODbL.
The other layouts are original interpretations using real scorecard lengths. These tributes are not connected with any real club or tournament. All sprites are original, and the characters are redrawn from the iOS art. The
font is [Jersey 15](https://github.com/scfried/soft-type-jersey), under the licence in `font/OFL.txt`. 3D holes use
[K2D](https://github.com/cadsondemak/k2d), under the licence in `font/K2D-OFL.txt`.
