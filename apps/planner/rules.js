// The course, its holes and the club's money. No drawing and no timers live here.
(() => {
  const G = (globalThis.G = globalThis.G || {});
  const HOME = 60, PLOT = 12, ACROSS = HOME / PLOT, PLOTS = ACROSS * ACROSS, YARDS = 30;
  let N = HOME; // tiles along each side of the land in hand. Ours is 60; a field elsewhere can say how wide it is
  const followers = [], follow = (f) => followers.push(f), resize = (n) => { if (n !== N) { G.N = N = n; for (const f of followers) f(n); } };
  /** From here on, everything works on land the size of this course's. */
  const fit = (s) => resize(s.wide || HOME);
  /** Does one thing at the size of this course, then goes back to the size before. */
  const sized = (s, run) => { const was = N; fit(s); try { return run(); } finally { resize(was); } };

  // up = upkeep a month, scenery and hazard feed a hole's rating, tall = height in tiles that stops a ball.
  const KINDS = {
    rough: { name: 'Rough', group: 'Course', cost: 2, hint: 'Clears a tile' },
    fairway: { name: 'Fairway', group: 'Course', cost: 5, up: 0.4, hint: 'Clean lies and good roll' },
    green: { name: 'Green', group: 'Course', cost: 7, up: 0.83, hint: 'Putting surface' },
    bunker: { name: 'Bunker', group: 'Course', cost: 20, up: 0.8, hazard: 3, hint: 'Adds challenge near the line' },
    pond: { name: 'Pond', group: 'Course', cost: 30, up: 0.5, scenery: 2, hazard: 4, hint: 'One-stroke penalty' },
    path: { name: 'Path', group: 'Course', cost: 4, up: 0.1, hint: 'Guests walk faster' },
    raise: { name: 'Raise land', group: 'Course', cost: 12, shape: 1, hint: 'A step higher each time, up to five. The land around follows' },
    lower: { name: 'Lower land', group: 'Course', cost: 12, shape: -1, hint: 'A step lower each time' },
    pine: { name: 'Pine', group: 'Nature', cost: 25, up: 0.3, scenery: 2, hazard: 2, tall: 1.5, hint: 'Stops low shots' },
    flowers: { name: 'Flowers', group: 'Nature', cost: 18, up: 0.8, scenery: 3, hint: 'Pure scenery' },
    heather: { name: 'Heather', group: 'Nature', cost: 15, up: 0.3, scenery: 3, hazard: 1.5, hint: 'Pretty, but a poor lie' },
    rock: { name: 'Rocks', group: 'Nature', cost: 28, scenery: 3, hazard: 1, tall: 0.5, hint: 'Balls bounce off' },
    maple: { name: 'Maple', group: 'Nature', cost: 40, up: 0.3, scenery: 4, hazard: 2, tall: 1.3, hint: 'The prettiest tree' },
    birch: { name: 'Birch', group: 'Nature', cost: 30, up: 0.3, scenery: 3, hazard: 2, tall: 1.4, hint: 'Slim and white' },
    ginkgo: { name: 'Ginkgo', group: 'Nature', cost: 55, up: 0.3, scenery: 5, hazard: 2, tall: 1.4, hint: 'Solid gold in autumn' },
    hedge: { name: 'Hedge', group: 'Nature', cost: 16, up: 0.5, scenery: 2, hazard: 1, tall: 0.45, hint: 'A neat edge that stops a rolling ball' },
    reeds: { name: 'Reeds', group: 'Nature', cost: 14, up: 0.1, scenery: 3, hazard: 1.5, hint: 'At home beside water' },
    bridge: { name: 'Footbridge', group: 'Nature', cost: 60, up: 0.8, scenery: 5, hint: 'Lay it on a pond. Golfers and balls can cross' },
    lantern: { name: 'Stone lantern', group: 'Nature', cost: 130, up: 0.5, scenery: 6, tall: 0.6, hint: 'Lovely along a path' },
    bell: { name: 'Brass bell', group: 'Nature', cost: 400, up: 2, scenery: 10, tall: 0.7, hint: 'A Bellwick landmark' },
    bench: { name: 'Bench', group: 'Shops', cost: 80, up: 2, scenery: 1, serves: ['rest'], price: 0, tall: 0.3, hint: 'A free rest' },
    vending: { name: 'Drinks stand', group: 'Shops', cost: 300, up: 12, shop: 1, serves: ['drink'], price: 9, tall: 0.8, hint: 'For thirsty guests' },
    restroom: { name: 'Restroom', group: 'Shops', cost: 450, up: 14, shop: 1, serves: ['rest'], price: 5, tall: 0.8, hint: 'For tired guests' },
    cafe: { name: 'Café', group: 'Shops', cost: 900, up: 30, shop: 1, serves: ['drink', 'food'], price: 20, tall: 0.9, hint: 'Drinks and snacks' },
    proshop: { name: 'Pro shop', group: 'Shops', cost: 1500, up: 45, shop: 1, serves: ['gear'], price: 55, tall: 0.9, hint: 'Happy guests buy gear' },
    restaurant: { name: 'Restaurant', group: 'Shops', cost: 2200, up: 60, shop: 1, serves: ['food'], price: 42, tall: 1, hint: 'For hungry guests' },
    lodge: { name: 'Lodge', group: 'Shops', cost: 6000, up: 130, shop: 1, serves: ['rest'], price: 110, tall: 1.2, hint: 'A proper rest' },
    monument: { name: 'Statue', group: 'Honour', cost: 4000, up: 2, scenery: 8, tall: 0.9, hint: 'A champion, in bronze' },
    tee: { name: 'Tee' },
  };
  const FIRST = ['rough', 'fairway', 'green', 'bunker', 'pond', 'path', 'raise', 'lower', 'pine', 'flowers', 'birch', 'hedge', 'reeds', 'bench', 'vending'];
  const TREES = new Set(['pine', 'maple', 'birch', 'ginkgo']);

  // near: kinds that must sit in the 3 x 3 block around the first one (its own tile counts).
  const COMBOS = [
    { id: 'island', name: 'Island Green', hint: 'Water all the way around a green', fee: 20, scenery: 15, challenge: 15 },
    { id: 'avenue', name: 'Pine Avenue', hint: 'Four trees down each side of a hole', fee: 6, scenery: 10, challenge: 6 },
    { id: 'lookout', name: 'The Lookout', hint: 'Tee off from two steps above the flag', fee: 7, scenery: 12 },
    { id: 'summit', name: 'Summit Green', hint: 'A flag two steps above the tee', fee: 7, scenery: 6, challenge: 10 },
    { id: 'elbow', name: 'The Elbow', hint: 'A bend with trees, sand or water on the inside', fee: 7, scenery: 6, challenge: 8 },
    { id: 'dune', name: 'Great Dune', hint: 'Four bunkers in a block', near: { bunker: 4 }, fee: 5, scenery: 4, challenge: 10 },
    { id: 'beach', name: 'The Beach', hint: 'Sand that runs into water', near: { bunker: 2, pond: 3 }, fee: 7, scenery: 10, challenge: 8 },
    { id: 'lily', name: 'Lily Pond', hint: 'Water dressed with flowers', near: { pond: 3, flowers: 2 }, fee: 6, scenery: 12 },
    { id: 'grove', name: 'Pine Grove', hint: 'Five pines together', near: { pine: 5 }, fee: 4, scenery: 8, challenge: 4 },
    { id: 'dunes', name: 'Heather Dunes', hint: 'Heather crowding a bunker', near: { bunker: 1, heather: 3 }, fee: 7, scenery: 12, challenge: 4 },
    { id: 'moor', name: 'Moorland', hint: 'A big patch of heather', near: { heather: 6 }, fee: 5, scenery: 12 },
    { id: 'coast', name: 'Stone Coast', hint: 'Rocks at the water’s edge', near: { rock: 2, pond: 3 }, fee: 8, scenery: 14, challenge: 4 },
    { id: 'rockery', name: 'Rock Garden', hint: 'Rocks among flowers', near: { rock: 2, flowers: 3 }, fee: 6, scenery: 12 },
    { id: 'maples', name: 'Maple Walk', hint: 'Maples along a path', near: { maple: 3, path: 2 }, fee: 7, scenery: 14 },
    { id: 'view', name: 'Postcard Seat', hint: 'A bench with flowers and a water view', near: { bench: 1, flowers: 2, pond: 1 }, fee: 5, scenery: 10 },
    { id: 'golden', name: 'Golden Avenue', hint: 'Ginkgos along a path', near: { ginkgo: 3, path: 2 }, fee: 8, scenery: 15 },
    { id: 'garden2', name: 'Water Garden', hint: 'A footbridge through reeds', near: { bridge: 1, pond: 2, reeds: 2 }, fee: 9, scenery: 16, challenge: 3 },
    { id: 'lights', name: 'Lantern Walk', hint: 'A lantern, a path and flowers', near: { lantern: 1, path: 2, flowers: 2 }, fee: 7, scenery: 13 },
    { id: 'halfway', name: 'Halfway House', hint: 'Somewhere to drink and somewhere to sit', near: { vending: 1, bench: 1 }, boost: 1.3 },
    { id: 'garden', name: 'Garden Café', hint: 'A café in the flowers', near: { cafe: 1, flowers: 3 }, boost: 1.5, scenery: 4 },
    { id: 'nineteenth', name: 'Nineteenth Hole', hint: 'Shop, then supper', near: { restaurant: 1, proshop: 1 }, boost: 1.4 },
  ];

  // Shown name, drawing in golfers.js, starting-skill number. None is a golf score, so "Robin makes a birdie" reads clearly.
  const GUESTS = [
    ['Percy', 'ParLetter', 18], ['Hound', 'Caddie', 9], ['Rusty', 'Bogey', 5], ['Robin', 'Birdie', 7],
    ['Trey', 'Par', 17], ['Ivy', 'Par4', 1], ['Quin', 'Par5', 2], ['Whippet', 'Whippet', 6],
    ['Talon', 'Eagle', 3], ['Snap', 'DoubleBogey', 11], ['Bandit', 'TripleBogey', 4],
    ['Gale', 'Albatross', 15], ['Dozer', 'DoublePar', 12], ['Gus', 'QuadrupleBogey', 13],
  ].map(([name, art, hole]) => ({
    name, art,
    carry: name === 'Whippet' ? 84 : 48 + (hole % 6) * 4,
    control: name === 'Hound' ? 85 : 51 + (hole % 5) * 5,
    putting: 48 + (hole % 7) * 4,
  }));

  const count = (s, kind) => s.grid.reduce((n, k) => n + (k === kind), 0);
  const anyHole = (s, test) => s.holes.some((h) => test(G.rate(s, h), h));
  const REQUESTS = [
    { text: 'I’d love a third hole to play.', done: (s) => s.holes.length >= 3, unlock: 'restroom', hearts: 4 },
    { text: 'Dig me eight bunkers to rake.', done: (s) => count(s, 'bunker') >= 8, unlock: 'rock', hearts: 4 },
    { text: 'Could we have 15 tiles of flowers?', done: (s) => count(s, 'flowers') >= 15, unlock: 'heather', hearts: 4 },
    { text: 'Build a hole with 40 scenery.', done: (s) => anyHole(s, (r) => r.scenery >= 40), unlock: 'cafe', hearts: 5 },
    { text: 'A par 3 with three ponds beside it, please.', done: (s) => anyHole(s, (r) => r.par === 3 && (r.near.pond || 0) >= 3), unlock: 'maple', hearts: 5 },
    { text: 'I want two par 4s.', done: (s) => s.holes.filter((h) => G.rate(s, h).par === 4).length >= 2, hearts: 6, money: 500 },
    { text: 'Every course needs a par 5.', done: (s) => anyHole(s, (r) => r.par === 5), hearts: 6, money: 500 },
    { text: 'Give me 500 yards to run.', done: (s) => anyHole(s, (r) => r.yards >= 500), hearts: 7, money: 800 },
    { text: 'Build a hole with 50 challenge.', done: (s) => anyHole(s, (r) => r.challenge >= 50), hearts: 8, money: 1000 },
    { text: 'Find five feature combos.', done: (s) => Object.keys(s.combos).length >= 5, hearts: 8, money: 1000 },
    { text: 'Six shops would keep me fed.', done: (s) => G.shops(s) >= 6, hearts: 6, money: 1000 },
    { text: 'Show me an island green.', done: (s) => !!s.combos.island, hearts: 10, money: 1500 },
    { text: 'Ten trees to nap under.', done: (s) => s.grid.filter((k) => TREES.has(k)).length >= 10, unlock: 'bell', hearts: 5 },
    { text: 'Play one of our holes in par yourself.', done: (s) => s.holes.some((h) => h.best && h.best <= G.rate(s, h).par), hearts: 10, money: 1500 },
  ];

  const CONTESTS = [
    { id: 'F', name: 'Meadow Cup', holes: 3, entry: 200, prize: 1200, hearts: 6, skill: 30, stars: 0 },
    { id: 'E', name: 'Heather Plate', holes: 3, entry: 400, prize: 2500, hearts: 8, skill: 42, stars: 0 },
    { id: 'D', name: 'Pines Trophy', holes: 5, entry: 800, prize: 5000, hearts: 10, skill: 54, stars: 1 },
    { id: 'C', name: 'Harbour Open', holes: 5, entry: 1200, prize: 8000, hearts: 12, skill: 66, stars: 2 },
    { id: 'B', name: 'Bellwick Classic', holes: 7, entry: 2000, prize: 14000, hearts: 16, skill: 77, stars: 3 },
    { id: 'A', name: 'Forest Championship', holes: 9, entry: 3000, prize: 25000, hearts: 25, skill: 88, stars: 4 },
    { id: 'M', name: 'Bellwick Masters', holes: 18, entry: 20000, prize: 90000, hearts: 50, skill: 93, stars: 5 },
  ];
  // edge: what each is best at.
  const RIVALS = [['Marlow', 'control', 'Never misses a fairway'], ['Fenwick', 'putting', 'Putts with eyes shut'], ['Odell', 'carry', 'Hits it out of sight'], ['Pryce', 'control', 'Counts every pace'], ['Tamsin', 'putting', 'Smiles when it matters']].map(([name, edge, about], n) => ({ name, edge, about, art: `rival${n}` }));

  const CAMPAIGNS = [
    { id: 'flyer', name: 'Hand out flyers', cost: 250, hearts: 4, brings: 1, months: 1 },
    { id: 'radio', name: 'Radio spot', cost: 900, hearts: 8, brings: 2, months: 2, rank: 1 },
    { id: 'film', name: 'Film the course', cost: 3000, hearts: 15, brings: 3, months: 4, rank: 2 },
  ];

  const RANKS = [
    // crowd: a club this popular needs no sales target
    { sales: 8000, crowd: 9, holes: 3, shops: 4, campaigns: 2, unlock: ['proshop'], money: 1500 },
    { sales: 22000, crowd: 16, holes: 5, shops: 8, members: 4, graded: [1, 'B'], win: 'F', unlock: ['restaurant'], money: 3000 },
    { sales: 46000, crowd: 23, holes: 9, graded: [3, 'B'], win: 'D', happy: [70, 3], unlock: ['lodge'], money: 5000 },
    { sales: 80000, crowd: 30, holes: 12, graded: [4, 'A'], win: 'C', winners: 2, life: 4, projects: 1, unlock: [], money: 8000 },
    { sales: 110000, crowd: 37, holes: 18, course: 'A', graded: [6, 'S'], winners: 3, happy: [80, 6], place: 3, life: 8, projects: 3, profit: 30000, unlock: [], money: 15000 },
  ];
  // What the club is known as, and how many golfers have heard of it, at each star
  const TITLES = ['Brand new club', 'Local golf club', 'Neighbourhood favourite', 'Regional destination', 'Championship venue', 'Legendary golf resort'], FAME = [8, 10, 12, 14, 14, 14];
  const CLUBS = [['Royal Fernhill', 92], ['Saltmarsh Links', 80], ['Copperbeech', 69], ['Old Quarry', 58], ['Larkspur Downs', 47], ['Millrace', 36], ['Foxglove', 26], ['Dunmarrow', 17], ['Puddle Lane', 9]];

  const at = (x, y) => y * N + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
  const plotOf = (x, y) => Math.floor(y / PLOT) * ACROSS + Math.floor(x / PLOT);
  const owned = (s, x, y) => inside(x, y) && (s.away || s.plots[plotOf(x, y)] === 1);
  const kind = (s, x, y) => (inside(x, y) ? s.grid[at(x, y)] : 'rough');
  const kindAt = (s, x, y) => kind(s, Math.floor(x), Math.floor(y));
  const no = (why) => ({ ok: false, why });

  function random(s) {
    s.rng = (s.rng + 0x6d2b79f5) >>> 0;
    let t = s.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  const fresh = (...a) => sized({}, () => begin(...a)); // a club, new or saved, is always on land of our own size
  function begin(seed = Date.now(), site = 'harbour') {
    const s = {
      v: 1, rng: seed >>> 0, rev: 0, grid: Array(N * N).fill('rough'), plots: Array.from({ length: PLOTS }, (_, p) => (p % ACROSS < 2 && p < ACROSS * 2 ? 1 : 0)),
      holes: [], nextId: 1, money: 4000, hearts: 6, month: 0, clock: 0, sandbox: false, you: 0,
      guests: GUESTS.map((g, i) => ({ carry: g.carry, control: g.control, putting: g.putting, joy: 10, known: i < 4, request: 0, visits: 0, away: 1 + i * 2 })),
      hall: G.hallStart(), open: [...FIRST, ...G.HALL_FIRST], combos: {}, rank: 0, campaigns: 0, buzz: 0, contests: 0, won: {}, contestMonth: -1, wind: [0, 0],
      books: blank(), year: blank(), last: null, yearSales: 0, place: null,
    };
    addHole(s, [6, 6], [17, 7], true);
    for (const [x, y] of [[9, 9], [11, 10], [13, 10], [10, 4], [14, 4], [13, 2], [14, 1], [1, 5], [2, 5], [20, 12], [3, 14], [7, 18], [21, 3], [22, 4], [12, 20]]) s.grid[at(x, y)] = 'pine';
    G.settleSite(s, site); breeze(s);
    return G.adopt(s);
  }
  function blank() { return { fees: 0, shops: 0, dues: 0, prizes: 0, upkeep: 0, wages: 0, stock: 0, repairs: 0, events: 0, building: 0, promotion: 0 }; }
  function breeze(s) {
    const a = random(s) * Math.PI * 2, m = random(s) * 12;
    s.wind = [Math.cos(a) * m, Math.sin(a) * m];
  }
  function book(s, line, amount) {
    s.money += amount; s.books[line] += amount; s.year[line] += amount;
    if (line === 'fees' || line === 'shops' || line === 'dues') s.yearSales += amount;
  }
  const spend = (s, line, amount) => { if (!s.sandbox) book(s, line, -amount); };
  const afford = (s, amount) => s.sandbox || s.money >= amount;
  const touch = (s) => { s.rev++; };

  // ---- Holes
  const mid = ([x, y]) => [x + 0.5, y + 0.5];
  const span = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const parFor = (yards) => (yards <= 240 ? 3 : yards <= 420 ? 4 : 5);
  function offLine(px, py, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return { off: Math.hypot(a[0] + dx * t - px, a[1] + dy * t - py), t, side: Math.sign((px - a[0]) * dy - (py - a[1]) * dx) };
  }
  const pinned = (s, x, y) => s.holes.some((h) => (h.tee[0] === x && h.tee[1] === y) || (h.cup[0] === x && h.cup[1] === y));
  const building = (k) => KINDS[k].group === 'Shops' || k === 'bell' || k === 'monument';

  /** What a new hole between two tiles would lay down and cost. */
  function planHole(s, tee, cup) {
    const line = { tee, cup }, yards = Math.round(span(tee, cup) * YARDS), par = parFor(yards), a = mid(tee), b = mid(cup), cells = [];
    let cost = Math.round((150 + 110 * Math.max(0, s.holes.length - 1) ** 1.6) / 10) * 10; // each hole takes more planning than the last
    const shape = G.outlines(s.nextId, line), turf = new Set(G.cover(shape.green, true).map(String)), mown = new Set(G.cover(shape.fair).map(String));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const isTee = x === tee[0] && y === tee[1], flag = Math.hypot(x + 0.5 - b[0], y + 0.5 - b[1]);
      let to = null;
      if (isTee) to = 'tee';
      else if (turf.has(`${x},${y}`)) to = 'green';
      else if (mown.has(`${x},${y}`)) to = 'fairway';
      if (!to) continue;
      const k = kind(s, x, y);
      if (!owned(s, x, y) || pinned(s, x, y) || building(k)) { if (isTee || flag === 0) cells.blocked = true; continue; }
      if (k === to || (to === 'fairway' && (k === 'green' || k === 'pond' || k === 'bunker'))) continue;
      cells.push([x, y, to]); cost += KINDS[to].cost || 0;
    }
    const plan = { cells, cost, yards, par, ...shape };
    if (s.holes.length >= 18) return { ...no('Eighteen holes is a full course'), ...plan };
    if (cells.blocked) return { ...no('The tee and flag need clear land you own'), ...plan };
    if (yards < 100) return { ...no('Too short: make it at least 100 yards'), ...plan };
    if (yards > 620) return { ...no('Too long: 620 yards is the limit'), ...plan };
    if (!afford(s, cost)) return { ...no(`This needs ${cost} G`), ...plan };
    return { ok: true, ...plan };
  }
  function addHole(s, tee, cup, free = false) {
    const plan = planHole(s, tee, cup);
    if (!plan.ok) return plan;
    for (const [x, y, k] of plan.cells) s.grid[at(x, y)] = k;
    s.holes.push({ id: s.nextId++, tee: [...tee], cup: [...cup], best: 0, played: 0, strokes: 0, wear: 0, name: '', rounds: 0, laid: s.month, ...(s.clock ? { began: s.clock } : {}), green: plan.green, ...(plan.fair ? { fair: plan.fair } : {}) });
    if (!free) spend(s, 'building', plan.cost);
    touch(s);
    return plan;
  }
  function removeHole(s, id) {
    const i = s.holes.findIndex((h) => h.id === id);
    if (i < 0) return no('That hole is gone');
    if (s.holes.length === 1) return no('Keep at least one hole open');
    const h = s.holes[i];
    s.grid[at(...h.tee)] = 'rough';
    s.holes.splice(i, 1); touch(s);
    return { ok: true };
  }
  function moveHole(s, id, part, to) {
    const h = s.holes.find((q) => q.id === id), [x, y] = to, k = kind(s, x, y);
    if (!h || !owned(s, x, y) || pinned(s, x, y) || building(k)) return no('Choose clear land you own');
    if (part === 'cup' && k !== 'green') return no('The flag must stand on a green');
    if (part === 'tee' && (KINDS[k].tall || k === 'pond' || k === 'green')) return no('The tee needs open ground');
    const yards = G.line({ tee: part === 'tee' ? to : h.tee, cup: part === 'cup' ? to : h.cup, bend: h.bend, bend2: h.bend2 }).len * YARDS;
    if (yards < 100 || yards > 620) return no('Holes run from 100 to 620 yards');
    if (!afford(s, 40)) return no('This needs 40 G');
    if (part === 'tee') { s.grid[at(...h.tee)] = 'rough'; s.grid[at(x, y)] = 'tee'; }
    G.afresh(s, h); h[part] = [x, y];
    spend(s, 'building', 40); touch(s);
    return { ok: true };
  }
  function paint(s, x, y, k) {
    const item = KINDS[k], old = kind(s, x, y);
    if (!owned(s, x, y)) return no(inside(x, y) ? 'You don’t own that plot yet' : y < 0 && y >= -G.DEEP && x >= 0 && x < N ? 'This strip belongs to the clubhouse' : 'That’s the sea');
    if (pinned(s, x, y) && !item.shape) return no('A tee or flag is here. Move it from the hole’s panel');
    if (item.shape) return G.shape(s, [[x, y]], item.shape);
    if (old === k) return no('');
    if (k === 'pond' && G.steep(s, x, y)) return no('Water needs level ground. Lower the land first');
    if (k === 'bridge' && old !== 'pond') return no('A footbridge needs water under it');
    if (building(old) && k !== 'rough') return no('Clear the building first');
    if (!afford(s, item.cost)) return no(`${item.name} costs ${item.cost} G`);
    s.grid[at(x, y)] = k; delete s.stock[`${x},${y}`]; spend(s, 'building', item.cost); touch(s);
    return { ok: true, cost: item.cost };
  }
  const plotPrice = (s) => 1500 + (s.plots.reduce((a, b) => a + b, 0) - 4) * 1500;
  /** Whether a plot touches land we own, so that it can be bought next. */
  const beside = (s, p) => !s.plots[p] && s.plots.some((o, q) => o && Math.abs((q % ACROSS) - (p % ACROSS)) + Math.abs(Math.floor(q / ACROSS) - Math.floor(p / ACROSS)) === 1);
  function buyPlot(s, p) {
    const cost = plotPrice(s);
    if (s.plots[p]) return no('You already own it');
    if (!beside(s, p)) return no('Buy a plot next to yours first');
    if (!afford(s, cost)) return no(`This plot costs ${cost} G`);
    spend(s, 'building', cost); s.plots[p] = 1; touch(s); if (s.plots.every(Boolean)) G.moment(s, 'The last of the land is ours', 'land');
    return { ok: true };
  }

  // ---- Ratings. Cached until the course changes.
  const cache = new WeakMap();
  function memo(s, key, make) {
    let c = cache.get(s);
    if (!c || c.rev !== s.rev) cache.set(s, (c = { rev: s.rev, map: new Map() }));
    if (!c.map.has(key)) c.map.set(key, (s.wide || HOME) === N ? make() : sized(s, make)); // always worked out at the course's own size, wherever we're looking from
    return c.map.get(key);
  }
  /** Every place a 3 x 3 combo sits. */
  const spots = (s) => memo(s, 'spots', () => {
    const found = [];
    for (const c of COMBOS) {
      if (!c.near) continue;
      const first = Object.keys(c.near)[0];
      for (let i = 0; i < s.grid.length; i++) {
        if (s.grid[i] !== first) continue;
        const x = i % N, y = Math.floor(i / N), have = {};
        for (let b = y - 1; b <= y + 1; b++) for (let a = x - 1; a <= x + 1; a++) { const k = kind(s, a, b); have[k] = (have[k] || 0) + 1; }
        if (Object.entries(c.near).every(([k, n]) => (have[k] || 0) >= n)) found.push({ id: c.id, x, y });
      }
    }
    return found;
  });
  function ringed(s, [cx, cy]) {
    const seen = new Set([at(cx, cy)]), todo = [[cx, cy]];
    while (todo.length) {
      const [x, y] = todo.pop();
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        const k = kind(s, a, b);
        if (k === 'pond' || k === 'bridge' || seen.has(at(a, b))) continue;
        if (k !== 'green' || !inside(a, b)) return false;
        seen.add(at(a, b)); todo.push([a, b]);
      }
    }
    return true;
  }
  /** How alike two holes are, from 0 to 1: length, direction, and what stands beside them. */
  const PLAIN = new Set(['rough', 'fairway', 'green', 'tee']);
  function alike(p, q) {
    if (p.par !== q.par) return 0; const len = Math.max(0, 1 - Math.abs(p.yards - q.yards) / 90), m = Math.hypot(...p.way) * Math.hypot(...q.way), dir = (p.way[0] * q.way[0] + p.way[1] * q.way[1]) / m > 0.9 ? 1 : 0;
    let dot = 0, x = 0, y = 0; for (const k of new Set([...Object.keys(p.near), ...Object.keys(q.near)])) if (!PLAIN.has(k)) { const a = p.near[k] || 0, b = q.near[k] || 0; dot += a * b; x += a * a; y += b * b; }
    const look = !x && !y ? 1 : !x || !y ? 0.3 : dot / Math.sqrt(x * y); return len * 0.45 + dir * 0.2 + look * 0.35;
  }
  const rate = (s, h) => memo(s, h.id, () => {
    const a = mid(h.tee), b = mid(h.cup), yards = h.yards || Math.round(G.line(h).len * YARDS), par = h.par || parFor(yards);
    const near = {}, trees = { '-1': 0, 0: 0, 1: 0 }, reach = new Set();
    let hazard = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const { off, t, side } = G.offHole(h, x + 0.5, y + 0.5);
      if (off > 3.2) continue;
      const k = kind(s, x, y), item = KINDS[k];
      reach.add(at(x, y)); near[k] = (near[k] || 0) + 1;
      if (TREES.has(k) && t > 0 && t < 1) trees[side]++;
      const byFlag = Math.hypot(x + 0.5 - b[0], y + 0.5 - b[1]) < 2.9;
      if (item.hazard) hazard += item.hazard * (off <= 1.2 ? 1 : byFlag ? 0.9 : off <= 2.2 ? 0.55 : 0.2);
    }
    const ids = new Set(spots(s).filter((c) => reach.has(at(c.x, c.y))).map((c) => c.id));
    if (ringed(s, h.cup)) ids.add('island');
    if (trees[-1] >= 4 && trees[1] >= 4) ids.add('avenue');
    const climb = G.climb(s, h), relief = G.relief(s, h); if (climb <= -2) ids.add('lookout'); if (climb >= 2) ids.add('summit');
    if (h.bend) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c = mid(h.bend), p = [(c[0] + m[0]) / 2, (c[1] + m[1]) / 2]; let n = 0; for (const i of reach) { const k = s.grid[i]; if ((TREES.has(k) || k === 'pond' || k === 'bunker') && Math.hypot((i % N) + 0.5 - p[0], Math.floor(i / N) + 0.5 - p[1]) < Math.max(2, span(c, m) * 0.9)) n++; } if (n >= 3) ids.add('elbow'); }
    const combos = COMBOS.filter((c) => ids.has(c.id)), total = (key) => combos.reduce((n, c) => n + (c[key] || 0), 0);
    let scenery = total('scenery') + Math.min(12, relief * 3) + (G.gift(s, 'gardener') ? 5 : 0);
    for (const k in near) scenery += Math.min(8, near[k]) * (KINDS[k].scenery || 0);
    scenery = Math.min(100, Math.round(scenery));
    // A hole much like an earlier one is worth less, and golfers tire of it.
    const twins = []; for (const q of s.holes) { if (q === h) break; if (!q.bend === !h.bend && alike(rate(s, q), { yards, par, near, way: [b[0] - a[0], b[1] - a[1]] }) >= 0.72) twins.push(q.id); } let same = twins.length;
    same = Math.min(3, same);
    const stretch = par === 3 ? yards / 240 : par === 4 ? (yards - 240) / 180 : (yards - 420) / 200;
    const challenge = Math.min(100, Math.round(4 + stretch * 14 + hazard + Math.abs(climb) * 3 + (h.bend ? 4 : 0) + total('challenge')));
    return { yards, par, near, way: [b[0] - a[0], b[1] - a[1]], combos, scenery, challenge, same, twins, climb, relief, plays: yards + climb * G.STEP, fee: Math.round((16 + par * 4 + scenery * 0.5 + challenge * 0.4 + total('fee') * 1.2) * (G.gift(s, 'artist') ? 1.05 : 1) * prestige(s) * (1 - same * 0.2)) };
  });
  /** Starred clubs charge more, for golf and in the shops. */
  const prestige = (s) => 1 + s.rank * 0.35;
  const shops = (s) => memo(s, 'shops', () => s.grid.reduce((n, k) => n + (KINDS[k].shop || 0), 0) + s.hall.items.reduce((n, i) => n + (KINDS[i.k].shop || 0), 0));
  const shopTiles = (s) => memo(s, 'tiles', () => s.grid.flatMap((k, i) => (KINDS[k].shop ? [{ k, x: i % N, y: Math.floor(i / N) }] : [])));
  const upkeep = (s) => memo(s, 'upkeep', () => Math.round((1 + s.rank * 0.2 + s.rank ** 2 * 0.03) * (40 + s.holes.length * 30 + s.grid.reduce((n, k, i) => n + (KINDS[k].up && owned(s, i % N, Math.floor(i / N)) ? KINDS[k].up : 0), 0) + (s.hall.level * 40) + s.hall.items.reduce((n, i) => n + (KINDS[i.k].up || 0), 0))) + G.projectUpkeep(s));
  const boost = (s, x, y) => Math.max(1, ...spots(s).filter((c) => Math.abs(c.x - x) < 2 && Math.abs(c.y - y) < 2).map((c) => COMBOS.find((q) => q.id === c.id).boost || 1));

  // ---- Progress
  function goals(s) {
    const r = RANKS[s.rank];
    if (!r) return legend(s);
    const list = [{ text: 'Sales this year', have: Math.round(s.yearSales), need: r.sales, or: { text: 'Customers', have: G.people(s), need: r.crowd } }, { text: 'Holes', have: s.holes.length, need: r.holes }];
    if (r.shops) list.push({ text: 'Shops', have: shops(s), need: r.shops });
    if (r.campaigns) list.push({ text: 'Campaigns run', have: s.campaigns, need: r.campaigns });
    if (r.members) list.push({ text: 'Members', have: G.members(s), need: r.members });
    if (r.course) list.push({ text: `Whole course graded ${r.course}`, have: G.atLeast(G.course(s).grade, r.course) ? 1 : 0, need: 1 });
    if (r.graded) list.push({ text: `Holes graded ${r.graded[1]} or better`, have: G.graded(s, r.graded[1]), need: r.graded[0] });
    if (r.win) list.push({ text: `Win the ${CONTESTS.find((c) => c.id === r.win).name}`, have: s.won[r.win] ? 1 : 0, need: 1 });
    if (r.winners) list.push({ text: 'Golfers who have won a cup', have: s.guests.filter((g) => g.cups).length, need: r.winners });
    if (r.happy) list.push({ text: `Months in a row at ${r.happy[0]} joy`, have: streak(s, r.happy[0]), need: r.happy[1], joy: r.happy[0] });
    if (r.projects) list.push({ text: `Project${r.projects > 1 ? 's' : ''} finished`, have: G.finished(s), need: r.projects });
    if (r.profit) list.push({ text: 'Profit over the last twelve months', have: Math.max(0, G.thrift(s)), need: r.profit, profit: true });
    if (r.life) list.push({ text: 'Members for life', have: s.guests.filter((g) => g.life).length, need: r.life });
    if (r.place) list.push({ text: `End a year in the top ${r.place}`, have: s.place && s.place <= r.place ? 1 : 0, need: 1 });
    return list;
  }
  const met = (g) => g.have >= g.need || (!!g.or && g.or.have >= g.or.need);
  /** Months in a row, up to now, that golfers' average joy has been this high. */
  const streak = (s, least) => { let n = 0; while (n < s.moods.length && s.moods[s.moods.length - 1 - n] >= least) n++; return n; };
  /** After five stars: a laurel for each great year, each harder than the last. */
  function legend(s) {
    const year = Math.floor(s.month / 12), n = s.laurels.length; if (s.laurels.at(-1) === year) return [];
    return [{ text: 'Sales this year', have: Math.round(s.yearSales), need: 120000 + n * 10000 }, { text: 'Win the Forest Championship this year', have: s.honours.some((h) => h.ours && h.contest === 'Forest Championship' && Math.floor(h.month / 12) === year) ? 1 : 0, need: 1 }, { text: 'Course design', have: G.course(s).score, need: Math.min(94, 84 + n * 2) }, { text: 'Months in a row at 85 joy', have: streak(s, 85), need: 6, joy: 85 }];
  }
  /** Hands out everything newly earned and returns the news. */
  function review(s) {
    const news = [];
    for (const h of s.holes) for (const c of rate(s, h).combos) discover(c);
    for (const spot of spots(s)) { const c = COMBOS.find((q) => q.id === spot.id); if (c.boost) discover(c); }
    for (const { c } of G.hallSpots(s)) discover(c);
    function discover(c) {
      if (s.combos[c.id]) return;
      s.combos[c.id] = 1; s.hearts += 3;
      news.push({ title: `New combo: ${c.name}`, text: `${c.fee ? `+${Math.round(c.fee * 1.5)} G on every round of that hole` : c.by ? 'Everything in it earns more' : 'The shop earns more'} · +3 hearts` });
    }
    for (const h of s.holes) { const par = rate(s, h).par; if (h.played > 9 && h.form > par + 2.4 && !h.warned) { h.warned = 1; news.push({ title: `${G.called(s, h)} is too hard`, text: `Golfers average ${h.form.toFixed(1)} on a par ${par}. Its page says what’s in the way.` }); } else if (h.warned && h.form < par + 1.8) h.warned = 0; }
    // Good design is noticed: each new best grade for the club, and every S hole
    for (const h of s.holes) {
      const g = G.design(s, h).grade, name = G.called(s, h);
      for (const [id, unlock, hearts] of [['B', ['ginkgo'], 5], ['A', ['bridge', 'lantern'], 10], ['S', [], 20]]) if (G.atLeast(g, id) && !s.awards.some((a) => a.id === id)) {
        s.awards.push({ id, month: s.month, name }); s.hearts += hearts; for (const k of unlock) if (!s.open.includes(k)) s.open.push(k);
        news.push({ big: id !== 'B', title: `First ${id}-grade hole`, text: [name, `+${G.hearts(hearts)}`, ...unlock.map((k) => `${KINDS[k].name} unlocked`)].join(' · ') });
      }
      if (g === 'S' && !h.award) { h.award = 1; if (s.awards.find((a) => a.id === 'S').name !== name) { s.hearts += 8; news.push({ title: `${name} earns an S`, text: 'Golf writers are calling it a classic · +8 hearts' }); } }
    }
    s.guests.forEach((g, i) => {
      if (!g.known) return;
      const q = G.wish(s, i), name = GUESTS[i].name; if (!q) return;
      if (g.request === 0 && g.joy >= G.OPENS[g.chapter]) { g.request = 1; news.push({ title: `${name} has a request`, text: q.text }); }
      if (g.request === 1 && q.done(s, g)) {
        g.request = 0; g.chapter++; G.note(s, i, `Wish granted: “${q.text}”`); if (q.friend) { const [pal] = G.gather(s, 1, `Came along with ${name}`, GUESTS[i].group); if (pal) news.push({ title: `${name} brought ${pal} along`, text: 'A promise kept.' }); } if (q.life) { g.life = 1; G.moment(s, `${name} becomes the first member for life`, 'life'); g.joy = Math.max(70, g.joy); G.note(s, i, 'Became a life member'); } s.hearts += q.hearts; g.joy = Math.min(100, g.joy + 10);
        if (q.money) book(s, 'prizes', q.money);
        if (q.unlock && !s.open.includes(q.unlock)) s.open.push(q.unlock);
        news.push({ title: `${name}’s wish came true`, text: [`+${G.hearts(q.hearts)}`, q.money && `+${q.money} G`, q.unlock && `${KINDS[q.unlock].name} unlocked`, q.life && 'A member for life'].filter(Boolean).join(' · ') });
      }
    });
    G.milestones(s); news.push(...G.turnPage(s)); const list = goals(s);
    if (list.length && list.every(met)) {
      if (!RANKS[s.rank]) { s.laurels.push(Math.floor(s.month / 12)); s.hearts += 25; news.push({ big: true, title: `Laurel ${s.laurels.length} for Bellwick`, text: 'A year they’ll talk about · +25 hearts' }); return news; }
      const r = RANKS[s.rank++]; touch(s); s.tale.push([s.month, `${'★'.repeat(s.rank)} ${TITLES[s.rank]}`]); s.party = s.rank; G.snap(s, `${s.rank} star${s.rank > 1 ? 's' : ''}`);
      book(s, 'prizes', r.money); s.hearts += 10;
      for (const k of r.unlock) if (!s.open.includes(k)) s.open.push(k);
      news.push({ big: true, title: `${'★'.repeat(s.rank)} ${s.rank}-star club`, text: [TITLES[s.rank], `+${r.money} G`, '+10 hearts', CONTESTS.filter((c) => c.stars === s.rank).map((c) => `${c.name} opens`)[0], FAME[s.rank] > FAME[s.rank - 1] && 'more golfers have heard of you', ...r.unlock.map((k) => `${KINDS[k].name} unlocked`)].filter(Boolean).join(' · ') });
    }
    return news;
  }
  function campaign(s, id) {
    const c = CAMPAIGNS.find((q) => q.id === id);
    if (s.rank < (c.rank || 0)) return no(`Needs ${c.rank} star${c.rank > 1 ? 's' : ''}`);
    if (s.adMonth === s.month && !s.sandbox) return no('One campaign a month');
    if (!afford(s, c.cost)) return no(`This needs ${c.cost} G`);
    if (!s.sandbox && s.hearts < c.hearts) return no(`This needs ${c.hearts} hearts`);
    spend(s, 'promotion', c.cost); if (!s.sandbox) s.hearts -= c.hearts;
    s.campaigns++; s.adMonth = s.month; let room = (s.sandbox ? G.CLUB : FAME[s.rank]) - s.guests.slice(0, G.CLUB).filter((g) => g.known).length; s.buzz = Math.max(s.buzz, c.months);
    const met = [];
    s.guests.slice(0, G.CLUB).forEach((g, i) => { if (!g.known && met.length < c.brings && room-- > 0) { g.known = true; g.since = s.month; g.away = 2 + met.length * 2; met.push(GUESTS[i].name); G.note(s, i, 'Heard about Bellwick'); } });
    return { ok: true, met: [...met, ...G.gather(s, c.brings, `Saw the ${c.id === 'flyer' ? 'flyers' : c.id === 'radio' ? 'radio spot advertised' : 'film'}`.replace('Saw the radio spot advertised', 'Heard the radio spot'))] };
  }
  /** Why a contest cannot be entered now, or an empty string. */
  function barred(s, c) {
    if (s.shut) return 'A tour has the course';
    const i = CONTESTS.indexOf(c); if (c.id === 'M') { if (!G.done(s, 'masters')) return 'Needs the Masters project'; if (s.mastered === Math.floor(s.month / 12) && !s.sandbox) return 'Once a year'; }
    if (s.rank < c.stars && !s.won[c.id] && !s.sandbox) return `Opens at ${'★'.repeat(c.stars)}`;
    if (s.holes.length < c.holes) return `Needs ${c.holes} holes`;
    if (i && !s.won[CONTESTS[i - 1].id] && !s.sandbox) return `Win the ${CONTESTS[i - 1].name} first`;
    if (s.contestMonth === s.month && !s.sandbox) return 'One contest a month';
    return afford(s, c.entry) ? '' : `Entry is ${c.entry} G`;
  }
  /** Takes the entry fee and plays the rivals' rounds over the same holes. */
  function enterContest(s, c) {
    const why = barred(s, c);
    if (why) return no(why);
    if (!afford(s, c.entry + G.hostCost(s, c))) return no(`Hosting it this way takes ${(c.entry + G.hostCost(s, c)).toLocaleString('en-US')} G with the entry`);
    spend(s, 'promotion', c.entry); const host = G.host(s, c); s.contests++; s.contestMonth = s.month; if (c.id === 'M') s.mastered = Math.floor(s.month / 12);
    const holes = s.holes.slice(0, c.holes), winds = holes.map(() => G.gust(s));
    const field = RIVALS.map(({ name, edge, art, about }, i) => {
      const k = Math.min(108, c.skill + i * 2 - 4 + (s.won[c.id] || 0) * 3), g = { shape: [0, -1, 1, 0, 1][i], carry: k - 3, control: k - 3, putting: k - 3 }; g[edge] = k + 6; G.honed(s, name, g);
      return { name, art, about, skill: g, scores: holes.map((h, n) => G.simHole(s, h, g, winds[n]).score) };
    });
    return { ok: true, contest: c, holes, field, winds, host };
  }
  function settleContest(s, entry, name, scores) {
    const sum = (q) => q.scores.reduce((a, b) => a + b, 0);
    const table = [...entry.field, { name, scores, ours: true }].map((q) => ({ ...q, total: sum(q) })).sort((a, b) => a.total - b.total || (entry.lost ? (entry.lost === b.name) - (entry.lost === a.name) || 0 : (b.ours ? 1 : 0) - (a.ours ? 1 : 0)));
    const place = table.findIndex((q) => q.ours) + 1, c = entry.contest, share = ([1, 0.4, 0.2][place - 1] || 0) * (s.won[c.id] ? 0.25 : 1);
    const prize = Math.round(c.prize * share * (G.done(s, 'stand') ? 1.4 : 1)), hearts = Math.round(c.hearts * share);
    if (prize) book(s, 'prizes', prize);
    s.hearts += hearts;
    if (place === 1) { s.won[c.id] = (s.won[c.id] || 0) + 1; G.keepCard(s, entry, name, scores, table[1]); if (entry.extra && s.won[c.id] > 1) G.moment(s, `${name === 'You' ? 'We win' : `${name} wins`} the ${c.name} in a playoff`, `playoff${c.id}`); }
    for (const q of table) if (!q.ours) { const r = (s.rivals[q.name] = s.rivals[q.name] || { played: 0, wins: 0, beat: 0 }); r.played++; if (table[0] === q) r.wins++; if (table.indexOf(q) < place - 1) r.beat++; }
    s.honours.push({ month: s.month, contest: c.name, who: table[0].name, ours: place === 1, total: table[0].total }); if (s.honours.length > 40) s.honours.shift();
    G.remember(s, entry, { table, place }, name); const joined = G.hosted(s, entry); if (place === 1) G.plaque(s, entry.holes.at(-1), `${name === 'You' ? 'We' : name} won the ${c.name} here${entry.extra ? ', in a playoff' : ''}`);
    const fresh = [], best = s.records[c.id]; entry.holes.forEach((h, n) => { for (const q of table) if (G.record(s, h, q.scores[n], q.name) && h.played > 20) fresh.push(`${q.name} sets a record at ${G.called(s, h)}: ${q.scores[n]}`); });
    if (!best || table[0].total < best.total) { s.records[c.id] = { total: table[0].total, who: table[0].name, month: s.month }; if (best) fresh.push(`${table[0].total} is the lowest score ever at the ${c.name}`); }
    return { table, place, prize, hearts, joined, fresh, extra: entry.extra || 0 };
  }
  /** Rivals level with us at the top, who must be beaten in a playoff. */
  function level(entry, scores) { const sum = (q) => q.reduce((a, b) => a + b, 0), us = sum(scores) + (entry.before || 0), all = (q) => sum(q.scores) + (q.before || 0), low = Math.min(...entry.field.map(all)); return us === low ? entry.field.filter((q) => all(q) === low) : []; }
  /** One extra hole. Returns null while still level, or who won: true for us. */
  function sudden(s, entry, ours) {
    const h = entry.holes.at(-1); entry.duel = entry.duel || level(entry, entry.ours); const got = entry.duel.map((q) => [q, G.simHole(s, h, q.skill, entry.winds.at(-1)).score]), low = Math.min(...got.map((q) => q[1])); entry.extra = (entry.extra || 0) + 1; entry.last = got.map(([q, n]) => [q.name, n]);
    if (ours < low) return true; if (ours > low || entry.extra > 5) { if (ours > low) { entry.lost = got.find((q) => q[1] === low)[0].name; return false; } return true; }
    entry.duel = got.filter((q) => q[1] === low).map((q) => q[0]); return null;
  }
  function standing(s) {
    return Math.round(Math.min(100, G.course(s).score * 0.5 + Math.min(18, s.holes.length) * 0.9 + s.rank * 3 + Math.min(14, s.yearSales / 6000) + Object.keys(s.won).length));
  }
  const ranking = (s) => [...CLUBS.map(([name, score]) => ({ name, score: Math.min(97, score + Math.min(5, Math.floor(s.month / 12))) })), { name: 'Bellwick', score: standing(s), ours: true }].sort((a, b) => b.score - a.score);
  function endMonth(s) {
    const tour = G.TOUR.filter((a) => a.month === s.month % 12).flatMap((a) => a.close(s)); book(s, 'upkeep', -upkeep(s));
    const dues = s.guests.reduce((n, g, i) => n + (g.known && g.joy >= 70 ? (G.isTown(i) ? 30 : 75) : 0), 0);
    if (dues) book(s, 'dues', Math.round(dues * prestige(s)));
    const extra = [...G.runMonth(s), ...G.clubMonth(s)]; G.fade(s); s.last = { ...s.books, month: s.month }; s.books = blank();
    s.moods.push(G.mood(s)); if (s.moods.length > 24) s.moods.shift();
    s.month++; s.buzz = Math.max(0, s.buzz - 1); breeze(s);
    const news = [...tour, ...extra, ...G.fairNews(s), ...G.rivalsMonth(s), ...G.ideasMonth(s)];
    if (s.month % 12 === 0) {
      const table = ranking(s);
      s.place = table.findIndex((c) => c.ours) + 1;
      const hearts = Math.max(2, 12 - s.place);
      s.hearts += hearts;
      news.push({ big: true, title: `Year ${s.month / 12}: ranked ${s.place} of ${table.length}`, text: `Sales ${Math.round(s.yearSales).toLocaleString('en-US')} G · +${G.hearts(hearts)}` });
      G.yearEnd(s, s.yearSales); s.year = blank(); s.yearSales = 0; G.snap(s, `End of year ${s.month / 12}`);
    }
    return news;
  }
  /** Only accepts a save this version can play. */
  const restore = (text) => sized({}, () => reopen(text));
  function reopen(text) {
    try {
      const s = JSON.parse(text); if (s && s.v === 1 && s.grid.length === 1296) G.growLand(s, 36);
      return s && s.plots.length === PLOTS && s.v === 1 && s.grid.length === N * N && G.soundShapes(s) && G.mend(s) && G.adopt(s) && s.grid.every((k) => KINDS[k] && !KINDS[k].hall && !KINDS[k].shape) && (!s.high || (s.high.length === N * N && s.high.every((n) => n >= 0 && n <= G.TOP))) && s.holes.length && s.guests.length === GUESTS.length ? s : null;
    } catch { return null; }
  }

  Object.assign(G, {
    N, HOME, ACROSS, PLOTS, beside, follow, fit, sized, PLOT, YARDS, TREES, memo, spend, KINDS, COMBOS, GUESTS, REQUESTS, CONTESTS, CAMPAIGNS, RANKS, at, inside, owned, plotOf, kind, kindAt, random, fresh, book,
    planHole, addHole, removeHole, moveHole, paint, plotPrice, buyPlot, rate, spots, prestige, shops, upkeep, boost, goals, met, review, campaign,
    TITLES, FAME, streak, RIVALS, alike, level, sudden, barred, enterContest, settleContest, ranking, standing, endMonth, shopTiles, restore, mid, span, offLine, pinned, building,
  });
})();
