// The Azalea Invitational: every April the club is invited to Azalea Hollow, a tribute to golf's most famous spring course.
// The routing follows the real holes, traced from OpenStreetMap (© OpenStreetMap contributors, ODbL), turned a quarter and drawn
// at about three quarters of full size to fit our land. Names, art and everything else are our own. Nothing here touches the club's land.
(() => {
  const G = globalThis.G, { N, at, mid, span, inside, RIVALS, GUESTS } = G, no = (why) => ({ ok: false, why });
  // tee, bends, flag; green and fairway shapes (- for the other way round).
  // by: bunkers beside the green, [tiles past the flag, tiles to the right]. way: fairway bunkers, [how far along, tiles to the right].
  const HOLES = [
    { name: 'Opening Bough', par: 4, line: [[6, 1], [4, 7], [1, 12]], green: 'plateau', fair: 'classic', by: [[-1.4, -2.3]], way: [[0.58, 1.9]], about: 'Uphill past a deep bunker on the right. A steady par is a fine start.' },
    { name: 'Dogwood Drop', par: 5, line: [[1, 20], [8, 23], [12, 17]], green: 'biarritz', fair: 'cape', by: [[-2.4, -1.9], [-2.4, 1.9]], way: [[0.5, 2]], about: 'Sweeps downhill to the left. Two good shots can reach it.' },
    { name: 'Peach Row', par: 4, line: [[13, 20], [11, 25], [8, 27]], green: 'pear', fair: 'ribbon', by: [[-0.8, -2.3]], way: [[0.55, -1.7], [0.64, -1.7]], about: 'The shortest par 4. Laying up short of the sand is no disgrace.' },
    { name: 'Crab Apple', par: 3, line: [[5, 27], [5, 33]], green: '-kidney', by: [[-2.2, 1.9], [-0.4, -2.6]], about: 'A long par 3 with sand on both sides.' },
    { name: 'Magnolia Rise', par: 4, line: [[9, 33], [16, 34], [21, 31]], green: 'bowl', fair: 'classic', by: [[2.6, 0]], way: [[0.42, -1.7], [0.52, -1.7]], about: 'Bends left round two deep bunkers.' },
    { name: 'Juniper Ledge', par: 3, line: [[18, 30], [12, 30]], green: 'plateau', by: [[-2.3, -1.6]], about: 'Downhill to a green with a shelf at the back.' },
    { name: 'Pampas Lane', par: 4, line: [[15, 28], [15, 23], [16, 18]], green: 'stamp', fair: 'ribbon', by: [[-2.4, -1], [-2.4, 1], [2.5, -0.8], [2.5, 0.8]], about: 'A tight lane of pines, then a tiny green ringed with sand.' },
    { name: 'Jasmine Hill', par: 5, line: [[17, 12], [10, 14], [4, 18]], green: 'biarritz', fair: 'hourglass', way: [[0.42, 1.8]], about: 'Long and uphill, with no sand at the green. It doesn’t need any.' },
    { name: 'Cherry Turn', par: 4, line: [[1, 16], [7, 11], [8, 8]], green: 'redan', fair: 'classic', by: [[-1, -2.4], [0.6, -2.5]], about: 'Downhill, then up to a green that sends short balls back to you.' },
    { name: 'Camellia Fall', par: 4, line: [[9, 1], [14, 4], [20, 5]], green: 'pear', fair: 'snake', by: [[0, 2.6]], way: [[0.72, 0.4]], about: 'Plunges away from the clubhouse. Historically the hardest of the lot.' },
    { name: 'White Dogwood', par: 4, line: [[22, 1], [28, 4], [30, 9]], green: 'bowl', fair: 'classic', by: [[1.9, 2.2]], about: 'The corner begins here. Water waits to the left of the green.' },
    { name: 'Golden Bell', par: 3, line: [[29, 12], [33, 14]], green: 'stamp', turn: Math.PI / 2, by: [[-1.5, 0.3], [1.6, -0.9], [1.6, 0.9]], about: 'The shortest hole, over the creek, in a wind that never makes up its mind.' },
    { name: 'Azalea Bend', par: 5, line: [[34, 18], [28, 19], [26, 27]], green: '-redan', fair: 'cape', by: [[2.5, -1.2], [2.6, 0.3], [1.2, 2.5]], about: 'Turn it round the corner, then decide whether to carry the creek.' },
    { name: 'Chinese Fir', par: 4, line: [[24, 24], [25, 17], [26, 11]], green: 'plateau', fair: 'classic', about: 'The only hole without a bunker. The green makes up for it.' },
    { name: 'Firethorn', par: 5, line: [[24, 8], [23, 14], [21, 22]], green: 'pear', fair: 'hourglass', by: [[-0.2, 2.3]], about: 'Reachable in two, if you dare to fly the pond.' },
    { name: 'Redbud Pool', par: 3, line: [[22, 25], [18, 27]], green: 'kidney', by: [[-0.6, 2.4], [2.4, 0.6]], about: 'All water down the left. Sunday flags here make heroes.' },
    { name: 'Nandina', par: 4, line: [[17, 24], [19, 20], [19, 14]], green: 'pear', fair: 'ribbon', by: [[-2.9, -1.3], [-2.9, 1.3]], about: 'Uphill through the pines to a green guarded in front.' },
    { name: 'Holly Chute', par: 4, line: [[21, 10], [15, 10], [12, 7]], green: 'biarritz', fair: 'ribbon', by: [[-2.2, -1.6], [0.4, 2.4]], way: [[0.56, -1.7], [0.64, -1.7]], about: 'Out of a chute of trees, round the sand, and up to the clubhouse.' },
  ];
  // The creek, tile by tile down the corner, and the ponds
  const CREEK = [[32, 0], [32, 1], [33, 2], [33, 3], [33, 4], [33, 5], [33, 6], [33, 7], [33, 8], [33, 9], [32, 10], [32, 11], [31, 12], [31, 13], [31, 14], [31, 15], [31, 16], [31, 17], [31, 18], [31, 19], [31, 20], [30, 21], [30, 22], [29, 23], [28, 23], [27, 23], [26, 23]], PONDS = [[31, 11], [32, 9], [32, 8], [22, 19], [21, 19], [23, 19], [20, 24], [20, 25], [20, 26], [19, 25], [19, 24], [21, 27], [20, 27]], BRIDGES = [[31, 13], [31, 18], [28, 23], [22, 19]];
  const BEDS = [[35, 12], [35, 13], [35, 14], [34, 16], [33, 16], [35, 15], [28, 29], [27, 30], [26, 30], [25, 30], [24, 29], [29, 27], [14, 32], [10, 31], [9, 30], [10, 29], [16, 28], [16, 29], [15, 30], [22, 28], [2, 10], [3, 15], [9, 6], [10, 9], [14, 7], [13, 5], [33, 12]];
  const noise = (x, y, n) => { let h = (Math.imul(x + 11, 374761393) + Math.imul(y + 7, 668265263) + Math.imul(n, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const shapeOf = (k) => ({ k: k.replace('-', ''), flip: k[0] === '-' ? 1 : 0 });

  /** The course itself, with our golfers on it. s: the club that was invited. */
  function course(s) {
    const t = G.fresh(4); Object.assign(t, { away: true, sandbox: true, site: 'azalea', month: s.month, clock: s.clock, guests: s.guests, you: s.you, plots: Array(9).fill(1), wind: [0, 0], projects: { stand: 0 }, crew: [], rank: 5 }); t.hall.level = 2;
    const g = Array(N * N).fill('rough'), put = (x, y, k, over = ['rough', 'fairway']) => { x = Math.floor(x); y = Math.floor(y); if (inside(x, y) && over.includes(g[at(x, y)])) g[at(x, y)] = k; };
    t.holes = HOLES.map((q, i) => {
      const tee = q.line[0], cup = q.line.at(-1), h = { id: i + 1, tee: [...tee], cup: [...cup], ...(q.line[2] ? { bend: [...q.line[1]] } : {}), best: 0, played: 0, strokes: 0, wear: 0, rounds: 0, form: 0, laid: 0, seen: 9, name: q.name }, made = G.outlines(i, h);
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
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (g[at(x, y)] !== 'rough') continue; const c = [x + 0.5, y + 0.5], off = Math.min(...t.holes.map((h) => G.offHole(h, ...c).off)), ends = Math.min(...t.holes.flatMap((h) => [span(mid(h.tee), c) + 0.5, span(mid(h.cup), c) - 0.8])), r = noise(x, y, 3); if (off < 1.75 || ends < 1.5) continue;
      if (off < 2.3 && r < 0.16) put(x, y, 'flowers'); else if (r > (off < 2.3 ? 0.5 : 0.22)) put(x, y, r > 0.97 ? 'maple' : 'pine');
    }
    // High by the clubhouse, falling away to the creek
    const wet = (x, y) => ['pond', 'bridge'].includes(g[at(x, y)]), tops = [[9, 9, 4.6, 8, 6], [5, 16, 3, 6, 5], [14, 13, 3, 7, 5], [19, 7, 2.2, 5, 4], [8, 29, 2.2, 7, 4], [25, 14, 1.6, 4, 5]];
    const high = Array.from({ length: N * N }, (_, i) => { const x = i % N, y = Math.floor(i / N); return wet(x, y) ? 0 : Math.min(G.TOP, x, y, N - 1 - x, N - 1 - y, Math.round(Math.max(...tops.map(([a, b, h, p, q]) => h * Math.exp(-(((x - a) / p) ** 2) - ((y - b) / q) ** 2))))); });
    for (let again = true; again; ) { again = false; for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const most = high[at(x + a, y + b)] + 1; if (high[at(x, y)] > most) { high[at(x, y)] = most; again = true; } } }
    t.high = high; t.grid = g; t.rev++; return t;
  }

  // ---- The tournament
  const APRIL = 1, yearOf = (s) => Math.floor(s.month / 12), EVENT = { id: 'Z', name: 'Azalea Invitational', holes: 18, entry: 0 };
  const log = (s) => (s.azalea = s.azalea || { won: 0, rounds: [] });
  const open = (s) => s.sandbox || s.month % 12 === APRIL;
  /** Why we can't enter now, or ''. */
  const shut = (s) => (!open(s) ? 'Played in April' : !s.sandbox && s.azalea?.year === yearOf(s) ? 'Played this year' : '');
  /** The field and the prizes grow with the club. */
  const terms = (s) => ({ ...EVENT, skill: 60 + Math.min(5, s.rank) * 6, prize: 1500 * (1 + Math.min(5, s.rank)), hearts: 10 + 3 * Math.min(5, s.rank) });
  /** t: the course, from course(s). */
  function enter(s, t) {
    const why = shut(s); if (why) return no(why); const c = terms(s), holes = t.holes, won = s.azalea?.won || 0; t.rng = Math.floor(G.random(s) * 4294967296) >>> 0; const winds = holes.map(() => G.gust(t)); log(s).year = yearOf(s);
    const field = RIVALS.map(({ name, edge, art, about }, i) => { const k = Math.min(105, c.skill + i * 2 - 4 + won * 2), g = { shape: [0, -1, 1, 0, 1][i], carry: k - 3, control: k - 3, putting: k - 3 }; g[edge] = k + 6; G.honed(s, name, g); return { name, art, about, skill: g, scores: holes.map((h, n) => G.simHole(t, h, g, winds[n]).score) }; });
    return { ok: true, contest: c, holes, field, winds, away: true };
  }
  /** i: who we sent, or our own golfer when byYou. */
  function settle(s, entry, name, scores, i, byYou) {
    const sum = (q) => q.scores.reduce((a, b) => a + b, 0), table = [...entry.field, { name, scores, art: i, ours: true }].map((q) => ({ ...q, total: sum(q) })).sort((a, b) => a.total - b.total || (entry.lost ? (entry.lost === b.name) - (entry.lost === a.name) || 0 : (b.ours ? 1 : 0) - (a.ours ? 1 : 0)));
    const place = table.findIndex((q) => q.ours) + 1, c = entry.contest, share = [1, 0.4, 0.2][place - 1] || 0, prize = Math.round(c.prize * share), hearts = Math.round(c.hearts * share), a = log(s), fresh = [], g = s.guests[i], ours = table[place - 1];
    for (const q of table) if (!q.ours) { const r = (s.rivals[q.name] = s.rivals[q.name] || { played: 0, wins: 0, beat: 0 }); r.played++; if (table[0] === q) r.wins++; if (table.indexOf(q) < place - 1) r.beat++; } G.remember(s, entry, { table, place }, byYou ? 'You' : name);
    if (prize) G.book(s, 'prizes', prize); s.hearts += hearts;
    if (place === 1) { a.won++; if (a.won === 1) { G.moment(s, `${byYou ? 'We win' : `${name} wins`} the ${c.name}`, 'azalea'); fresh.push('That goes straight into the club’s story'); } }
    if (!a.best || ours.total < a.best.total) { if (a.best) fresh.push(`${ours.total} is our lowest round at Azalea Hollow`); a.best = { total: ours.total, who: byYou ? 'You' : name, y: yearOf(s) }; }
    a.rounds.push({ y: yearOf(s), who: byYou ? 'You' : name, art: i, total: ours.total, place, champ: table[0].ours ? '' : table[0].name }); if (a.rounds.length > 12) a.rounds.shift();
    g.played = (g.played || 0) + 1; g.joy = Math.min(100, g.joy + (place === 1 ? 12 : 4)); if (!byYou && !s.sandbox) g.rest = s.month + (GUESTS[i].talent === 'workhorse' ? 1 : 3); G.note(s, i, place === 1 ? `Won the ${c.name}` : `Finished ${place}${['', 'st', 'nd', 'rd'][place] || 'th'} at the ${c.name}`);
    return { table, place, prize, hearts, fresh, extra: entry.extra || 0 };
  }
  /** Makes sure a saved club's record of the tournament can be read. */
  function adopt(s) { const a = s.azalea; if (a && !(Array.isArray(a.rounds) && a.rounds.every((r) => r && r.total > 0) && a.won >= 0)) delete s.azalea; }
  Object.assign(G, { adoptAzalea: adopt, AZALEA: { HOLES, EVENT, course, open, shut, terms, enter, settle } });
})();
