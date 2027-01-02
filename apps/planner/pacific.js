// Pacific Bluffs: an original routing with Pebble Beach's blue-tee pars and yardages.
(() => {
  const HOLES = [
    { name: 'Lodge Lane', par: 4, yards: 378, line: [[6, 31], [8, 22], [14, 16]], rise: [-2, -1], fair: 'classic', green: 'pear', tilt: { lean: [-0.06, 0.04] }, by: [[-1, -2], [1, 2]], way: [[0.6, 1.6]], about: 'Turn right at the pines. The outside of the bend opens up the green.' },
    { name: 'Long Meadow', par: 5, yards: 507, line: [[11, 13], [22, 9], [32, 10]], rise: [-1, -2], fair: 'hourglass', green: 'plateau', tilt: { lean: [-0.09, -0.02], ridge: [0.4, 0.15] }, by: [[-1.7, 1.6], [0, -2.4]], way: [[0.48, -1.5], [0.76, 1.3]], about: 'Downhill to a shelf. Lay up before the last bunker or fly it all the way.' },
    { name: 'The Elbow', par: 4, yards: 397, line: [[32, 14], [24, 16], [20, 24]], rise: [-2, -1.5], fair: 'cape', green: '-kidney', tilt: { lean: [0.02, -0.1] }, by: [[-1, 2.4], [1.6, -1.7]], way: [[0.51, -1.5]], about: 'A sharp left. A straight drive to the corner leaves the whole green in view.' },
    { name: 'First Light', par: 4, yards: 333, line: [[18, 27], [23, 33], [30, 36]], rise: [-1.6, -2.7], fair: 'ribbon', green: 'stamp', tilt: { lean: [-0.06, 0.1], front: [-0.9, 0.14] }, by: [[-1.4, -1.4], [0, 2]], way: [[0.66, 1.3]], about: 'First look at the bay. Leave a full wedge into this little green.' },
    { name: 'Seal Rock', par: 3, yards: 189, line: [[27, 38], [34, 42]], rise: [-2.6, -3], green: 'redan', tilt: { lean: [0.04, 0.11] }, by: [[-1.4, -1.7], [1.5, 1.5]], about: 'The green runs towards the sea. Give yourself room on the left.' },
    { name: 'The Wall', par: 5, yards: 498, line: [[40, 37], [41, 47], [45, 54]], rise: [-3, -0.5], fair: 'cape', green: 'plateau', tilt: { lean: [-0.09, 0.07], front: [-1.1, 0.27] }, by: [[-1.5, 2], [0, -2]], way: [[0.45, 1.2], [0.53, 1.6]], about: 'Drive to the foot of the bluff. The second shot has to climb the wall.' },
    { name: 'Needle Point', par: 3, yards: 106, line: [[48, 51], [49, 56]], rise: [-0.6, -3.4], green: 'stamp', tilt: { lean: [-0.05, 0.08], front: [-0.8, 0.12] }, by: [[-1.6, -0.9], [-1.6, 1], [0, 2], [0, -2], [1.8, 0]], about: 'Just a wedge down to the point. Watch the wind before you take it back.' },
    { name: 'Across the Sound', par: 4, yards: 416, line: [[47, 50], [46, 41], [51, 33]], layup: true, rise: [-1.6, -2.2], fair: 'classic', green: 'pear', tilt: { lean: [-0.11, -0.05], ridge: [0.5, 0.13] }, by: [[-1, -2], [1, 2]], about: 'Stop at the cliff edge. The second shot must carry the inlet.' },
    { name: 'Breaker Line', par: 4, yards: 483, line: [[49, 30], [52, 21], [54, 12]], rise: [-2, -2.7], fair: 'ribbon', green: 'kidney', tilt: { lean: [0.02, 0.12] }, by: [[-1, -2], [0.8, -2.3]], way: [[0.48, -1.6]], about: 'The coast runs all the way up the right. Keep the ball below the wind.' },
    { name: 'Whitecaps', par: 4, yards: 444, line: [[54, 8], [45, 5], [35, 4]], rise: [-2.3, -0.7], fair: 'classic', green: '-redan', tilt: { lean: [-0.08, -0.09] }, by: [[-2, 1.6], [1, -2]], way: [[0.55, 1.5]], about: 'Turn inland into a crosswind. The climb takes a little more club.' },
    { name: 'Cypress Gate', par: 4, yards: 370, line: [[36, 9], [44, 11], [47, 17]], rise: [-1.9, -0.6], fair: 'cape', green: 'stamp', tilt: { lean: [-0.13, 0.04] }, by: [[-1, -1.8], [-1, 1.8]], about: 'Up the hill to a narrow entrance. An uphill putt is worth leaving.' },
    { name: 'Saddle', par: 3, yards: 202, line: [[45, 20], [36, 16]], rise: [-0.9, -1.6], green: 'biarritz', tilt: { lean: [0.03, -0.07], ridge: [0.1, 0.2] }, by: [[-2, 0], [0, 2.4], [1, -2]], about: 'Carry the front sand and find the same tier as the flag.' },
    { name: 'Deer Run', par: 4, yards: 401, line: [[36, 19], [43, 24], [44, 32]], rise: [-1.4, -2], fair: 'hourglass', green: 'bowl', tilt: { lean: [-0.04, 0.05], funnel: [0, 0, 0.13] }, by: [[-1.4, -2], [1.6, 1.8]], way: [[0.56, 1.4]], about: 'The fairway pinches at driving distance. A wood finds the wide part.' },
    { name: 'High Table', par: 5, yards: 582, line: [[41, 36], [36, 30], [33, 23], [26, 21]], rise: [-2.6, -0.2], fair: 'snake', green: 'plateau', tilt: { lean: [-0.12, 0.06], front: [-0.7, 0.29] }, by: [[-2, 0], [-1.9, 1], [1, -2]], way: [[0.45, -1.8]], about: 'Three shots to the high table. Anything short rolls back down the bank.' },
    { name: 'Pine Hollow', par: 4, yards: 393, line: [[24, 25], [29, 30], [35, 36]], rise: [-0.7, -2.8], fair: 'classic', green: '-pear', tilt: { lean: [0.05, -0.06] }, by: [[-1.2, 2], [1.9, -1]], way: [[0.6, -1.6]], about: 'The fairway falls away. Allow for a long first bounce.' },
    { name: 'Shelter Belt', par: 4, yards: 400, line: [[16, 19], [12, 28], [17, 35]], rise: [-1, -2.1], fair: 'cape', green: 'kidney', tilt: { lean: [-0.07, -0.09], ridge: [-0.4, 0.16] }, by: [[0, -2], [-1, 2]], way: [[0.55, 1.6]], about: 'Bend it left past the trees for one last sheltered approach.' },
    { name: 'Hourglass', par: 3, yards: 182, line: [[14, 39], [22, 40]], rise: [-2.3, -3], green: 'biarritz', turn: Math.PI / 2, tilt: { lean: [-0.05, 0.07], ridge: [0, 0.17] }, by: [[0, -2], [1, -2], [-1, 2]], about: 'A long green turned sideways to the wind. Pick the right half for the flag.' },
    { name: 'Home by the Sea', par: 5, yards: 536, line: [[24, 44], [15, 45], [9, 43], [4, 39]], rise: [-3.2, -2.6], fair: 'cape', green: '-kidney', tilt: { lean: [-0.06, -0.1], front: [-1, 0.11] }, by: [[-1, 2.1], [0.5, -2.4]], way: [[0.44, 1.6], [0.72, -1.6], [0.77, -1.6], [0.82, -1.6]], about: 'Sea all the way down the left. Hug the beach for a chance to get home in two.' },
  ];
  // South and east shores, in tile coordinates. The long notch cuts through the eighth.
  const south = [[0, 40], [5, 43], [12, 47], [18, 48], [25, 46], [27, 40], [32, 42], [37, 46], [39, 52], [45, 57], [49, 59], [53, 56], [59, 50]];
  const east = [[0, 58], [12, 57], [21, 55], [30, 54], [35, 53], [39, 44], [41, 49], [48, 51], [55, 52], [59, 49]];
  const edge = (points, n) => {
    const i = points.findIndex(([x]) => x > n);
    if (i < 0) return points.at(-1)[1];
    const [x, y] = points[i - 1], [u, v] = points[i];
    return y + (v - y) * (n - x) / (u - x);
  };
  const water = [];
  for (let y = 0; y < 60; y++) for (let x = 0; x < 60; x++) if (y >= edge(south, x) || x >= edge(east, y)) water.push([x, y]);
  globalThis.G.PACIFIC = globalThis.G.championship({
    site: 'pacific', id: 'P', venue: 'Pacific Bluffs', name: 'Pacific Open', month: 3, when: 'June', trophy: 'silver cup', cup: 1, coast: true, weather: 'wind',
    ceremony: 'The silver cup catches the last light over the bay.', cheer: 'You can hear the cheers across the bay.',
    intro: 'A tribute to Pebble Beach. Follow the cliffs to the short seventh, carry the inlet on eight and race the tide home.',
    HOLES, water, swirl: [5, 7, 8, 9, 17, 18],
    LAND: [[2, 0.6, 0, -2.6], [6, 0.43, 0, -3.5], [6, 0.68, 0, -1], [8, 0.46, 0, -0.7], [9, 0.56, 1, -2.6], [14, 0.75, 0, -1.8], [18, 0.5, 0, -3.1]],
  });
})();
