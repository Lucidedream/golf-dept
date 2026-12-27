# Score family

Seven animals who play with Par 3, 4 and 5. Each stands for a score, and each has a
classic look plus twelve monthly outfits that share the Par family's themes and colors.

| Character | Score | Animal | Details |
| --- | --- | --- | --- |
| Albatross | Three under | Albatross | The rarest: spread wings, captain's cap, silk cravat, a driver and a golden ball |
| Eagle | Two under | Bald eagle | Visor, a hard stare, an iron and a trophy |
| Birdie | One under | Songbird | Putter, and one finger up for one under |
| Bogey | One over | Gopher | Heavy eyelids, a wedge and one plaster |
| Double Bogey | Two over | Alligator | Two fingers up, two plasters and a snapped driver |
| Triple Bogey | Three over | Raccoon | A looped iron, three plasters, three tail rings |
| Double Par | Twice the hole's par | Tortoise | Nightcap, white flag, ball left on the ground |

Each folder, `00-classic` to `12-christmas`, holds a `-figure` and a `-portrait` of every
character as SVG and PNG. `wardrobe.png` shows them all.

They share the Par family's eyes, gloves, high-tops and ink shadow. Only the Albatross
always wears gold (`#eeb63c`). The stitched `#` belongs to Par 3, 4 and 5.

`bash source/build.sh [season numbers]` rebuilds the SVGs. `build.sh` draws the characters,
`wardrobe.sh` the outfits, and `../par-family/source` supplies the shared parts and palettes.
`albatross_wing.py` draws the wing feathers into `wing.sh`. The cap lettering is drawn from
Yellowtail (Apache License 2.0).
