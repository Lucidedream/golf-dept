// Whispering Pines: two loops through the sandhills, with a Pinehurst No. 2 resort card.
(() => {
  const HOLES = [
    { name: 'Needle Path', par: 4, yards: 391, line: [[4, 4], [6, 12], [5, 20]], rise: [0, -1], green: 'bowl', fair: 'classic', tilt: { lean: [-0.03, 0.02] }, by: [[-1.8, 1.5]], about: 'First crown of the day. A ball near the edge can finish well below your feet.' },
    { name: 'Longleaf', par: 4, yards: 437, line: [[5, 24], [3, 33], [5, 42]], rise: [-1, -0.3], green: 'pear', fair: 'cape', tilt: { lean: [-0.06, -0.02] }, way: [[0.55, -1.2]], about: 'A long second from a sandy lie is hard work. Give the drive some room.' },
    { name: 'The Porch', par: 4, yards: 353, line: [[4, 46], [6, 53], [13, 56]], rise: [-0.5, -1.5], green: 'stamp', fair: 'ribbon', tilt: { lean: [0.02, 0.04] }, by: [[-1, 1.9], [0, -1.8]], about: 'A short bend left. Leave enough distance for a spinning wedge.' },
    { name: 'Great Hollow', par: 4, yards: 467, line: [[16, 53], [13, 44], [14, 34]], rise: [-1, -0.3], green: 'kidney', fair: 'classic', tilt: { lean: [-0.04, 0.04] }, way: [[0.48, 1.7]], about: 'The drive tumbles into a hollow. Take extra club coming out.' },
    { name: 'Sand Ridge', par: 5, yards: 511, line: [[13, 30], [16, 19], [14, 8]], rise: [-0.6, -1.3], green: '-redan', fair: 'cape', tilt: { lean: [0.03, -0.06] }, way: [[0.46, 1.6], [0.7, -1.2]], about: 'A ridge splits the fairway. Come in from the right to see the long axis.' },
    { name: 'High Pine', par: 3, yards: 200, line: [[12, 4], [20, 4]], rise: [-0.9, -0.3], green: 'plateau', tilt: { lean: [-0.05, -0.03] }, by: [[-2.3, 0], [0.5, 2.3]], about: 'Fly the front bunker. The first bounce can kick a low shot over the back.' },
    { name: 'Switchback', par: 4, yards: 404, line: [[23, 7], [25, 16], [23, 24]], rise: [-0.5, -1.2], green: 'bowl', fair: 'snake', tilt: { lean: [0.04, 0.03] }, way: [[0.53, -1.3]], about: 'The drive turns one way and the fairway the other. Pick a landing spot.' },
    { name: 'Twin Hollows', par: 5, yards: 469, line: [[23, 28], [21, 38], [25, 47]], rise: [-1.4, -0.5], green: 'pear', fair: 'hourglass', tilt: { lean: [-0.06, 0.01] }, by: [[-1.8, -1.3], [-1.8, 1.3]], about: 'A birdie chance between two bunkers. Land it softly on top.' },
    { name: 'Penny Piece', par: 3, yards: 175, line: [[20, 51], [26, 55]], rise: [-0.8, -1.6], green: 'stamp', tilt: { lean: [0.03, -0.04] }, by: [[0, 1.8], [0, -1.8]], about: 'A tiny target below the tee. Trust the middle, not the flag.' },
    { name: 'The Long Walk', par: 5, yards: 586, line: [[31, 55], [34, 43], [32, 31]], rise: [-1.6, -0.4], green: 'biarritz', fair: 'classic', tilt: { lean: [-0.04, 0.03], ridge: [0, 0.11] }, way: [[0.44, -1.5], [0.75, 1.6]], about: 'Three shots uphill. The right tier matters more than a few extra yards.' },
    { name: 'Driftwood', par: 4, yards: 450, line: [[32, 27], [30, 18], [34, 9]], rise: [-0.5, -1.2], green: 'redan', fair: 'ribbon', tilt: { lean: [0.03, 0.07] }, way: [[0.57, -1.2]], about: 'Aim away from the sandy shoulder. The surface runs off to the right.' },
    { name: 'Ridge Road', par: 4, yards: 420, line: [[36, 4], [45, 2], [53, 4]], rise: [-0.8, -0.4], green: '-kidney', fair: 'classic', tilt: { lean: [-0.02, -0.04] }, by: [[-2, 1.4]], about: 'The drive crests a ridge. Leave the second on the high side of the sand.' },
    { name: 'The Saucer', par: 4, yards: 372, line: [[56, 8], [53, 15], [54, 23]], rise: [-0.6, -1.4], green: 'stamp', fair: 'cape', tilt: { lean: [-0.05, 0.03] }, by: [[0.6, -1.7], [-1.3, 1.6]], about: 'A short hole with a steep little crown. There is no flat chip from the edges.' },
    { name: 'Red Clay', par: 4, yards: 432, line: [[55, 27], [57, 36], [56, 45]], rise: [-0.3, -1.8], green: 'pear', fair: 'hourglass', tilt: { lean: [0.05, -0.03] }, way: [[0.55, -1.4]], about: 'Downhill on firm turf. A low ball can run well past the landing area.' },
    { name: 'Pine Cone', par: 3, yards: 181, line: [[55, 49], [50, 55]], rise: [-1.5, -0.7], green: 'bowl', tilt: { lean: [-0.04, 0.05] }, by: [[-2, -1], [0, 2.3]], about: 'Sand at the front and right. Pick a club that reaches the crest.' },
    { name: 'White River', par: 5, yards: 514, line: [[45, 54], [41, 44], [45, 33]], rise: [-0.9, -1.4], green: 'plateau', fair: 'split', tilt: { lean: [0.03, -0.05] }, way: [[0.51, -1], [0.55, -1.6], [0.61, -1.4]], about: 'A river of sand divides the fairway. Decide which bank to follow.' },
    { name: 'Last Shelf', par: 3, yards: 187, line: [[48, 30], [47, 22]], rise: [-1.3, -0.7], green: 'kidney', tilt: { lean: [-0.05, 0.02], front: [-0.8, 0.16] }, by: [[-1, 2.4]], about: 'A false front sends short balls back. Take the extra carry.' },
    { name: 'Veranda', par: 4, yards: 417, line: [[42, 23], [39, 15], [42, 7]], rise: [-1.6, 0], green: 'bowl', fair: 'ribbon', tilt: { lean: [-0.06, -0.02] }, by: [[-1.7, 1.6], [1.4, -1.9]], about: 'The narrow road home climbs to the veranda. Keep the last putt uphill.' },
  ];
  globalThis.G.PINES = globalThis.G.championship({
    site: 'pines', id: 'W', venue: 'Whispering Pines', name: 'Sandhills Classic', month: 5, when: 'August', trophy: 'pine cup', cup: 3,
    intro: 'Inspired by Pinehurst No. 2. Sand borders the fairways and the greens fall away on every side. Play for the crowns.',
    ceremony: 'The green pine cup comes out on the veranda.', cheer: 'The cheers roll back through the pines.',
    HOLES, crown: 0.19, conditions: { soil: 1.14 },
    LAND: [[4, 0.52, 0, -2.5], [5, 0.46, 0, 0.6], [8, 0.48, 0, -1.8], [12, 0.49, 0, 0.8], [16, 0.6, 0, -2.3], [18, 0.56, 0, -1.3]],
    plant: (x, y, r, off) => off < 2.9 ? (r < 0.46 ? 'bunker' : null) : r < 0.65 ? 'pine' : null,
  });
})();
