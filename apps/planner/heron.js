// Heron Marsh: an original wetlands course with the Stadium Course tournament card.
(() => {
  const HOLES = [
    { name: 'The Lagoon', par: 4, yards: 424, line: [[4, 5], [12, 3], [20, 4]], green: 'kidney', fair: 'classic', tilt: { lean: [-0.07, 0.04] }, by: [[-1, -2.3]], about: 'Start left of the lagoon. The fairway turns back towards the water.' },
    { name: 'Green Tunnel', par: 5, yards: 555, line: [[24, 5], [35, 3], [46, 5]], green: 'pear', fair: 'ribbon', tilt: { lean: [-0.06, -0.07] }, way: [[0.48, -1.4], [0.72, 1.3]], by: [[-1.4, 1.5]], about: 'A narrow avenue through the trees. Find grass before thinking about going for it.' },
    { name: 'Egret', par: 3, yards: 182, line: [[50, 4], [56, 8]], green: 'plateau', tilt: { lean: [-0.08, 0.04], ridge: [0.1, 0.18] }, by: [[-2, 0], [1, -2]], about: 'Check the tier. A putt across the shelf needs a little extra pace.' },
    { name: 'Drawbridge', par: 4, yards: 387, line: [[54, 12], [47, 14], [40, 13]], green: 'bowl', fair: 'hourglass', tilt: { lean: [-0.09, 0.02], front: [-1, 0.16] }, about: 'Stop before the cut. You want a full shot across the channel.' },
    { name: 'Saw Edge', par: 4, yards: 469, line: [[36, 12], [27, 14], [18, 11]], green: '-redan', fair: 'cape', tilt: { lean: [0.04, -0.08] }, way: [[0.56, 1.6]], by: [[-1.8, -1.8]], about: 'The corner bites into the landing area. The long way round is dry.' },
    { name: 'Hammock', par: 4, yards: 413, line: [[14, 11], [6, 12], [3, 19]], green: 'pear', fair: 'classic', tilt: { lean: [-0.04, 0.1] }, way: [[0.56, -1.5]], by: [[0, 2]], about: 'Turn left around the trees. The green slopes away to the right.' },
    { name: 'Low Tide', par: 4, yards: 450, line: [[4, 24], [12, 21], [20, 21]], green: '-kidney', fair: 'ribbon', tilt: { lean: [0.04, -0.06] }, way: [[0.52, 1.4]], by: [[-2, 1.5]], about: 'Water squeezes the drive. From the rough, play short of the sand.' },
    { name: 'Sand Dollar', par: 3, yards: 236, line: [[24, 20], [33, 21]], green: 'bowl', tilt: { lean: [-0.06, -0.02] }, by: [[-2, 1], [-2, -1], [0, -2.3], [1, 2]], about: 'A long carry over a necklace of sand. A wood can run through.' },
    { name: 'Alligator Bend', par: 5, yards: 601, line: [[36, 21], [44, 19], [51, 20], [56, 24]], green: 'biarritz', fair: 'snake', tilt: { lean: [-0.08, 0.04], ridge: [-0.3, 0.17] }, way: [[0.41, 1.3], [0.77, -1.8]], about: 'Three shots around the marsh. Leave the last one from level turf.' },
    { name: 'Magnolia Walk', par: 4, yards: 419, line: [[56, 28], [49, 32], [41, 30]], green: 'stamp', fair: 'cape', tilt: { lean: [-0.11, 0.03] }, by: [[1.4, 1.3], [-1, -1.7]], about: 'Stay on the high side of the dogleg for a view of the little flag.' },
    { name: 'The Fork', par: 5, yards: 573, line: [[37, 28], [26, 31], [16, 30]], green: 'plateau', fair: 'split', tilt: { lean: [0.04, 0.08], ridge: [0.5, 0.14] }, way: [[0.64, -1.4]], by: [[-1, -2.3]], about: 'Choose a lane off the tee, then decide how much lake to carry.' },
    { name: 'Short Cut', par: 4, yards: 365, line: [[12, 29], [6, 31], [4, 38]], green: '-pear', fair: 'cape', tilt: { lean: [0.03, -0.09] }, way: [[0.53, -1.3]], about: 'Cut across the reeds for a chance at the green or play to the bend.' },
    { name: 'Blue Mirror', par: 3, yards: 183, line: [[7, 42], [13, 39]], green: 'kidney', tilt: { lean: [-0.05, 0.08] }, by: [[-1.4, 2.1]], about: 'A diagonal carry over the pool. Take enough club to reach the centre.' },
    { name: 'Spillway', par: 4, yards: 485, line: [[17, 39], [26, 37], [35, 38]], green: 'redan', fair: 'ribbon', tilt: { lean: [0.02, 0.11] }, by: [[-1, 2]], way: [[0.6, -1.4]], about: 'Long and exposed. A low approach can chase onto the angled green.' },
    { name: 'High Nest', par: 4, yards: 470, line: [[39, 38], [49, 37], [55, 44]], green: 'plateau', fair: 'classic', tilt: { lean: [-0.12, -0.03], front: [-1, 0.2] }, by: [[-1.8, 1.4], [1.2, -2.1]], about: 'One last climb before the lake. Get the ball above the false front.' },
    { name: 'The Wager', par: 5, yards: 537, line: [[37, 46], [26, 44], [15, 47]], green: 'pear', fair: 'cape', tilt: { lean: [-0.07, -0.08] }, way: [[0.49, 1.6]], by: [[0.4, 2.2]], about: 'Go for it in two over the lake or leave a wedge from the inside bank.' },
    { name: 'One Dry Spot', par: 3, yards: 141, line: [[12, 51], [18, 54]], island: true, green: 'bowl', tilt: { lean: [-0.08, 0.03], ridge: [0.45, 0.12] }, about: 'Nothing but water to the island. Fly it to the middle, even for a corner flag.' },
    { name: 'Gallery Bend', par: 4, yards: 462, line: [[24, 56], [33, 56], [41, 52]], green: '-kidney', fair: 'cape', tilt: { lean: [0.03, -0.11] }, way: [[0.53, 1.7]], by: [[1, 2.2]], about: 'The lake follows the dogleg left. A drive on the right keeps the cup in sight.' },
  ];
  for (const [i, h] of HOLES.entries()) h.rise = [-0.7, i === 14 ? 0 : -0.9];
  const pools = [[13, 8, 5, 2], [30, 8, 7, 2], [43, 9, 4, 2], [44, 14, 1, 4], [20, 16, 6, 2], [11, 17, 3, 2],
    [13, 25, 6, 2], [39, 25, 7, 2], [49, 25, 3, 3], [20, 34, 5, 2], [10, 37, 2, 4], [31, 42, 7, 2], [47, 43, 5, 2],
    [18, 54, 5, 5], [25, 50, 9, 4], [33, 50, 6, 4]];
  const water = [];
  for (let y = 0; y < 60; y++) for (let x = 0; x < 60; x++) {
    if (pools.some(([a, b, w, h]) => ((x - a) / w) ** 2 + ((y - b) / h) ** 2 <= 1)) water.push([x, y]);
  }
  globalThis.G.HERON = globalThis.G.championship({
    site: 'heron', id: 'H', venue: 'Heron Marsh', name: 'Marsh Players Championship', month: 2, when: 'May', trophy: 'gold cup', cup: 2,
    intro: 'A Sawgrass tribute. Finish around the lake with a tempting par five, an island green and a long dogleg left.',
    ceremony: 'The gallery lines the lake for the presentation of the gold cup.', cheer: 'Even the island has a crowd.',
    HOLES, water, waterLevel: -1.6, BRIDGES: [[20, 54], [21, 54], [22, 54], [23, 54], [44, 16]], swirl: [13, 17],
    LAND: [[5, 0.5, 0, -0.2], [9, 0.7, 0, -0.5], [10, 0.45, 0, 0], [15, 0.64, 0, -0.6]],
    plant: (x, y, r, off) => r < 0.19 ? 'reeds' : r > 0.68 && off > 2.5 ? (r > 0.9 ? 'birch' : 'pine') : null,
  });
})();
