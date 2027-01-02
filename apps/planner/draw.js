// The scene. Everything is painted small, then enlarged by a whole number so each pixel stays a crisp square.
(() => {
  const G = globalThis.G, { PLOT, DEEP, KINDS, TW, TH, TZ, INK, ink, noise, kind, mid } = G;
  // The camera can look from any of four sides. "View" tiles are the same land turned to face you: 0, 0 is always the far corner.
  let R = 0, N = G.N, M = N - DEEP;
  const V = (x, y) => (R === 0 ? [x, y] : R === 1 ? [M - y, x] : R === 2 ? [N - x, M - y] : [y, N - x]), U = (a, b) => (R === 0 ? [a, b] : R === 1 ? [b, M - a] : R === 2 ? [N - a, M - b] : [N - b, a]);
  const VT = (x, y) => V(x + 0.5, y + 0.5).map(Math.floor), UT = (a, b) => U(a + 0.5, b + 0.5).map(Math.floor), deep = (x, y) => { const [a, b] = V(x, y); return a + b; };
  const isoV = (a, b, z = 0) => [(a - b) * TW, (a + b) * TH - z * TZ], iso = (x, y, z = 0) => isoV(...V(x, y), z), unIso = (u, v) => U((u / TW + v / TH) / 2, (v / TH - u / TW) / 2);
  /** Which way something moving by dx, dy goes on screen. */
  const heading = (dx, dy) => { const a = V(dx, dy), o = V(0, 0); return isoV(a[0] - o[0], a[1] - o[1]); };
  const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'], season = (s) => SEASONS[Math.floor((s.month % 12) / 3)];
  const LAND = {
    Spring: ['#63bd45', '#57b03d', '#479c36', '#8ad65a'], Summer: ['#52ad3c', '#479f36', '#38892f', '#77c94b'], Autumn: ['#a5a843', '#95993b', '#7d8232', '#c9c55c'], Winter: ['#dfeef0', '#cfe3e8', '#b3cfd8', '#ffffff'],
  };
  // The same seasons in other places
  const LANDS = {
    highland: { Spring: ['#74a95a', '#669a50', '#4f8044', '#9ccb74'], Summer: ['#639c55', '#568d4b', '#43743d', '#88b866'], Autumn: ['#a88f52', '#987f46', '#7b6538', '#c4aa64'] },
    dunes: { Spring: ['#c4bd72', '#b6b065', '#989152', '#ddd68f'], Summer: ['#d2be7a', '#c4b06b', '#a59253', '#e8d697'], Autumn: ['#c6a869', '#b79a5b', '#987c46', '#dec284'], Winter: ['#b9b27c', '#aaa46e', '#8d8657', '#d0ca98'] },
    azalea: { Spring: ['#4fb046', '#45a23e', '#33843a', '#74cc58'], Summer: ['#4aa542', '#40983a', '#307a35', '#6cc052'], Autumn: ['#5fa045', '#55933d', '#437836', '#82b95a'], Winter: ['#58a04c', '#4e9344', '#3d793a', '#7ab766'] },
    links: { Summer: ['#c4b367', '#b5a25c', '#aa944e', '#dfcb75'] },
    pines: { Summer: ['#b9a461', '#aa9659', '#94854e', '#dfc679'] },
    heron: { Summer: ['#549447', '#488e46', '#346f44', '#79c147'] },
    pacific: { Summer: ['#94aa59', '#8ca353', '#738d47', '#a7d873'] },
  }, SEA = { highland: '#2c6d9c', dunes: '#25a5c4', azalea: '#1d5233', pacific: '#197fa3' }, landOf = (s) => LANDS[s.site]?.[s.away && s.site !== 'azalea' ? 'Summer' : season(s)] || LAND[season(s)], dress = (s) => (s.site === 'dunes' && season(s) === 'Winter' ? 'Autumn' : season(s)), turfOf = (s) => TURF[s.site === 'dunes' && season(s) === 'Winter' ? 'Spring' : season(s)];
  const TURF = { Spring: ['#9be04f', '#8ad445', '#6fbe3a'], Summer: ['#8fd848', '#7dca3e', '#63b134'], Autumn: ['#c3d052', '#b3c247', '#96a53b'], Winter: ['#a6d99a', '#95cb8c', '#7bb277'] };

  // ---- Ground: painted once, then only where tiles change.
  const PAD = 40, OY = PAD + DEEP * TH; let GW = (N * 2 + DEEP) * TW + PAD * 2, GH = (N * 2 + DEEP) * TH + PAD * 2, LEFT = N, OX = N * TW + PAD; // LEFT: tiles from the near corner to the left one
  function face4(r) { R = ((r % 4) + 4) % 4; LEFT = R & 1 ? N + DEEP : N; OX = LEFT * TW + PAD; }
  const base = document.createElement('canvas'); base.width = GW; base.height = GH; const bc = base.getContext('2d', { willReadFrequently: true });
  const raised = document.createElement('canvas'); raised.width = GW; raised.height = GH; const rc = raised.getContext('2d'), RISE = 10; let hills = false; // RISE: pixels for each step of height
  const up = (s, x, y) => (hills ? G.lift(s, x, y) * RISE : 0);
  let drawn = null, drawnKey = '';
  const HOLE = new Set(['fairway', 'green', 'tee']);
  const land = (x, y) => x >= 0 && x < N && y >= -DEEP && y < N;
  /** What is underfoot, counting the clubhouse strip: its floor, the forecourt and the drive to the road. */
  function under(s, x, y) { if (y >= 0) return kind(s, x, y); if (G.inHall(s, x, y)) return 'hall'; const w = G.hallSize(s)[0], lot = x > 19 && y > -9 && y < -4 && G.lotAt(s, x, Math.min(y, -6)); if (lot && G.done(s, lot)) { if (lot === 'museum' && y < -5) return 'hall'; if (y === -5 && Math.abs(x + 0.5 - G.LOTS[lot].door[0]) < 0.9) return 'path'; } return land(x, y) && ((x >= w && x < w + 3 && y >= -5 && y <= -2) || (x >= w && (y === -4 || y === -3))) ? 'path' : 'rough'; }
  let EDGE = N + DEEP + 4, seen = Array(EDGE * EDGE);
  G.follow((n) => { N = n; M = N - DEEP; GW = (N * 2 + DEEP) * TW + PAD * 2; GH = (N * 2 + DEEP) * TH + PAD * 2; EDGE = N + DEEP + 4; face4(R); });
  /** Makes a canvas as big as the land. Only when it is about to be painted, so a look at another course costs nothing. */
  const grow = (...all) => { for (const q of all) if (q.width !== GW || q.height !== GH) { q.width = GW; q.height = GH; } };
  const WET = new Set(['pond', 'bridge']), slot = (a, b) => (b + DEEP + 2) * EDGE + a + DEEP + 2;
  /** What lies on each tile, as the camera sees them. Looked up once before painting, not for every pixel. */
  const survey = (s) => { if (seen.length !== EDGE * EDGE) seen = Array(EDGE * EDGE); for (let b = -DEEP - 2; b < N + 2; b++) for (let a = -DEEP - 2; a < N + 2; a++) { const [x, y] = UT(a, b); seen[slot(a, b)] = { k: under(s, x, y), land: land(x, y), dim: y >= 0 && land(x, y) && !G.owned(s, x, y), paved: false }; } for (let b = -DEEP - 2; b < N + 2; b++) for (let a = -DEEP - 2; a < N + 2; a++) if (seen[slot(a, b)].k === 'path') for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const t = a + i < -DEEP - 2 || b + j < -DEEP - 2 || a + i >= N + 2 || b + j >= N + 2 ? null : seen[slot(a + i, b + j)]; if (t) t.paved = true; } }, NONE = { k: 'rough', land: false, dim: false }, seenAt = (a, b) => (a < -DEEP - 2 || b < -DEEP - 2 || a >= N + 2 || b >= N + 2 ? NONE : seen[slot(a, b)] || NONE), underV = (s, a, b) => seenAt(a, b).k, landV = (a, b) => seenAt(a, b).land;
  function patch(x, y, n) { const a = Math.floor(x / n), b = Math.floor(y / n), f = x / n - a, g = y / n - b, l = (p, q, t) => p + (q - p) * t; return l(l(noise(a, b, 3), noise(a + 1, b, 3), f), l(noise(a, b + 1, 3), noise(a + 1, b + 1, 3), f), g); }
  // Ground laid by hand has soft corners and a slightly wandering edge, so nothing looks cut out with a ruler
  const GROUND = ['rough', 'fairway', 'green', 'bunker', 'pond'], SUN = [[1, 1], [1, -1], [-1, -1], [-1, 1]], FIRM = new Set(['path', 'hall', 'tee', 'bridge']);
  let laid = 99;
  /** Whether paving covers this spot, with its corners rounded off. Leaves the distance to its edge in laid: below zero for the far side. */
  function paving(s, fx, fy) {
    const a = Math.floor(fx - 0.5), b = Math.floor(fy - 0.5), p = underV(s, a, b), q = underV(s, a + 1, b), r = underV(s, a, b + 1), o = underV(s, a + 1, b + 1); if (p !== 'path' && q !== 'path' && r !== 'path' && o !== 'path') return 0;
    const f = fx - 0.5 - a, g = fy - 0.5 - b, n = (k) => (FIRM.has(k) ? 1 : 0), P = n(p), Q = n(q), S = n(r), O = n(o), v = (P * (1 - f) + Q * f) * (1 - g) + (S * (1 - f) + O * f) * g; if (v < 0.5) return 0;
    const gu = (Q - P) * (1 - g) + (O - S) * g, gv = (S - P) * (1 - f) + (O - Q) * f, m = Math.hypot(gu, gv), d = m > 0.05 ? ((v - 0.5) / m) * 24 : 99; laid = gu + gv > 0 ? -Math.max(0.01, d) : d; return 1;
  }
  let quick = null, block = 0; // quick: ground already worked out for blocks of 4 by 2 pixels well inside one kind of ground
  function pixel(s, px, py, soil, turf, set) {
    const [fx, fy] = [((px + 0.5) / TW + (py + 0.5) / TH) / 2, ((py + 0.5) / TH - (px + 0.5) / TW) / 2], x = Math.floor(fx), y = Math.floor(fy);
    if (!landV(x, y)) return null;
    let k = underV(s, x, y); const u = (fx - x) * 24, v = (fy - y) * 24, r = noise(px, py);
    if (k === 'hall') return G.floorInk(set.get(`${UT(x, y)}`), x, y, u, v, r, Math.min(u, v, 24 - u, 24 - v));
    // Distance in pixels to the nearest side where this ground ends: back sides are above, front sides below.
    let back = 99, front = 99, rim = 99;
    let paved = false;
    if (k !== 'tee' && seenAt(x, y).paved) { const f = paving(s, fx, fy); if (f > 0) { k = 'path'; paved = true; if (laid < 0) front = 99, back = laid > -9 ? -laid : 99; else back = 99, front = laid < 9 ? laid : 99; } }
    if (!paved) {
      if (k === 'tee') { const du = Math.max(0, Math.abs(u - 12) - 7), dv = Math.max(0, Math.abs(v - 12) - 7), d = 4.4 - Math.hypot(du, dv); if (d > 0) return d < 2 ? '#ffffff' : (px + py) % 4 === 0 ? '#8fe3d4' : '#79d6c6'; }
      const bridge = k === 'bridge', known = quick ? quick[block] : 0; if (known) k = GROUND[known - 1]; else { const [wx, wy] = U(fx, fy), e = G.soil(s, wx, wy); k = GROUND[e.level]; rim = e.edge; if (e.edge < 24) { if (e.gx * SUN[R][0] + e.gy * SUN[R][1] > 0) back = e.edge; else front = e.edge; } if (quick && e.safe > 0.24 && (!e.level || e.edge > 18)) quick[block] = e.level + 1; } if (bridge) { const q = plank(s, x, y) ? v : u; if (q > 3 && q < 21) k = 'bridge'; else if (k === 'bridge') k = 'pond'; }
    }
    if (k === 'bridge') { const q = plank(s, x, y) ? v : u, l = plank(s, x, y) ? u : v; if (q > 3 && q < 21) { if (q < 4.4 || q > 19.6) return INK; if (q < 6.4 || q > 17.6) return l % 12 < 2.4 ? '#8f4a20' : '#d97b3a'; return l % 6 < 1 ? '#7a4a2a' : r > 0.9 ? '#e0ac72' : Math.floor(l / 6) & 1 ? '#cf9459' : '#c98a4e'; } }
    if (k === 'pond' || k === 'bridge') {
      if (s.coast) {
        const surf = Math.min(back, front), w = patch(px, py * 2, 9);
        return surf < 3 ? '#956f50' : surf < 6 + w * 4 ? '#ddf6f2' : surf < 15 ? '#3ab5b4' : w > 0.7 ? '#309bb8' : '#197fa3';
      }
      if (back < 1.5) return soil[2]; if (front < 1.5) return '#f0d79a'; if (back < 3) return '#5a3820'; if (back < 7) return (px & 3) === 0 ? '#6b4326' : back < 4 ? '#c98a4e' : '#a06a3a'; if (front < 3) return '#8f5c32';
      if (back < 10) return '#1b6fb0'; const w = patch(px, py * 2, 9); return w > 0.66 ? '#54bdf2' : w < 0.3 ? '#2383cc' : '#349fe2';
    }
    if (k === 'bunker') { if (back < 1.5) return '#8a6230'; if (front < 1.5) return '#fff1c2'; if (back < 5) return r > 0.5 ? '#cfa763' : '#c39a57'; return r > 0.93 ? '#c9a566' : r < 0.1 ? '#fff3cf' : patch(px, py, 14) > 0.55 ? '#efd79b' : '#e8cd8c'; }
    if (k === 'path') {
      if (back < 1.5 || front < 1.5) return '#a8744a'; const row = Math.floor(fy * 5), c = fx * 2.5 + (row & 1) * 0.5, col = Math.floor(c);
      if (fy * 5 - row < 0.2 || c - col < 0.09) return '#b98358'; const t = noise(col, row, 5); return r > 0.94 ? '#c8946a' : t > 0.66 ? '#edc49b' : t > 0.33 ? '#e3b58b' : '#d9a77c';
    }
    if (k === 'green') { if (rim < 2) return '#7cc23f'; return (Math.floor(fx * 2) + Math.floor(fy * 2)) & 1 ? (r > 0.92 ? '#cdf282' : '#c2ec74') : r > 0.92 ? '#bbe66c' : '#b2e062'; }
    if (k === 'fairway') { if (back < 1.5 || front < 1.5) return turf[2]; const a = Math.floor(fx) & 1 ? turf[0] : turf[1]; return r > 0.95 ? turf[2] : r < 0.06 ? '#b5f06a' : a; }
    // Rough, and the grass under everything that stands on it
    const tuft = noise(px >> 1, py >> 2, 9); if (tuft > 0.93 && (py & 3) !== 3) return (px & 1) === ((py & 3) > 1 ? 1 : 0) ? soil[2] : soil[3];
    const m = patch(px, py, 22); return m > 0.56 + (r - 0.5) * 0.12 ? soil[0] : soil[1];
  }
  /** Whether a footbridge runs along the view's x: towards the nearer banks. */
  function plank(s, a, b) { const dry = (p, q) => underV(s, p, q) !== 'pond'; return dry(a - 1, b) + dry(a + 1, b) >= dry(a, b - 1) + dry(a, b + 1); }
  /** Which hall tiles have a floor of their own. */
  function carpet(s) {
    const set = new Map(), [w] = G.hallSize(s); for (const [x, y] of [[3, -1], [4, -1], [w - 1, -4], [w - 1, -3]]) set.set(`${x},${y}`, 'mat'); if (G.done(s, 'museum')) { const { x, y, w, d } = G.LOTS.museum; for (let b = y; b < y + d; b++) for (let a = x; a < x + w; a++) set.set(`${a},${b}`, a > x && a < x + w - 1 && b > y ? 'rug' : 'stone'); }
    for (const i of s.hall.items) { const f = KINDS[i.k].floor, [a, b] = G.sizeOf(i); if (f) for (let y = i.y; y < i.y + b; y++) for (let x = i.x; x < i.x + a; x++) set.set(`${x},${y}`, f); } return set;
  }
  function terrainImage(s, x0, y0, w, h) {
    const soil = landOf(s), set = carpet(s), turf = turfOf(s), im = bc.createImageData(w, h), d = new Uint32Array(im.data.buffer); survey(s); const wide = (w >> 2) + 1; quick = new Uint8Array(wide * ((h >> 1) + 1));
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { block = (j >> 1) * wide + (i >> 2);
      const px = x0 + i - OX, py = y0 + j - OY, fu = (px + 0.5) / TW, fv = (py + 0.5) / TH, tile = seenAt(Math.floor((fu + fv) / 2), Math.floor((fv - fu) / 2)); if (!tile.land) continue; let c = pixel(s, px, py, soil, turf, set);
      if (!c) continue;
      if (tile.dim) { const q = ink(c), f = (px + py) & 1 ? 0.62 : 0.72; d[j * w + i] = (0xff000000 | (((q >> 16) & 255) * (f + 0.06) << 16) | (((q >> 8) & 255) * f << 8) | (q & 255) * f) >>> 0; continue; }
      d[j * w + i] = ink(c);
    }
    quick = null; return im;
  }
  function region(s, x, y, w, h) { bc.putImageData(terrainImage(s, x, y, w, h), x, y); }
  // Painting everything takes about a second, so a new look starts with the strips in view. The rest follow, one a frame.
  const STRIP = 64; let todo = [];
  function paintStrip(s, x) { const w = Math.min(STRIP, GW - x); region(s, x, 0, w, GH); if (!s.coast) cliff(x, w); if (hills) raise(s, x, x + w); }
  /** view: the first and last column of the land on screen. Without it, everything is painted at once. */
  function strips(s, view) {
    if (!todo.length) return; const [a, b] = view || [-9, GW + 9], seen2 = (x) => x + STRIP > a && x < b, off = (x) => Math.abs(x + STRIP / 2 - (a + b) / 2);
    const first = todo.filter(seen2); todo = todo.filter((x) => !seen2(x)); for (const x of first) paintStrip(s, x); if (!first.length && todo.length) { todo.sort((p, q) => off(q) - off(p)); paintStrip(s, todo.pop()); }
  }
  function ground(s, view) {
    grow(base, raised); const key = `${N}|${s.site}|${season(s)}|${s.plots.join('')}|${s.hall.level}|${G.builtKey(s)}|${R}`, box = [GW, GH, 0, 0]; let rim = false;
    const was = drawn, high = s.high || null, moved = []; hills = G.hilly(s);
    if (!drawn || key !== drawnKey) { bc.clearRect(0, 0, GW, GH); rc.clearRect(0, 0, GW, GH); todo = Array.from({ length: Math.ceil(GW / STRIP) }, (_, i) => i * STRIP); } else if (drawn.rev !== s.rev || drawn.from !== s.grid) { for (let i = 0; i < s.grid.length; i++) if (s.grid[i] !== drawn.grid[i]) { moved.push(i); const [x, y] = VT(i % N, Math.floor(i / N)), [u, v] = isoV(x, y); box[0] = Math.min(box[0], u + OX - TW * 4); box[1] = Math.min(box[1], v + OY - TH * 3); box[2] = Math.max(box[2], u + OX + TW * 4); box[3] = Math.max(box[3], v + OY + TH * 5); rim = rim || x > N - 5 || y > N - 5; }
      const now2 = new Map(G.looks(s).map((p) => [p.key, p])); for (const [a, b] of [[now2, drawn.looks], [drawn.looks, now2]]) for (const [key, p] of a) if (!b.has(key)) for (const [x, y] of [[p.x0, p.y0], [p.x1 - 1, p.y0], [p.x0, p.y1 - 1], [p.x1 - 1, p.y1 - 1]]) { const q = VT(x, y), [u, v] = isoV(...q); moved.push(y * N + x); box[0] = Math.min(box[0], u + OX - TW * 4); box[1] = Math.min(box[1], v + OY - TH * 3); box[2] = Math.max(box[2], u + OX + TW * 4); box[3] = Math.max(box[3], v + OY + TH * 5); rim = rim || q[0] > N - 5 || q[1] > N - 5; }
      if (box[2]) { const l = Math.max(0, box[0]), top = Math.max(0, box[1]); region(s, l, top, Math.min(GW, box[2]) - l, Math.min(GH, box[3]) - top); } // soft edges reach into the tiles around
      const now = carpet(s); for (const key of new Set([...now.keys(), ...drawn.set.keys()])) if (now.get(key) !== drawn.set.get(key)) { const [u, v] = isoV(...VT(...key.split(',').map(Number))); region(s, u + OX - TW, v + OY, TW * 2, TH * 2); } if (rim && !s.coast) cliff(); }
    if (hills) {
      if (!was || key !== drawnKey) { /* each strip is raised as it's painted */ } else if (!was.hills) raise(s);
      else if (was.rev !== s.rev || was.from !== s.grid) { if (high !== was.highRef) high.forEach((n, i) => { if (n !== (was.high ? was.high[i] : 0)) moved.push(i); }); let lo = GW, hi = 0; for (const i of moved) { const [u] = isoV(...VT(i % N, Math.floor(i / N)).map((n) => n + 0.5)); lo = Math.min(lo, u + OX - TW * 5); hi = Math.max(hi, u + OX + TW * 5); } raise(s, lo, hi); }
    }
    if (!drawn || drawn.rev !== s.rev || drawn.from !== s.grid || key !== drawnKey) { drawn = { rev: s.rev, from: s.grid, grid: [...s.grid], set: carpet(s), looks: new Map(G.looks(s).map((p) => [p.key, p])), hills, highRef: high, high: high && [...high] }; drawnKey = key; things = list(s); }
    strips(s, view);
  }
  /** The two front edges of the island. */
  function cliff(x0 = 0, w = GW) {
    const im = bc.getImageData(x0, 0, w, GH), d = new Uint32Array(im.data.buffer);
    for (let i = Math.max(0, x0 - PAD); i < Math.min((N * 2 + DEEP) * TW, x0 + w - PAD); i++) { const px = i - LEFT * TW, edge = Math.floor(N * 2 * TH - Math.abs(px + 0.5) / 2), x = i + PAD; for (let h = 0; h < 22; h++) { const y = edge + h + OY; if (y >= GH) break; const n = noise(px >> 2, h >> 2, 8); d[y * w + x - x0] = ink(h === 0 ? INK : h > 19 ? INK : h < 4 ? (noise(px >> 1, 1) > h / 5 ? '#479f36' : '#6b4326') : px < 0 ? (n > 0.7 ? '#c08a52' : n < 0.2 ? '#8f5c32' : '#a8753f') : n > 0.7 ? '#9a683a' : n < 0.2 ? '#6b4326' : '#835630'); } }
    bc.putImageData(im, x0, 0);
  }
  /** Lifts the flat ground into hills, a column of pixels at a time, for the columns from x0 to x1. */
  function raise(s, x0 = 0, x1 = GW) {
    x0 = Math.max(0, Math.floor(x0)); x1 = Math.min(GW, Math.ceil(x1)); const w = x1 - x0; if (w < 1) return; const src = new Uint32Array(bc.getImageData(x0, 0, w, GH).data.buffer), im = rc.createImageData(w, GH), out = new Uint32Array(im.data.buffer); out.set(src);
    const tone = (q, f) => (0xff000000 | (Math.min(255, ((q >> 16) & 255) * f) << 16) | (Math.min(255, ((q >> 8) & 255) * f) << 8) | Math.min(255, (q & 255) * f)) >>> 0, cols = Array.from({ length: 11 }, () => new Float64Array(GH + 10)), held = Array(11).fill(-99), [ox, oy] = unIso(x0 - OX + 0.5, 0.5 - OY), [ix, iy] = unIso(x0 - OX + 64.5, 0.5 - OY).map((v, k) => (v - [ox, oy][k]) / 64), [jx, jy] = unIso(x0 - OX + 0.5, 64.5 - OY).map((v, k) => (v - [ox, oy][k]) / 64); // what one pixel across, and one down, is on the map
    /** The height under a pixel. The last eleven columns are kept: shading looks five to either side. */
    const lay = (i, j) => { const n = (i + 11) % 11, c = cols[n]; if (held[n] !== i) { held[n] = i; c.fill(NaN); } let v = c[j + 4]; if (v !== v) v = c[j + 4] = G.lift(s, ox + ix * i + jx * j, oy + iy * i + jy * j); return v; };
    for (let i = 0; i < w; i++) {
      let last = -1, any = false;
      for (let j = 0; j < GH; j++) {
        const q = src[j * w + i]; if (!q) continue; const h = lay(i, j); if (!h && !any) { last = j; continue; } any = true;
        const to = j - Math.round(h * RISE); let c = q; if (h) { const d = Math.round((lay(i + 5, j) - lay(i - 5, j)) * 9) + Math.round((lay(i, j - 4) - lay(i, j + 4)) * 2); c = d ? tone(q, 1 + Math.max(-4, Math.min(3, d)) * 0.075) : q; }
        if (to < 0) continue; const bank = to - last > 4; for (let y = last + 1; y < to; y++) out[y * w + i] = bank ? s.coast ? ink(noise(i + x0, y >> 2) > 0.6 ? '#986b4b' : '#b58760') : tone(q, 0.72) : c; out[to * w + i] = c; last = to;
      }
    }
    rc.putImageData(im, x0, 0);
  }
  let things = [];
  const SHOPS = (k) => (KINDS[k].group === 'Nature' && k !== 'bridge') || KINDS[k].group === 'Shops' || k === 'monument';
  /** Which sides of a flower bed or hedge carry on into another one, so they are drawn as one. */
  const beds = (s, x, y, same) => { const [a, b] = VT(x, y); return [[1, 0], [-1, 0], [0, 1], [0, -1]].reduce((m, [p, q], i) => { const [u, v] = UT(a + p, b + q); return m + (v >= 0 && G.inside(u, v) && kind(s, u, v) === same ? 1 << i : 0); }, 0); };
  /** Ground a building stands on, or that would hide it. */
  const nearLot = (s, x, y) => Object.entries(G.LOTS).some(([id, q]) => (s.projects[id] === 0 || s.projects[id] > 0) && x >= q.x - 1 && x <= q.x + q.w && y >= q.y - 1 && y <= q.y + q.d) || (y > -4 && ((G.done(s, 'school') && x > 29 && x < 35) || (G.done(s, 'masters') && x > 24 && x < 29) || (G.done(s, 'carts') && x > 19 && x < 24)));
  /** Everything the club's projects have put up along the drive. */
  function campus(s, out) {
    const side = (nx, ny) => { const [a, b] = V(nx, ny), [e, f] = V(0, 0); return b - f < 0 ? 'backY' : b - f > 0 ? 'frontY' : a - e < 0 ? 'backX' : 'frontX'; }, odd = R & 1, front = side(0, 1).startsWith('front');
    for (const [id, q] of Object.entries(G.LOTS)) {
      const [x, y] = G.lotOf(id); if (s.projects[id] > 0) { out.push({ d: deep(x, y), art: G.worksArt(odd, q.w, q.d), x, y, lot: id }); continue; } if (!G.done(s, id)) continue;
      if (id === 'stand') out.push({ d: deep(x, y), art: G.standArt(odd, front ? 1 : 0), x, y, lot: id }, { d: deep(x, y) + 0.3, art: G.canopyArt(odd, front ? 1 : 0), x, y, soft: true });
      else if (id === 'school') out.push({ d: deep(x, y), art: G.schoolArt(odd), x, y, lot: id }); else if (id === 'rooms') out.push({ d: deep(x, y), rooms: odd, x, y, lot: id });
      else {
        let n = 0; const shown = G.exhibits(s), panel = (px, py, nx, ny) => { const k = side(nx, ny); out.push({ d: deep(px, py), art: k.startsWith('back') ? G.galleryArt(k, n < shown ? n : -1) : G.wall(k), x: px, y: py, lot: id }); if (k.startsWith('back')) n++; };
        for (let a = q.x; a < q.x + q.w; a++) { panel(a + 0.5, q.y, 0, -1); if (a < 27 || a > 28) panel(a + 0.5, q.y + q.d, 0, 1); } for (let b = q.y; b < q.y + q.d; b++) { panel(q.x, b + 0.5, -1, 0); panel(q.x + q.w, b + 0.5, 1, 0); }
        out.push({ d: deep(28, q.y + q.d) + 0.01, art: G.archArt(odd), x: 28, y: q.y + q.d, lot: id });
        [[28, -7.6], [27.2, -7.6], [28.8, -7.6], [26.4, -7.6], [29.6, -7.6], [26.4, -6.2], [29.6, -6.2]].forEach(([px, py], i) => { const k = G.CONTESTS.length - 1 - i; out.push({ d: deep(px, py), art: G.plinth(s.won[G.CONTESTS[k].id] ? Math.min(2, Math.floor(k / 2)) : -1), x: px, y: py }); });
      }
    }
    if (G.done(s, 'carts')) for (let i = 0; i < 3; i++) out.push({ d: deep(20 + i * 1.15, -1.3), art: G.cart(!!odd), x: 20 + i * 1.15, y: -1.3, lot: 'carts' }); if (G.done(s, 'masters')) out.push({ d: deep(26.8, -1.3), art: G.boardArt(odd), x: 26.8, y: -1.3, lot: 'masters' });
    if (G.done(s, 'school')) for (let i = 0; i < 2; i++) { const x = 31.3 + i * 2.2; out.push({ d: deep(x, -1.35) - 1.2, art: G.piece('net', !!odd), x, y: -1.35, lot: 'school' }); }
  }
  const list = (s) => { const out = [], [w, d] = G.hallSize(s); s.grid.forEach((k, i) => { if (SHOPS(k)) { const x = i % N, y = Math.floor(i / N); out.push({ d: deep(x + 0.5, y + 0.5), k, x, y, n: Math.floor(noise(x, y, 2) * 4) + (k === 'flowers' || k === 'hedge' ? beds(s, x, y, k) * 4 : 0) }); } });
    // The clubhouse, and the trees on the land it has yet to grow into
    // Each side gets a tall glass wall when it is at the back of the view, and a low one in front
    const side = (nx, ny) => { const [a, b] = V(nx, ny), [e, f] = V(0, 0); return b - f < 0 ? 'backY' : b - f > 0 ? 'frontY' : a - e < 0 ? 'backX' : 'frontX'; }, panel = (x, y, nx, ny) => out.push({ d: deep(x, y), art: G.wall(side(nx, ny)), x, y });
    for (let x = 0; x < w; x++) { panel(x + 0.5, -d, 0, -1); if (x < 3 || x > 4) panel(x + 0.5, 0, 0, 1); }
    for (let y = -d; y < 0; y++) { panel(0, y + 0.5, -1, 0); if (y !== -4 && y !== -3) panel(w, y + 0.5, 1, 0); }
    out.push({ d: deep(4, 0) + 0.01, art: G.gate(R & 1), x: 4, y: 0 }, { d: deep(w + 0.85, -3), art: G.porchArt(R & 1), x: w + 0.85, y: -3, soft: true });
    for (const i of s.hall.items) { const [x, y] = G.middle(i); out.push({ d: deep(x, y), item: i, x, y }); }
    for (let y = -DEEP; y < 0; y++) for (let x = 0; x < N; x++) { if (G.inHall(s, x, y) || ['path', 'hall'].includes(under(s, x, y)) || (x > 18 && nearLot(s, x, y)) || (x < w + 1 && y > -d - 1) || (x < w + 4 && y < -5 && y > -9)) continue; const r = noise(x, y, 12), verge = y === -5 || y === -2; if (x < w + 4 && verge) { out.push({ d: deep(x + 0.5, y + 0.5), k: 'flowers', x, y, n: 1 }); continue; } if (verge ? x % 3 === 0 : r > 0.84) out.push({ d: deep(x + 0.5, y + 0.5), k: verge ? 'maple' : r > 0.95 ? 'heather' : 'pine', x, y, n: Math.floor(r * 97) % 4 }); }
    campus(s, out); return out; };

  // ---- Little helpers that draw straight onto the small canvas
  const lo = document.createElement('canvas'), c = lo.getContext('2d'); let sx = 0, sy = 0;
  const at = (x, y, z = 0) => { const [u, v] = iso(x, y, z); return [Math.round(u) + sx, Math.round(v - (hills && now ? G.lift(now, x, y) * RISE : 0)) + sy]; };
  const atV = (a, b, z = 0) => (hills && now ? at(...U(a, b), z) : ((q) => [Math.round(q[0]) + sx, Math.round(q[1]) + sy])(isoV(a, b, z))), atTile = (x, y) => atV(...VT(x, y)); // the far corner of a tile
  const put = (sp, x, y) => c.drawImage(sp.im, x - sp.ox, y - sp.oy);
  function dots(points, colour, on = 1, off = 0, thick = 1, edge) { let n = 0; for (let i = 1; i < points.length; i++) { const [a, b] = points[i - 1], [u, v] = points[i], len = Math.max(Math.abs(u - a), Math.abs(v - b), 1); for (let t = 0; t < len; t++, n++) { if (n % (on + off) >= on) continue; const x = Math.round(a + ((u - a) * t) / len), y = Math.round(b + ((v - b) * t) / len); if (edge) { c.fillStyle = edge; c.fillRect(x - 1, y - 1, thick + 2, thick + 2); } c.fillStyle = colour; c.fillRect(x, y, thick, thick); } } }
  /** The four corners of a tile on uneven ground, just inside its edges so that water beside it stays flat. */
  const corners = (x, y) => { const [a, b] = VT(x, y), e = 0.01; return [[a + e, b + e], [a + 1 - e, b + e], [a + 1 - e, b + 1 - e], [a + e, b + 1 - e]].map(([p, q]) => atV(p, q)); }, rough = (x, y) => { if (!hills || !now) return false; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (G.high(now, x + a, y + b)) return true; return false; };
  function diamond(x, y, colour, line) { if (rough(x, y)) { const q = corners(x, y); if (colour) { c.fillStyle = colour; c.beginPath(); q.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...p)); c.fill(); } if (line) dots([...q, q[0]], line, 1, 0, 2); return; } const [u, v] = atTile(x, y); if (u < -TW || v < -TH * 2 || u > lo.width + TW || v > lo.height) return; if (colour) { c.fillStyle = colour; for (let j = 0; j < TH * 2; j++) { const w = j < TH ? (j + 1) * 2 : (TH * 2 - j) * 2; c.fillRect(u - w, v + j, w * 2, 1); } } if (line) { c.fillStyle = line; for (let j = 0; j < TH; j++) for (const q of [-1, 1]) { const o = (j + 1) * 2; c.fillRect(u + (q < 0 ? -o : o - 2), v + j, 2, 1); c.fillRect(u + (q < 0 ? -o : o - 2), v + TH * 2 - 1 - j, 2, 1); } } }
  function hoop(x, y, r, colour, fill, thick = 1) { const [u, v] = at(x, y), rx = Math.max(2, r * TW * 1.41), ry = rx / 2; if (fill) { c.fillStyle = fill; for (let j = -Math.floor(ry); j <= ry; j++) { const w = Math.round(rx * Math.sqrt(1 - (j / ry) ** 2)); c.fillRect(u - w, v + j, w * 2, 1); } } c.fillStyle = colour; const n = Math.ceil(rx * 7); for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; c.fillRect(Math.round(u + Math.cos(a) * rx), Math.round(v + Math.sin(a) * ry), thick, thick); } }

  const art = (i) => (typeof i === 'string' ? i : G.GUESTS[i].art);
  const swing = (p) => !p.pose && !!p.ball && (p.mode === 'aim' || p.mode === 'fly');
  function pose(p, s) {
    if (p.pose) return p.pose; if (p.crew) return p.mode === 'walk' || p.mode === 'mow' ? (Math.floor(p.stride * (p.mode === 'mow' ? 4 : 7)) % 2 ? 'stroll1' : 'stroll2') : p.mode === 'stock' && Math.floor(p.left * 4) % 2 ? 'cheer1' : 'idle'; if (p.inside || p.y < 0) { if (p.mode === 'practice' && p.item?.k === 'mat') return ['puttthru', 'puttthru', 'puttback', 'putt'][Math.min(3, Math.floor((p.left % 1.6) * 2.5))]; if (p.mode === 'practice') return ['thru', 'hit', 'back', 'aim'][Math.min(3, Math.floor((p.left % 1.6) * 2.5))]; return p.mode === 'walk' ? (Math.floor(p.stride * 7) % 2 ? 'stroll1' : 'stroll2') : 'idle'; }
    if (swing(p) && G.lieAt(s, ...p.ball) === 'green') return p.mode === 'fly' ? (p.frame < 16 ? 'puttthru' : 'putt') : p.left > 0.4 || p.left < 0.06 ? 'putt' : 'puttback';
    if (p.mode === 'walk') return Math.floor(p.stride * 7) % 2 ? 'walk1' : 'walk2'; if (p.mode === 'aim') return p.left > 0.45 ? 'aim' : p.left > 0.08 ? 'back' : 'hit';
    if (p.mode === 'fly') return p.frame < 4 ? 'hit' : p.frame < 26 ? 'thru' : 'stand'; if (p.mode === 'cheer' && p.say?.good) return Math.floor(p.left * 7) % 2 ? 'cheer1' : 'cheer2'; return 'stand';
  }
  function facing(p) { if (p.pose) return !!p.lefty; if (p.mode === 'mow' && p.going) return heading(...p.going)[0] < 0; if (swing(p)) return stance(p).lefty; const w = p.way && p.way[0]; if (p.mode === 'walk' && w) { const d = heading(w[0] - p.x, w[1] - p.y)[0]; if (Math.abs(d) > 1) p.left2 = d < 0; } return p.mode === 'walk' ? p.left2 : p.mode === 'sit' && p.seat ? iso(p.x, p.y)[0] > iso(...G.middle(p.seat.item))[0] + 1 : false; }
  /** Where a golfer stands to a ball, whichever side you are looking from. */
  function stance(p) { const h = now?.holes.find((q) => q.id === p.hole); if (!h) return { x: p.x, y: p.y, lefty: !!p.lefty }; const c = mid(h.cup), lefty = heading(c[0] - p.ball[0], c[1] - p.ball[1])[0] < -0.5, o = lefty ? 0.15 : -0.15, [a, b] = V(...p.ball), [x, y] = U(a + o, b - o); return { x, y, lefty }; }
  let now = null;

  /** Pine woods all the way to the horizon, for a course with no sea around it. */
  function woods(lw, lh, when) { for (let b = Math.floor(-sy / 15) - 1; b * 15 + sy < lh + 50; b++) for (let a = Math.floor(-sx / 30) - 1; a * 30 + sx < lw + 40; a++) { const r = noise(a, b, 51), u = a * 30 + (b & 1) * 15 + sx + Math.floor(r * 9) - 4, v = b * 15 + sy + Math.floor(noise(a, b, 52) * 7); put(G.thing('pine', when, Math.floor(r * 97) % 4), u, v); } }
  /** cam = { x, y, z } with z the size of one pixel on screen; extra = what the app wants drawn on top. */
  const darts = new Map(), DARTS = [['#ffffff', '#d5efb0'], ['#ffe36a', '#f2b93a'], ['#ff9a4a', '#e0562e']];
  /** A dart pointing one of sixteen ways, seen as it would lie on the ground. heat: 0 gentle, 1 clear, 2 steep. */
  function dart(way, heat) {
    const key = way * 3 + heat; if (darts.has(key)) return darts.get(key); const im = document.createElement('canvas'); im.width = 19; im.height = 13; const q = im.getContext('2d'), a = (way / 8) * Math.PI, cos = Math.cos(a), sin = Math.sin(a);
    const on = (x, y, grow) => { const u = x * cos + y * 2 * sin, v = Math.abs(y * 2 * cos - x * sin); return u < 7 + grow * 1.6 && v < (7 - u) * 0.5 + grow * 1.4 && u > -5.5 - grow && u > -1.5 - v * 0.75 - grow; }; for (let y = -6; y <= 6; y++) for (let x = -9; x <= 9; x++) { const k = on(x, y, 0) ? DARTS[heat][y * 2 * cos - x * sin > 0 ? 1 : 0] : on(x, y, 1) ? '#3f7d2c' : ''; if (k) { q.fillStyle = k; q.fillRect(x + 9, y + 6, 1, 1); } }
    darts.set(key, im); return im;
  }
  // Compare against the real terrain texture, so the preview follows the same banks and collars as the built course.
  const ghost = document.createElement('canvas');
  let ghostPlan, ghostView;
  function previewGround(plan) {
    const { trial, cells } = plan, key = `${R}|${sx}|${sy}|${lo.width}|${lo.height}`;
    if (ghostPlan !== plan || ghostView !== key) {
      ghostPlan = plan; ghostView = key;
      ghost.width = lo.width; ghost.height = lo.height;
      const ctx = ghost.getContext('2d'), image = ctx.createImageData(lo.width, lo.height), mask = new Uint32Array(image.data.buffer);
      const left = OX - sx, top = OY - sy, pad = G.TOP * RISE;
      let x0 = GW, y0 = GH, x1 = 0, y1 = 0;
      for (const [x, y] of cells) {
        const [u, v] = iso(x + 0.5, y + 0.5);
        x0 = Math.min(x0, u + OX - 3 * TW); x1 = Math.max(x1, u + OX + 3 * TW);
        y0 = Math.min(y0, v + OY - 3 * TH); y1 = Math.max(y1, v + OY + 3 * TH);
      }
      x0 = Math.max(0, x0, left); x1 = Math.min(GW, x1, left + lo.width);
      y0 = Math.max(0, y0, top); y1 = Math.min(GH, y1, top + lo.height + pad);
      const w = x1 - x0, h = y1 - y0;
      if (w > 0 && h > 0) {
        const before = new Uint32Array(bc.getImageData(x0, y0, w, h).data.buffer);
        const after = new Uint32Array(terrainImage(trial, x0, y0, w, h).data.buffer);
        for (let i = 0; i < after.length; i++) {
          if (before[i] === after[i] || !after[i]) continue;
          const u = x0 + i % w, v = y0 + Math.floor(i / w);
          const y = v - top - Math.round(up(trial, ...unIso(u - OX, v - OY)));
          if (y >= 0 && y < lo.height) mask[y * lo.width + u - left] = after[i];
        }
        for (let i = 0; i < mask.length; i++) {
          if (mask[i] && !(mask[i - 1] && mask[i + 1] && mask[i - lo.width] && mask[i + lo.width])) mask[i] = ink('#fffdf6');
        }
        ctx.putImageData(image, 0, 0);
      }
    }
    c.globalAlpha = 0.72; c.drawImage(ghost, 0, 0); c.globalAlpha = 1;
  }
  function scene(out, size, cam, w, extra) {
    const s = w.s, [ww, hh, dpr] = size, big = Math.max(1, Math.round(cam.z * dpr)), time = extra.time || 0, when = dress(s); now = s;
    const lw = Math.ceil((ww * dpr) / big), lh = Math.ceil((hh * dpr) / big); if (lo.width !== lw || lo.height !== lh) { lo.width = lw; lo.height = lh; }
    sx = Math.round((ww * dpr) / 2 / big - cam.x); sy = Math.round((hh * dpr) / 2 / big - cam.y); ground(s, [OX - sx, OX - sx + lw]);
    // Sea
    c.fillStyle = SEA[s.site] || '#2b8fd0'; c.fillRect(0, 0, lw, lh); const beat = Math.floor(time * 2), inland = s.away && !s.coast && s.site !== 'links';
    if (inland) woods(lw, lh, when); else for (let y = -((((-sy) % 20) + 20) % 20); y < lh; y += 10) for (let x = -40; x < lw + 40; x += 34) { const a = Math.floor((x - sx) / 34), b = Math.floor((y - sy) / 10), r = noise(a, b, 4); if (r < 0.45) continue; const q = a * 34 + sx + Math.floor(r * 30), k = (beat + Math.floor(r * 8)) % 4; c.fillStyle = r > 0.8 ? '#7fd0f5' : '#4aa9e2'; c.fillRect(q + k, y, 9 - k, 1); c.fillRect(q + 3 + k, y + 1, 5 - k, 1); }
    c.drawImage(hills ? raised : base, sx - OX, sy - OY);
    const wash = Math.floor(time * 1.5) % 2, foam = (a, b) => dots([a, b], '#d8f4ff', 7, 4); if (!inland && !s.coast) { const q = 21 + wash, L = atV(N - LEFT, N), B = atV(N, N), E = atV(N, LEFT - N - (R & 1 ? DEEP : 0) - (R & 1 ? 0 : DEEP)); foam([L[0], L[1] + q], [B[0], B[1] + q]); foam([B[0], B[1] + q], [E[0], E[1] + q]); }
    if (extra.heat) { heatmap(s, extra.heat); c.globalAlpha = extra.heat === 'height' ? 1 : 0.62; c.drawImage(warm, sx - OX, sy - OY); c.globalAlpha = 1; }
    // Worn turf: bare patches between tee and flag, more of them the longer it is left
    for (const h of s.holes) for (let i = 0; i < ((h.wear || 0) - 12) / 1.6; i++) { const t = noise(i, h.id, 21), o = (noise(i, h.id, 22) - 0.5) * 2.6, a = G.pointOn(h, t - 0.02), b = G.pointOn(h, t + 0.02), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (a[0] + b[0]) / 2 - ((b[1] - a[1]) / l) * o, y = (a[1] + b[1]) / 2 + ((b[0] - a[0]) / l) * o, k = G.kindAt(s, x, y); if (k !== 'fairway' && k !== 'green') continue; const [u, v] = at(x, y); c.fillStyle = '#a8914a'; c.fillRect(u - 3, v - 1, 7, 2); c.fillRect(u - 1, v - 2, 4, 4); c.fillStyle = '#8a6f38'; c.fillRect(u - 1, v, 3, 1); }
    // Glints on the ponds
    c.fillStyle = '#c9f1ff'; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (s.grid[y * N + x] === 'pond') { const [u, v] = atTile(x, y); if (u < -30 || v < -30 || u > lw + 30 || v > lh) continue; const f = (beat + Math.floor(noise(x, y, 6) * 6)) % 6; if (f < 3) { c.fillRect(u - 11 + f, v + 15, 6, 1); c.fillRect(u + 4 + f, v + 21, 5, 1); } }
    for (let p = 0; p < s.plots.length; p++) if (extra.plot === p || G.beside(s, p)) { const x = (p % G.ACROSS) * PLOT, y = Math.floor(p / G.ACROSS) * PLOT, e = 0.2, q = PLOT - 0.2; dots([at(x + e, y + e), at(x + q, y + e), at(x + q, y + q), at(x + e, y + q), at(x + e, y + e)], extra.plot === p ? '#ffe36a' : '#f4e9c4', 6, 4, extra.plot === p ? 2 : 1); }
    if (extra.next) { const [a, b] = extra.next; dots([at(0, 0), at(0, -b), at(a, -b), at(a, 0), at(0, 0)], '#ffe36a', 6, 4, 2); }
    if (extra.grid) for (let y = extra.indoors ? -DEEP : 0; y < (extra.indoors ? 0 : N); y++) for (let x = 0; x < N; x++) if (extra.indoors ? G.inHall(s, x, y) : G.owned(s, x, y)) { const [u, v] = atTile(x, y); if (u < -TW || v < -TW || u > lw + TW || v > lh) continue; if (rough(x, y)) { const q = corners(x, y); dots([q[3], q[0], q[1]], '#1c2b2b38', 2, 2); continue; } c.fillStyle = '#1c2b2b38'; for (let j = 0; j < TH; j += 2) { c.fillRect(u - j * 2 - 2, v + j, 2, 1); c.fillRect(u + j * 2, v + j, 2, 1); } }
    for (const t of extra.tiles || []) diamond(t.x, t.y, t.fill, t.line);
    const preview = extra.preview;
    if (preview) {
      const { trial, cells, filled } = preview, k = cells[0][2];
      if (KINDS[k].shape) {
        for (const [x, y] of cells) {
          const points = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]].map(([a, b]) => {
            const [u, v] = iso(a, b); return [sx + u, sy + v - Math.round(G.lift(trial, a, b) * RISE)];
          });
          c.fillStyle = k === 'raise' ? '#ffe36a99' : '#ac623aaa';
          c.beginPath(); for (const p of points) c.lineTo(...p); c.fill();
          dots([...points, points[0]], '#fffdf6', 3, 2);
        }
      } else {
        previewGround(preview);
        for (const [x, y] of cells) if (SHOPS(k) || k === 'rough') diamond(x, y, '#fffdf633', '#fffdf6');
      }
      for (const i of filled) {
        const [u, v] = at(i % N + 0.5, Math.floor(i / N) + 0.5);
        c.fillStyle = '#ffe36a'; c.fillRect(u - 2, v, 5, 1); c.fillRect(u, v - 2, 1, 5);
      }
    } else ghostPlan = null;
    for (const l of extra.lines || []) dots((hills ? l.points.flatMap((p, i) => { const q = l.points[i - 1]; if (!q || l.points.length > 20) return [p]; const n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) * 2)); return Array.from({ length: n }, (_, k) => [q[0] + ((p[0] - q[0]) * (k + 1)) / n, q[1] + ((p[1] - q[1]) * (k + 1)) / n]); }) : l.points).map((p) => at(...p)), l.colour, l.on || 1, l.off || 0, l.thick || 1, l.edge);
    // The fall of a green: darts lying flat on the turf, one to a tile, sliding gently downhill. The steeper it is, the warmer they are
    if (extra.slope) { const { cup, at: tiltAt, from } = extra.slope, X = Math.floor(cup[0]), Y = Math.floor(cup[1]); for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) for (const o of [0, 0.5]) { const x = X + i + o, y = Y + j + o; if (Math.hypot(x - cup[0], y - cup[1]) < 0.35 || (from && Math.hypot(x - from[0], y - from[1]) < 0.35) || ![[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]].every(([p, q]) => G.lieAt(s, x + p, y + q) === 'green')) continue;
      const tilt = tiltAt(x, y), m = Math.hypot(...tilt); if (m < 0.015) continue; const [du, dv] = heading(tilt[0] / m, tilt[1] / m), way = Math.round((Math.atan2(dv * 2, du) / Math.PI) * 8), im = dart(((way % 16) + 16) % 16, m < 0.07 ? 0 : m < 0.14 ? 1 : 2), f = (time * (0.5 + m * 3) + noise(i * 2 + o * 2, j, 8)) % 1, h = Math.hypot(du, dv), [u, v] = at(x, y);
      c.globalAlpha = Math.min(1, Math.sin(f * Math.PI) * 1.7); c.drawImage(im, Math.round(u + (du / h) * (f * 8 - 4)) - 9, Math.round(v + (dv / h) * (f * 8 - 4)) - 6); c.globalAlpha = 1; } }
    for (const r of extra.rings || []) hoop(r.x, r.y, r.r, r.colour, r.fill, r.thick);

    // Standing things, back to front
    // Ducks
    if (!s.coast) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (s.grid[y * N + x] === 'pond' && noise(x, y, 41) > 0.86) { const t = time * 0.25 + noise(x, y, 42) * 9, [u, v] = at(x + 0.5 + Math.sin(t) * 0.22, y + 0.5), b = Math.floor(time * 1.5 + x) % 2; if (u > -20 && v > -20 && u < lw + 20 && v < lh + 20) { c.fillStyle = '#c9f1ff'; c.fillRect(u - 6, v + 1, 12, 1); put(G.duck(Math.cos(t) < 0), u, v + b); } }
    // Fish: now and then one jumps, somewhere on the water
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (s.grid[y * N + x] === 'pond' && noise(x, y, 44) > 0.7) { const t = (time + noise(x, y, 45) * 17) % 17; if (t > 1.3) continue; const [u, v] = at(x + 0.5, y + 0.6); if (u < -20 || v < -20 || u > lw + 20 || v > lh + 20) continue; if (t < 0.7) { const k = t / 0.7, a = Math.round(u - 6 + k * 12), b = Math.round(v - Math.sin(k * Math.PI) * 12); c.fillStyle = INK; c.fillRect(a - 3, b - 1, 7, 4); c.fillStyle = '#ff9d3a'; c.fillRect(a - 2, b, 5, 2); c.fillStyle = '#ffe0a0'; c.fillRect(a + (k < 0.5 ? 1 : -2), b, 2, 1); } const q = Math.round(3 + t * 6); c.fillStyle = '#c9f1ff'; c.fillRect(u - q, v + 2, 3, 1); c.fillRect(u + q - 3, v + 2, 3, 1); c.fillRect(u - 3, v + 2 + Math.round(q / 2), 6, 1); }
    const weather = extra.night ? 'sun' : G.skyId(s), wet = G.sky(s).wet && !extra.night;
    const all = things.slice(), fest = extra.fair === null ? undefined : extra.fair ?? s.fair?.n; if (s.fair && !extra.stage) { for (const [x, y] of dressing(s)) all.push({ d: deep(x, y), art: G.festive(fest), x, y }); const [hw] = G.hallSize(s); for (let i = 0; i < 9; i++) all.push({ d: deep(hw + 3.2 + i * 2, i % 2 ? -4.6 : -1.5), art: G.bunting(i % 3), x: hw + 3.2 + i * 2, y: i % 2 ? -4.6 : -1.5 }); const t = s.holes[0].tee; for (const [a, b] of [[-1.2, -1.2], [1.9, -1.2], [-1.2, 1.9]]) all.push({ d: deep(t[0] + a + 0.5, t[1] + b + 0.5), art: G.bunting(1), x: t[0] + a + 0.5, y: t[1] + b + 0.5 }); }
    const play = !!extra.people, seated = (p) => p.row || (p.outing?.[0] === 'stand' && p.y < -5), clubhouse = new Set(w.on.map((p) => p.i)), full = new Set(w.on.filter(seated).map((p) => p.spot)), team = extra.people || [...w.on, ...(w.crew || []), ...G.lessons(s, time, clubhouse), ...G.watching(s, clubhouse).filter((p) => !full.has(p.n)).map((p) => ({ ...p, stride: 0, inside: true, pose: (Math.floor(time * 2) + p.i) % 7 ? 'idle' : 'cheer1' }))], faced = V(0, 1)[0] + V(0, 1)[1] > V(0, 0)[0] + V(0, 0)[1], tier = deep(...G.lotOf('stand'));
    s.holes.forEach((h, i) => { all.push({ d: deep(...mid(h.cup)) + 0.02, flag: h }); if (!s.range) all.push({ d: deep(...mid(h.tee)) - 0.05, sign: h, n: i + 1 }); });
    for (const p of team) { if (seated(p)) { if (faced) all.push({ d: tier + 0.1 + p.y * 0.01, p, px: p.x, py: p.y, lift: G.rake(p.y) }); continue; } const i = p.mode === 'sit' && p.seat?.item, m = i && G.middle(i); const o = m && deep(p.x, p.y) - deep(...m), st = swing(p) ? stance(p) : p; all.push({ d: m ? deep(...m) + (Math.abs(o) > 0.35 ? Math.sign(o) * 0.01 : p.seat.front ? 0.01 : -0.01) : deep(st.x, st.y), p, px: st.x, py: st.y }); }
    if (preview) for (const [x, y, k] of preview.cells) {
      if (!SHOPS(k)) continue;
      const n = Math.floor(noise(x, y, 2) * 4) + (k === 'flowers' || k === 'hedge' ? beds(preview.trial, x, y, k) * 4 : 0);
      all.push({ d: deep(x + 0.5, y + 0.5), art: G.thing(k, when, n), x: x + 0.5, y: y + 0.5, ghost: true });
    }
    if (extra.ghost) { const g = extra.ghost, [x, y] = G.middle(g); all.push({ d: deep(x, y) + 0.02, item: g, x, y, ghost: true }); }
    const balls = [...(extra.balls || [])]; if (!play) for (const p of w.on) { const b = p.shot ? p.shot.path[Math.min(p.shot.path.length - 1, Math.floor(p.frame))] : p.ball && p.mode !== 'queue' && p.then !== 'queue' ? [...p.ball, 0] : null; if (b) balls.push(b); }
    for (const b of balls) all.push({ d: deep(b[0], b[1]) + 0.05, b });
    if (!extra.quiet) for (let p = 0; p < s.plots.length; p++) if (G.beside(s, p)) all.push({ d: deep((p % G.ACROSS) * PLOT + 6, Math.floor(p / G.ACROSS) * PLOT + 6), sale: p });
    const more = !extra.quiet && G.nextSize(s), post = G.signpost(s); if (more) all.push({ d: deep(...post), board: post });
    all.sort((a, b) => a.d - b.d);
    for (const q of all) {
      if (extra.stage && (q.lot === 'carts' || q.lot === 'masters')) continue; if (q.rooms !== undefined) { const [u, v] = at(q.x, q.y); if (u > -150 && u < lw + 150 && v > -60 && v < lh + 190) put(G.roomsArt(q.rooms, Math.min(9, w.inn?.length || 0)), u, v); continue; }
      if (q.art || q.item) { const [u, v] = at(q.x, q.y); if (u < -130 || u > lw + 130 || v < -60 || v > lh + 130) continue; if (q.item && !q.ghost && q.item === extra.hide) continue; c.globalAlpha = q.ghost ? 0.7 : q.soft && extra.indoors ? 0.3 : 1; put(q.art || G.piece(q.item.k, !!q.item.flip !== !!(R & 1) && KINDS[q.item.k].size[0] !== KINDS[q.item.k].size[1], q.item.k === 'fountain' ? Math.floor(time * 6) % 3 : q.item.k === 'aquarium' ? Math.floor(time * 2) % 3 : q.item.k === 'trophy' ? Object.values(s.won).filter(Boolean).length : 0), u, v); c.globalAlpha = 1; continue; }
      if (q.k) {
        if (preview && q.y >= 0 && kind(preview.trial, q.x, q.y) !== q.k) continue;
        const [u, v] = at(q.x + 0.5, q.y + 0.5); if (u < -120 || u > lw + 120 || v < -40 || v > lh + 120) continue;
        if (extra.stage && KINDS[q.k].tall && Math.hypot(q.x + 0.5 - extra.stage[0], q.y + 0.5 - extra.stage[1]) < 4.2) continue;
        const f = extra.focus, fo = f && deep(f[0], f[1]), near = f && KINDS[q.k].tall > 0.6 && q.d > fo && q.d - fo < 4.5 && Math.abs(iso(q.x + 0.5, q.y + 0.5)[0] - iso(f[0], f[1])[0]) < 1.5 * TW; if (near) c.globalAlpha = 0.35; put(q.k === 'monument' ? G.bronze(art(s.bronze?.[`${q.x},${q.y}`] ?? 0)) : G.thing(q.k, when, q.n), u, v); c.globalAlpha = 1;
      } else if (q.flag) { const [u, v] = at(...mid(q.flag.cup)); c.fillStyle = INK; c.fillRect(u - 3, v - 1, 6, 3); if (extra.noFlag !== q.flag.id) { const [wx, wy] = extra.wind || s.wind, blow = Math.hypot(wx, wy), left = heading(wx, wy)[0] < 0, f = G.flag(Math.floor(time * (1.5 + blow * 0.45) + q.d) % 4); if (left) { c.save(); c.translate(u, v); c.scale(-1, 1); c.drawImage(f.im, -f.ox - 1, -f.oy); c.restore(); } else put(f, u, v); } }
      else if (q.sign) { const [x, y] = VT(...q.sign.tee), [u, v] = atV(x + 1.12, y - 0.12); put(G.sign(q.n), u, v + 1); if (q.sign.tales?.length) { c.fillStyle = INK; c.fillRect(u - 7, v - 11, 15, 6); c.fillStyle = '#ffc42e'; c.fillRect(u - 6, v - 10, 13, 4); c.fillStyle = '#b8740c'; c.fillRect(u - 4, v - 9, 9, 1); c.fillRect(u - 4, v - 7, 6, 1); } /* a brass plate where something happened */ for (const o of [0.22, 0.78]) { const [a, b] = atV(x + 0.75, y + o); c.fillStyle = INK; c.fillRect(a - 2, b - 3, 5, 4); c.fillStyle = '#e2452e'; c.fillRect(a - 1, b - 3, 3, 3); } }
      else if (q.sale !== undefined) { const [u, v] = at((q.sale % G.ACROSS) * PLOT + 6, Math.floor(q.sale / G.ACROSS) * PLOT + 6); put(G.forSale(), u, v); }
      else if (q.board) { const [u, v] = at(...q.board); put(G.forSale(), u, v); }
      else if (q.b) { const [u, v] = at(q.b[0], q.b[1]), b = at(...q.b); c.fillStyle = '#1c2b2b80'; c.fillRect(u - 2, v, 4, 2); put(G.ball(), b[0], b[1]); }
      else if (q.p.mode === 'sit') { const p = q.p, [u, v] = at(p.x, p.y, 0.28), g = G.golfer(art(p.i), 'idle', facing(p)), h = g.oy - 4; c.drawImage(g.im, 0, 0, g.w, h, u - g.ox, v - h + 2, g.w, h); }
      else { const p = q.p, [u, v] = at(q.px, q.py, q.lift); if (!q.lift) { c.fillStyle = '#1c2b2b50'; c.fillRect(u - 8, v - 2, 16, 4); c.fillRect(u - 6, v - 3, 12, 6); } if (p.step) { put(G.podium(p.step), u, v); } const up = p.step ? [16, 10, 6][p.step - 1] : 0, l = facing(p); put(G.golfer(art(p.i) + (p.coat ? '*' : ''), pose(p, s), l), u, v + 1 - up); if (wet && !p.inside && p.y > 0 && !p.pose && (p.mode === 'walk' || p.mode === 'queue' || p.mode === 'browse' || p.mode === 'line')) put(G.umbrella((typeof p.i === 'number' ? p.i : p.i.length + p.i.charCodeAt(p.i.length - 1)) % 4), u + 1, v - 17); else if (wet && p.pose === 'idle' && extra.noFlag === undefined && p.n !== undefined) put(G.umbrella(p.n % 4), u + 1, v - 17); if (fest !== undefined && !wet && p.mode !== 'aim' && p.mode !== 'fly' && p.cup === undefined && G.GUESTS[p.i]?.group === fest && (!swing(p))) put(G.held(fest), u + (l ? -7 : 7), v - up - 8); if (G.riding(s, p)) put(G.cart(l), u, v + 2); if (p.mode === 'mow') put(G.mower(l), u + (l ? -12 : 12), v + 2); else if (p.crew && p.load > 0 && p.mode !== 'rest') put(G.crate(), u + (l ? -4 : 4), v - 6); if (p.cup !== undefined) put(G.cup(p.cup), u, v - up - 25 - (p.pose === 'cheer2' ? 2 : 0)); }
    }
    if (extra.confetti !== undefined) for (let i = 0; i < 130; i++) { const t = extra.confetti - noise(i, 1, 31) * 2.5; if (t < 0) continue; const x = noise(i, 2, 31) * lw + Math.sin(t * 3 + i) * 6, y = (t * (26 + (i % 5) * 7)) % (lh + 20) - 10; c.fillStyle = ['#e2452e', '#ffd84a', '#3e9dd0', '#63c068', '#ffffff', '#ff8fb8'][i % 6]; c.fillRect(Math.round(x), Math.round(y), (i + Math.floor(t * 6)) % 3 ? 2 : 1, 2); }
    // Weather, then the time of day. A day lasts two and a half minutes whatever the game speed, so nothing flickers.
    const veil = (tone, how = 'multiply') => { c.globalCompositeOperation = how; c.fillStyle = tone; c.fillRect(0, 0, lw, lh); c.globalCompositeOperation = 'source-over'; };
    if (weather === 'cloud' || weather === 'wind') for (let i = 0; i < 4; i++) { const a = 150 + i * 30, x = ((noise(i, 1, 51) * 900 + time * (weather === 'wind' ? 26 : 9)) % (lw + 400)) - 200, y = noise(i, 2, 51) * lh; c.fillStyle = '#17324422'; for (let j = -30; j < 30; j += 2) { const w = a * Math.sqrt(1 - (j / 30) ** 2) * (0.85 + noise(i, j, 52) * 0.15); c.fillRect(Math.round(x - w / 2), Math.round(y + j), Math.round(w), 2); } }
    if (!wet && weather !== 'wind' && !extra.confetti) for (let i = 0; i < 5; i++) { const t = time * 15 + noise(i, 3, 61) * 1400, x = Math.round((t % (lw + 300)) - 60 - (i % 3) * 8), y = Math.round(lh * 0.16 + Math.floor(t / (lw + 300)) % 3 * 34 + Math.abs((i % 3) - 1) * 7 + Math.sin(time + i) * 3), f = Math.floor(time * 5 + i) % 3; c.fillStyle = '#1c2b2b30'; c.fillRect(x - 2, y + 46, 5, 1); c.fillStyle = INK; c.fillRect(x - 1, y, 3, 1); c.fillRect(x - 4, y - (f ? 1 : -1), 3, 1); c.fillRect(x + 2, y - (f ? 1 : -1), 3, 1); c.fillStyle = '#ffffff'; c.fillRect(x, y, 1, 1); }
    if (wet) { veil(weather === 'storm' ? '#93a7bd' : '#b9cbd8'); const n = weather === 'storm' ? 190 : 120; for (let i = 0; i < n; i++) { const sp = 190 + (i % 4) * 40, y = Math.floor((noise(i, 2, 71) * lh + time * sp) % (lh + 12)) - 8, x = Math.floor((((noise(i, 1, 71) * lw - y * 0.25) % lw) + lw) % lw); c.fillStyle = i % 3 ? '#d6ecfa99' : '#ffffffaa'; c.fillRect(x, y, 1, 4); c.fillRect(x - 1, y + 4, 1, 3); } for (let i = 0; i < n / 3; i++) { const k = Math.floor(time * 4 + i * 0.37), x = Math.floor(noise(i, k, 72) * lw), y = Math.floor(noise(i, k, 73) * lh); c.fillStyle = '#e6f5fb88'; c.fillRect(x - 2, y, 2, 1); c.fillRect(x + 1, y, 2, 1); } }
    else if (weather === 'heat') veil('#fff0c8'); else if (weather === 'frost') veil('#dcecff');
    const hour = ((time + 30) % 150) / 150, ramp = (a, b) => Math.max(0, Math.min(1, (hour - a) / (b - a))), sunset = Math.min(ramp(0.56, 0.66), 1 - ramp(0.72, 0.8)), sunrise = Math.min(ramp(0.9, 0.94), 1 - ramp(0.95, 1)), night = extra.night ? 1 : play ? 0 : Math.min(ramp(0.7, 0.78), 1 - ramp(0.9, 0.96)), tint = (to, k) => '#' + to.map((n) => Math.round(255 - (255 - n) * k).toString(16).padStart(2, '0')).join('');
    if (sunset > 0) veil(tint([255, 196, 150], sunset * (play ? 0.6 : 1))); if (sunrise > 0) veil(tint([255, 214, 200], sunrise)); if (night > 0) {
      veil(tint([104, 122, 184], night)); c.globalCompositeOperation = 'lighter'; const glow = (u, v, r) => { for (const [k, a] of [[1, 0.035], [0.88, 0.04], [0.76, 0.045], [0.64, 0.05], [0.52, 0.055], [0.4, 0.06], [0.28, 0.06]]) { c.fillStyle = `rgba(255,176,74,${a * night})`; const h = Math.round(r * k * 0.55); for (let j = -h; j <= h; j++) { const w = Math.round(r * k * Math.sqrt(1 - (j / (h + 0.5)) ** 2)); c.fillRect(u - w, v + j, w * 2, 1); } } };
      if (fest === 3) for (const q of all) if (q.art === G.festive(3)) { const [u, v] = at(q.x, q.y); if (u > -60 && v > -40 && u < lw + 60 && v < lh + 60) glow(u, v - 26, 40); } for (const q of things) if (q.k === 'lantern' || KINDS[q.k]?.shop) { const [u, v] = at(q.x + 0.5, q.y + 0.5); if (u > -60 && v > -40 && u < lw + 60 && v < lh + 60) glow(u, v - 6, q.k === 'lantern' ? 44 : 34); } const [a, b] = G.hallSize(s); { const [u, v] = at(a / 2, -b / 2); glow(u, v, Math.round((a + b) * 9)); } for (const id of ['rooms', 'museum', 'school', 'stand']) if (G.done(s, id)) { const [u, v] = at(...G.lotOf(id)); if (u > -90 && v > -60 && u < lw + 90 && v < lh + 90) glow(u, v - 16, id === 'stand' ? 70 : 84); } if (extra.night && extra.stage) { const [u, v] = at(...extra.stage); glow(u, v - 8, 170); } c.globalCompositeOperation = 'source-over';
    }
    // Fireworks: three rockets a second, each bursting into a ring that falls and fades
    if (extra.fireworks !== undefined) for (let k = Math.floor(extra.fireworks / 0.32), n = Math.max(0, k - 8); n <= k; n++) {
      const t = extra.fireworks - n * 0.32, x = lw * (0.12 + noise(n, 1, 81) * 0.76), top = lh * (0.1 + noise(n, 2, 81) * 0.3), tone = ['#ffd84a', '#ff6b5a', '#7fd0ff', '#8dea8a', '#ff9fd0', '#ffffff'][Math.floor(noise(n, 3, 81) * 6)];
      if (t < 0.7) { const y = lh * 0.75 + (top - lh * 0.75) * (1 - (1 - t / 0.7) ** 2); c.fillStyle = '#ffe9a8'; c.fillRect(Math.round(x), Math.round(y), 1, 4); continue; }
      const a = t - 0.7; if (a > 1.7) continue; for (let i = 0; i < 72; i++) { const ring = [1, 0.72, 0.42][i % 3], w = (i / 72) * Math.PI * 2, far = (38 + noise(n, 4, 81) * 30) * ring * (1 - Math.exp(-a * 3.2)); if (a > 1 && (i + Math.floor(a * 14)) % 3) continue; c.fillStyle = i % 5 ? tone : '#ffffff'; const q = a < 1 ? 2 : 1; c.fillRect(Math.round(x + Math.cos(w) * far), Math.round(top + Math.sin(w) * far + a * a * 9), q, q); }
    }
    // Petals, leaves and snow
    if (when !== 'Summer' && !(wet && when !== 'Winter')) { const n = when === 'Winter' ? (weather === 'sun' ? 30 : 110) : 26, tones = { Spring: ['#ffd3e3', '#ffa9c8'], Autumn: ['#f0692c', '#ffc453'], Winter: ['#ffffff', '#e6f5fb'] }[when]; for (let i = 0; i < n; i++) { const fall = 9 + (i % 5) * 4, x = Math.floor((((noise(i, 1, 7) * lw + Math.sin(time * 0.8 + i) * 12 + time * (when === 'Winter' ? 3 : 9)) % lw) + lw) % lw), y = Math.floor((noise(i, 2, 7) * lh + time * fall) % lh); c.fillStyle = tones[i % 2]; c.fillRect(x, y, i % 3 ? 2 : 1, i % 2 ? 2 : 1); } }

    out.setTransform(1, 0, 0, 1, 0, 0); out.imageSmoothingEnabled = false; out.drawImage(lo, 0, 0, lw * big, lh * big);
    // Words go on afterwards at full size, or they would be unreadable.
    const on = (x, y, z) => at(x, y, z).map((q) => q * big), u1 = Math.max(1, Math.min(big, Math.round(2 * dpr))), font = (n) => `${n * u1}px "Jersey 15", sans-serif`; out.textAlign = 'center'; out.textBaseline = 'alphabetic';
    if (!extra.quiet && big >= 2) for (let p = 0; p < s.plots.length; p++) if (G.beside(s, p)) { const [x, y] = on((p % G.ACROSS) * PLOT + 6, Math.floor(p / G.ACROSS) * PLOT + 6); out.fillStyle = INK; out.font = `${10 * big}px "Jersey 15", sans-serif`; out.fillText('For sale', x, y - 31 * big); out.fillStyle = '#a92d22'; out.fillText(`${G.plotPrice(s).toLocaleString('en-US')} G`, x, y - 21 * big); }
    if (more && big >= 2) { const [x, y] = on(...post), short = more.why.startsWith('Needs') ? more.why : `${more.cost.toLocaleString('en-US')} G`; out.fillStyle = INK; out.font = `${10 * big}px "Jersey 15", sans-serif`; out.fillText('Extend', x, y - 31 * big); out.fillStyle = '#a92d22'; out.fillText(short, x, y - 21 * big); }
    for (const q of extra.labels || []) { const [x, y] = on(...q.at); out.font = font(q.big ? 15 : 11); out.lineJoin = 'miter'; out.lineWidth = 4 * u1; out.strokeStyle = INK; out.strokeText(q.text, x, y); out.fillStyle = q.colour || '#ffffff'; out.fillText(q.text, x, y); }
    for (const p of team) if (p.say) { const [x, y] = on(p.x, p.y), top = y - (29 + 3) * big, h = 14 * u1; out.font = font(11); const tw = Math.ceil(out.measureText(p.say.text).width / u1 / 2) * u1 + 6 * u1, box = (dx, dy, col) => { out.fillStyle = col; out.fillRect(x - tw - dx, top - h - dy + u1, (tw + dx) * 2, h + dy * 2 - u1 * 2); out.fillRect(x - tw - dx + u1, top - h - dy, (tw + dx) * 2 - u1 * 2, h + dy * 2); }; box(u1, u1, INK); box(0, 0, '#ffffff'); out.fillStyle = INK; out.fillRect(x - 3 * u1, top, 6 * u1, 2 * u1); out.fillRect(x - 2 * u1, top + 2 * u1, 4 * u1, u1); out.fillRect(x - u1, top + 3 * u1, 2 * u1, u1); out.fillStyle = '#ffffff'; out.fillRect(x - 2 * u1, top - u1, 4 * u1, 2 * u1 + u1); out.fillRect(x - u1, top + 2 * u1, 2 * u1, u1); out.fillStyle = p.say.good ? '#2f49c9' : '#c02f2f'; out.fillText(p.say.text, x, top - 4 * u1); }
    for (const q of w.pops) { if (q.age < 0 || play) continue; const [x, y] = on(q.x, q.y), rise = Math.round(q.age * 14) * big; out.globalAlpha = q.age > 1.1 ? 0.5 : 1; if (q.heart) { const im = G.badge('heart').im; out.drawImage(im, x - 7 * big, y - 42 * big - rise, 10 * big, 10 * big); } else { out.font = font(12); out.lineJoin = 'miter'; out.lineWidth = 3 * u1; out.strokeStyle = INK; out.strokeText(q.text, x, y - 34 * big - rise); out.fillStyle = '#ffe36a'; out.fillText(q.text, x, y - 34 * big - rise); } out.globalAlpha = 1; }
  }
  // ---- Colouring the land by what happens there
  const warm = document.createElement('canvas'); warm.width = GW; warm.height = GH; const wc = warm.getContext('2d'); let warmKey = '';
  function heatmap(s, kind) {
    grow(warm); const key = `${N}|${kind}|${R}|${s.rev}|${kind === 'height' ? '' : `${Math.floor(s.clock * 40)}|${s.month}`}`; if (key === warmKey) return; warmKey = key; wc.clearRect(0, 0, GW, GH);
    if (kind === 'height') return contours(s); const data = kind === 'beauty' ? G.scenic(s) : s.heat[kind], top = [...data].map(Math.abs).filter((n) => n > 0.01).sort((a, b) => a - b), most = top[Math.floor(top.length * 0.95)] || 1, ramp = kind === 'joy' || kind === 'land' ? (t) => (t > 0 ? ['#d8f5a0', '#8be05a', '#3fbf4a', '#1f8f3f'] : ['#ffd9a0', '#ff9d5a', '#ef5a3a', '#b02a22'])[Math.min(3, Math.floor(Math.abs(t) * 4))] : kind === 'beauty' ? (t) => ['#dff2ff', '#a8d4ff', '#a78bf0', '#e05ad0'][Math.min(3, Math.floor(t * 4))] : (t) => ['#fff2a8', '#ffd23a', '#ff8f2a', '#e0341f'][Math.min(3, Math.floor(t * 4))];
    for (let i = 0; i < data.length; i++) { const n = data[i] / most; if (Math.abs(n) < 0.03) continue; const [a, b] = VT(i % N, Math.floor(i / N)), [u, v] = isoV(a, b); wc.fillStyle = ramp(Math.max(-0.99, Math.min(0.99, n))); for (let j = 0; j < TH * 2; j++) { const w = j < TH ? (j + 1) * 2 : (TH * 2 - j) * 2; wc.fillRect(u + OX - w, v + OY + j, w * 2, 1); } }
  }
  /** Height as a surveyor draws it: a line for every step, and deeper colour the higher the land. */
  function contours(s) {
    const P = (x, y) => { const [u, v] = iso(x, y); return [u + OX, v + OY - (hills ? G.lift(s, x, y) * RISE : 0)]; }, tone = ['', '#fff2a866', '#ffd23a66', '#ff9d3a73', '#e8602a7a', '#b0302a80'];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const n = G.high(s, x, y); if (!n) continue; wc.fillStyle = tone[Math.max(0, Math.round(n))] || '#00000000'; wc.beginPath(); [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]].forEach(([a, b], i) => wc[i ? 'lineTo' : 'moveTo'](...P(a, b))); wc.fill(); }
    const e = 0.5, line = new Path2D(); for (let y = 0; y < N; y += e) for (let x = 0; x < N; x += e) { const c4 = [[x, y], [x + e, y], [x + e, y + e], [x, y + e]], h = c4.map(([a, b]) => G.lift(s, a, b)), top = Math.max(...h); for (let l = Math.max(0.5, Math.ceil(Math.min(...h) - 0.5) + 0.5); l <= top; l++) { const cut = []; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; if (h[i] >= l !== h[j] >= l) { const t = (l - h[i]) / (h[j] - h[i]); cut.push(P(c4[i][0] + (c4[j][0] - c4[i][0]) * t, c4[i][1] + (c4[j][1] - c4[i][1]) * t)); } } for (let i = 0; i + 1 < cut.length; i += 2) { line.moveTo(...cut[i]); line.lineTo(...cut[i + 1]); } } }
    wc.lineWidth = 2; wc.strokeStyle = '#5b2a1a'; wc.stroke(line);
  }
  /** Where a festival puts its decorations: on the water for the harbour, beside greens and tees for everyone else. */
  const dressing = (s) => G.memo(s, `fest${s.fair.n}`, () => {
    if (s.fair.n === 0) { const wet = s.grid.flatMap((k, i) => (k === 'pond' ? [[i % N, Math.floor(i / N)]] : [])).filter(([x, y]) => noise(x, y, 46) > 0.55); if (wet.length > 2) return wet.slice(0, 40).map(([x, y]) => [x + 0.5, y + 0.6]); }
    const out = []; for (const h of s.holes) for (const [p, list] of [[h.cup, [[2.6, -1.6], [-2.4, 2.2], [-2.7, -1.4], [2.2, 2.6]]], [h.tee, [[1.6, 0.4], [-0.4, 1.7]]]]) { let n = 0; for (const [a, b] of list) { const x = p[0] + 0.5 + a, y = p[1] + 0.5 + b, k = G.kindAt(s, x, y); if (n < 2 && G.inside(Math.floor(x), Math.floor(y)) && ['rough', 'fairway', 'path', 'heather'].includes(k)) { out.push([x, y]); n++; } } } return out;
  });
  const INKS = { '.': 0, f: '#8fd848', g: '#c2ec74', b: '#f0d79a', p: '#349fe2', a: '#d9a77c', e: '#79d6c6', l: '#ff8fb8', h: '#a05cae', r: '#9aa6ad', d: '#4f9a3c', t: '#1f6b30', s: '#e2452e', o: '#8a70cf' };
  /** A course from the museum's album, painted from one letter a tile. */
  function miniature(canvas, p, site) {
    const N = Math.round(Math.sqrt(p.g.length));
    canvas.width = N * 6; canvas.height = N * 3; const q = canvas.getContext('2d'), im = q.createImageData(N * 6, N * 3), d = new Uint32Array(im.data.buffer), land = (LANDS[site] || LAND).Summer, back = ink(SEA[site] || '#2b8fd0'); for (let j = 0; j < N * 3; j++) for (let i = 0; i < N * 6; i++) { const u = (i + 0.5 - N * 3) / 3, v = (j + 0.5) / 1.5, x = Math.floor((u + v) / 2), y = Math.floor((v - u) / 2), k = x < 0 || y < 0 || x >= N || y >= N ? '' : p.g[y * N + x]; d[j * N * 6 + i] = !k || (site === 'pacific' && k === 'p') ? back : k === '.' ? ink(land[(x + y) & 1]) : ink(INKS[k] || land[0]); } q.putImageData(im, 0, 0);
    const at2 = ([x, y]) => [(x - y) * 3 + N * 3, (x + y) * 1.5]; q.lineWidth = 1.5; for (const [tee, cup, bend, bend2] of p.holes) { q.strokeStyle = '#ffffff'; q.beginPath(); G.line({ tee, cup, ...(bend ? { bend } : {}), ...(bend2 ? { bend2 } : {}) }).pts.forEach((z, i) => q[i ? 'lineTo' : 'moveTo'](...at2(z))); q.stroke(); const [a, b] = at2(mid(cup)); q.fillStyle = '#e2452e'; q.fillRect(a - 2, b - 2, 4, 4); }
  }
  /** The part of the picture that holds our land and half a plot beyond: left, top, width and height. */
  function frame(s) { let n = 0; s.plots.forEach((v, p) => { if (v) n = Math.max(n, (p % G.ACROSS) + 1, Math.floor(p / G.ACROSS) + 1); }); n = Math.min(N, n * PLOT + PLOT / 2); const q = [[0, -DEEP], [n, -DEEP], [n, n], [0, n]].map(([x, y]) => iso(x, y)), u = q.map((p) => p[0] + OX), v = q.map((p) => p[1] + OY); return [Math.min(...u), Math.min(...v), Math.max(...u) - Math.min(...u), Math.max(...v) - Math.min(...v)]; }
  /** Our club, small. Returns how to turn a point on it back into the camera's position. */
  const settled = () => !todo.length;
  function chart(canvas, w, cam, size, lens) {
    strips(w.s);
    const s = w.s, [fx, fy, fw, fh] = frame(s), k = canvas.width / fw, q = canvas.getContext('2d'), P = (x, y) => { const [u, v] = iso(x, y); return [(u + OX - fx) * k, (v + OY - fy) * k]; }; canvas.height = Math.ceil(fh * k);
    q.imageSmoothingEnabled = true; q.clearRect(0, 0, canvas.width, canvas.height); q.drawImage(hills ? raised : base, fx, fy, fw, fh, 0, 0, canvas.width, canvas.height); if (lens && lens !== 'route') { heatmap(s, lens); q.globalAlpha = 0.75; q.drawImage(warm, fx, fy, fw, fh, 0, 0, canvas.width, canvas.height); q.globalAlpha = 1; }
    const [hw, hd] = G.hallSize(s); q.fillStyle = '#e2452e'; q.beginPath(); [[0, 0], [hw, 0], [hw, -hd], [0, -hd]].forEach(([x, y], i) => q[i ? 'lineTo' : 'moveTo'](...P(x, y))); q.fill(); for (const [id, l] of Object.entries(G.LOTS)) if (G.done(s, id)) { q.fillStyle = '#8a4bc0'; q.beginPath(); [[l.x, l.y], [l.x + l.w, l.y], [l.x + l.w, l.y + l.d], [l.x, l.y + l.d]].forEach(([x, y], i) => q[i ? 'lineTo' : 'moveTo'](...P(x, y))); q.fill(); }
    s.holes.forEach((h, i) => { const a = P(...mid(h.tee)), b = P(...mid(h.cup)); q.lineWidth = 2; q.strokeStyle = '#ffffff'; q.beginPath(); G.line(h).pts.forEach((p, n) => q[n ? 'lineTo' : 'moveTo'](...P(...p))); q.stroke(); q.fillStyle = '#e2452e'; q.fillRect(b[0] - 2, b[1] - 2, 4, 4); });
    q.font = '15px "Jersey 15", sans-serif'; q.textAlign = 'center'; q.lineWidth = 3; q.strokeStyle = INK; q.fillStyle = '#ffe36a'; s.holes.forEach((h, i) => { const [x, y] = P(...mid(h.tee)); q.strokeText(i + 1, x, y + 5); q.fillText(i + 1, x, y + 5); });
    q.fillStyle = '#2f49c9'; for (const p of w.on) { const [x, y] = P(p.x, p.y); q.fillRect(x - 1, y - 1, 3, 3); }
    const vw = size[0] / cam.z, vh = size[1] / cam.z; q.strokeStyle = '#ffffff'; q.lineWidth = 2; q.strokeRect((cam.x - vw / 2 + OX - fx) * k, (cam.y - vh / 2 + OY - fy) * k, vw * k, vh * k);
    return (x, y) => [x / k - OX + fx, y / k - OY + fy];
  }
  /** Pictures for the menus. The canvas is small and CSS enlarges it. */
  function icon(canvas, k, s) { const was = R; face4(0); try { paintIcon(canvas, k, s); } finally { face4(was); } }
  function paintIcon(canvas, k, s) {
    if (KINDS[k].shape) { canvas.width = 52; canvas.height = 40; canvas.getContext('2d').drawImage(MOUND(KINDS[k].shape).im, 0, 0); return; }
    if (KINDS[k].hall || KINDS[k].group === 'Shops') {
      const t = KINDS[k].hall ? G.piece(k) : G.thing(k, season(s), 1), px = t.im.getContext('2d').getImageData(0, 0, t.w, t.h).data; let x0 = t.w, y0 = t.h, x1 = 0, y1 = 0; for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) if (px[(y * t.w + x) * 4 + 3] > 200) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
      const n = x1 - x0 <= 52 && y1 - y0 <= 40 ? 1 : 2; canvas.width = 52 * n; canvas.height = 40 * n; canvas.getContext('2d').drawImage(t.im, x0, y0, x1 - x0, y1 - y0, Math.round((52 * n - x1 + x0) / 2), Math.round((40 * n - y1 + y0) / 2), x1 - x0, y1 - y0); return;
    }
    const q = canvas.getContext('2d'); canvas.width = 52; canvas.height = 40; const h = THUMB[k] || 0; q.drawImage(swatch(k, s), 2, 14 + (h ? 2 : -4)); if (SHOPS(k)) { const t = G.thing(k, season(s), 1), z = WIDE.has(k) ? 0.75 : 1; q.imageSmoothingEnabled = false; q.drawImage(t.im, 26 - t.ox * z, 27 - t.oy * z + h, t.w * z, t.h * z); }
  }
  const MOUND = (by) => G.bake(`mound${by}`, () => { const p = new G.Px(52, 40, 26, 25), t = TURF.Summer; for (let x = -19; x <= 19; x++) { const h = by > 0 ? Math.round(12 * Math.cos((x / 19) * 1.57) ** 1.3) : 0; for (let y = -h; y <= Math.round((19 - Math.abs(x)) / 2.4); y++) p.set(x, y, y === -h ? '#b5f06a' : x < -4 - y / 2 ? t[0] : x < 8 ? t[1] : t[2]); } if (by < 0) for (let x = -14; x <= 14; x++) for (let y = -6; y <= Math.round((14 - Math.abs(x)) / 2); y++) if (Math.abs(x) + Math.abs(y) * 2 < 15) p.set(x, y, y < -2 ? '#8f5c32' : '#4a8f33'); const s = by > 0 ? 1 : -1, y0 = by > 0 ? -23 : -12; for (let j = 0; j < 5; j++) p.rect(-j, y0 + (s > 0 ? j : -j), j * 2 + 1, 1, '#fffaf0'); p.rect(-1, y0 + (s > 0 ? 5 : -9), 3, 5, '#fffaf0'); return p.outline(); });
  const WIDE = new Set(['flowers', 'heather', 'hedge', 'reeds']); // drawn to the size of a tile
  const THUMB = { pine: 9, maple: 7, birch: 9, ginkgo: 9, hedge: 1, reeds: 1, lantern: 5, bell: 7, vending: 2, restroom: 5, cafe: 4, proshop: 6, restaurant: 6, lodge: 12, bench: 0, flowers: 0, heather: 0, rock: 0 };
  const swatches = new Map();
  function swatch(k, s) {
    const key = `${s.site}|${k}|${season(s)}`; if (swatches.has(key)) return swatches.get(key); const g = { ...s, still: true, holes: [], grid: Array(N * N).fill('rough'), plots: Array(G.PLOTS).fill(1) }; if (!SHOPS(k)) g.grid[5 * N + 5] = k; const im = document.createElement('canvas'); im.width = 48; im.height = 24; const q = im.getContext('2d'), d = (survey(g), q.createImageData(48, 24)), o = new Uint32Array(d.data.buffer);
    for (let j = 0; j < 24; j++) for (let i = 0; i < 48; i++) { const px = Math.floor(((i - 24) * TW) / 24), py = Math.floor((j * TH) / 12) + TH * 10, [x, y] = unIso(px + 0.5, py + 0.5); // the tile at 5, 5
      if (Math.floor(x) === 5 && Math.floor(y) === 5) o[j * 48 + i] = ink(pixel(g, px, py, landOf(s), turfOf(s))); } q.putImageData(d, 0, 0); swatches.set(key, im); return im;
  }
  /** The picture in the frame: a champion holding the cup up, in the weather of the month. q: i, tier of cup or nothing, m month. */
  function photo(canvas, q) {
    const W = 112, H = 76, p = canvas.getContext('2d'), n = SEASONS[Math.floor((q.m % 12) / 3)], soil = (q.tier === 4 ? LANDS.azalea : LAND)[n], tree = (k, x, y) => { const g = G.thing(k, n, (x * 7) % 4); p.drawImage(g.im, x - g.ox, y - g.oy); }; canvas.width = W; canvas.height = H; p.fillStyle = n === 'Winter' ? '#b9d3e0' : n === 'Autumn' ? '#f3c98b' : '#8fd3f4'; p.fillRect(0, 0, W, H); p.fillStyle = '#ffffff90'; p.fillRect(14, 9, 20, 4); p.fillRect(20, 6, 10, 3); p.fillRect(80, 14, 22, 4);
    p.fillStyle = soil[2]; for (let x = 0; x < W; x++) p.fillRect(x, 38 + Math.round(Math.sin(x / 13) * 3), 1, H); for (const [k, x, y] of [['pine', 10, 52], ['birch', 30, 47], ['pine', 92, 48], [q.tier === 4 ? 'maple' : 'pine', 106, 55]]) tree(k, x, y); p.fillStyle = soil[0]; p.fillRect(0, 54, W, H); p.fillStyle = soil[3]; for (let i = 0; i < 16; i++) p.fillRect((i * 37) % W, 57 + ((i * 11) % 18), 2, 1);
    p.fillStyle = '#1c2b2b50'; p.fillRect(W / 2 - 9, 69, 18, 4); const g = G.golfer(art(q.i) + (q.tier === 4 ? '*' : ''), q.tier === undefined ? 'idle' : 'cheer1', false); p.drawImage(g.im, W / 2 - g.ox, 71 - g.oy); if (q.tier !== undefined) { const u = G.cup(Math.max(0, q.tier)); p.drawImage(u.im, W / 2 - u.ox, 71 - 25 - u.oy); }
  }
  function face(canvas, i) { canvas.width = 24; canvas.height = 24; const sp = G.golfer(art(i), typeof i === 'string' && !i.startsWith('rival') ? 'idle' : 'stand', true), b = G.BODIES[art(i)], w = b.art.trim().split('\n'); canvas.getContext('2d').drawImage(sp.im, 12 - sp.ox + b.legs - Math.round(w[0].length / 2), 3 - (sp.oy - 5 - w.length)); }
  function badge(canvas, k) { canvas.width = canvas.height = 10; canvas.getContext('2d').drawImage(G.badge(k).im, 0, 0); }
  function drawSky(canvas, k) { const t = G.skyIcon(k); canvas.width = t.w; canvas.height = t.h; canvas.getContext('2d').drawImage(t.im, 0, 0); }
  /** Pixels a point is lifted by the hill it stands on, and the point of ground under a spot on the screen. */
  const rise = (s, x, y) => (s.high ? G.lift(s, x, y) * RISE : 0);
  function pickAt(s, u, v) { if (G.hilly(s)) for (let h = G.TOP * RISE; h > (s.low || 0) * RISE; h--) { const [x, y] = unIso(u, v + h); if (G.lift(s, x, y) * RISE >= h - 0.5) return [x, y]; } return unIso(u, v); }
  /** A little plan of a green or fairway, tee at the bottom. */
  function outline(canvas, part, k, flip) {
    canvas.width = 38; canvas.height = 30; const q = canvas.getContext('2d'), side = +flip ? -1 : 1; q.fillStyle = '#4fae3a'; q.fillRect(0, 0, 38, 30);
    if (part === 'green') { q.translate(19, 15); q.scale(4.6, 4.6); const pts = G.greenEdge({ k, at: [0, 0], turn: -Math.PI / 2, flip: side < 0 }).map(([x, y]) => [x - 0.5, y - 0.5]), path = () => { q.beginPath(); pts.forEach((p, i) => q[i ? 'lineTo' : 'moveTo'](...p)); q.closePath(); }; q.fillStyle = q.strokeStyle = '#7cc23f'; q.lineWidth = 0.7; q.lineJoin = 'round'; path(); q.stroke(); q.fillStyle = '#c2ec74'; path(); q.fill(); q.setTransform(1, 0, 0, 1, 0, 0); q.fillStyle = INK; q.fillRect(19, 9, 1, 7); q.fillStyle = '#e2452e'; q.fillRect(20, 9, 4, 3); return; }
    const n = 13, p = G.FAIRWAYS[k].cut; for (let x = 0; x < 30; x++) for (let y = 0; y < 38; y++) { const d = (x / 30) * n, v = ((y - 19) / 3.6) * side; if (d < 1.9) continue; const [w, c, island] = p(d, 6.4, n); if (d < n - 1.6 && Math.abs(v - c) < w * Math.sqrt(Math.min(1, (d - 1.9) / 1)) && !(island > 0 && Math.abs(v - c) < island)) { q.fillStyle = (x >> 2) & 1 ? '#8ed34f' : '#9fdd5c'; q.fillRect(y, 29 - x, 1, 1); } } q.fillStyle = '#d2ee8f'; q.beginPath(); q.arc(19, 4, 4, 0, 7); q.fill(); q.fillStyle = '#e2452e'; q.fillRect(20, 1, 3, 2); q.fillStyle = INK; q.fillRect(19, 1, 1, 4); q.fillStyle = '#ffffff'; q.fillRect(17, 27, 5, 2);
  }
  Object.assign(G, { outline, miniature, drawSky, iso, unIso, rise, pickAt, heading, toView: V, fromView: U, chart, settled, face4, facing: () => R, scene, icon, face, photo, drawBadge: badge, season });
})();
