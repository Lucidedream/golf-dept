// The Azalea Invitational: every April the club is invited to Azalea Hollow, a tribute to golf's most famous spring course.
// The routing follows the real holes, traced from OpenStreetMap (© OpenStreetMap contributors, ODbL), all to one scale on a
// map of their own, more than twice the size of ours. A few tees and flags stand a little further apart than they do there, because our greens are bigger. Names, art and everything else are our own. Nothing here touches the club's land.
(() => {
  const G = globalThis.G, { at, mid, span, inside, RIVALS, GUESTS } = G, N = 60, no = (why) => ({ ok: false, why });
  // tee, bends, flag; green and fairway shapes (- for the other way round).
  // yards: the length it plays. rise: the height of tee and flag, in steps of 7 yards below the clubhouse.
  // tilt: the green. lean is the way it falls overall, [to the back, to the right]; front a false front and ridge a tier, [where, how steep]; funnel gathers balls, [where, where, how hard].
  // pins: where the flag stands from Thursday to Sunday, [tiles to the back, tiles to the right].
  // by: bunkers beside the green, [tiles past the flag, tiles to the right]. way: fairway bunkers, [how far along, tiles to the right].
  const HOLES = [
    { name: 'Opening Bough', par: 4, yards: 445, rise: [-1, 0], tilt: { lean: [-0.08, 0.02], front: [-1.2, 0.2] }, pins: [[-1, -1], [1, 1], [0, 0], [1, -1]], line: [[24, 2], [14, 2], [3, 4]], green: 'plateau', fair: 'classic', by: [[-1.4, -2.3]], way: [[0.58, 1.9]], about: 'Down, then up past a deep bunker on the right. A steady par is a fine start.' },
    { name: 'Dogwood Drop', par: 5, yards: 585, rise: [0, -4], tilt: { lean: [-0.04, -0.09], ridge: [0.2, 0.2] }, pins: [[1, -1], [-1, -1], [0, 0], [-1, 1]], line: [[2, 13], [7, 19], [14, 22], [21, 20]], green: 'biarritz', fair: 'cape', by: [[-2.4, -1.9], [-2.4, 1.9]], way: [[0.5, 2]], about: 'Sweeps downhill to the left. Two good shots can reach it.' },
    { name: 'Peach Row', par: 4, yards: 350, rise: [-4, -3.4], tilt: { lean: [-0.05, -0.13], front: [-1, 0.3] }, pins: [[0, 1], [1, 0], [0, 0], [0, -1]], line: [[21, 25], [16, 26], [8, 29]], green: 'pear', fair: 'ribbon', by: [[-0.8, -2.3]], way: [[0.55, -1.7], [0.64, -1.7]], about: 'The shortest par 4. Laying up short of the sand is no disgrace.' },
    { name: 'Crab Apple', par: 3, yards: 240, rise: [-2, -3], tilt: { lean: [-0.13, 0] }, pins: [[1, 1], [-1, 1], [0, 0], [1, -1]], line: [[3, 25], [3, 36]], green: '-kidney', by: [[-2.2, 1.9], [-0.4, -2.6]], about: 'A long par 3 with sand on both sides.' },
    { name: 'Magnolia Rise', par: 4, yards: 495, rise: [-3, -1.5], tilt: { lean: [-0.06, 0], front: [-1, 0.35], ridge: [0.4, 0.2] }, pins: [[0, -1], [1, 1], [0, 0], [1, -1]], line: [[4, 41], [15, 47], [25, 47]], green: 'bowl', fair: 'classic', by: [[2.6, 0]], way: [[0.42, -1.7], [0.52, -1.7]], about: 'Bends left round two deep bunkers.' },
    { name: 'Juniper Ledge', par: 3, yards: 180, rise: [-1, -3], tilt: { lean: [-0.06, -0.07], ridge: [0.5, 0.3] }, pins: [[-1, -1], [0, 0], [-1, 1], [1, 1]], line: [[19, 44], [13, 39]], green: 'plateau', by: [[-2.3, -1.6]], about: 'Downhill to a green with a shelf at the back.' },
    { name: 'Pampas Lane', par: 4, yards: 450, rise: [-3, -2], tilt: { lean: [-0.1, 0], ridge: [0, 0.16] }, pins: [[1, 0], [0, -1], [0, 0], [-1, 0]], line: [[11, 34], [22, 29], [28, 23]], green: 'stamp', fair: 'ribbon', by: [[-2.4, -1], [-2.4, 1], [2.5, -0.8], [2.5, 0.8]], about: 'A tight lane of pines, then a tiny green ringed with sand.' },
    { name: 'Jasmine Hill', par: 5, yards: 570, rise: [-4, -1], tilt: { lean: [0.03, -0.08], ridge: [0.6, 0.15] }, pins: [[-1, 0], [1, 1], [0, 0], [1, -1]], line: [[33, 20], [22, 14], [13, 16], [9, 15]], green: 'biarritz', fair: 'hourglass', way: [[0.42, 1.8]], about: 'Long and uphill, with no sand at the green. It doesn’t need any.' },
    { name: 'Cherry Turn', par: 4, yards: 460, rise: [0, -2], tilt: { lean: [-0.14, -0.04], front: [-0.8, 0.4] }, pins: [[1, 0], [0, 0], [1, 1], [0, -1]], line: [[2, 10], [16, 8], [21, 8]], green: 'redan', fair: 'classic', by: [[-1, -2.4], [0.6, -2.5]], about: 'Downhill, then up to a green that sends short balls back to you.' },
    { name: 'Camellia Fall', par: 4, yards: 495, rise: [0, -5], tilt: { lean: [-0.04, -0.14] }, pins: [[-1, 1], [1, 1], [0, 0], [1, -1]], line: [[33, 2], [37, 11], [45, 16]], green: 'pear', fair: 'snake', by: [[0, 2.6]], way: [[0.72, 0.4]], about: 'Plunges a hundred feet into the valley. Historically the hardest of the lot.' },
    { name: 'White Dogwood', par: 4, yards: 520, rise: [-1, -4.6], tilt: { lean: [0.02, -0.13] }, pins: [[0, 1], [1, 1], [0, 0], [0, -1]], line: [[49, 10], [55, 26], [54, 34]], green: 'bowl', fair: 'classic', by: [[1.9, 2.2]], about: 'The corner begins here, all downhill. Water waits to the left of the green, and the green leans that way.' },
    { name: 'Golden Bell', par: 3, yards: 155, rise: [-3.6, -4.4], tilt: { lean: [-0.08, 0], front: [-0.8, 0.25] }, pins: [[0, -1], [0, 0], [1, 0], [1, 1]], line: [[49, 36], [55, 41]], green: 'stamp', turn: Math.PI / 2, by: [[-1.5, 0.3], [1.6, -0.9], [1.6, 0.9]], about: 'The shortest hole, over the creek, in a wind that never makes up its mind.' },
    { name: 'Azalea Bend', par: 5, yards: 545, rise: [-4, -4.2], tilt: { lean: [-0.08, -0.07], ridge: [0.3, 0.26] }, pins: [[1, 1], [-1, 1], [0, 0], [-1, -1]], line: [[56, 48], [47, 41], [40, 40], [35, 46]], green: '-redan', fair: 'cape', by: [[2.5, -1.2], [2.6, 0.3], [1.2, 2.5]], about: 'Turn it round the corner. Then, with the ball above your feet, decide whether to carry the creek.' },
    { name: 'Chinese Fir', par: 4, yards: 440, rise: [-4, -2.6], tilt: { lean: [-0.04, 0.14], front: [-0.9, 0.35] }, pins: [[0, -1], [1, 1], [0, 0], [1, -1]], line: [[34, 40], [42, 34], [49, 28]], green: 'plateau', fair: 'classic', about: 'The only hole without a bunker. The green makes up for it.' },
    { name: 'Firethorn', par: 5, yards: 550, rise: [-2, -4], tilt: { lean: [-0.13, 0], front: [-0.9, 0.35] }, pins: [[1, -1], [0, 0], [1, 1], [0, 1]], line: [[47, 21], [37, 31], [29, 37]], green: 'pear', fair: 'hourglass', by: [[-0.2, 2.3]], about: 'Reachable in two, if you dare to fly the pond.' },
    { name: 'Redbud Pool', par: 3, yards: 170, rise: [-3.6, -4.4], tilt: { lean: [-0.03, -0.11], funnel: [0, -1, 0.3] }, pins: [[1, 1], [-1, 1], [0, 1], [0, -1]], line: [[28, 42], [21, 39]], green: 'kidney', by: [[-0.6, 2.4], [2.4, 0.6]], about: 'All water down the left. On Sunday the slope gathers a good shot towards the flag.' },
    { name: 'Nandina', par: 4, yards: 450, rise: [-3.4, -2], tilt: { lean: [-0.02, 0.07], front: [-1, 0.25] }, pins: [[0, -1], [1, 0], [0, 0], [1, 1]], line: [[21, 34], [30, 30], [36, 24]], green: 'pear', fair: 'ribbon', by: [[-2.9, -1.3], [-2.9, 1.3]], about: 'Uphill through the pines to a green guarded in front.' },
    { name: 'Holly Chute', par: 4, yards: 465, rise: [-4, -1], tilt: { lean: [-0.07, 0], ridge: [0.2, 0.35] }, pins: [[1, 1], [1, -1], [0, 0], [-1, -1]], line: [[41, 20], [31, 13], [28, 5]], green: 'biarritz', fair: 'ribbon', by: [[-2.2, -1.6], [0.4, 2.4]], way: [[0.56, -1.7], [0.64, -1.7]], about: 'Out of a chute of trees, round the sand, and up to the clubhouse.' },
  ];
  // The creek, tile by tile down the corner, and the ponds
  const CREEK = [[59, 28], [59, 29], [58, 29], [58, 30], [58, 31], [58, 32], [58, 33], [58, 34], [58, 35], [58, 36], [57, 36], [57, 37], [56, 37], [55, 37], [54, 37], [53, 37], [53, 38], [52, 38], [51, 38], [51, 39], [51, 40], [51, 41], [51, 42], [51, 43], [51, 44], [50, 44], [50, 45], [50, 46], [49, 46], [49, 47], [48, 47], [48, 48], [47, 48], [47, 49], [46, 49], [46, 50], [45, 50], [45, 51], [44, 51], [43, 51], [42, 51], [42, 52], [41, 52], [40, 52], [39, 52], [38, 52], [38, 53], [37, 53], [37, 54], [37, 55], [36, 55], [36, 56], [36, 57], [36, 58], [36, 59],
    [49, 45], [48, 45], [47, 45], [46, 45], [45, 45], [44, 45], [43, 45], [42, 45], [41, 45], [41, 44], [40, 44], [39, 44], [39, 43], [38, 43], [37, 43], [36, 43], [35, 43], [35, 42], [34, 42], [33, 42]];
  const PONDS = [[57, 30], [57, 31], [31, 33], [32, 33], [32, 34], [33, 34], [32, 35], [33, 35], [33, 36], [34, 36], [33, 37], [34, 37], [27, 39], [26, 39], [27, 40], [26, 40], [25, 40], [24, 40], [26, 41], [25, 41], [24, 41], [23, 41], [38, 54], [39, 54], [40, 54], [38, 55], [39, 55], [40, 55], [37, 56], [38, 56], [39, 56], [37, 57], [38, 57], [39, 57], [37, 58], [38, 58], [37, 59], [38, 59]];
  const BRIDGES = [[54, 37], [48, 47], [43, 45], [34, 37]]; // beside the line of play, never on it
  const BEDS = [[56, 44], [58, 43], [58, 40], [54, 46], [53, 44], [55, 48], [33, 45], [33, 47], [35, 49], [39, 48], [40, 46], [42, 45], [18, 38], [16, 37], [18, 36], [10, 38], [10, 40], [43, 11], [37, 21], [46, 12], [27, 12], [23, 11], [6, 13], [24, 22], [31, 24], [28, 48], [29, 46], [25, 36], [31, 41], [51, 31], [40, 23], [50, 33], [26, 9]];
  const noise = (x, y, n) => { let h = (Math.imul(x + 11, 374761393) + Math.imul(y + 7, 668265263) + Math.imul(n, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // Ground between the holes, [hole, how far along, tiles to the right, height]: the dip on the first, the valleys on the second, eighth and ninth, and the slope above the thirteenth that turns every ball left
  const LAND = [[1, 0.5, 0, -2.5], [2, 0.5, 0, -2], [8, 0.4, 0, -3], [9, 0.5, 0, -3.5], [10, 0.4, 0, -2.2], [11, 0.25, 0, -1.5], [11, 0.6, 0, -3], [13, 0.4, 3, -1.6], [13, 0.55, 3, -1.4], [13, 0.7, 3, -1.8], [13, 0.55, -2, -4.2], [13, 0.4, -2, -4.2], [18, 0.5, 0, -2.6]];
  const shapeOf = (k) => ({ k: k.replace('-', ''), flip: k[0] === '-' ? 1 : 0 });

  /** The course itself, with our golfers on it. s: the club that was invited. */
  const course = (s, day) => G.sized({ wide: N }, () => lay(s, day));
  function lay(s, day = 2) {
    const t = G.fresh(4); Object.assign(t, { away: true, wide: N, heat: G.heat(), sandbox: true, site: 'azalea', month: s.month, clock: s.clock, guests: s.guests, you: s.you, low: -6, sidehill: true, level: 0.55, field: 94, plots: Array(G.PLOTS).fill(1), wind: [0, 0], projects: { stand: 0 }, crew: [], rank: 5 }); t.hall.level = 2;
    const g = Array(N * N).fill('rough'), put = (x, y, k, over = ['rough', 'fairway']) => { x = Math.floor(x); y = Math.floor(y); if (inside(x, y) && over.includes(g[at(x, y)])) g[at(x, y)] = k; };
    t.holes = HOLES.map((q, i) => {
      const tee = q.line[0], cup = q.line.at(-1), h = { id: i + 1, tee: [...tee], cup: [...cup], ...(q.line[2] ? { bend: [...q.line[1]] } : {}), ...(q.line[3] ? { bend2: [...q.line[2]] } : {}), best: 0, played: 0, strokes: 0, wear: 0, rounds: 0, form: 0, laid: 0, seen: 9, name: q.name }, made = G.outlines(i, h);
      h.green = { ...made.green, ...shapeOf(q.green) }; if (q.turn) h.green.turn += q.turn; if (q.fair) h.fair = { ...made.fair, ...shapeOf(q.fair) }; return h;
    });
    for (const h of t.holes) for (const [x, y] of G.cover(h.fair)) put(x, y, 'fairway', ['rough']);
    for (const [x, y] of [...CREEK, ...PONDS]) put(x, y, 'pond');
    for (const h of t.holes) for (const [x, y] of G.cover(h.green, true)) put(x, y, 'green', ['rough', 'fairway', 'pond']);
    t.holes.forEach((h, i) => {
      const q = HOLES[i], c = mid(h.cup), b = G.pointOn(h, h.bend ? 0.85 : 0), a = Math.atan2(c[1] - b[1], c[0] - b[0]), cos = Math.cos(a), sin = Math.sin(a);
      for (const [u, v] of q.by || []) put(c[0] + cos * u - sin * v, c[1] + sin * u + cos * v, 'bunker');
      for (const [d, v] of q.way || []) { const p = G.pointOn(h, d - 0.03), r = G.pointOn(h, d + 0.03), l = span(p, r) || 1; put((p[0] + r[0]) / 2 - ((r[1] - p[1]) / l) * v, (p[1] + r[1]) / 2 + ((r[0] - p[0]) / l) * v, 'bunker'); }
    });
    for (const h of t.holes) { g[at(...h.tee)] = 'tee'; g[at(...h.cup)] = 'green'; }
    for (const [x, y] of BRIDGES) put(x, y, 'bridge', ['pond']); for (const [x, y] of BEDS) put(x, y, 'flowers', ['rough']);
    // Pines shut off each hole from the next, with flower beds where they meet the grass
    const box = t.holes.map((h) => { const p = Array.from({ length: 41 }, (_, i) => G.pointOn(h, i / 40)), on = (k) => p.map((q) => q[k]); return [Math.min(...on(0)) - 3, Math.min(...on(1)) - 3, Math.max(...on(0)) + 3, Math.max(...on(1)) + 3]; }); // holes further off than this don't matter to a tile
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (g[at(x, y)] !== 'rough') continue; const c = [x + 0.5, y + 0.5], off = Math.min(...t.holes.map((h, i) => { const [a, b, d, e] = box[i]; return c[0] < a || c[1] < b || c[0] > d || c[1] > e ? 5 : G.offHole(h, ...c).off; })), ends = Math.min(...t.holes.flatMap((h) => [span(mid(h.tee), c) + 0.5, span(mid(h.cup), c) - 0.8])), r = noise(x, y, 3); if (off < 1.75 || ends < 1.5) continue;
      if (off < 2.3 && r < 0.16) put(x, y, 'flowers'); else if (r > (off < 2.3 ? 0.5 : 0.22)) put(x, y, r > 0.97 ? 'maple' : 'pine');
    }
    // The clubhouse is the high point, and the creek lies five steps (a hundred feet) below. Each tee and green is set to its own height; the land between runs as smoothly as it can, never steeper than a step a tile.
    const pegs = []; for (let x = 0; x < N; x++) pegs.push([x, 0, 0]); for (const [x, y] of [...CREEK, ...PONDS]) pegs.push([x, y, y < 2 ? -y : Math.max(-5, -y)]); for (const [n, d, v, z] of LAND) { const h = t.holes[n - 1], p = G.pointOn(h, d - 0.03), r = G.pointOn(h, d + 0.03), l = span(p, r) || 1; pegs.push([Math.floor((p[0] + r[0]) / 2 - ((r[1] - p[1]) / l) * v), Math.floor((p[1] + r[1]) / 2 + ((r[0] - p[0]) / l) * v), z]); }
    HOLES.forEach((q) => { const [x, y] = q.line[0], [u, v] = q.line.at(-1); pegs.push([x, y, q.rise[0]]); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (!['pond', 'bridge'].includes(g[at(u + a, v + b)])) pegs.push([u + a, v + b, q.rise[1]]); });
    const far = (x, y, [u, v]) => Math.max(Math.abs(x - u), Math.abs(y - v)), lo = [], hi = []; let high = [];
    for (let i = 0; i < N * N; i++) { const x = i % N, y = Math.floor(i / N); let sum = 0, all = 0; lo[i] = -9; hi[i] = 9; for (const p of pegs) { const d = far(x, y, p), w = 1 / (d + 0.2) ** 3; lo[i] = Math.max(lo[i], p[2] - d); hi[i] = Math.min(hi[i], p[2] + d); sum += w * p[2]; all += w; } high[i] = Math.max(lo[i], Math.min(hi[i], sum / all)); }
    for (let n = 0; n < 6; n++) high = high.map((h, i) => { const x = i % N, y = Math.floor(i / N); let sum = 0, all = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (inside(x + a, y + b)) { sum += high[at(x + a, y + b)]; all++; } return Math.max(lo[i], Math.min(hi[i], sum / all)); });
    t.holes.forEach((h, i) => {
      const q = HOLES[i], b = G.pointOn(h, h.bend ? 0.85 : 0), c = mid(h.cup), a = Math.atan2(c[1] - b[1], c[0] - b[0]), cos = Math.cos(a), sin = Math.sin(a); Object.assign(h, { par: q.par, yards: q.yards, per: q.yards / G.line(h).len, zip: ZIP, contour: { at: c, cos, sin, ...q.tilt }, ...(i > 9 && i < 13 ? { swirl: true } : {}) });
      const open = G.cover(h.green, true).filter(([x, y]) => inside(x, y) && g[at(x, y)] === 'green'); h.pins = q.pins.map(([u, v]) => { const x = c[0] + cos * u - sin * v, y = c[1] + sin * u + cos * v; return open.reduce((p, z) => (span(mid(z), [x, y]) < span(mid(p), [x, y]) ? z : p), h.cup); });
    });
    t.high = high; t.grid = g; return pin(t, day);
  }
  const ZIP = 1.3, DAYS = ['Thursday', 'Friday', 'Saturday', 'Sunday']; // fast spring turf and tournament nerves: every club goes almost almost a third further out here, so a full drive is a champion's
  /** Moves the flags to where they stand on a day, 0 to 3. */
  function pin(t, day) { for (const h of t.holes) h.cup = [...h.pins[day]]; t.day = day; t.rev++; return t; }
  /** Which way, and how hard, a green pulls on a ball at a spot. */
  function contour(h, x, y) {
    const q = h.contour, dx = x - q.at[0], dy = y - q.at[1], u = dx * q.cos + dy * q.sin, v = dy * q.cos - dx * q.sin; let [a, b] = q.lean;
    if (q.front && u < q.front[0]) a -= q.front[1] * Math.min(1, (q.front[0] - u) / 0.4); if (q.ridge) a -= q.ridge[1] * Math.max(0, 1 - Math.abs(u - q.ridge[0]) / 0.5);
    if (q.funnel) { const p = q.funnel[0] - u, r = q.funnel[1] - v, d = Math.hypot(p, r) || 1, k = q.funnel[2] * Math.min(1, d / 0.4) * Math.max(0, 1 - d / 3); a += (p / d) * k; b += (r / d) * k; } return [a * q.cos - b * q.sin, a * q.sin + b * q.cos];
  }

  // ---- The tournament
  const APRIL = 1, yearOf = (s) => Math.floor(s.month / 12), EVENT = { id: 'Z', name: 'Azalea Invitational', holes: 18, days: 4, entry: 0 };
  const log = (s) => (s.azalea = s.azalea || { won: 0, rounds: [] });
  const open = (s) => s.sandbox || s.month % 12 === APRIL;
  /** Why we can't enter now, or ''. */
  const shut = (s) => (!open(s) ? 'Played in April' : !s.sandbox && s.azalea?.year === yearOf(s) ? 'Played this year' : '');
  /** The field and the prizes grow with the club. */
  const terms = (s) => ({ ...EVENT, skill: 60 + Math.min(5, s.rank) * 6, prize: 1500 * (1 + Math.min(5, s.rank)), hearts: 10 + 3 * Math.min(5, s.rank) });
  const add = (q) => q.reduce((a, b) => a + b, 0);
  /** t: the course, from course(s). */
  function enter(s, t) {
    const why = shut(s); if (why) return no(why); const c = terms(s), won = s.azalea?.won || 0; t.rng = Math.floor(G.random(s) * 4294967296) >>> 0; log(s).year = yearOf(s);
    // Everyone has good weeks and bad ones
    const field = RIVALS.map(({ name, edge, art, about }, i) => { const week = Math.round((G.random(s) * 2 - 1) * 9), k = Math.min(105, c.skill + i * 2 - 4 + won * 2) + week, g = { shape: [0, -1, 1, 0, 1][i], carry: k - 3, control: k - 3, putting: k - 3 }; g[edge] = k + 6; G.honed(s, name, g); return { name, art, about, skill: g, before: 0, days: [] }; });
    return startDay(t, { ok: true, contest: c, holes: t.holes, field, away: true, day: 0, before: 0, days: [] });
  }
  /** Sets out a day: flags moved, a new wind, and the rivals' rounds over it. */
  const startDay = (t, e) => G.sized(t, () => dawn(t, e));
  function dawn(t, e) { e.seed = t.rng; pin(t, e.day); e.winds = e.holes.map(() => G.gust(t)); for (const q of e.field) q.scores = e.holes.map((h, n) => G.simHole(t, h, q.skill, e.winds[n]).score); return e; }
  /** Puts a finished round on the board and turns to the next day. */
  function endDay(e, scores) { e.days.push([...scores]); e.before += add(scores); for (const q of e.field) { q.days.push(q.scores); q.before += add(q.scores); } e.day++; return e; }
  /** A round for a golfer nobody is watching. from: the scores so far today. */
  const round = (t, e, g, plan, from = []) => G.sized(t, () => e.holes.map((h, n) => from[n] ?? G.simHole(t, h, g, e.winds[n], plan).score));
  /** Keeps a tournament between days, so that it can be taken up again. */
  function keep(s, t, e, i, byYou) { log(s).live = { day: e.day, days: e.days, i, byYou: byYou ? 1 : 0, rng: e.seed, field: e.field.map((q) => ({ name: q.name, skill: q.skill, days: q.days })) }; }
  function resume(s, t) { const q = s.azalea?.live; if (!q) return no('No round is waiting'); t.rng = q.rng; const all = (days) => days.reduce((n, d) => n + add(d), 0); return { ...startDay(t, { ok: true, contest: terms(s), holes: t.holes, away: true, day: q.day, days: q.days.map((d) => [...d]), before: all(q.days), field: q.field.map((f) => { const r = RIVALS.find((z) => z.name === f.name); return { ...f, days: f.days.map((d) => [...d]), art: r.art, about: r.about, before: all(f.days) }; }) }), i: q.i, byYou: !!q.byYou }; }
  /** Every round still to come, at once, with a playoff if it takes one. Returns the scores of the last day. from: the scores so far today. */
  const playOut = (t, ...more) => G.sized(t, () => finish(t, ...more));
  function finish(t, e, g, plan, from) {
    while (e.day < 3) { endDay(e, round(t, e, g, plan, from)); from = undefined; startDay(t, e); } const last = round(t, e, g, plan, from); e.ours = last;
    let won = G.level(e, last).length ? null : true; while (won === null) won = G.sudden(t, e, G.simHole(t, e.holes.at(-1), g, e.winds.at(-1), plan).score); return last;
  }
  /** April is over with rounds still to play: they are played without us watching. */
  function close(s) {
    const q = s.azalea?.live; if (!q) return []; const t = course(s, q.day), e = resume(s, t), g = G.player(s, q.i, true), name = GUESTS[q.i].name, last = playOut(t, e, g), r = settle(s, e, name, last, q.i, e.byYou);
    return [{ big: r.place === 1, title: r.place === 1 ? `${name} wins the ${EVENT.name}!` : `${name} finishes ${G.nth(r.place)} at Azalea Hollow`, text: `The last rounds were played while you were busy. ${r.prize ? `+${r.prize.toLocaleString('en-US')} G` : `${r.table[0].name} won it`}.` }];
  }
  /** i: who we sent, or our own golfer when byYou. */
  const settle = (s, ...more) => G.sized(s, () => reckon(s, ...more));
  function reckon(s, entry, name, scores, i, byYou) {
    const sum = (q) => add(q.scores) + (q.before || 0), table = [...entry.field, { name, scores, art: i, ours: true, before: entry.before || 0, days: entry.days || [] }].map((q) => ({ ...q, total: sum(q), days: [...(q.days || []), q.scores].map(add) })).sort((a, b) => a.total - b.total || (entry.lost ? (entry.lost === b.name) - (entry.lost === a.name) || 0 : (b.ours ? 1 : 0) - (a.ours ? 1 : 0)));
    const place = table.findIndex((q) => q.ours) + 1, c = entry.contest, share = [1, 0.4, 0.2, 0.15, 0.12, 0.1][place - 1] || 0, prize = Math.round(c.prize * share), hearts = Math.round(c.hearts * share), a = log(s), fresh = [], g = s.guests[i], ours = table[place - 1];
    for (const q of table) if (!q.ours) { const r = (s.rivals[q.name] = s.rivals[q.name] || { played: 0, wins: 0, beat: 0 }); r.played++; if (table[0] === q) r.wins++; if (table.indexOf(q) < place - 1) r.beat++; } G.remember(s, entry, { table, place }, byYou ? 'You' : name);
    if (prize) G.book(s, 'prizes', prize); s.hearts += hearts;
    if (place === 1) { a.won++; if (a.won === 1) { G.moment(s, `${byYou ? 'We win' : `${name} wins`} the ${c.name}`, 'azalea'); fresh.push('That goes straight into the club’s story'); } }
    const prior = a.blazer; delete a.live; a.blazer = { i: table[0].art, y: yearOf(s) }; const low = Math.min(...ours.days); if (!a.best || low < a.best.total) { if (a.best) fresh.push(`${low} is our lowest round at Azalea Hollow`); a.best = { total: low, who: byYou ? 'You' : name, y: yearOf(s) }; }
    a.rounds.push({ y: yearOf(s), who: byYou ? 'You' : name, art: i, total: ours.total, days: ours.days, ...(place === 1 ? { card: [...scores], foe: { name: table[1].name, scores: [...table[1].scores], ahead: (table[1].before || 0) - ours.before }, extra: entry.extra ? 1 : 0 } : {}), place, champ: table[0].ours ? '' : table[0].name }); if (a.rounds.length > 12) a.rounds.shift();
    g.played = (g.played || 0) + 1; g.joy = Math.min(100, g.joy + (place === 1 ? 12 : 4)); if (!byYou && !s.sandbox) g.rest = s.month + (GUESTS[i].talent === 'workhorse' ? 1 : 3); G.note(s, i, place === 1 ? `Won the ${c.name}` : `Finished ${place}${['', 'st', 'nd', 'rd'][place] || 'th'} at the ${c.name}`);
    return { table, place, prize, hearts, fresh, prior, extra: entry.extra || 0 };
  }
  /** Makes sure a saved club's record of the tournament can be read. */
  function adopt(s) { const a = s.azalea; if (a && !(Array.isArray(a.rounds) && a.rounds.every((r) => r && r.total > 0) && a.won >= 0)) delete s.azalea; else if (a?.live && !(GUESTS[a.live.i] && a.live.day >= 0 && a.live.day < 4 && Array.isArray(a.live.days) && Array.isArray(a.live.field) && a.live.field.every((f) => RIVALS.some((r) => r.name === f.name) && f.skill && Array.isArray(f.days)))) delete a.live; }
  Object.assign(G, { adoptAzalea: adopt, contour, AZALEA: { HOLES, EVENT, DAYS, BRIDGES, course, pin, open, shut, terms, enter, startDay, endDay, round, playOut, keep, resume, close, settle } });
})();
