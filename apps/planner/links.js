// King's Links: an out-and-back tribute to the Old Course, using the white-tee card.
(() => {
  const HOLES = [
    { name: 'Stone Arch', par: 4, yards: 376, line: [[3, 3], [11, 4], [18, 3]], rise: [0, -0.6], green: 'pear', fair: 'classic', tilt: { lean: [-0.04, 0.02] }, about: 'An open drive, then a pitch over the burn. Leave room for the bounce.' },
    { name: 'The Dyke', par: 4, yards: 411, line: [[22, 4], [30, 3], [39, 5]], rise: [-0.4, -0.7], green: 'bowl', fair: 'ribbon', tilt: { lean: [0.04, 0.06] }, way: [[0.53, -1.3], [0.7, 1.5]], about: 'The first double green. The sixteenth shares the far side.' },
    { name: 'Pot Lane', par: 4, yards: 370, line: [[43, 4], [50, 3], [56, 6]], rise: [-0.5, -0.8], green: 'bowl', fair: 'classic', tilt: { lean: [-0.06, 0.02] }, by: [[-2.3, -0.5]], way: [[0.64, 1.2]], about: 'A single pot guards the approach. Feed a low ball in from the side.' },
    { name: 'Two Roads', par: 4, yards: 419, line: [[52, 12], [47, 18], [41, 22]], rise: [-0.9, -0.4], green: 'bowl', fair: 'split', tilt: { lean: [0.01, -0.07] }, way: [[0.45, 0.9], [0.59, -1.5]], about: 'Follow the bend or take the shorter line across the heather.' },
    { name: 'Long Acre', par: 5, yards: 514, line: [[37, 21], [26, 19], [15, 21]], rise: [-0.5, -0.9], green: 'bowl', fair: 'hourglass', tilt: { lean: [-0.03, 0.05] }, way: [[0.44, 1.2], [0.74, -0.9], [0.77, 0.7]], about: 'Two pots pinch the second shot. A running ball can reach the shared green.' },
    { name: 'Fold', par: 4, yards: 374, line: [[11, 21], [4, 26], [4, 35]], rise: [-0.9, -0.6], green: 'bowl', fair: 'cape', tilt: { lean: [0.04, -0.05] }, way: [[0.58, 1.3]], about: 'The fairway disappears behind a fold. Aim for the shoulder of the dune.' },
    { name: 'West Sands', par: 4, yards: 359, line: [[5, 39], [13, 39], [20, 41]], rise: [-0.8, -0.5], green: 'bowl', fair: 'ribbon', tilt: { lean: [-0.05, 0.05] }, by: [[-2.4, 0.4]], about: 'The wind comes straight across the sand. Stay below it.' },
    { name: 'Gull Cry', par: 3, yards: 166, line: [[25, 41], [32, 41]], rise: [-0.4, -0.9], green: 'bowl', tilt: { lean: [0.03, -0.06] }, by: [[-2, -1.2], [1, -2]], about: 'First short hole. There is plenty of green on the side shared with ten.' },
    { name: 'Far Point', par: 4, yards: 347, line: [[36, 40], [44, 39], [51, 44]], rise: [-0.9, -0.3], green: 'plateau', fair: 'classic', tilt: { lean: [-0.09, 0.02], ridge: [0.2, 0.13] }, way: [[0.6, 1.4]], about: 'The last hole out. A following wind might take a driver all the way.' },
    { name: 'Turn for Town', par: 4, yards: 340, line: [[46, 48], [39, 47], [32, 44]], rise: [-0.5, -0.9], green: 'bowl', fair: 'classic', way: [[0.66, -1.4]], about: 'Turn back towards town. The breeze that helped on nine may be in your face.' },
    { name: 'The Sentinel', par: 3, yards: 174, line: [[27, 45], [20, 44]], rise: [-0.7, -0.5], green: 'bowl', by: [[-2.4, -0.3], [0, -2.2]], about: 'Carry the front pot. There is no easy recovery from down there.' },
    { name: 'Blind Pits', par: 4, yards: 316, line: [[20, 33], [13, 32], [7, 35]], rise: [-0.6, -0.6], green: 'bowl', fair: 'hourglass', way: [[0.52, 0.5], [0.58, -0.7], [0.7, 1.5]], about: 'Hidden pits in the middle. Pick a side before reaching for the driver.' },
    { name: 'High Bank', par: 4, yards: 418, line: [[4, 13], [13, 15], [15, 24]], rise: [-0.4, -0.9], green: 'bowl', fair: 'cape', way: [[0.6, 0.9]], about: 'Carry the bank and let the downslope feed the ball towards the fifth green.' },
    { name: 'The Furnace', par: 5, yards: 530, line: [[18, 26], [30, 28], [41, 25]], rise: [-0.8, -0.4], green: 'bowl', fair: 'classic', way: [[0.46, -1.6], [0.65, -0.5], [0.65, 0.5], [0.69, 0]], about: 'A great pit waits for a long second. Lay up or fly it clean.' },
    { name: 'Eastward', par: 4, yards: 414, line: [[48, 26], [55, 19], [56, 9]], rise: [-0.6, -0.8], green: 'bowl', fair: 'ribbon', way: [[0.53, 1.3]], about: 'The wind can push a high shot onto the third. Give it space.' },
    { name: 'The Principal', par: 4, yards: 381, line: [[54, 12], [46, 10], [39, 8]], rise: [-0.7, -0.7], green: 'bowl', fair: 'split', way: [[0.52, 0], [0.55, 1.3]], about: 'Choose a side of the centre bunker. Two flags, one last double green.' },
    { name: 'Old Road', par: 4, yards: 455, line: [[37, 10], [29, 14], [19, 15]], rise: [-0.6, -0.2], green: 'stamp', fair: 'ribbon', tilt: { lean: [-0.05, -0.09], front: [-0.9, 0.2] }, by: [[-1, 1.7]], way: [[0.51, -1.2]], about: 'A road behind and a deep pot in front. Take the middle of the narrow green.' },
    { name: 'Homeward', par: 4, yards: 357, line: [[18, 10], [10, 9], [3, 8]], rise: [-0.6, 0], green: 'plateau', fair: 'classic', tilt: { lean: [-0.1, 0.03], front: [-0.8, 0.25] }, about: 'Cross the burn one last time. The hollow in front catches a timid pitch.' },
  ];
  const water = [[15, 1], [15, 2], [15, 3], [15, 4], [15, 5], [14, 5], [14, 6], [14, 7], [14, 8], [14, 9], [14, 10], [14, 11]];
  globalThis.G.LINKS = globalThis.G.championship({
    site: 'links', id: 'L', venue: 'King’s Links', name: 'Royal Open', month: 4, when: 'July', trophy: 'claret jug', cup: 5,
    intro: 'Inspired by St Andrews. Play out and back on firm turf, with seven double greens. Check the flag on your map.',
    ceremony: 'The claret jug is waiting by the stone bridge.', cheer: 'The whole town is out on the home green.',
    HOLES, water, waterLevel: -1.5, BRIDGES: [[14, 7]], weather: 'wind', conditions: { soil: 1.28 }, swirl: [7, 8, 11],
    doubles: [[2, 16], [3, 15], [4, 14], [5, 13], [6, 12], [7, 11], [8, 10]],
    LAND: [[4, 0.48, 2, 0.6], [6, 0.67, 0, 0.8], [9, 0.5, -2, 0.5], [12, 0.36, 0, 0.9], [13, 0.6, 0, 0.7], [18, 0.8, 0, -1.3]],
    plant: (x, y, r) => r < 0.14 ? 'heather' : null,
  });
})();
