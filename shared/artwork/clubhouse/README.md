# Golf Dept. Country Club

Start with [index.html](index.html), the field notes. This folder is artwork only; nothing in the apps uses it yet.

| Look at | For |
| --- | --- |
| `clubhouse.png` | The clubhouse and the club's three marks |
| `identity/board.png` | Wordmark, member seal, The Turn, GD stamp |
| `identity/applications.png` | Flag, bag tag and member card |
| `pendulum/board.png` | No. 17, The Pendulum, with its yardage plan |
| `pendulum/par-style.png` | Par 3 on the 17th, in the Par family's style |

## Which mark to use

- **The Turn** (`identity/the-turn*.svg`): 48 pixels wide and up. `-ink` is one color, `-reverse` is for dark backgrounds.
- **`the-turn-24`**: exactly 24 pixels, including one-bit screens.
- **`member-seal`**: 80 pixels and up. Below that its lettering closes up, so use **`member-seal-small`**.
- **`gd`**: stamps and leather.

## What stays the same everywhere

- One clubhouse: four arches a side, a clock at 3:45 (Par 3, 4 and 5) and a red pennant. Scenes draw it from `building.py`; the seal uses the engraved version.
- One 17th: dry land, 150 yards, clubhouse left of the pin, three spreading pines, a bell on the way to 18. The safe line lands at 128 yards; the bold one carries the sand at 141.
- The sun sits behind the green on the right, so shadows fall left and toward the viewer.

## Rebuilding

Needs Python 3.7+ with Pillow and fontTools, Georgia, and one of rsvg-convert, Chrome or Edge.

```
python3 pendulum/pendulum.py    # first: the others borrow from it
python3 identity/identity.py
python3 clubhouse.py
python3 pendulum/par_style.py
python3 pendulum/check.py       # measures the finished drawings
```

A drawing that has not changed is left alone. Lettering is saved as shapes, so the SVGs look the same on any computer; change words in the scripts. Small labels use Nunito Sans (`fonts/`, SIL Open Font License). `pendulum/par3.png` is the original Par 3 artwork.
