// The long career: where a club stands, what comes after five stars, the forecast, and everything the museum keeps.
(() => {
  const G = globalThis.G, { KINDS, GUESTS, CONTESTS, PROJECTS, FAIRS, at, span, mid } = G, no = (why) => ({ ok: false, why }), gold = (n) => Math.round(n).toLocaleString('en-US'); let N = G.N; G.follow((n) => { N = n; });

  // ---- Places. Each has its own land, weather and colours. turf: how fast grass tires. likes: interest a group starts with.
  const SITES = {
    harbour: { name: 'Bellwick Harbour', about: 'Flat land by the sea, and mild weather. A good place to start', turf: 1, likes: {} },
    highland: { name: 'Bellwick Highlands', about: 'Hills, birches and wind. Level ground is scarce, and walkers love it', turf: 0.9, likes: { walker: 20, elder: 10 }, odds: { spring: 'sun cloud cloud wind wind rain frost', summer: 'sun sun cloud cloud wind rain', autumn: 'cloud cloud wind wind rain rain storm', winter: 'cloud wind frost frost frost frost' } },
    dunes: { name: 'Bellwick Dunes', about: 'Sandy heath above a warm beach. No snow, but turf tires a quarter faster', turf: 1.25, likes: { elder: 20, artist: 10 }, odds: { spring: 'sun sun sun cloud wind wind', summer: 'sun sun heat heat heat wind', autumn: 'sun sun cloud wind wind rain storm', winter: 'sun cloud cloud wind rain' } },
  };
  const siteOf = (s) => SITES[s.site] || SITES.harbour;
  // Each hill: middle, height, how far it spreads along and across, and which way it lies
  const TOPS = {
    highland: [[17, 8, 2.6, 5, 3.2, 0.3], [9, 14.5, 4, 6, 3.6, -0.7], [3.5, 21, 2, 3.5, 3, 0], [20, 17, 3.2, 5.5, 3.4, 0.9], [28, 9, 5, 7, 4.6, 0.5], [11, 28, 4.3, 7, 4, 0.2], [26, 27, 4.4, 5, 6.5, 0.6], [32, 19, 2.6, 3, 4, 0], [45, 10, 3.6, 7, 4, -0.3], [53, 20, 4.8, 5, 7, 0.4], [41, 25, 3.2, 6, 3.6, 0.8], [47, 36, 4.4, 7, 4.4, -0.5], [36, 42, 3, 5, 4, 0.2], [54, 47, 4.6, 5, 6, 0.5], [41, 52, 3.8, 7, 3.6, 0.1], [25, 42, 3.4, 6, 3.8, -0.4], [12, 41, 4.4, 5.5, 4.4, 0.6], [6, 53, 3, 4, 4, 0], [22, 53, 4.6, 7, 4, 0.3]],
    dunes: [[4, 14, 1.5, 4, 2, 0.5], [14, 16, 2.3, 6, 2.6, -0.4], [21, 21, 1.6, 4.5, 2.2, 0.3], [9, 23, 1.7, 5, 2.2, 0.1], [28, 7, 2.4, 5, 3, 0.8], [30, 25, 2.2, 3, 6, 0.2], [7, 31, 1.5, 4, 2, 0], [19, 30, 2.3, 7, 2.8, -0.2], [43, 9, 1.7, 6, 2.4, 0.2], [53, 16, 2.4, 4, 6, 0.3], [42, 21, 2.2, 7, 2.6, -0.3], [50, 31, 1.6, 6, 2.4, 0.5], [40, 37, 2.4, 6, 3, 0.1], [54, 44, 2.2, 3, 7, 0], [42, 50, 1.8, 7, 2.4, -0.2], [26, 40, 1.6, 6, 2.2, 0.3], [11, 42, 2.4, 6, 3, -0.4], [24, 52, 2.3, 7, 2.6, 0.2], [7, 54, 1.6, 4, 2.4, 0]],
  };
  /** How high a site's own hills stand on every tile. cap: the most a tile may have. */
  const rises = (site, cap) => Array.from({ length: N * N }, (_, i) => { const x = i % N, y = Math.floor(i / N), rise = TOPS[site].reduce((n, [a, b, h, r, q, way]) => { const u = x - a, v = y - b, c = Math.cos(way), d = Math.sin(way); return n + h * Math.exp(-(((u * c + v * d) / r) ** 2) - ((v * c - u * d) / q) ** 2); }, 0); return Math.max(0, Math.min(G.TOP, cap(x, y), Math.round(rise))); });
  /** Never a cliff: brings down whatever stands more than a step above its neighbour. */
  function soften(high) { for (let again = true; again; ) { again = false; for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const most = high[at(x + a, y + b)] + 1; if (high[at(x, y)] > most) { high[at(x, y)] = most; again = true; } } } return high; }
  // What grows wild, where nobody has built: one letter a throw of the dice
  const WILD = { harbour: ['pine', 'pine', 'pine', 'pine', 'birch', 'maple', 'rock'], highland: ['birch', 'birch', 'pine', 'pine', 'heather', 'rock'], dunes: ['heather', 'heather', 'bunker', 'bunker', 'pine', 'rock'] };
  const dice = (x, y, n) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(n, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  /** Woods and heath on the land beyond the first nine plots, in loose clumps. Never so thick that they count as a grove. */
  function wilds(s, site) {
    const list = WILD[site], tree = (x, y) => G.inside(x, y) && s.grid[at(x, y)] !== 'rough'; for (let y = 2; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      if ((x < 36 && y < 36) || s.grid[at(x, y)] !== 'rough') continue; const clump = dice(x >> 2, y >> 2, 5); if (dice(x, y, 6) > (clump > 0.62 ? 0.34 : 0.035)) continue; let round = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (tree(x + a, y + b)) round++;
      if (round < 2) s.grid[at(x, y)] = list[Math.floor(dice(x >> 1, y >> 1, 7) * list.length)];
    }
  }
  /** An older club, from when the land was `was` tiles wide: all of it stays where it is, and the new land lies beyond. */
  function growLand(s, was) {
    const wider = (list, empty) => { const out = Array(N * N).fill(empty); for (let y = 0; y < was; y++) for (let x = 0; x < was; x++) out[at(x, y)] = list[y * was + x]; return out; }, rows = was / G.PLOT, site = Object.hasOwn(SITES, s.site || '') ? s.site : 'harbour';
    s.grid = wider(s.grid, 'rough'); if (s.high) s.high = wider(s.high, 0); for (const k of Object.keys(s.heat || {})) if (Array.isArray(s.heat[k])) s.heat[k] = wider(s.heat[k], 0);
    const plots = Array(G.PLOTS).fill(s.sandbox ? 1 : 0); s.plots.forEach((v, p) => { plots[Math.floor(p / rows) * G.ACROSS + (p % rows)] = v; }); s.plots = plots;
    if (TOPS[site]) { const far = soften(rises(site, (x, y) => (x < was && y < was ? 0 : Math.min(x, y, N - 1 - x, N - 1 - y, Math.max(x, y) - was + 1)))); s.high = far.map((n, i) => (i % N < was && Math.floor(i / N) < was ? (s.high ? s.high[i] : 0) : n)); } wilds(s, site);
  }
  /** Gives new land its character. The harbour needs nothing. */
  function settleSite(s, site) {
    s.site = site; if (site === 'harbour') return wilds(s, site); const put = (k, list) => { for (const [x, y] of list) if (s.grid[at(x, y)] === 'rough' || s.grid[at(x, y)] === 'pine') s.grid[at(x, y)] = k; };
    s.high = soften(rises(site, (x, y) => Math.min(x, y, N - 1 - x, N - 1 - y)));
    if (site === 'highland') { put('birch', [[9, 9], [11, 10], [13, 10], [13, 2], [14, 1], [20, 12], [7, 18], [6, 19], [26, 12], [29, 14], [14, 27], [5, 25], [31, 29]]); put('rock', [[15, 11], [19, 16], [4, 11], [24, 10], [28, 22], [11, 24]]); put('heather', [[8, 13], [9, 13], [16, 18], [17, 18], [30, 12], [22, 29], [23, 29]]); } else { put('bunker', [[8, 11], [9, 11], [9, 12], [18, 17], [19, 17], [3, 20], [4, 20], [27, 15], [28, 15], [12, 29], [13, 29], [13, 30]]); put('heather', [[11, 10], [13, 10], [5, 16], [6, 16], [20, 12], [20, 11], [16, 21], [17, 21], [7, 25], [31, 12], [25, 29]]); put('rock', [[2, 10], [22, 17], [30, 18]]); } wilds(s, site);
  }
  const SISTER = { money: 30000, hearts: 60, start: 10000, warm: 30 };
  /** A famous club can found another, with money and goodwill to start on. */
  function sisterOff(s) { if (s.rank < 5) return 'Needs ★★★★★'; if (s.money < SISTER.money) return `Needs ${gold(SISTER.money)} G`; if (s.hearts < SISTER.hearts) return `Needs ${G.hearts(SISTER.hearts)}`; return ''; }
  function foundSister(s, site, seed) { const why = s.sandbox ? 'Turn off free build first' : sisterOff(s); if (why) return no(why); if (!Object.hasOwn(SITES, site)) return no('Choose a place'); G.spend(s, 'building', SISTER.money); s.hearts -= SISTER.hearts; G.moment(s, `Founded a sister club: ${SITES[site].name}`); const next = G.fresh(seed, site); next.money = SISTER.start; next.hearts = SISTER.warm; G.moment(next, `Founded by ${siteOf(s).name}, its sister club`); return { ok: true, next }; }

  // ---- After five stars: five chapters, in order, with no time limit. Laurels go on alongside.
  const finished = (s) => PROJECTS.filter((p) => G.done(s, p.id)).length, lives = (s) => s.guests.filter((g) => g.life).length, champions = (s) => s.guests.filter((g) => g.cups).length;
  /** The most different cups won in one year. */
  const slam = (s) => { const by = {}; for (const h of s.honours) if (h.ours) (by[Math.floor(h.month / 12)] ||= new Set()).add(h.contest); return Math.max(0, ...Object.values(by).map((q) => q.size)); };
  const CHAPTERS = [
    { name: 'A Masters of our own', text: 'Build the stage, then hold a championship over all eighteen holes.', end: 'The first Bellwick Masters has been played', list: (s) => [['Grandstand finished', +G.done(s, 'stand'), 1], ['Guest rooms finished', +G.done(s, 'rooms'), 1], ['The Masters project finished', +G.done(s, 'masters'), 1], ['Hold the Bellwick Masters', s.mastered === undefined ? 0 : 1, 1]] },
    { name: 'Home champion', text: 'Now win it. That takes a golfer trained to the very top.', end: 'The Masters trophy stays at home', list: (s) => [['Win the Bellwick Masters', s.won.M ? 1 : 0, 1], ['Golfers who have won a cup', champions(s), 5], ['Golf school finished', +G.done(s, 'school'), 1]] },
    { name: 'The whole town', text: 'A club for everybody, all year round.', end: 'The whole town calls Bellwick its own', list: (s) => [['Customers', G.people(s), 44], ['Different festivals held', Object.keys(s.gifts).length, FAIRS.length], ['Members for life', lives(s), 12]] },
    { name: 'First in the land', text: 'Royal Fernhill has been top of the list for a century.', end: 'Bellwick is ranked first in the land', list: (s) => [['End a year ranked first', s.place === 1 ? 1 : 0, 1], ['Course design', G.course(s).score, 93], ['Every project finished', finished(s), PROJECTS.length], ['Laurels', s.laurels.length, 2]] },
    { name: 'The grand slam', text: 'All seven cups in one year. Nobody has ever done it.', end: 'All seven cups, in a single year', list: (s) => [['Different cups won in one year', slam(s), CONTESTS.length]] },
  ], PRIZE = { hearts: 40, money: 10000 };
  const chapter = (s) => { const n = s.chapters || 0, c = CHAPTERS[n]; return s.rank < 5 || !c ? null : { n, name: c.name, text: c.text, goals: c.list(s).map(([text, have, need]) => ({ text, have, need })) }; };
  function turnPage(s) { const c = chapter(s); if (!c || !c.goals.every(G.met)) return []; const d = CHAPTERS[c.n]; s.chapters = c.n + 1; s.feast = c.n + 1; s.hearts += PRIZE.hearts; G.book(s, 'prizes', PRIZE.money); G.moment(s, d.end); snap(s, d.name); return [{ big: true, title: `Chapter ${c.n + 1} complete: ${d.name}`, text: `+${PRIZE.hearts} hearts · +${gold(PRIZE.money)} G · a plaque for the museum` }]; }

  // ---- What the next months should bring
  const KEEP = 5000; // what the crew leaves in hand when it relays turf by itself, unless told otherwise
  /** Which hole the crew relays first. Contests are played from hole 1, so the early holes are the championship ones. */
  const TURF = { old: ['Oldest', 'The longest laid comes first, and a cheaper one goes ahead if the next can’t be paid for.'], busy: ['Busiest', 'The holes most golfers play come first, and the crew saves up for them.'], cup: ['Championship', 'Contests start from hole 1, so those holes come first, and the crew saves up for them.'] }, KEEPS = [0, 5000, 10000, 20000];
  const turfKeep = (s) => s.turfKeep ?? KEEP, turfBy = (s) => (Object.hasOwn(TURF, s.turfBy) ? s.turfBy : 'old');
  const turfOrder = (s) => { const by = turfBy(s), old = (a, b) => a.laid - b.laid; return [...s.holes].sort(by === 'busy' ? (a, b) => G.plays(s, b).n - G.plays(s, a).n || old(a, b) : by === 'cup' ? (a, b) => s.holes.indexOf(a) - s.holes.indexOf(b) : old); };
  const comes = (s, m) => G.forecast(s, m).reduce((n, k) => n + G.SKIES[k].come, 0) / G.forecast(s, m).length;
  function outlook(s, months = 6) {
    const past = s.log.slice(-4); if (past.length < 2) return null; const mean = (f) => past.reduce((n, q) => n + f(q), 0) / past.length, paid0 = s.turfed || 0, base = mean((q) => q.sales) / mean((q) => comes(s, q.m)), other = mean((q) => q.other ?? Math.max(0, q.costs - G.upkeep(s) - G.payroll(s))), p = G.underWay(s), out = [], hold = s.autoRelay && turfBy(s) !== 'old', mend = (s.autoRelay ? turfOrder(s) : [...s.holes].sort((a, b) => a.laid - b.laid)).map((h) => ({ id: h.id, cost: G.relayCost(s, h), when: Math.max(0, G.AGE + (s.autoRelay ? 1 : 0) - G.age(s, h)) })); let money = s.money, turf = 0;
    for (let i = 0; i < months; i++) {
      const m = s.month + i, b = s.books; let sales = base * comes(s, m), costs = G.upkeep(s) + G.payroll(s) + other + (p && i >= s.projects[p.id] ? p.up : 0);
      if (!i) { const got = b.fees + b.shops + b.dues, paid = -(b.stock + b.repairs + b.events + b.promotion) - paid0; sales = Math.max(got, got + sales * (1 - s.clock)); costs = Math.max(paid, costs); money += sales - got - (costs - paid); } else money += sales - costs;
      // Turf: when the crew relays it, this is when the bill comes. Otherwise it's when each hole begins to tire
      let now = 0, wait = 0; for (const q of mend) { if (q.done || q.when > i) continue; if (s.autoRelay && ((hold && wait) || money - turf - now - q.cost < turfKeep(s))) { wait++; continue; } q.done = true; now += q.cost; } turf += now;
      const old = s.holes.filter((h) => G.AGE - G.age(s, h) === i || (!i && G.age(s, h) > G.AGE)); out.push({ m, sales: Math.round(sales), costs: Math.round(costs), money: Math.round(money), sky: [...new Set(G.forecast(s, m))], turf: now, after: Math.round(money - turf), wait, relay: old.map((h) => h.id), relayCost: old.reduce((n, h) => n + G.relayCost(s, h), 0) });
    }
    return out;
  }
  /** Relays every hole whose turf has started to tire, in the order asked for, as far as the money goes. */
  function relayDue(s, keep = 0) { let n = 0, cost = 0, why = ''; for (const h of turfOrder(s).filter((q) => G.tired(s, q) > 0)) { const c = G.relayCost(s, h); if (!s.sandbox && s.money - c < keep) { why = `The next one needs ${gold(c)} G`; if (turfBy(s) === 'old') continue; break; } const r = G.relay(s, h.id); if (r.ok) { n++; cost += c; } } return n ? { ok: true, count: n, cost } : no(why || 'No turf has begun to tire'); }

  // ---- Where shots finish
  const SAND = new Set(['bunker', 'heather', 'reeds']);
  function landed(s, h, shot) {
    if (shot.club === G.PUTTER) return; const [x, y] = shot.path.at(-1), lost = shot.end !== 'rest' && shot.end !== 'holed', k = lost ? '' : G.lieAt(s, x, y), q = (h.lies ||= { n: 0, sand: 0, wood: 0, lost: 0 }), in2 = lost ? 'lost' : SAND.has(k) ? 'sand' : G.TREES.has(k) ? 'wood' : !KINDS[k]?.tall ? '' : KINDS[k].group === 'Shops' ? 'shop' : 'rock'; q.n++; if (in2) q[in2] = (q[in2] || 0) + 1;
    const a = Math.floor(x), b = Math.floor(y); if (G.inside(a, b)) s.heat.land[at(a, b)] += lost ? -1.5 : in2 ? -1 : k === 'rough' ? 0.4 : 1;
  }

  // ---- The museum
  const CODE = { rough: '.', fairway: 'f', green: 'g', bunker: 'b', pond: 'p', bridge: 'p', path: 'a', tee: 'e', flowers: 'l', heather: 'h', rock: 'r', reeds: 'd' };
  /** A small picture of the course as it is today: one letter a tile. */
  const picture = (s, label) => ({ m: s.month, label, g: s.grid.map((k) => CODE[k] || (G.TREES.has(k) ? 't' : KINDS[k].group === 'Shops' ? 's' : 'o')).join(''), holes: s.holes.map((h) => [h.tee, h.cup, h.bend || 0, h.bend2 || 0]), rank: s.rank, score: G.course(s).score, people: G.people(s) });
  function snap(s, label) { const last = s.album.at(-1), p = picture(s, label); if (last && last.m === s.month) { if (!last.label.includes(label)) last.label += `, ${label[0].toLowerCase()}${label.slice(1)}`; Object.assign(last, { ...p, label: last.label }); } else s.album.push(p); if (s.album.length > 16) s.album.splice(1 + Math.floor((s.album.length - 2) / 2), 1); }
  /** Keeps the scorecard of a win: always the first of each cup, and the latest few. */
  function keepCard(s, entry, name, scores, foe) { s.cards.push({ ...(foe ? { foe: { name: foe.name, scores: [...foe.scores] } } : {}), ids: entry.holes.map((h) => h.id), names: entry.holes.map((h) => G.called(s, h)), m: s.month, c: entry.contest.id, who: name, holes: entry.holes.map((h) => s.holes.indexOf(h) + 1), pars: entry.holes.map((h) => G.rate(s, h).par), scores: [...scores], extra: entry.extra ? 1 : 0 }); if (s.cards.length > 24) { const i = s.cards.findIndex((q, n) => s.cards.findIndex((z) => z.c === q.c) < n); s.cards.splice(Math.max(0, i), 1); } }
  function adoptCareer(s) {
    for (const a of G.TOUR) a.adopt(s);
    if (!Object.hasOwn(SITES, s.site || '')) s.site = 'harbour'; s.chapters = s.chapters || 0; for (const k of ['cards', 'alumni', 'fairLog']) if (!Array.isArray(s[k])) s[k] = []; s.total = Math.max(s.total || 0, s.holes.reduce((n, h) => n + h.played, 0)); s.heat.land = s.heat.land || Array(N * N).fill(0);
    if (!Array.isArray(s.album)) { s.album = []; snap(s, s.month ? 'The museum opens' : 'Opening day'); }
  }
  Object.assign(G, { SITES, siteOf, settleSite, growLand, SISTER, sisterOff, foundSister, CHAPTERS, PRIZE, chapter, turnPage, slam, finished, KEEP, KEEPS, TURF, turfKeep, turfBy, turfOrder, outlook, relayDue, landed, picture, snap, keepCard, adoptCareer });
})();
