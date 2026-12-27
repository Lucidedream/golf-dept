# Par and Quadruple Bogey

Two characters who join the Par family and the Score family. Each has a classic look and
twelve monthly outfits that use the families' shared themes and colors.

| Character | Score | Drawn as | Details |
| --- | --- | --- | --- |
| Par | Level par | The letter P | Cap, peace sign and a wedge |
| Quadruple Bogey | Four over | Ostrich | A paper bag over the head, four fingers up, four plasters and a bent iron |

Each folder, `00-classic` to `12-christmas`, holds a `-figure` and a `-portrait` of both
characters as SVG and PNG. `wardrobe.png` shows them all. `mockups` holds the six first ideas.

The ostrich keeps the bag every month, and the bag changes with the theme. The P's
garment sits low so the letter stays readable.

`bash source/build.sh [season numbers]` rebuilds the SVGs, not the PNGs. It needs
`../par-family/source` and `../score-family/source`, which are on the `art/score-family` branch.
To use a copy kept elsewhere, set `ART` to the folder that holds both families.
The lettering is drawn from Yellowtail (Apache License 2.0).
