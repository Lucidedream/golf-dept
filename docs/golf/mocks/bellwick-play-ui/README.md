# Bellwick play screen mock

New on-screen controls for 3D play, laid over the real game in `apps/planner`. No game file is changed, nothing is saved, and it isn't bundled into the iOS app.

Open `index.html` in a browser. Pick a shot and a screen size, and switch between **New** and **Today’s** controls while you play.

| File | What it does |
| --- | --- |
| `index.html` | The page around the game, with the switches |
| `play.html` | A copy of the game's page that loads the mock too |
| `boot.js` | Keeps saves in memory and sets the screen size |
| `hud.js`, `hud.css` | The new controls |
| `face.png` | The golfer’s face, cut from a picture of the game |
| `font/` | K2D, under the Open Font License |

- Dark see-through panels with thin white outlines, and one turquoise.
- The power bar stands beside the golfer. Its dots match the dots on the map, a yellow arrow shows the power you need, and it bends when the shot will curve.
- While you swing and while the ball flies, everything else steps aside.
- The wind arrow is blue when light, yellow when stronger and pink when strong.
- Save, the pixel map and leaving the hole are behind Menu.

Not designed yet: the practice range, watching or coaching a golfer, and the Timing swing. It hasn't been tried on a real iPhone.
