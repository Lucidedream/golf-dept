# Bellwick look mock

A playable picture of how 3D holes could look: one made-up par 3, drawn live with WebGL 2 and no libraries. It is not part of the game and isn't bundled into the iOS app.

Open `index.html` in a browser. **Play the shot** runs the whole sequence, and **Today's game** shows a picture of the current 3D view to compare. Drag to look around; scroll or pinch to zoom.

| File | What it does |
| --- | --- |
| `land.js` | The hole, hills, trees and flowers |
| `shaders.js` | Light, grass, leaves, water, clouds and the finish on the picture |
| `golfer.js` | Birdie as a smooth figure, and the swing |
| `main.js` | Drawing, cameras and the timing of the shot |
| `ui.js`, `style.css` | The buttons |

The management map keeps its pixel art. Speed on a real iPhone hasn't been measured.
