# Par, Quadruple Bogey and the Caddies

Four characters who join the Par family and the Score family. Each has a classic look and
twelve monthly outfits that use the families' shared themes and colors.

| Character | Score | Drawn as | Details |
| --- | --- | --- | --- |
| Par | Level par | The letter P | Cap, peace sign and a wedge |
| Quadruple Bogey | Four over | Ostrich | A paper bag over the head, four fingers up, four plasters and a bent iron |
| Caddie, the Hound | None, a helper | Hound | Open smile, bucket hat, golf bag on the back and a bunker rake |
| Caddie, the Whippet | None, a helper | Grey Whippet | Friendly smile, bucket hat, golf bag on the back and a plain flagstick |

Each folder, `00-classic` to `12-christmas`, holds a `-figure` and a `-portrait` of all four
as SVG and PNG. The Hound's files start with `caddie-` and the Whippet's with `caddie-whippet-`.
`wardrobe.png` shows Par and Quadruple Bogey, `caddie-wardrobe.png` the Hound and
`caddie-whippet-wardrobe.png` the Whippet. `mockups` holds the first ideas.

Two spare Caddies are not in use: `backup-caddie-c`, the letter C in its classic look, and
`backup-caddie-bedlington`, a Bedlington Terrier in all thirteen looks. Run the `build.sh`
inside either folder to redraw it.

The ostrich keeps the bag every month, and the bag changes with the theme. The P's
garment sits low so the letter stays readable. Both Caddies wear white coveralls for the Masters
and a caddie bib for the PGA Championship, U.S. Open and Club Championship.

`bash source/build.sh [season numbers]` rebuilds the SVGs, not the PNGs. The Whippet
has its own script, `source/whippet.sh`. Both need
`../par-family/source` and `../score-family/source`, which are on the `art/score-family` branch.
To use a copy kept elsewhere, set `ART` to the folder that holds both families.
The lettering is drawn from Yellowtail (Apache License 2.0).
