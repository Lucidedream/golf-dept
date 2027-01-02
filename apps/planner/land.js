// The lie of the land: the line each hole is played along, straight or curved, and hills. No drawing here.
(() => {
  const G = globalThis.G, { YARDS, KINDS, at, inside, owned, kind, mid, span, offLine, pinned, building } = G, no = (why) => ({ ok: false, why });

  let N = G.N; G.follow((n) => { N = n; });

  // ---- The line of a hole. A bend is one tile the curve passes through.
  const lines = new WeakMap(), few = (n) => Math.round(n);
  function line(h) {
    const key = `${h.tee}|${h.bend || ''}|${h.bend2 || ''}|${h.cup}`, was = lines.get(h); if (was && was.key === key) return was;
    const a = mid(h.tee), b = mid(h.cup), pts = [a];
    if (h.bend && h.bend2) { // two bends: a smooth curve through both
      const p = [a, mid(h.bend), mid(h.bend2), b]; for (let n = 0; n < 3; n++) { const [o, c, d, e] = [-1, 0, 1, 2].map((k) => p[Math.max(0, Math.min(3, n + k))]); for (let i = n ? 0 : 1; i < 10; i++) { const t = i / 10; pts.push([0, 1].map((k) => 0.5 * (2 * c[k] + (d[k] - o[k]) * t + (2 * o[k] - 5 * c[k] + 4 * d[k] - e[k]) * t * t + (3 * c[k] - o[k] - 3 * d[k] + e[k]) * t ** 3))); } }
    } else if (h.bend) { const c = mid(h.bend), q = [2 * c[0] - (a[0] + b[0]) / 2, 2 * c[1] - (a[1] + b[1]) / 2]; for (let i = 1; i < 16; i++) { const t = i / 16, u = 1 - t; pts.push([0, 1].map((k) => u * u * a[k] + 2 * u * t * q[k] + t * t * b[k])); } }
    pts.push(b); const sum = [0]; for (let i = 1; i < pts.length; i++) sum.push(sum[i - 1] + span(pts[i - 1], pts[i]));
    const made = { key, pts, sum, len: sum.at(-1) }; lines.set(h, made); return made;
  }
  /** How far a point is from the line, how far along it is from 0 to 1, and which side it is on. */
  const offHole = (h, x, y) => offPath(line(h), x, y);
  function offPath(l, x, y) {
    if (l.pts.length === 2) return offLine(x, y, l.pts[0], l.pts[1]);
    let best = null; for (let i = 1; i < l.pts.length; i++) { const o = offLine(x, y, l.pts[i - 1], l.pts[i]); if (!best || o.off < best.off) best = { off: o.off, side: o.side, t: (l.sum[i - 1] + o.t * (l.sum[i] - l.sum[i - 1])) / (l.len || 1) }; }
    return best;
  }
  function pointOn(h, t) { const l = line(h), d = Math.max(0, Math.min(1, t)) * l.len; let i = 1; while (i < l.pts.length - 1 && l.sum[i] < d) i++; const a = l.pts[i - 1], b = l.pts[i], f = (d - l.sum[i - 1]) / (l.sum[i] - l.sum[i - 1] || 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }
  /** Where to send the next shot: the flag, or as far round the corner as this golfer can hit. */
  function aimAt(h, from, most, plan = 'even') {
    if (h.island && plan !== 'bold' && span(from, mid(h.tee)) < 0.5) return mid(h.green.at);
    if (h.layup && plan !== 'bold' && span(from, mid(h.tee)) < 0.5 && span(from, mid(h.bend)) <= most) return mid(h.bend);
    const cup = mid(h.cup); if (!h.bend) return cup; const gap = span(from, cup); if (gap <= most || (plan === 'bold' && gap <= most * 1.7)) return cup;
    const o = offHole(h, ...from); for (let t = 1; t > o.t + 0.08; t -= 0.04) { const p = pointOn(h, t); if (span(from, p) > most) continue; if ([0.25, 0.5, 0.75].every((f) => offLine(...pointOn(h, o.t + (t - o.t) * f), from, p).off < 1.2)) return p; }
    return pointOn(h, o.t + 0.2);
  }
  /** A hole that has changed is a new hole: its scores start again. The old record is kept as history. */
  function afresh(s, h) {
    if (h.record && h.played > 20) h.past = { ...h.record, yards: G.rate(s, h).yards, par: G.rate(s, h).par };
    Object.assign(h, { best: 0, played: 0, strokes: 0, form: 0, warned: 0 }); h.began = s.clock || 0; h.seen = 0; delete h.record; delete h.lately; delete h.usual; delete h.lies;
  }
  const bendsOf = (h) => ({ ...(h.bend ? { bend: [...h.bend] } : {}), ...(h.bend2 ? { bend2: [...h.bend2] } : {}) });
  /** What bending a hole through this tile would lay down and cost. to = null straightens it. A par 5 can take a second bend. */
  function planBend(s, h, to, second = false) {
    const a = mid(h.tee), b = mid(h.cup), along = (q) => offLine(...mid(q), a, b).t, two = to && second && h.bend ? [h.bend, to].sort((p, q) => along(p) - along(q)) : null, next = { tee: h.tee, cup: h.cup, ...(two ? { bend: two[0], bend2: two[1] } : to ? { bend: to } : {}) }, straight = span(a, b), yards = Math.round(line(next).len * YARDS), cells = [];
    if (to) {
      const c = mid(to), o = offLine(...c, a, b); if (!inside(...to) || !owned(s, ...to)) return no('Bend it over land you own');
      if (two && Math.abs(along(two[0]) - along(two[1])) < 0.2) return no('Put the bends further apart'); if (two && yards <= 420) return no('Only par 5s have room for two bends'); if (o.t < (two ? 0.15 : 0.25) || o.t > (two ? 0.85 : 0.75)) return no('Put the bend nearer the middle of the hole'); if (o.off < 1) return no('Pull it further to one side'); if (o.off > straight * 0.42) return no('That bend is too sharp');
      if (yards <= 240) return no('Only par 4s and 5s can bend'); if (yards > 620) return no('Too long: 620 yards is the limit');
      if (line(next).pts.some(([x, y]) => !owned(s, Math.floor(x), Math.floor(y)))) return no('The hole would leave your land');
    } else if (!h.bend) return no('It’s already straight');
    const old = h.fair || outlines(0, h).fair, mown = planFairway({ ...s, sandbox: true }, h, old.k, old.flip, next), cost = 200 + mown.cost; cells.push(...mown.cells);
    return !s.sandbox && s.money < cost ? { ...no(`This needs ${cost} G`), cells, yards, cost } : { ok: true, cells, yards, cost, fair: mown.next, bends: bendsOf(next), par: yards <= 420 ? 4 : 5 };
  }
  function bendHole(s, id, to, second = false) {
    const h = s.holes.find((q) => q.id === id), plan = planBend(s, h, to, second); if (!plan.ok) return plan;
    afresh(s, h); for (const [x, y, k] of plan.cells) s.grid[at(x, y)] = k; delete h.bend; delete h.bend2; Object.assign(h, plan.bends); h.fair = plan.fair; G.spend(s, 'building', plan.cost); s.rev++; return plan;
  }

  // ---- Hills. Each tile has a height from 0 to TOP, and neighbours never differ by more than one.
  const TOP = 5, high = (s, x, y) => (s.high && inside(x, y) ? s.high[at(x, y)] : 0), hilly = (s) => !!s.high && s.high.some((n) => n);
  /** The height of the ground at any point, smoothed between the middles of the tiles. Water lies flat. */
  function lift(s, x, y) {
    if (s.away && s.high) { x = Math.max(0, Math.min(N - 0.01, x)); y = Math.max(0, Math.min(N - 0.01, y)); } // out there the land carries on past the edge
    if (!s.high || x < 0 || y < 0 || x >= N || y >= N) return 0; const k = s.grid[at(Math.floor(x), Math.floor(y))]; if (k === 'pond' || k === 'bridge') return s.away ? high(s, Math.floor(x), Math.floor(y)) : 0;
    const a = Math.floor(x - 0.5), b = Math.floor(y - 0.5), f = x - 0.5 - a, g = y - 0.5 - b; if (a >= 0 && b >= 0 && a < N - 1 && b < N - 1) { const z = s.high, i = b * N + a; return (z[i] * (1 - f) + z[i + 1] * f) * (1 - g) + (z[i + N] * (1 - f) + z[i + N + 1] * f) * g; } return (high(s, a, b) * (1 - f) + high(s, a + 1, b) * f) * (1 - g) + (high(s, a, b + 1) * (1 - f) + high(s, a + 1, b + 1) * f) * g;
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
  const relief = (s, h) => { if (!s.high) return 0; let lo = 9, hi = -9; for (let i = 0; i <= 20; i++) { const n = lift(s, ...pointOn(h, i / 20)); lo = Math.min(lo, n); hi = Math.max(hi, n); } return few(hi - lo); };

  // ---- Classic outlines. Each green and fairway keeps its own, and is drawn from it to the pixel.
  // The tiles underneath are only the nearest fit: they carry prices, wear and the design rules.
  // Green points are [beyond the flag, to its right] in tiles, for a hole played up the page.
  const GREENS = {
    kidney: { name: 'Kidney', does: 'Bends round a bunker at the front', pts: [[-2.05, -1.65], [-1.2, -2.6], [0.4, -2.6], [1.5, -1.5], [1.8, 0], [1.5, 1.4], [0.4, 2.35], [-0.9, 2.3], [-1.6, 1.45], [-0.95, 0.7], [-0.62, 0], [-1.05, -0.7]] },
    redan: { name: 'Redan', does: 'Set at an angle behind its bunker. Asks for a draw, or a fade if flipped', pts: [[-2.15, 1.15], [-1.75, 2.2], [-0.5, 2.15], [0.85, 1.05], [2.05, -0.3], [2.5, -1.7], [1.75, -2.45], [0.5, -1.95], [-0.55, -0.95], [-1.5, 0.1]] },
    bowl: { name: 'Punchbowl', even: true, does: 'Round, and kind to every shot', pts: [[-1.95, 0.1], [-1.35, 1.5], [0.1, 2.05], [1.5, 1.45], [2.05, 0], [1.35, -1.45], [0, -2], [-1.4, -1.35]] },
    pear: { name: 'Pear', even: true, does: 'Narrow at the front, with room at the back', pts: [[-2.8, 0], [-2.35, 0.75], [-1.3, 0.95], [-0.2, 1.45], [1, 1.95], [2.05, 1.3], [2.4, 0], [2.05, -1.3], [1, -1.95], [-0.2, -1.45], [-1.3, -0.95], [-2.35, -0.75]] },
    biarritz: { name: 'Biarritz', even: true, does: 'Long and deep, with a waist across the middle', pts: [[-3, 0], [-2.8, 1], [-1.7, 1.45], [0, 1.15], [1.7, 1.45], [2.8, 1], [3, 0], [2.8, -1], [1.7, -1.45], [0, -1.15], [-1.7, -1.45], [-2.8, -1]] },
    plateau: { name: 'Double plateau', does: 'An L with a shelf at each end', pts: [[-2.5, -1.1], [-2.3, -2], [-1, -2.15], [0.6, -2.1], [1.6, -1.5], [1.85, 0], [1.75, 1.7], [1.1, 2.55], [-0.1, 2.5], [-0.7, 1.6], [-0.85, 0.75], [-1.6, 0.15], [-2.35, -0.2]] },
    stamp: { name: 'Postage stamp', even: true, does: 'Tiny. A proper test', pts: [[-2.1, 0], [-1.55, 0.95], [-0.1, 1.3], [1.4, 1.05], [2.05, 0], [1.4, -1], [-0.1, -1.25], [-1.55, -0.95]] },
  };
  const bump = (d, at, wide) => Math.exp(-(((d - at) / wide) ** 2)), ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  // Fairways: d is tiles from the tee, l where tee shots come down, n the length. Gives the half width, the drift to the right, and any island of rough.
  const FAIRWAYS = {
    classic: { name: 'Classic', does: 'Widest where drives land, narrowing to the green', cut: (d, l) => [1.08 + 0.72 * bump(d, l, 2.3), 0.16 * Math.sin(d * 0.9)] },
    snake: { name: 'Serpentine', does: 'Winds from side to side', cut: (d, l, n) => [1.22, 0.85 * Math.sin(((d - 2) / Math.max(5, n / 2)) * Math.PI * 2) * ease((n - d) / 2.5)] },
    hourglass: { name: 'Hourglass', even: true, does: 'Pinches in where a long drive would land', cut: (d, l) => [1.7 - 0.85 * bump(d, l + 0.3, 1.25), 0] },
    cape: { name: 'Cape', does: 'Bulges out to one side. Bite off as much as you dare', cut: (d, l) => [1.1 + 0.6 * bump(d, l, 2), 0.85 * bump(d, l, 2)] },
    split: { name: 'Split', does: 'Two ways round an island of rough', cut: (d, l) => [1.3 + 1.05 * bump(d, l, 2.5), 0, 0.72 * (1 - ((d - l) / 1.9) ** 2)] },
    ribbon: { name: 'Ribbon', does: 'Narrow and plain, as on old links', cut: (d) => [0.95, 0.22 * Math.sin(d * 0.8)] },
  };
  const WIDE = [0.76, 1, 1.28];
  const TURNS = ['bowl', 'kidney', 'redan', 'pear', 'biarritz', 'plateau', 'kidney'], WAYS = ['hourglass', 'classic', 'snake', 'cape', 'classic', 'split'];
  /** The outline a new hole gets: no two in a row alike. */
  function outlines(n, h) {
    const a = mid(h.tee), l = line(h), from = pointOn(h, h.bend ? 0.8 : 0), c = mid(h.cup), yards = l.len * YARDS;
    return { green: { k: TURNS[n % TURNS.length], at: [...h.cup], turn: Math.round(Math.atan2(c[1] - from[1], c[0] - from[0]) * 1000) / 1000, flip: Math.floor(n / 2) % 2 }, fair: yards > 240 && a ? { k: WAYS[n % WAYS.length], tee: [...h.tee], cup: [...h.cup], ...bendsOf(h), flip: Math.floor(n / 3) % 2 } : undefined };
  }

  const Q = 10, FAR = -3, ring = new Map(); // ten samples a tile
  /** A closed smooth curve through the points of a green, in tiles on the map. */
  function greenEdge(g) {
    const p = GREENS[g.k].pts, c = mid(g.at), cos = Math.cos(g.turn), sin = Math.sin(g.turn), side = g.flip ? -1 : 1, pts = [], n = p.length;
    for (let i = 0; i < n; i++) { const [a, b, d, e] = [-1, 0, 1, 2].map((k) => p[(i + k + n) % n]); for (let j = 0; j < 6; j++) { const t = j / 6, [u, v] = [0, 1].map((k) => 0.5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t ** 3)); pts.push([c[0] + cos * u - sin * v * side, c[1] + sin * u + cos * v * side]); } }
    return pts;
  }
  function inGreen(pts) {
    return (x, y) => { let best = 99, odd = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [c, d] = pts[j], u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))), p = a + u * t - x, q = b + v * t - y, m = p * p + q * q; if (m < best) best = m; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) odd = !odd; } return odd ? Math.sqrt(best) : -Math.sqrt(best); };
  }
  function inFairway(f) {
    const path = line(f), n = path.len, { cut } = FAIRWAYS[f.k], l = Math.min(6.4, n - 3.2), start = 2.3, end = n - 0.6, side = f.flip ? -1 : 1, round = (q) => Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - q) ** 2));
    return (x, y) => { const o = offPath(path, x, y), d = o.t * n, q = -o.side * o.off * side; if (o.off > 3.6) return FAR; let [w, c, island] = cut(d, l, n); if (n > 15) { const z = cut(d, 12.4, n); if (Math.abs(d - 12.4) < Math.abs(d - l)) [w, c, island] = z; } w *= round((d - start) / 1.3) * WIDE[(f.wide || 0) + 1]; const edge = Math.min(w - Math.abs(q - c), d - start, end - d); return island > 0 ? Math.min(edge, Math.abs(q - c) - island) : edge; };
  }
  /** The signed distance to an outline, sampled over the part of the map it covers. Above zero is inside. */
  function patchOf(o, green) {
    const key = N + JSON.stringify(o), was = ring.get(key); if (was) return was;
    const pts = green ? greenEdge(o) : line(o).pts, pad = green ? 0.8 : 3, xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.max(0, Math.floor(Math.min(...xs) - pad)), y0 = Math.max(0, Math.floor(Math.min(...ys) - pad)), x1 = Math.min(N, Math.ceil(Math.max(...xs) + pad)), y1 = Math.min(N, Math.ceil(Math.max(...ys) + pad)), w = (x1 - x0) * Q, h = (y1 - y0) * Q, v = new Float32Array(w * h), f = green ? inGreen(pts) : inFairway(o), tiles = [];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const idle = !green && offHole(o, x + 0.5, y + 0.5).off > 4.4, c = (x - x0) * Q, r = (y - y0) * Q; for (let j = r; j < r + Q; j++) for (let i = c; i < c + Q; i++) v[j * w + i] = idle ? FAR : f(x0 + (i + 0.5) / Q, y0 + (j + 0.5) / Q); } // idle: a tile too far from the line to hold any of it
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (f(x + 0.5, y + 0.5) > 0) tiles.push([x, y]);
    const made = { x0, y0, x1, y1, w, h, v, tiles, key }; if (ring.size > 400) ring.clear(); ring.set(key, made); return made;
  }
  const cover = (o, green) => (o ? patchOf(o, green).tiles : []), looks = (s) => s.holes.flatMap((h) => [h.green && patchOf(h.green, true), h.fair && patchOf(h.fair, false)].filter(Boolean));

  // ---- What the ground is at any point. Drawing and golf both ask here, so a ball that looks to be on the green is on it.
  // Anything laid by hand, tile by tile, gets one smooth, slightly wandering edge instead.
  const LEVEL = { fairway: 1, green: 2, bunker: 3, pond: 4, bridge: 4 }, NAMES = ['rough', 'fairway', 'green', 'bunker', 'pond'], DRIFT = 0.34, COLLAR = 0.22, SIZE = 40, wave = [1, 2].map((n) => Float32Array.from({ length: SIZE * SIZE }, (_, i) => { let h = (Math.imul(i + 1, 374761393) + Math.imul(n, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (((h ^ (h >>> 16)) >>> 0) / 4294967296) * 2 - 1; }));
  const drift = (w, x, y) => { x = Math.min(SIZE - 1, x / 1.7 + 4); y = Math.min(SIZE - 1, y / 1.7 + 4); const a = Math.min(SIZE - 2, Math.floor(x)), b = Math.min(SIZE - 2, Math.floor(y)); let f = x - a, g = y - b; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const i = b * SIZE + a; return (w[i] * (1 - f) + w[i + 1] * f) * (1 - g) + (w[i + SIZE] * (1 - f) + w[i + SIZE + 1] * f) * g; };
  /** Everything about a course's ground that only changes when something is built. */
  const plain = (s) => G.memo(s, 'plain', () => {
    const lev = Uint8Array.from(s.grid, (k) => LEVEL[k] || 0), calm = new Uint8Array(N * N), W = N * Q, art = [null, null], covered = [null, null], gone = [null, null];
    for (const g of [0, 1]) { // the outlines of fairways, then of greens, laid over each other
      const all = s.holes.map((h) => (g ? h.green && patchOf(h.green, true) : h.fair && patchOf(h.fair, false))).filter(Boolean); if (!all.length) continue; const v = (art[g] = new Float32Array(W * W).fill(FAR)), c = (covered[g] = new Uint8Array(N * N)), r = (gone[g] = new Float32Array(N * N));
      for (const p of all) { for (let j = 0; j < p.h; j++) { let a = (p.y0 * Q + j) * W + p.x0 * Q, b = j * p.w; for (let i = 0; i < p.w; i++, a++, b++) if (p.v[b] > v[a]) v[a] = p.v[b]; } for (const [x, y] of p.tiles) { const i = at(x, y); c[i] = 1; if (lev[i] <= g) { r[i] = 1; gone[g].any = true; } } }
    }
    const span3 = (v, x, y, low) => { let n = low ? 9 : -9; for (let j = y * Q; j < (y + 1) * Q; j += 3) for (let i = x * Q; i < (x + 1) * Q; i += 3) n = low ? Math.min(n, v[j * W + i]) : Math.max(n, v[j * W + i]); return n; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = lev[y * N + x]; let same = 1; for (let b = -2; b <= 2 && same; b++) for (let a = -2; a <= 2; a++) { const p = x + a, q = y + b; if ((p < 0 || q < 0 || p >= N || q >= N ? 0 : lev[q * N + p]) !== k) { same = 0; break; } }
      if (same && k < 3) { const [f, g] = art; if (k === 0) same = (!f || span3(f, x, y) < -0.3) && (!g || span3(g, x, y) < -0.6); else if (k === 1) same = (!covered[0]?.[y * N + x] || span3(f, x, y, true) > 0.3) && (!g || span3(g, x, y) < -0.3); else same = !covered[1]?.[y * N + x] || span3(g, x, y, true) > 0.3; }
      calm[y * N + x] = same ? 1 : 0;
    }
    // The corner of a block counts for less than a whole tile, and the grass in an inside corner for a little, so blocks come out round
    const full = [1, 2, 3, 4].map((l) => {
      const v = new Float32Array(N * N), c = covered[l - 1]; if (!lev.some((n) => n >= l)) return v;
      let has = (i) => lev[i] >= l; if (c) { const extra = new Uint8Array(N * N), mine = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) extra[i] = lev[i] === l && !c[i] ? 1 : 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (!extra[i]) continue; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (inside(x + a, y + b) && lev[i + b * N + a] >= l) mine[i + b * N + a] = 1; } has = (i) => !!mine[i]; }
      const on = (x, y) => x >= 0 && y >= 0 && x < N && y < N && has(y * N + x);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const me = on(x, y); let n = me ? 1 : 0; for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (on(x + a, y) && on(x, y + b) && on(x + a, y + b) && on(x + 2 * a, y) && on(x, y + 2 * b) && !on(x - a, y) && !on(x, y - b)) n = me ? 0.56 : 0.34; v[y * N + x] = n; } return v;
    });
    return { lev, calm, full, art, gone };
  });
  const out = { level: 0, edge: 99, gx: 0, gy: 0, safe: 9 }, wx = [0, 0, 0], wy = [0, 0, 0], dx = [0, 0, 0], dy = [0, 0, 0], near = new Int32Array(9), F = [0, 0, 0], A = [0, 0, 0];
  const weigh = (w, d, f) => { w[0] = 0.25 * (1 - f) * (1 - f); w[1] = 0.375 - 0.5 * (f - 0.5) * (f - 0.5); w[2] = 0.25 * f * f; d[0] = -0.5 * (1 - f); d[1] = 0.5 - f; d[2] = 0.5 * f; if (f < 0.5) { w[0] += 0.25 - f / 2; w[1] += 0.25 + f / 2; d[0] -= 0.5; d[1] += 0.5; } else { w[1] += 0.75 - f / 2; w[2] += f / 2 - 0.25; d[1] -= 0.5; d[2] += 0.5; } };
  const blend = (v) => { F[0] = F[1] = F[2] = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const c = near[j * 3 + i]; if (c < 0 || !v[c]) continue; F[0] += v[c] * wx[i] * wy[j]; F[1] += v[c] * dx[i] * wy[j]; F[2] += v[c] * wx[i] * dy[j]; } };
  /** How far inside the drawn outline of a level a point is, less whatever has been taken out of it by hand. */
  function drawn(art, gone, x, y) {
    const W = N * Q, p = Math.max(0, Math.min(W - 1.001, x * Q - 0.5)), q = Math.max(0, Math.min(W - 1.001, y * Q - 0.5)), a = Math.floor(p), b = Math.floor(q), f = p - a, g = q - b, i = b * W + a, [n, o, r, t] = [art[i], art[i + 1], art[i + W], art[i + W + 1]];
    A[0] = (n * (1 - f) + o * f) * (1 - g) + (r * (1 - f) + t * f) * g; A[1] = (o - n) * (1 - g) + (t - r) * g; A[2] = (r - n) * (1 - f) + (t - o) * f; if (gone.any && A[0] > -1) { blend(gone); const m = 0.5 - F[0]; if (m < A[0]) { A[0] = m; A[1] = -F[1]; A[2] = -F[2]; } }
  }
  const say = (l, edge, gx, gy) => { out.level = l; out.edge = edge; out.gx = gx; out.gy = gy; return out; };
  /** What the ground is at a point: its level, pixels to where that level ends, and the way in from there. */
  function soil(s, x, y) {
    out.level = 0; out.edge = 99; out.safe = 9; const X = Math.floor(x), Y = Math.floor(y), { lev, calm, full, art, gone } = plain(s), far = s.still ? 0 : DRIFT; if (Y < -2 || X < -2 || X > N + 1 || Y > N + 1) return out; if (inside(X, Y) && calm[Y * N + X]) { out.level = lev[Y * N + X]; return out; }
    const u = x + drift(wave[0], x, y) * far, v = y + drift(wave[1], x, y) * far, a = Math.floor(u), b = Math.floor(v); weigh(wx, dx, u - a); weigh(wy, dy, v - b); let most = art[1] || art[0] ? 2 : 0;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const p = Math.max(0, Math.min(N - 1, a + i - 1)), q = b + j - 1, n = q < 0 ? -1 : Math.min(N - 1, q) * N + p; near[j * 3 + i] = n; if (n >= 0 && lev[n] > most) most = lev[n]; }
    let collar = -9, cx = 0, cy = 0, top = -9; // top: how close the nearest level above this one comes
    for (let l = most; l > 0; l--) {
      blend(full[l - 1]); const m = Math.hypot(F[1], F[2]); let best = F[0] - 0.5, gx = F[1], gy = F[2], edge = m > 0.05 ? (best / m) * 24 : 99;
      if (l < 3 && art[l - 1]) { drawn(art[l - 1], gone[l - 1], x, y); if (A[0] > best) { best = A[0]; gx = A[1]; gy = A[2]; edge = best * 24; } if (l === 2) { collar = A[0] + COLLAR; cx = A[1]; cy = A[2]; } }
      if (l === 1 && collar > best) { best = collar; gx = cx; gy = cy; edge = best * 24; }
      if (best >= 0) { out.safe = Math.min(best, -top); return say(l, edge, gx, gy); } if (best > top) top = best;
    }
    out.safe = -top; return out;
  }
  /** What a ball is lying on. Anything standing on a tile still fills it. */
  function lieAt(s, x, y) { const k = G.kindAt(s, x, y); return k === 'rough' || (LEVEL[k] && k !== 'bridge') ? NAMES[soil(s, x, y).level] : k; }

  /** The green a hole has now: every green tile joined to the flag that is not nearer another flag. */
  function greenOf(s, h) {
    const seen = new Set([`${h.cup}`]), list = [[...h.cup]], c = mid(h.cup); for (const [x, y] of list) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = [x + a, y + b], m = mid(p), d = span(m, c); if (seen.has(`${p}`) || !inside(...p) || kind(s, ...p) !== 'green' || d > 4.6 || s.holes.some((o) => o !== h && span(m, mid(o.cup)) < d)) continue; seen.add(`${p}`); list.push(p); }
    return list;
  }
  const set = (list) => new Set(list.map(String)), par3 = (h) => line(h).len * YARDS <= 240;
  /** Cuts a green to another outline. Sand, water, trees and flowers around it are left where they are. */
  function planGreen(s, h, k, flip = 0) {
    const next = { ...outlines(0, h).green, k, flip: flip ? 1 : 0 }, now = greenOf(s, h), have = set(now), fair = set(cover(h.fair)), want = cover(next, true).filter(([x, y]) => have.has(`${x},${y}`) || (owned(s, x, y) && !pinned(s, x, y) && ['rough', 'fairway'].includes(kind(s, x, y)))), keep = set(want);
    const cells = [...want.filter((p) => !have.has(String(p))).map(([x, y]) => [x, y, 'green']), ...now.filter((p) => !keep.has(String(p)) && !pinned(s, ...p)).map(([x, y]) => [x, y, fair.has(`${x},${y}`) ? 'fairway' : 'rough'])], cost = cells.reduce((n, [, , q]) => n + KINDS[q].cost, 0), plan = { cells, cost, count: want.length, next };
    if (h.green && patchOf(h.green, true).key === patchOf(next, true).key && !cells.length) return { ...no('Cut this way now'), ...plan, now: true }; if (want.length < 7) return { ...no('Too much in the way around the flag'), ...plan }; if (!s.sandbox && s.money < cost) return { ...no(`This needs ${cost} G`), ...plan }; return { ok: true, ...plan };
  }
  /** Mows a fairway to another outline, and lets the old one grow over. */
  function planFairway(s, h, k, flip = 0, line = h, wide = h.fair?.wide || 0) {
    const next = { k, tee: [...line.tee], cup: [...line.cup], ...bendsOf(line), flip: flip ? 1 : 0, ...(wide ? { wide: Math.sign(wide) } : {}) }, want = cover(next), keep = set(want), others = set(s.holes.filter((q) => q !== h).flatMap((q) => cover(q.fair))), cells = []; if (par3(line)) return { ...no('Par 3s have no fairway'), cells, cost: 0 };
    for (const [x, y] of want) { const q = kind(s, x, y); if (owned(s, x, y) && !pinned(s, x, y) && !building(q) && (k === h.fair?.k ? q === 'rough' : q === 'rough' || KINDS[q].tall || q === 'heather')) cells.push([x, y, 'fairway']); }
    const old = set(cover(h.fair)); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { if (kind(s, x, y) !== 'fairway' || keep.has(`${x},${y}`) || others.has(`${x},${y}`)) continue; if (old.has(`${x},${y}`) || (!h.fair && offHole(h, x + 0.5, y + 0.5).off <= 1.3 && !s.holes.some((q) => q !== h && !q.fair && offHole(q, x + 0.5, y + 0.5).off < 1.3))) cells.push([x, y, 'rough']); }
    const cost = cells.reduce((n, [, , q]) => n + KINDS[q].cost, 0), plan = { cells, cost, next }; if (h.fair && patchOf(h.fair).key === patchOf(next).key && !cells.length) return { ...no('Mown this way now'), ...plan, now: true }; if (!s.sandbox && s.money < cost) return { ...no(`This needs ${cost} G`), ...plan }; return { ok: true, ...plan };
  }
  function cut(s, id, part, k, flip, wide) {
    const h = s.holes.find((q) => q.id === id); if (!h || !(part === 'green' ? GREENS : FAIRWAYS)[k]) return no('Choose a shape'); const p = part === 'green' ? planGreen(s, h, k, flip) : planFairway(s, h, k, flip, h, wide); if (!p.ok) return p;
    for (const [x, y, q] of p.cells) s.grid[at(x, y)] = q; h[part === 'green' ? 'green' : 'fair'] = p.next; G.spend(s, 'building', p.cost); s.rev++; return p;
  }
  // One cut can change the price or feasibility of the next. Quote the finished layout without touching the club.
  const shapePlan = (s) => G.memo(s, 'unshaped', () => {
    if (s.holes.every((h) => h.green && (h.fair || par3(h)))) return { list: [] };
    const draft = G.trial(s), changes = new Map();
    for (let pass = 0; pass < 3; pass++) {
      const rev = draft.rev;
      draft.holes.forEach((h, i) => {
        if (h.green && (h.fair || par3(h))) return;
        const o = outlines(i, h);
        for (const part of ['green', 'fair']) {
          if (h[part] || !o[part]) continue;
          const p = cut(draft, h.id, part, o[part].k, o[part].flip);
          if (!p.ok) continue;
          const change = changes.get(h.id) || { id: h.id, cost: 0 };
          change[part] = p.next; change.cost += p.cost; changes.set(h.id, change);
        }
      });
      if (draft.rev === rev) break;
    }
    return { list: [...changes.values()], grid: draft.grid };
  });
  const unshaped = (s) => shapePlan(s).list;
  function shapeAll(s) {
    const { list, grid } = shapePlan(s), cost = list.reduce((n, q) => n + q.cost, 0);
    if (!list.length) return no('Every hole has its shape');
    if (!s.sandbox && s.money < cost) return no(`This needs ${cost} G`);
    for (const q of list) {
      const h = s.holes.find((h) => h.id === q.id);
      if (q.green) h.green = q.green;
      if (q.fair) h.fair = q.fair;
    }
    s.grid = grid; G.spend(s, 'building', cost); s.rev++;
    return { ok: true, count: list.length, cost: s.sandbox ? 0 : cost };
  }
  /** Drops any outline in a save that makes no sense. */
  function soundShapes(s) { const spot = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isInteger) && inside(...p); for (const h of s.holes) { if (h.bend2 && !(h.bend && spot(h.bend2))) delete h.bend2; const { green: g, fair: f } = h; if (g && !(Object.hasOwn(GREENS, g.k) && spot(g.at) && Number.isFinite(g.turn))) delete h.green; if (f && !(Object.hasOwn(FAIRWAYS, f.k) && spot(f.tee) && spot(f.cup) && (!f.bend || spot(f.bend)) && (!f.bend2 || (f.bend && spot(f.bend2))) && [undefined, -1, 1].includes(f.wide))) delete h.fair; } return true; }

  /** Which tiles of a dragged-out area belong to it: all of them, a rounded patch, or a patch with a wandering edge. */
  function patch(cells, form) {
    const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 + 1, h = Math.max(...ys) - y0 + 1; if (form === 'square' || !form || w < 3 || h < 3) return cells;
    return cells.filter(([x, y]) => { const u = (x + 0.5 - x0) / w * 2 - 1, v = (y + 0.5 - y0) / h * 2 - 1, a = Math.atan2(v, u); return Math.hypot(u, v) <= (form === 'round' ? 1.02 : 0.93 + 0.16 * Math.sin(a * 2 + x0 * 1.7 + y0) + 0.13 * Math.sin(a * 3 + y0 * 2.3)); });
  }
  Object.assign(G, { high, soil, lieAt, GREENS, FAIRWAYS, outlines, greenEdge, cover, looks, greenOf, planGreen, planFairway, cut, unshaped, shapeAll, soundShapes, patch, line, offHole, pointOn, aimAt, afresh, planBend, bendHole, TOP, STEP, high, hilly, lift, grade, steep, mould, shape, climb, relief });
})();
