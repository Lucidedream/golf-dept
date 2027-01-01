# Bellwick Course Planner

A golf course management game for the browser, and a place to try ideas before
they go into the iOS app. Build holes, look after guests, earn stars, and play
every hole you build. It needs no install or build step.

**Play:** open `index.html` in Edge or Chrome. The course saves itself in that browser.

**Change something:** edit a file and press F5. Your course is kept. Open
`index.html#sandbox`, or use Menu → Free build, to have everything unlocked and free.
Turning it off keeps the land and unlocks, so start a new course to go back to normal play.

| File | What it holds |
| --- | --- |
| `rules.js` | Tile prices, combos, wishes, contests, stars, fees. Most tuning happens here |
| `ball.js` | Clubs, lies, ball flight, putting and the computer golfers |
| `live.js` | Guests walking, playing and shopping; length of a month |
| `draw.js` | The isometric course and everything on it |
| `app.js` | Mouse, keys, panels, saving and the swing meter |
| `test.cjs` | Rule checks that need no browser: `node test.cjs` |

Guests, contest rivals and you all use the same ball physics. A tile is 30 yards.
The characters, pines and clubhouse in `art/` are resized from the iOS app.
