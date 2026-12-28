# Par, Quadruple Bogey and Caddie

Three characters who join the Par family and the Score family. Each has a classic look and
twelve monthly outfits that use the families' shared themes and colors.

| Character | Score | Drawn as | Details |
| --- | --- | --- | --- |
| Par | Level par | The letter P | Cap, peace sign and a wedge |
| Quadruple Bogey | Four over | Ostrich | A paper bag over the head, four fingers up, four plasters and a bent iron |
| Caddie | None, a helper | Hound | Open smile, bucket hat, golf bag on the back and a bunker rake |

Each folder, `00-classic` to `12-christmas`, holds a `-figure` and a `-portrait` of all three
as SVG and PNG. `wardrobe.png` shows Par and Quadruple Bogey, and `caddie-wardrobe.png` shows
the Caddie. `mockups` holds the first ideas.

`backup-caddie-c` holds a spare Caddie drawn as the letter C, classic look only. It is not in
use; the hound is the Caddie. `bash backup-caddie-c/build.sh` redraws it.

The ostrich keeps the bag every month, and the bag changes with the theme. The P's
garment sits low so the letter stays readable. The Caddie wears white coveralls for the Masters
and a caddie bib for the PGA Championship, U.S. Open and Club Championship.

`bash source/build.sh [season numbers]` rebuilds the SVGs, not the PNGs. It needs
`../par-family/source` and `../score-family/source`, which are on the `art/score-family` branch.
To use a copy kept elsewhere, set `ART` to the folder that holds both families.
The lettering is drawn from Yellowtail (Apache License 2.0).
