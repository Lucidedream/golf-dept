// Building tools: areas, copies, moving buildings, names and the order of play.
(() => {
  const G = globalThis.G, { KINDS, kind, owned, pinned, building, at } = G, no = (why) => ({ ok: false, why }); let N = G.N; G.follow((n) => { N = n; });
  /** Every tile of a rectangle dragged between two corners. */
  function box(a, b) { const out = []; for (let y = Math.min(a[1], b[1]); y <= Math.max(a[1], b[1]); y++) for (let x = Math.min(a[0], b[0]); x <= Math.max(a[0], b[0]); x++) out.push([x, y]); return out; }
  /** Which of these tiles can be laid, and the price. Tees, flags, buildings and other people's land are left alone. */
  function quote(s, cells) {
    const by = cells.length && KINDS[cells[0][2]].shape; if (by) return G.mould(s, cells, by); const list = []; let cost = 0;
    for (const [x, y, k] of cells) { const old = kind(s, x, y); if (!owned(s, x, y) || pinned(s, x, y) || building(old) || old === k || (k === 'pond' && (old === 'bridge' || G.steep(s, x, y)))) continue; cost += KINDS[k].cost + (k === 'bridge' && old !== 'pond' ? KINDS.pond.cost : 0); list.push([x, y, k]); }
    return { cells: list, cost, why: !list.length ? 'Nothing here can change' : !s.sandbox && s.money < cost ? `This needs ${cost.toLocaleString('en-US')} G` : '' };
  }
  function lay(s, cells) {
    const q = quote(s, cells); if (q.why) return no(q.why); if (q.high) return G.shape(s, cells, KINDS[cells[0][2]].shape);
    for (const [x, y, k] of q.cells) s.grid[at(x, y)] = k; G.spend(s, 'building', q.cost); s.rev++; return { ok: true, cost: q.cost, count: q.cells.length };
  }
  // A false mark is an intentional opening. Don't grow the surface back across it.
  const continuous = new Set(['pond', 'bunker', 'green', 'fairway', 'path', 'hedge', 'flowers', 'heather', 'reeds']);
  function landscape(s, k, marks) {
    const trial = G.trial(s), cells = [], filled = new Set(), by = KINDS[k].shape;
    const requested = [...marks].filter(([, on]) => on).map(([i]) => [i % N, Math.floor(i / N)]);
    let cost = 0, why = '';
    if (by) {
      const q = G.mould(trial, requested, by);
      if (q.high) trial.high = q.high;
      for (const [x, y] of q.cells) if (!marks.get(at(x, y))) filled.add(at(x, y));
      return { trial, rev: s.rev, cells: q.cells, filled, cost: s.sandbox ? 0 : q.cost, why: q.why };
    }
    const joinsFairway = ['pond', 'bunker', 'green', 'path'].includes(k);
    function add(x, y, auto) {
      const i = at(x, y), old = kind(trial, x, y);
      if (auto && (!G.inside(x, y) || marks.has(i) || (old !== 'rough' && !(joinsFairway && old === 'fairway')))) return false;
      if (k === 'pond' && old === 'bridge') { why ||= 'Clear the footbridge first'; return false; }
      const r = G.paint(trial, x, y, k);
      if (!r.ok) { if (!auto && r.why) why ||= r.why; return false; }
      cells.push([x, y, k]); cost += r.cost;
      if (auto) filled.add(i);
      return true;
    }
    for (const [x, y] of requested) add(x, y, false);
    if (continuous.has(k)) {
      const same = (x, y) => kind(trial, x, y) === k;
      const enclosed = (x, y) => same(x - 1, y) && same(x + 1, y) && same(x, y - 1) && same(x, y + 1);
      // Join corner-only contacts with one orthogonal step, never both.
      for (const [x, y] of cells.slice()) for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
        if (!same(x + dx, y + dy) || same(x + dx, y) || same(x, y + dy)) continue;
        if (marks.get(at(x + dx, y)) === false || marks.get(at(x, y + dy)) === false) continue;
        if (enclosed(x, y + dy) && add(x, y + dy, true)) continue;
        if (!add(x + dx, y, true)) add(x, y + dy, true);
      }
      for (const [x, y] of cells.slice()) for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (enclosed(a, b)) add(a, b, true);
      }
    }
    return { trial, rev: s.rev, cells, filled, cost: s.sandbox ? 0 : cost, why: cells.length ? '' : why || 'Nothing here can change' };
  }
  function buildLandscape(s, plan) {
    if (plan.rev !== s.rev) return no('The course changed. Draw the area again.');
    if (!plan.cells.length) return no(plan.why);
    if (!s.sandbox && s.money < plan.cost) return no(`This needs ${plan.cost} G`);
    if (KINDS[plan.cells[0][2]].shape) s.high = plan.trial.high;
    else for (const [x, y, k] of plan.cells) { s.grid[at(x, y)] = k; delete s.stock[`${x},${y}`]; }
    G.spend(s, 'building', plan.cost); s.rev++;
    return { ok: true, cost: plan.cost, count: plan.cells.length };
  }
  /** Lifts the landscaping from a rectangle. Plain rough is left out, so pasting never flattens what is there. */
  function copyArea(s, a, b) {
    const x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]), cells = box(a, b).map(([x, y]) => [x - x0, y - y0, G.inside(x, y) ? kind(s, x, y) : 'rough']).filter(([, , k]) => k !== 'rough' && k !== 'tee' && !building(k));
    return cells.length ? { w: Math.abs(a[0] - b[0]) + 1, h: Math.abs(a[1] - b[1]) + 1, cells } : null;
  }
  const turned = (p) => ({ w: p.h, h: p.w, cells: p.cells.map(([x, y, k]) => [p.h - 1 - y, x, k]) });
  /** The stamp held with its middle over a tile. */
  const placed = (p, [x, y]) => p.cells.map(([a, b, k]) => [x + a - Math.floor(p.w / 2), y + b - Math.floor(p.h / 2), k]);

  const moveCost = (k) => Math.max(20, Math.round(KINDS[k].cost / 100) * 10);
  function relocate(s, [x, y], [u, v]) {
    const k = kind(s, x, y), old = kind(s, u, v), cost = moveCost(k); if (!building(k)) return no('There’s no building there'); if (x === u && y === v) return no('It’s already there');
    if (!owned(s, u, v)) return no('You don’t own that plot yet'); if (pinned(s, u, v) || building(old)) return no('Something is already there'); if (!s.sandbox && s.money < cost) return no(`Moving it costs ${cost} G`);
    s.grid[at(u, v)] = k; s.grid[at(x, y)] = 'rough'; const from = `${x},${y}`, shelf = s.stock[from]; delete s.stock[from]; if (shelf !== undefined) s.stock[`${u},${v}`] = shelf; else delete s.stock[`${u},${v}`];
    if (s.bronze?.[from] !== undefined) { s.bronze[`${u},${v}`] = s.bronze[from]; delete s.bronze[from]; }
    G.spend(s, 'building', cost); s.rev++; return { ok: true, cost };
  }
  /** Plays a hole earlier or later in the round. */
  function reorder(s, id, by) { const i = s.holes.findIndex((h) => h.id === id), j = i + by; if (i < 0 || j < 0 || j >= s.holes.length) return no('It’s already at the end'); [s.holes[i], s.holes[j]] = [s.holes[j], s.holes[i]]; s.rev++; return { ok: true }; }
  /** The best order to play the holes in: short walks, a change of par and direction, and a finish by the clubhouse. */
  const bestOrder = (s) => G.memo(s, 'order', () => {
    const n = s.holes.length, par = s.holes.map((h) => G.rate(s, h).par), way = s.holes.map((h) => Math.atan2(h.cup[1] - h.tee[1], h.cup[0] - h.tee[0])), tee = s.holes.map((h) => G.mid(h.tee)), cup = s.holes.map((h) => G.mid(h.cup));
    const step = s.holes.map((_, i) => s.holes.map((_, j) => Math.max(0, 100 - Math.max(0, G.span(cup[i], tee[j]) - 4) * 6) - (par[i] === par[j] ? 22 : 0) - (Math.cos(way[i] - way[j]) > 0.88 ? 18 : 0))), home = cup.map((c) => Math.max(0, 100 - Math.max(0, G.span(c, [3.5, 0]) - 9) * 3.5));
    const worth = (q) => { let t = home[q[n - 1]]; for (let i = 1; i < n; i++) t += step[q[i - 1]][q[i]]; return t; }, now = s.holes.map((_, i) => i); let best = now, top = worth(now);
    for (let a = -1; a < n; a++) {
      let q = now; if (a >= 0) { const left = new Set(now); left.delete(a); q = [a]; while (left.size) { const p = q[q.length - 1], j = [...left].reduce((x, y) => (step[p][y] > step[p][x] ? y : x)); left.delete(j); q.push(j); } }
      let v = worth(q), better = true; while (better) { better = false; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if (i === j) continue; const t = [...q]; t.splice(j, 0, ...t.splice(i, 1)); const u = worth(t); if (u > v + 0.01) { q = t; v = u; better = true; } } }
      if (v > top + 0.01) { top = v; best = q; }
    }
    const t = { ...s, holes: best.map((i) => s.holes[i]) }, was = G.course(s).score, score = G.course(t).score; return { ids: t.holes.map((h) => h.id), was, score, gain: score - was, s: G.graded(t, 'S') - G.graded(s, 'S') };
  });
  function tidy(s) { const q = bestOrder(s); if (q.gain < 1) return no('This order is already the best I can find'); s.holes = q.ids.map((id) => s.holes.find((h) => h.id === id)); s.rev++; return { ok: true, ...q }; }
  function rename(s, id, text) { const h = s.holes.find((q) => q.id === id); h.name = String(text || '').replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, 22); return { ok: true }; }
  /** A name drawn from what is actually there. */
  function suggest(s, h) {
    const r = G.rate(s, h), have = (k, n) => (r.near[k] || 0) >= n, used = new Set(s.holes.map((q) => q.name)), list = [...r.combos.map((c) => (c.id === 'island' ? 'The Island' : c.name))];
    if (r.climb > 1) list.push('Up and Over', 'The Climb'); if (r.climb < -1) list.push('Long Way Down', 'The Drop'); if (h.bend) list.push('Round the Houses', 'The Hook', 'Elbow Room'); if (have('pond', 6)) list.push('Long Water', 'Drowned Meadow'); if (have('bunker', 5)) list.push('The Sandbox', 'Dry Bones'); if (have('pine', 4)) list.push('Pine Corridor', 'Needle’s Eye'); if (have('birch', 3)) list.push('Silver Birches'); if (have('ginkgo', 2)) list.push('Gold Leaf'); if (have('heather', 4)) list.push('Purple Mile'); if (have('flowers', 5)) list.push('The Garden'); if (have('rock', 3)) list.push('Stony Ground'); if (have('bell', 1)) list.push('The Bell');
    list.push(...(r.par === 3 ? ['Short and Sweet', 'The Postage Stamp', 'Blink'] : r.par === 5 ? ['The Long Walk', 'Marathon', 'Far Country'] : ['The Turn', 'Middle Ground', 'Sunday Best'])); const free = list.filter((n) => !used.has(n)); return free[Math.floor(Math.random() * Math.min(4, free.length))] || `Hole ${s.holes.indexOf(h) + 1}`;
  }
  const called = (s, h) => h.name || `Hole ${s.holes.indexOf(h) + 1}`;

  // ---- Where golfers go and how they feel there. Fades month by month.
  const heat = () => ({ walk: Array(N * N).fill(0), joy: Array(N * N).fill(0), land: Array(N * N).fill(0) });
  function trace(s, p, dt) { const x = Math.floor(p.x), y = Math.floor(p.y), g = s.guests[p.i]; if (G.inside(x, y)) { const i = at(x, y); s.heat.walk[i] += dt; if (p.felt !== undefined) s.heat.joy[i] += g.joy - p.felt; } p.felt = g.joy; }
  const fade = (s) => { for (const k of ['walk', 'joy', 'land']) s.heat[k] = s.heat[k].map((n) => Math.round(n * 60) / 100); const guess = s.holes.map((h) => G.plays(s, h).n); for (const [i, h] of s.holes.entries()) { const n = h.rounds || 0, part = 1 - (h.began || 0), first = h.usual === undefined; if (!first) h.usual = Math.round((h.usual * 0.65 + n * 0.35) * 10) / 10; else if (part > 0.5) h.usual = Math.round((n / part + guess[i]) * 5) / 10; if (part > 0.5) h.seen = Math.min(9, (h.seen || 0) + 1); delete h.began; h.lately = n; h.rounds = 0; if (h.lies) for (const k in h.lies) h.lies[k] = Math.round(h.lies[k] * 60) / 100; } };
  Object.assign(G, { box, quote, lay, landscape, buildLandscape, copyArea, turned, placed, moveCost, relocate, reorder, bestOrder, tidy, rename, suggest, called, heat, trace, fade });
})();
