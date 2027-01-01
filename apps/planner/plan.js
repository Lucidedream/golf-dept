// Building tools: areas, copies, moving buildings, names and the order of play.
(() => {
  const G = globalThis.G, { N, KINDS, kind, owned, pinned, building, at } = G, no = (why) => ({ ok: false, why });
  /** Every tile of a rectangle dragged between two corners. */
  function box(a, b) { const out = []; for (let y = Math.min(a[1], b[1]); y <= Math.max(a[1], b[1]); y++) for (let x = Math.min(a[0], b[0]); x <= Math.max(a[0], b[0]); x++) out.push([x, y]); return out; }
  /** Which of these tiles can be laid, and the price. Tees, flags, buildings and other people's land are left alone. */
  function quote(s, cells) {
    const list = []; let cost = 0;
    for (const [x, y, k] of cells) { const old = kind(s, x, y); if (!owned(s, x, y) || pinned(s, x, y) || building(old) || old === k || (k === 'pond' && old === 'bridge')) continue; cost += KINDS[k].cost + (k === 'bridge' && old !== 'pond' ? KINDS.pond.cost : 0); list.push([x, y, k]); }
    return { cells: list, cost, why: !list.length ? 'Nothing here can change' : !s.sandbox && s.money < cost ? `This needs ${cost.toLocaleString('en-US')} G` : '' };
  }
  function lay(s, cells) {
    const q = quote(s, cells); if (q.why) return no(q.why);
    for (const [x, y, k] of q.cells) s.grid[at(x, y)] = k; G.spend(s, 'building', q.cost); s.rev++; return { ok: true, cost: q.cost, count: q.cells.length };
  }
  /** Lifts the landscaping from a rectangle. Plain rough is left out, so pasting never flattens what is there. */
  function copyArea(s, a, b) {
    const x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]), cells = box(a, b).map(([x, y]) => [x - x0, y - y0, G.inside(x, y) ? kind(s, x, y) : 'rough']).filter(([, , k]) => k !== 'rough' && k !== 'tee' && !KINDS[k].shop);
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
    G.spend(s, 'building', cost); s.rev++; return { ok: true, cost };
  }
  /** Plays a hole earlier or later in the round. */
  function reorder(s, id, by) { const i = s.holes.findIndex((h) => h.id === id), j = i + by; if (i < 0 || j < 0 || j >= s.holes.length) return no('It’s already at the end'); [s.holes[i], s.holes[j]] = [s.holes[j], s.holes[i]]; s.rev++; return { ok: true }; }
  function rename(s, id, text) { const h = s.holes.find((q) => q.id === id); h.name = String(text || '').replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, 22); return { ok: true }; }
  /** A name drawn from what is actually there. */
  function suggest(s, h) {
    const r = G.rate(s, h), have = (k, n) => (r.near[k] || 0) >= n, used = new Set(s.holes.map((q) => q.name)), list = [...r.combos.map((c) => (c.id === 'island' ? 'The Island' : c.name))];
    if (have('pond', 6)) list.push('Long Water', 'Drowned Meadow'); if (have('bunker', 5)) list.push('The Sandbox', 'Dry Bones'); if (have('pine', 4)) list.push('Pine Corridor', 'Needle’s Eye'); if (have('birch', 3)) list.push('Silver Birches'); if (have('ginkgo', 2)) list.push('Gold Leaf'); if (have('heather', 4)) list.push('Purple Mile'); if (have('flowers', 5)) list.push('The Garden'); if (have('rock', 3)) list.push('Stony Ground'); if (have('bell', 1)) list.push('The Bell');
    list.push(...(r.par === 3 ? ['Short and Sweet', 'The Postage Stamp', 'Blink'] : r.par === 5 ? ['The Long Walk', 'Marathon', 'Far Country'] : ['The Turn', 'Middle Ground', 'Sunday Best'])); const free = list.filter((n) => !used.has(n)); return free[Math.floor(Math.random() * Math.min(4, free.length))] || `Hole ${s.holes.indexOf(h) + 1}`;
  }
  const called = (s, h) => h.name || `Hole ${s.holes.indexOf(h) + 1}`;

  // ---- Where golfers go and how they feel there. Fades month by month.
  const heat = () => ({ walk: Array(N * N).fill(0), joy: Array(N * N).fill(0) });
  function trace(s, p, dt) { const x = Math.floor(p.x), y = Math.floor(p.y), g = s.guests[p.i]; if (G.inside(x, y)) { const i = at(x, y); s.heat.walk[i] += dt; if (p.felt !== undefined) s.heat.joy[i] += g.joy - p.felt; } p.felt = g.joy; }
  const fade = (s) => { for (const k of ['walk', 'joy']) s.heat[k] = s.heat[k].map((n) => Math.round(n * 60) / 100); for (const h of s.holes) { h.lately = h.rounds || 0; h.rounds = 0; } };
  Object.assign(G, { box, quote, lay, copyArea, turned, placed, moveCost, relocate, reorder, rename, suggest, called, heat, trace, fade });
})();
