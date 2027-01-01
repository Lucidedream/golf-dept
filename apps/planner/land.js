// The lie of the land: the line each hole is played along, straight or curved, and hills. No drawing here.
(() => {
  const G = globalThis.G, { N, YARDS, KINDS, at, inside, owned, kind, mid, span, offLine, pinned, building } = G, no = (why) => ({ ok: false, why });

  // ---- The line of a hole. A bend is one tile the curve passes through.
  const lines = new WeakMap(), few = (n) => Math.round(n);
  function line(h) {
    const key = `${h.tee}|${h.bend || ''}|${h.cup}`, was = lines.get(h); if (was && was.key === key) return was;
    const a = mid(h.tee), b = mid(h.cup), pts = [a];
    if (h.bend) { const c = mid(h.bend), q = [2 * c[0] - (a[0] + b[0]) / 2, 2 * c[1] - (a[1] + b[1]) / 2]; for (let i = 1; i < 16; i++) { const t = i / 16, u = 1 - t; pts.push([0, 1].map((k) => u * u * a[k] + 2 * u * t * q[k] + t * t * b[k])); } }
    pts.push(b); const sum = [0]; for (let i = 1; i < pts.length; i++) sum.push(sum[i - 1] + span(pts[i - 1], pts[i]));
    const made = { key, pts, sum, len: sum.at(-1) }; lines.set(h, made); return made;
  }
  /** How far a point is from the line, how far along it is from 0 to 1, and which side it is on. */
  function offHole(h, x, y) {
    const l = line(h); if (l.pts.length === 2) return offLine(x, y, l.pts[0], l.pts[1]);
    let best = null; for (let i = 1; i < l.pts.length; i++) { const o = offLine(x, y, l.pts[i - 1], l.pts[i]); if (!best || o.off < best.off) best = { off: o.off, side: o.side, t: (l.sum[i - 1] + o.t * (l.sum[i] - l.sum[i - 1])) / (l.len || 1) }; }
    return best;
  }
  function pointOn(h, t) { const l = line(h), d = Math.max(0, Math.min(1, t)) * l.len; let i = 1; while (i < l.pts.length - 1 && l.sum[i] < d) i++; const a = l.pts[i - 1], b = l.pts[i], f = (d - l.sum[i - 1]) / (l.sum[i] - l.sum[i - 1] || 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }
  /** Where to send the next shot: the flag, or as far round the corner as this golfer can hit. */
  function aimAt(h, from, most, plan = 'even') {
    const cup = mid(h.cup); if (!h.bend) return cup; const gap = span(from, cup); if (gap <= most || (plan === 'bold' && gap <= most * 1.7)) return cup;
    const o = offHole(h, ...from); for (let t = 1; t > o.t + 0.08; t -= 0.04) { const p = pointOn(h, t); if (span(from, p) > most) continue; if ([0.25, 0.5, 0.75].every((f) => offLine(...pointOn(h, o.t + (t - o.t) * f), from, p).off < 1.2)) return p; }
    return pointOn(h, o.t + 0.2);
  }
  /** A hole that has changed is a new hole: its scores start again. The old record is kept as history. */
  function afresh(s, h) {
    if (h.record && h.played > 20) h.past = { ...h.record, yards: G.rate(s, h).yards, par: G.rate(s, h).par };
    Object.assign(h, { best: 0, played: 0, strokes: 0, form: 0, warned: 0 }); delete h.record; delete h.lately;
  }
  /** What bending a hole through this tile would lay down and cost. to = null straightens it. */
  function planBend(s, h, to) {
    const next = { tee: h.tee, cup: h.cup, ...(to ? { bend: to } : {}) }, a = mid(h.tee), b = mid(h.cup), straight = span(a, b), yards = Math.round(line(next).len * YARDS), cells = [];
    if (to) {
      const c = mid(to), o = offLine(...c, a, b); if (!inside(...to) || !owned(s, ...to)) return no('Bend it over land you own');
      if (o.t < 0.25 || o.t > 0.75) return no('Put the bend nearer the middle of the hole'); if (o.off < 1) return no('Pull it further to one side'); if (o.off > straight * 0.42) return no('That bend is too sharp');
      if (yards <= 240) return no('Only par 4s and 5s can bend'); if (yards > 620) return no('Too long: 620 yards is the limit');
      if (line(next).pts.some(([x, y]) => !owned(s, Math.floor(x), Math.floor(y)))) return no('The hole would leave your land');
    } else if (!h.bend) return no('It’s already straight');
    const others = s.holes.filter((q) => q !== h); let cost = 200;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!owned(s, x, y) || pinned(s, x, y)) continue; const k = kind(s, x, y), now = offHole(next, x + 0.5, y + 0.5), was = offHole(h, x + 0.5, y + 0.5);
      if (now.off <= 1.25 && now.t * line(next).len >= 2.5 && !['fairway', 'green', 'pond', 'bunker'].includes(k) && !building(k)) { cells.push([x, y, 'fairway']); cost += KINDS.fairway.cost; }
      else if (k === 'fairway' && was.off <= 1.3 && now.off > 1.6 && !others.some((q) => offHole(q, x + 0.5, y + 0.5).off < 1.6)) { cells.push([x, y, 'rough']); cost += KINDS.rough.cost; }
    }
    return !s.sandbox && s.money < cost ? { ...no(`This needs ${cost} G`), cells, yards, cost } : { ok: true, cells, yards, cost, par: yards <= 420 ? 4 : 5 };
  }
  function bendHole(s, id, to) {
    const h = s.holes.find((q) => q.id === id), plan = planBend(s, h, to); if (!plan.ok) return plan;
    afresh(s, h); for (const [x, y, k] of plan.cells) s.grid[at(x, y)] = k; if (to) h.bend = [...to]; else delete h.bend; G.spend(s, 'building', plan.cost); s.rev++; return plan;
  }

  // ---- Hills. Each tile has a height from 0 to TOP, and neighbours never differ by more than one.
  const TOP = 5, high = (s, x, y) => (s.high && inside(x, y) ? s.high[at(x, y)] : 0), hilly = (s) => !!s.high && s.high.some((n) => n);
  /** The height of the ground at any point, smoothed between the middles of the tiles. Water lies flat. */
  function lift(s, x, y) {
    if (!s.high || x < 0 || y < 0 || x >= N || y >= N) return 0; const k = s.grid[at(Math.floor(x), Math.floor(y))]; if (k === 'pond' || k === 'bridge') return 0;
    const a = Math.floor(x - 0.5), b = Math.floor(y - 0.5), f = x - 0.5 - a, g = y - 0.5 - b; return (high(s, a, b) * (1 - f) + high(s, a + 1, b) * f) * (1 - g) + (high(s, a, b + 1) * (1 - f) + high(s, a + 1, b + 1) * f) * g;
  }
  const grade = (s, x, y) => (s.high ? [lift(s, x + 0.3, y) - lift(s, x - 0.3, y), lift(s, x, y + 0.3) - lift(s, x, y - 0.3)].map((n) => n / 0.6) : [0, 0]);
  const fixed = (s, x, y) => (!inside(x, y) || !owned(s, x, y) ? 'You need to own the land around it' : x === 0 || y === 0 || x === N - 1 || y === N - 1 ? 'The shore and the clubhouse lawn stay level' : ['pond', 'bridge'].includes(kind(s, x, y)) ? 'Water needs level ground' : building(kind(s, x, y)) ? 'Move the building first' : '');
  /** Ground too steep for water. */
  const steep = (s, x, y) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (high(s, x + a, y + b) > (a || b ? 1 : 0)) return true; return false; };
  /** Raises or lowers tiles by one step. The land around follows, so there is never a cliff. */
  function mould(s, cells, by) {
    let now = s.high ? [...s.high] : Array(N * N).fill(0), why = ''; const was = [...now];
    for (const [x, y] of cells) {
      if (!inside(x, y)) { why = why || fixed(s, x, y); continue; } const i = at(x, y), to = was[i] + by; if (by > 0 ? now[i] >= to : now[i] <= to) continue;
      if (to > TOP) { why = why || 'That’s as high as it goes'; continue; } if (to < 0) { why = why || 'It’s already at sea level'; continue; }
      const t = [...now], todo = [[x, y, to]]; let bad = '';
      while (todo.length && !bad) {
        const [a, b, n] = todo.pop(); if (by > 0 ? inside(a, b) && t[at(a, b)] >= n : !inside(a, b) || t[at(a, b)] <= n) continue; bad = fixed(s, a, b); if (bad) break; t[at(a, b)] = n;
        for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (u || v) todo.push([a + u, b + v, n - by]);
      }
      if (bad) why = why || bad; else now = t;
    }
    const cost = now.reduce((n, q, i) => n + Math.abs(q - was[i]), 0) * KINDS.raise.cost, changed = now.flatMap((q, i) => (q !== was[i] ? [[i % N, Math.floor(i / N), by > 0 ? 'raise' : 'lower']] : []));
    return !changed.length ? { ...no(why || 'Nothing here can change'), cells: [], cost: 0 } : !s.sandbox && s.money < cost ? { ...no(`This needs ${cost.toLocaleString('en-US')} G`), cells: changed, cost } : { ok: true, high: now, cells: changed, cost, why: '' };
  }
  function shape(s, cells, by) { const r = mould(s, cells, by); if (!r.ok) return r; s.high = r.high; G.spend(s, 'building', r.cost); s.rev++; return { ok: true, cost: r.cost, count: r.cells.length }; }
  /** Steps climbed from tee to flag, and how much that adds to the length. */
  const climb = (s, h) => Math.round(lift(s, ...mid(h.cup)) - lift(s, ...mid(h.tee))), STEP = 7;
  /** How rolling the ground is along a hole: the difference between its highest and lowest point. */
  const relief = (s, h) => { if (!s.high) return 0; let lo = 9, hi = 0; for (let i = 0; i <= 20; i++) { const n = lift(s, ...pointOn(h, i / 20)); lo = Math.min(lo, n); hi = Math.max(hi, n); } return few(hi - lo); };

  // ---- The shape of the ground. Courses are laid in tiles, but every edge is one smooth, slightly wandering line.
  // Drawing and golf both ask here, so a ball that looks to be on the green is on it.
  const LEVEL = { fairway: 1, green: 2, bunker: 3, pond: 4, bridge: 4 }, NAMES = ['rough', 'fairway', 'green', 'bunker', 'pond'], DRIFT = 0.34, SIZE = 40, wave = [1, 2].map((n) => Float32Array.from({ length: SIZE * SIZE }, (_, i) => { let h = (Math.imul(i + 1, 374761393) + Math.imul(n, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (((h ^ (h >>> 16)) >>> 0) / 4294967296) * 2 - 1; }));
  const drift = (w, x, y) => { x = x / 1.7 + 4; y = y / 1.7 + 4; const a = Math.floor(x), b = Math.floor(y); let f = x - a, g = y - b; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const i = b * SIZE + a; return (w[i] * (1 - f) + w[i + 1] * f) * (1 - g) + (w[i + SIZE] * (1 - f) + w[i + SIZE + 1] * f) * g; };
  /** Tiles with nothing different for two tiles around need no working out. */
  const plain = (s) => G.memo(s, 'plain', () => { const lev = Uint8Array.from(s.grid, (k) => LEVEL[k] || 0), calm = new Uint8Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = lev[y * N + x]; let same = 1; for (let b = -2; b <= 2 && same; b++) for (let a = -2; a <= 2; a++) { const p = x + a, q = y + b; if ((p < 0 || q < 0 || p >= N || q >= N ? 0 : lev[q * N + p]) !== k) { same = 0; break; } } calm[y * N + x] = same; }
    // The corner of a block counts for less than a whole tile, and the grass in an inside corner for a little, so blocks come out round
    const full = [1, 2, 3, 4].map((l) => { const v = new Float32Array(N * N), on = (x, y) => x >= 0 && y >= 0 && x < N && y < N && lev[y * N + x] >= l; if (!lev.some((n) => n >= l)) return v; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const me = on(x, y); let n = me ? 1 : 0; for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (on(x + a, y) && on(x, y + b) && on(x + a, y + b) && on(x + 2 * a, y) && on(x, y + 2 * b) && !on(x - a, y) && !on(x, y - b)) n = me ? 0.56 : 0.34; v[y * N + x] = n; } return v; }); return { lev, calm, full }; });
  const out = { level: 0, edge: 99, gx: 0, gy: 0 }, wx = [0, 0, 0], wy = [0, 0, 0], dx = [0, 0, 0], dy = [0, 0, 0], near = new Int32Array(9);
  const weigh = (w, d, f) => { w[0] = 0.25 * (1 - f) * (1 - f); w[1] = 0.375 - 0.5 * (f - 0.5) * (f - 0.5); w[2] = 0.25 * f * f; d[0] = -0.5 * (1 - f); d[1] = 0.5 - f; d[2] = 0.5 * f; if (f < 0.5) { w[0] += 0.25 - f / 2; w[1] += 0.25 + f / 2; d[0] -= 0.5; d[1] += 0.5; } else { w[1] += 0.75 - f / 2; w[2] += f / 2 - 0.25; d[1] -= 0.5; d[2] += 0.5; } };
  /** What the ground is at a point: its level, pixels to where that level ends, and the way in from there. */
  function soil(s, x, y) {
    out.level = 0; out.edge = 99; const X = Math.floor(x), Y = Math.floor(y), { lev, calm, full } = plain(s), far = s.still ? 0 : DRIFT; if (Y < -2 || X < -2 || X > N + 1 || Y > N + 1) return out; if (inside(X, Y) && calm[Y * N + X]) { out.level = lev[Y * N + X]; return out; }
    const u = x + drift(wave[0], x, y) * far, v = y + drift(wave[1], x, y) * far, a = Math.floor(u), b = Math.floor(v); weigh(wx, dx, u - a); weigh(wy, dy, v - b); let most = 0;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const p = Math.max(0, Math.min(N - 1, a + i - 1)), q = b + j - 1, n = q < 0 ? -1 : Math.min(N - 1, q) * N + p; near[j * 3 + i] = n; if (n >= 0 && lev[n] > most) most = lev[n]; }
    for (let l = most; l > 0; l--) { const v = full[l - 1]; let f = 0, gx = 0, gy = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const c = near[j * 3 + i]; if (c < 0 || !v[c]) continue; f += v[c] * wx[i] * wy[j]; gx += v[c] * dx[i] * wy[j]; gy += v[c] * wx[i] * dy[j]; } if (f >= 0.5) { const m = Math.hypot(gx, gy); out.level = l; out.gx = gx; out.gy = gy; out.edge = m > 0.05 ? ((f - 0.5) / m) * 24 : 99; return out; } }
    return out;
  }
  /** What a ball is lying on. Anything standing on a tile still fills it. */
  function lieAt(s, x, y) { const k = G.kindAt(s, x, y); return k === 'rough' || (LEVEL[k] && k !== 'bridge') ? NAMES[soil(s, x, y).level] : k; }

  // ---- Greens. Each is the tiles that fit an outline best, turned to face the way the hole comes in.
  const arc = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((t) => [Math.cos(t * 1.1) * 2 - 2, Math.sin(t * 1.1) * 2]);
  const GREENS = { round: ['Round', 12, (u, v) => Math.hypot(u - 0.42, v - 0.3)], kidney: ['Kidney', 14, (u, v) => Math.min(...arc.map(([a, b]) => Math.hypot(u - a, v - b)))], oval: ['Wide', 13, (u, v) => Math.hypot(u, v / 1.75)], pear: ['Pear', 13, (u, v) => Math.min(Math.hypot(u - 0.7, v), Math.hypot(u + 1.3, v) + 0.65)], long: ['Long', 13, (u, v) => Math.hypot(u / 1.75, v)], grand: ['Grand', 21, (u, v) => Math.hypot(u - 0.1, v)] }, TURNS = ['round', 'kidney', 'oval', 'pear', 'long'];
  function greenTiles(cup, from, shape) {
    const [, n, f] = GREENS[shape], c = mid(cup), l = span(from, c) || 1, ux = (c[0] - from[0]) / l, uy = (c[1] - from[1]) / l, q = [];
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) q.push([cup[0] + x, cup[1] + y, Math.abs(x) + Math.abs(y) < 2 ? -1 : f(x * ux + y * uy, y * ux - x * uy)]);
    return q.sort((a, b) => a[2] - b[2]).slice(0, n).map(([x, y]) => [x, y]);
  }
  /** The green a hole has now: every green tile joined to the flag that is not nearer another flag. */
  function greenOf(s, h) {
    const seen = new Set([`${h.cup}`]), list = [[...h.cup]], c = mid(h.cup); for (const [x, y] of list) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = [x + a, y + b], m = mid(p), d = span(m, c); if (seen.has(`${p}`) || !inside(...p) || kind(s, ...p) !== 'green' || d > 4.6 || s.holes.some((o) => o !== h && span(m, mid(o.cup)) < d)) continue; seen.add(`${p}`); list.push(p); }
    return list;
  }
  const way = (h) => pointOn(h, h.bend ? 0.8 : 0);
  /** Cuts a green to a new outline. Sand, water, trees and flowers around it are left where they are. */
  function planGreen(s, h, shape) {
    const now = greenOf(s, h), have = new Set(now.map(String)), want = greenTiles(h.cup, way(h), shape).filter(([x, y]) => have.has(`${x},${y}`) || (owned(s, x, y) && !pinned(s, x, y) && ['rough', 'fairway'].includes(kind(s, x, y)))), keep = new Set(want.map(String));
    const cells = [...want.filter((p) => !have.has(String(p))).map(([x, y]) => [x, y, 'green']), ...now.filter((p) => !keep.has(String(p)) && !pinned(s, ...p)).map(([x, y]) => [x, y, 'rough'])], cost = cells.reduce((n, [, , k]) => n + KINDS[k].cost, 0), plan = { cells, cost, count: want.length };
    if (!cells.length) return { ...no('Cut this way now'), ...plan }; if (want.length < 8) return { ...no('Too much in the way around the flag'), ...plan }; if (!s.sandbox && s.money < cost) return { ...no(`This needs ${cost} G`), ...plan }; return { ok: true, ...plan };
  }
  function cutGreen(s, id, shape) { const h = s.holes.find((q) => q.id === id); if (!h || !GREENS[shape]) return no('Choose a shape'); const p = planGreen(s, h, shape); if (!p.ok) return p; for (const [x, y, k] of p.cells) s.grid[at(x, y)] = k; G.spend(s, 'building', p.cost); s.rev++; return p; }
  /** Greens still laid as a plain square, and a different outline for each. */
  const squares = (s) => G.memo(s, 'squares', () => s.holes.map((h, i) => { const q = greenOf(s, h), xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); if (q.length < 9 || q.length !== (Math.max(...xs) - Math.min(...xs) + 1) * (Math.max(...ys) - Math.min(...ys) + 1)) return null; for (let n = 0; n < TURNS.length; n++) { const shape = TURNS[(i + n) % TURNS.length], p = planGreen(s, h, shape); if (p.cells.length && p.count >= 8) return { id: h.id, shape, cost: p.cost }; } return null; }).filter(Boolean));
  function cutAll(s) { const list = squares(s), cost = list.reduce((n, q) => n + q.cost, 0); if (!list.length) return no('No square greens left'); if (!s.sandbox && s.money < cost) return no(`This needs ${cost} G`); let done = 0; for (const q of list) if (cutGreen(s, q.id, q.shape).ok) done++; return { ok: true, count: done, cost }; }

  /** Which tiles of a dragged-out area belong to it: all of them, a rounded patch, or a patch with a wandering edge. */
  function patch(cells, form) {
    const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 + 1, h = Math.max(...ys) - y0 + 1; if (form === 'square' || !form || w < 3 || h < 3) return cells;
    return cells.filter(([x, y]) => { const u = (x + 0.5 - x0) / w * 2 - 1, v = (y + 0.5 - y0) / h * 2 - 1, a = Math.atan2(v, u); return Math.hypot(u, v) <= (form === 'round' ? 1.02 : 0.93 + 0.16 * Math.sin(a * 2 + x0 * 1.7 + y0) + 0.13 * Math.sin(a * 3 + y0 * 2.3)); });
  }
  Object.assign(G, { soil, lieAt, GREENS, TURNS, greenTiles, greenOf, planGreen, cutGreen, squares, cutAll, patch, line, offHole, pointOn, aimAt, afresh, planBend, bendHole, TOP, STEP, high, hilly, lift, grade, steep, mould, shape, climb, relief });
})();
