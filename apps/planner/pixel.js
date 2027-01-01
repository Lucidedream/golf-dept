// A tiny pixel painter and every sprite made with it. No smoothing, no image files.
(() => {
  const G = globalThis.G, TW = 24, TH = 12, TZ = 22, cache = new Map([['shade', 0x5c2b2b1c], ['shade2', 0x402b2b1c]]); // the two shades are see-through
  const colour = (s) => (0xff000000 | (parseInt(s.slice(5, 7), 16) << 16) | (parseInt(s.slice(3, 5), 16) << 8) | parseInt(s.slice(1, 3), 16)) >>> 0;
  const ink = (s) => { let v = cache.get(s); if (v === undefined) cache.set(s, (v = colour(s))); return v; };
  const noise = (x, y, n = 0) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(n, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const at = (x, y, z = 0) => [Math.round((x - y) * TW), Math.round((x + y) * TH - z * TZ)];
  const INK = '#1c2b2b';

  class Px {
    /** ox, oy: where the sprite's own 0, 0 sits inside the picture. */
    constructor(w, h, ox, oy) { this.w = w; this.h = h; this.ox = ox; this.oy = oy; this.d = new Uint32Array(w * h); }
    set(x, y, c) { x = Math.round(x) + this.ox; y = Math.round(y) + this.oy; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c ? ink(c) : 0; }
    has(x, y) { x += this.ox; y += this.oy; return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[y * this.w + x] !== 0; }
    rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
    line(a, b, c) { let [x, y] = a.map(Math.round); const [u, v] = b.map(Math.round), dx = Math.abs(u - x), dy = -Math.abs(v - y), sx = x < u ? 1 : -1, sy = y < v ? 1 : -1; let e = dx + dy; for (;;) { this.set(x, y, c); if (x === u && y === v) return this; const q = 2 * e; if (q >= dy) { e += dy; x += sx; } if (q <= dx) { e += dx; y += sy; } } }
    poly(p, c, edge = INK) {
      const ys = p.map((q) => q[1]);
      if (c) for (let y = Math.min(...ys); y <= Math.max(...ys); y++) { const xs = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if (a[1] <= y !== b[1] <= y) xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])); }); xs.sort((a, b) => a - b); for (let i = 0; i < xs.length; i += 2) for (let x = Math.round(xs[i]); x <= Math.round(xs[i + 1]); x++) this.set(x, y, c); }
      if (edge) p.forEach((a, i) => this.line(a, p[(i + 1) % p.length], edge)); return this;
    }
    oval(x, y, rx, ry, c) { for (let j = -Math.ceil(ry); j <= ry; j++) for (let i = -Math.ceil(rx); i <= rx; i++) if ((i / (rx + 0.3)) ** 2 + (j / (ry + 0.3)) ** 2 <= 1) this.set(x + i, y + j, typeof c === 'function' ? c(i, j) : c); return this; }
    rows(text, x, y, flip) { const list = Array.isArray(text) ? text : text.trim().split('\n'), w = Math.max(...list.map((r) => r.length)); list.forEach((r, j) => [...r].forEach((q, i) => { if (q !== '.' && G.INKS[q]) this.set(x + (flip ? w - 1 - i : i), y + j, G.INKS[q]); })); return this; }
    outline(c = INK) { const was = [...this.d], on = (x, y) => x >= 0 && y >= 0 && x < this.w && y < this.h && was[y * this.w + x] >>> 24 === 255; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (was[y * this.w + x] >>> 24 !== 255 && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) this.d[y * this.w + x] = ink(c); return this; }
    done() { const im = document.createElement('canvas'); im.width = this.w; im.height = this.h; const q = im.getContext('2d'), data = q.createImageData(this.w, this.h); new Uint32Array(data.data.buffer).set(this.d); q.putImageData(data, 0, 0); return { im, ox: this.ox, oy: this.oy, w: this.w, h: this.h }; }
  }
  const baked = new Map(), bake = (key, make) => { let s = baked.get(key); if (!s) baked.set(key, (s = make().done())); return s; };

  // ---- Golfers
  const LEG = ['.kwk..', '.kwk..', '.krk..', 'kkkkkk', 'kgwwwk', 'kkkkkk'];
  /** pose: stand, walk1, walk2, aim, back, hit, thru, cheer1, cheer2. Feet are at 0, 0. */
  const POSES = {
    stand: { l: [-11, -11], r: [10, -10], club: [-12, -1] }, walk1: { l: [-11, -12], r: [10, -9], club: [-13, -2], lift: 1 }, walk2: { l: [-10, -10], r: [11, -12], club: [-11, -1], lift: 2 },
    aim: { l: [8, -9], r: [11, -10], club: [17, -1] }, back: { l: [-9, -20], r: [-6, -22], club: [-3, -35], tilt: -1 }, hit: { l: [10, -10], r: [12, -11], club: [20, -2], tilt: 1 }, thru: { l: [10, -21], r: [7, -23], club: [-1, -35], tilt: 1 },
    cheer1: { l: [-12, -23], r: [11, -23] }, cheer2: { l: [-12, -26], r: [11, -26], up: 2 },
  };
  const golfer = (name, pose, left) => bake(`${name}|${pose}|${left}`, () => {
    const b = G.BODIES[name], p = POSES[pose], p0 = new Px(64, 56, 32, 50), rows = b.art.trim().split('\n'), flip = left && !b.text, w = rows[0].length, mid = flip ? w - 1 - b.legs : b.legs, top = -5 - rows.length - (p.up || 0), tilt = p.tilt || 0;
    LEG.forEach((r, j) => { p0.rows([r], -6, -6 + j - (p.lift === 1 ? 2 : 0) - (p.up || 0), false); p0.rows([r], 1, -6 + j - (p.lift === 2 ? 2 : 0) - (p.up || 0), false); });
    const arm = (from, to) => { for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) p0.line([from[0] + dx, from[1] + dy], [to[0] + dx, to[1] + dy], INK); p0.line(from, to, G.INKS.r); };
    const glove = ([x, y]) => { p0.rect(x - 2, y - 1, 5, 3, INK).rect(x - 1, y - 2, 3, 5, INK).rect(x - 1, y - 1, 3, 3, G.INKS.w); };
    const shaft = () => { if (!p.club) return; const hand = p.r[0] > 0 && pose !== 'stand' && !pose.startsWith('walk') ? p.r : p.l; p0.line([hand[0] + 1, hand[1]], [p.club[0] + 1, p.club[1]], INK); p0.line(hand, p.club, G.INKS.s); p0.rect(p.club[0] - 1, p.club[1] - 1, 4, 3, INK).rect(p.club[0], p.club[1], 2, 1, G.INKS.s); };
    const both = p.l[0] * p.r[0] > 0, side = p.l[0] > 0 ? 6 : -6;
    if (both && p.tilt) { shaft(); arm([side, -15], p.l); arm([side, -15], p.r); }
    if (!b.wings || p.club) { if (!both) { arm([-6, -14], p.l); arm([6, -14], p.r); } }
    rows.forEach((r, j) => p0.rows([r], -mid + Math.round(tilt * (1 - j / rows.length) * 2), top + j, flip));
    if (both && !p.tilt) { arm([4, -13], p.l); arm([6, -13], p.r); }
    if (!(both && p.tilt)) shaft(); if (!b.wings || p.club) { glove(p.l); glove(p.r); } return p0;
  });

  // ---- Plants
  const LEAVES = { Spring: ['#1d6b34', '#2f9440', '#53bb45', '#9be052'], Summer: ['#145a30', '#22853a', '#3dab3e', '#86d548'], Autumn: ['#8a3a17', '#c65a1d', '#ec8a2b', '#ffc453'], Winter: ['#2b5b62', '#5a9199', '#c6e3e6', '#ffffff'] };
  const BLOOM = { Spring: ['#b04a78', '#ea86ad', '#ffb9d0', '#ffe9f0'], Summer: ['#1b6a3c', '#35a04a', '#6ecb4d', '#b9ee66'], Autumn: ['#8f1f1b', '#cc3a22', '#f0692c', '#ffab4a'], Winter: ['#47707d', '#86b2bd', '#dceff1', '#ffffff'] };
  /** Small overlapping leaf clumps, lit from the top left. */
  function leafy(p, blobs, tones, seed) {
    const dark = ink(tones[0]), clumps = [];
    for (const [x, y, rx, ry] of blobs) { p.oval(x, y, rx, ry, tones[0]); const n = Math.round(rx * ry * 0.42); for (let i = 0; i < n; i++) { const a = noise(i, seed, 1) * 6.283, r = Math.sqrt(noise(i, seed, 2)) * 0.95; clumps.push([x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r, (Math.cos(a) * r * 0.45 + Math.sin(a) * r) * 0.9]); } }
    clumps.sort((a, b) => a[1] - b[1]).forEach(([x, y, low], i) => { const t = low < -0.35 ? 3 : low < 0.25 ? 2 : 1; p.rect(x - 1, y - 1, 3, 2, tones[Math.max(1, t - 1)]); p.set(x - 1, y - 1, tones[t]); p.set(x, y - 1, tones[t]); if (i % 3 === 0) p.set(x - 1, y - 2, tones[t]); p.set(x + 1, y + 1, tones[0]); });
    return dark;
  }
  const shadow = (p, x, y, rx, ry) => p.oval(x, y, rx, ry, (i, j) => ((i + j) & 1 ? 'shade' : 'shade2'));
  function trunk(p, h, w = 4) { p.rect(-w / 2 - 1, -h, w + 2, h + 1, INK).rect(-w / 2, -h, w, h, '#9a5f33').rect(-w / 2, -h, 1, h, '#c98a4e').rect(w / 2 - 1, -h, 1, h, '#6b3d22'); p.set(-w / 2 - 2, 0, INK); p.set(w / 2 + 1, 0, INK); }

  const THINGS = {
    // The umbrella pines that stand all over Bellwick: flat crowns on a bent trunk.
    pine(s, n) {
      const p = new Px(56, 66, 28, 58), t = LEAVES[s]; shadow(p, 2, 1, 15, 5);
      for (const [a, b, w] of [[[0, 0], [-2, -14], 3], [[-2, -14], [2, -30], 3], [[-1, -16], [-13, -23], 2], [[0, -19], [12, -26], 2]]) { for (let i = -1; i <= w; i++) p.line([a[0] + i, a[1]], [b[0] + i, b[1]], INK); for (let i = 0; i < w; i++) p.line([a[0] + i, a[1]], [b[0] + i, b[1]], i ? '#7a4a2a' : '#b57a45'); }
      leafy(p, [[-13, -26, 9, 4], [13, -29, 9, 4], [-6, -40, 12, 6], [7, -42, 13, 6], [0, -47, 11, 5]], t, n); return p.outline(INK);
    },
    maple(s, n) { const p = new Px(48, 58, 24, 50); shadow(p, 2, 1, 14, 5); trunk(p, 16); leafy(p, [[-9, -22, 9, 8], [9, -22, 9, 8], [0, -25, 12, 10], [-4, -34, 10, 8], [5, -33, 9, 8]], BLOOM[s], n + 7); return p.outline(INK); },
    flowers(s, n) {
      const p = new Px(56, 44, 28, 24), sets = [['#ffffff', '#ffd84a'], ['#ff5a4a', '#ffd0a8'], ['#ffc02e', '#fff0a0'], ['#ff8fb8', '#ffe2ee']], lot = s === 'Winter' ? [['#ffffff', '#bfe0ee'], ['#a8d4ec', '#ffffff']] : sets;
      for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) {
        const [u, v] = at((x + 0.5) / 5 - 0.5, (y + 0.5) / 4 - 0.5), [a, b] = lot[(y + n) % lot.length];
        p.rect(u - 3, v - 2, 6, 4, '#1e7a36').rect(u - 3, v - 3, 2, 2, '#4dbb46').rect(u + 2, v - 2, 1, 2, '#4dbb46'); p.rect(u - 2, v - 8, 5, 5, INK).rect(u - 1, v - 9, 3, 7, INK); p.rect(u - 1, v - 8, 3, 5, a).rect(u - 2, v - 7, 5, 3, a).set(u, v - 6, b); p.set(u - 1, v - 8, '#ffffff');
      } return p;
    },
    heather(s, n) { const p = new Px(56, 40, 28, 24), t = s === 'Winter' ? ['#5f5a7d', '#9a93b8', '#d6d2e6', '#ffffff'] : ['#5b2a66', '#8a449a', '#b96fc4', '#eeb2ec']; [[-10, -1], [0, -7], [10, -1], [0, 5], [-2, -1]].forEach(([x, y], i) => leafy(p, [[x, y - 3, 7, 5]], t, n * 9 + i)); return p.outline('#2b1a38'); },
    rock(s, n) {
      const p = new Px(56, 44, 28, 26); shadow(p, 2, 4, 20, 6);
      for (const [x, y, r] of [[-9, 0, 9], [9, -1, 7], [1, 7, 7]]) { p.poly([[x - r, y + 2], [x - r + 2, y - r + 3], [x - 1, y - r - 2], [x + r - 3, y - r + 1], [x + r, y + 2], [x + 2, y + 5], [x - r + 3, y + 5]], '#8f9ba3'); p.poly([[x - r + 3, y - r + 4], [x - 1, y - r - 1], [x + r - 4, y - r + 2], [x, y - 2]], s === 'Winter' ? '#ffffff' : '#c8d2d6', null); for (let i = 0; i < 12; i++) { const a = x - r + 3 + noise(i, n, r) * (r * 1.5), b = y - 2 + noise(i, n, r + 1) * 6; if (p.has(Math.round(a), Math.round(b))) p.set(a, b, i % 2 ? '#6f7c86' : '#a9b5bb'); } }
      return p;
    },
    bell() { const p = new Px(44, 56, 22, 48); shadow(p, 0, 1, 16, 5); for (const x of [-14, 11]) p.rect(x, -34, 4, 35, INK).rect(x + 1, -34, 2, 34, '#c9442b'); p.rect(-17, -39, 35, 6, INK).rect(-16, -38, 33, 4, '#e2452e').rect(-16, -38, 33, 1, '#ff8a66'); p.rect(-1, -33, 3, 4, INK); p.poly([[-5, -28], [5, -28], [8, -14], [10, -10], [-10, -10], [-8, -14]], '#ffb92e'); p.rect(-4, -27, 2, 12, '#fff0a0').rect(4, -25, 2, 13, '#c9781a'); p.rect(-10, -11, 21, 2, '#c9781a').rect(-2, -9, 4, 4, INK); return p; },
  };
  // ---- Buildings. Tile units, drawn back to front; x runs down to the right, y down to the left.
  const house = (p) => ({
    left(a, b, y, lo, hi, c, edge) { p.poly([at(a, y, lo), at(b, y, lo), at(b, y, hi), at(a, y, hi)], c, edge); return this; },
    right(x, a, b, lo, hi, c, edge) { p.poly([at(x, b, lo), at(x, a, lo), at(x, a, hi), at(x, b, hi)], c, edge); return this; },
    top(x0, y0, x1, y1, z, c) { p.poly([at(x0, y0, z), at(x1, y0, z), at(x1, y1, z), at(x0, y1, z)], c); return this; },
    box(x0, y0, x1, y1, h, l, r, t, base = 0) { this.left(x0, x1, y1, base, h, l).right(x1, y0, y1, base, h, r); if (t) this.top(x0, y0, x1, y1, h, t); return this; },
    boards(a, b, y, hi, c) { for (let z = 0.16; z < hi - 0.05; z += 0.19) { const [q, r] = [at(a, y, z), at(b, y, z)]; p.line([q[0] + 1, q[1]], [r[0] - 1, r[1]], c); } return this; },
    pane(a, b, y, lo, hi) { this.left(a, b, y, lo, hi, '#58b7e8'); const [q, r] = [at(a, y, hi), at(b, y, hi)]; p.line([q[0] + 1, q[1] + 2], [r[0] - 2, r[1] + 1], '#d6f3ff'); return this; },
    paneR(x, a, b, lo, hi) { return this.right(x, a, b, lo, hi, '#3d93c8'); },
    roof(x0, y0, x1, y1, h, r, [lit, mid, dark], gable) {
      const o = 0.08, m = (y0 + y1) / 2, a = at(x0 - o, y1 + o, h - 0.06), b = at(x1 + o, y1 + o, h - 0.06), c = at(x1 + o, m, h + r), d = at(x0 - o, m, h + r);
      p.poly([at(x1, y1, h), at(x1, y0, h), at(x1, m, h + r)], gable); p.poly([at(x1 + o, y0 - o, h - 0.06), at(x1 + o, y0 - o, h + 0.1), at(x1 + o, m, h + r + 0.1), c], dark); p.poly([a, b, c, d], mid);
      const n = Math.max(2, Math.round(Math.abs(a[1] - d[1]) / 4)); for (let i = 1; i < n; i++) { const t = i / n; p.line([a[0] + (d[0] - a[0]) * t + 1, a[1] + (d[1] - a[1]) * t], [b[0] + (c[0] - b[0]) * t - 1, b[1] + (c[1] - b[1]) * t], i === n - 1 ? lit : dark); } p.line(d, c, INK); return this;
    },
    awning(a, b, y, h, one, two) { const n = Math.max(3, Math.round((b - a) * 7)); for (let i = 0; i < n; i++) { const u = a + ((b - a) * i) / n, v = a + ((b - a) * (i + 1)) / n; p.poly([at(u, y, h), at(v, y, h), at(v, y + 0.2, h - 0.2), at(u, y + 0.2, h - 0.2)], i % 2 ? one : two, null); } p.poly([at(a, y, h), at(b, y, h), at(b, y + 0.2, h - 0.2), at(a, y + 0.2, h - 0.2)], null); return this; },
  });
  const GREEN = ['#63c068', '#2f9150', '#1c6a3b'], RED = ['#ff8058', '#e2452e', '#a92d22'], BLUE = ['#7fd0f0', '#3e9dd0', '#2670a0'], WALL = '#fff3d6', SIDE = '#e0c090', LAP = '#ecd9b0';
  const small = () => new Px(64, 90, 32, 58);
  Object.assign(THINGS, {
    bench() { const p = new Px(52, 40, 26, 24), q = house(p); shadow(p, 1, 3, 17, 5); q.box(-0.32, 0.02, -0.24, 0.16, 0.22, INK, INK).box(0.24, 0.02, 0.32, 0.16, 0.22, INK, INK); q.left(-0.4, 0.4, -0.08, 0.3, 0.6, '#d97b3a').left(-0.4, 0.4, -0.08, 0.44, 0.47, '#8f4a20', null); q.top(-0.4, -0.08, 0.4, 0.2, 0.25, '#f0a055').left(-0.4, 0.4, 0.2, 0.18, 0.25, '#a8582a'); return p; },
    vending() { const p = small(), q = house(p); shadow(p, 2, 4, 22, 8); q.box(-0.34, -0.3, 0.34, 0.26, 0.5, '#e2452e', '#a92d22', '#fff3d6').left(-0.26, 0.26, 0.26, 0.12, 0.38, '#fff3d6'); for (const [x, c] of [[-0.16, '#ffb92e'], [0, '#49ad5c'], [0.16, '#58b7e8']]) { const [u, v] = at(x, -0.02, 0.5); p.rect(u - 2, v - 7, 4, 7, INK).rect(u - 1, v - 6, 2, 5, c); } for (const x of [-0.36, 0.36]) p.line(at(x, 0.26), at(x, 0.26, 1.12), INK); p.line(at(0.36, -0.34, 0.5), at(0.36, -0.34, 1.12), INK); q.top(-0.42, -0.4, 0.42, 0.2, 1.16, '#2f9150').awning(-0.42, 0.42, 0.2, 1.16, '#fffaf0', '#e2452e'); return p; },
    restroom() { const p = small(), q = house(p); shadow(p, 2, 4, 24, 9); q.box(-0.38, -0.34, 0.38, 0.34, 0.75, WALL, SIDE).boards(-0.38, 0.38, 0.34, 0.75, LAP).left(-0.28, -0.08, 0.34, 0, 0.54, '#3e9dd0').left(0.08, 0.28, 0.34, 0, 0.54, '#e2452e').roof(-0.38, -0.34, 0.38, 0.34, 0.75, 0.5, BLUE, SIDE); return p; },
    cafe() { const p = small(), q = house(p); shadow(p, 2, 5, 27, 10); q.box(-0.44, -0.4, 0.42, 0.34, 0.9, WALL, SIDE, '#c9a06a').pane(-0.36, 0.04, 0.34, 0.2, 0.62).left(0.14, 0.34, 0.34, 0, 0.6, '#8f4a20').paneR(0.42, -0.24, 0.12, 0.26, 0.62).awning(-0.46, 0.44, 0.34, 0.9, '#fffaf0', '#e2452e'); const [u, v] = at(-0.02, -0.05, 0.95); p.rect(u - 6, v - 11, 12, 10, INK).rect(u - 5, v - 10, 10, 8, '#fffaf0').rect(u - 4, v - 9, 8, 3, '#8f4a20').rect(u + 6, v - 9, 4, 6, INK).rect(u + 6, v - 8, 2, 4, '#fffaf0'); return p; },
    proshop() { const p = small(), q = house(p); shadow(p, 2, 5, 28, 10); q.box(-0.45, -0.4, 0.43, 0.38, 0.78, WALL, SIDE).boards(-0.45, 0.43, 0.38, 0.78, LAP).pane(-0.37, 0.02, 0.38, 0.2, 0.58).left(0.14, 0.34, 0.38, 0, 0.58, '#e2452e').paneR(0.43, -0.2, 0.16, 0.24, 0.58).roof(-0.45, -0.4, 0.43, 0.38, 0.78, 0.55, GREEN, SIDE); const [u, v] = at(-0.36, 0, 1.28); p.rect(u, v - 16, 2, 17, INK).poly([[u + 2, v - 16], [u + 13, v - 12], [u + 2, v - 7]], '#ffb92e'); return p; },
    restaurant() { const p = small(), q = house(p); shadow(p, 2, 5, 29, 11); q.box(-0.47, -0.44, 0.45, 0.42, 0.88, '#f4d08c', '#cf9c56').boards(-0.47, 0.45, 0.42, 0.88, '#e0b56c'); for (const a of [-0.4, -0.13]) q.left(a, a + 0.2, 0.42, 0.24, 0.62, '#ffdf6a'); q.left(0.18, 0.36, 0.42, 0, 0.6, '#1c6a3b').right(0.45, -0.16, 0.18, 0.26, 0.62, '#ffdf6a').box(-0.3, -0.3, -0.14, -0.14, 1.75, '#c26a4a', '#8a4029', '#5a2a1c', 1).roof(-0.47, -0.44, 0.45, 0.42, 0.88, 0.58, RED, '#cf9c56'); return p; },
    lodge() { const p = new Px(64, 92, 32, 60), q = house(p); shadow(p, 2, 5, 29, 11); q.box(-0.47, -0.44, 0.46, 0.43, 1.45, WALL, SIDE).boards(-0.47, 0.46, 0.43, 1.45, LAP); for (const z of [0.22, 0.88]) { for (const a of [-0.4, -0.1, 0.2]) if (z > 0.5 || a !== -0.1) q.pane(a, a + 0.18, 0.43, z, z + 0.38); q.paneR(0.46, -0.16, 0.18, z, z + 0.38); } q.left(-0.1, 0.1, 0.43, 0, 0.52, '#e2452e').roof(-0.47, -0.44, 0.46, 0.43, 1.45, 0.58, GREEN, SIDE); return p; },
    // The clubhouse. Its clock has stopped at a quarter to four, as it always has.
    club() {
      const p = new Px(230, 176, 115, 112), q = house(p); shadow(p, 2, 12, 96, 34); q.top(-1.85, -1.5, 1.85, 1.75, 0.06, '#e9cfa2');
      q.box(-1.7, -1.2, 1.7, 0.85, 1.35, WALL, SIDE).boards(-1.7, 1.7, 0.85, 1.35, LAP); for (const a of [-1.55, -1.13, -0.71, 0.53, 0.95, 1.37]) { q.pane(a, a + 0.24, 0.85, 0.2, 0.62); q.pane(a, a + 0.24, 0.85, 0.84, 1.16); } for (const b of [-0.95, -0.45, 0.1]) { q.paneR(1.7, b, b + 0.28, 0.2, 0.62); q.paneR(1.7, b, b + 0.28, 0.84, 1.16); }
      q.roof(-1.7, -1.2, 1.7, 0.85, 1.35, 0.95, GREEN, SIDE); q.box(-0.46, 0.5, 0.42, 1.25, 1.95, '#fff9e6', '#e8cc9c').left(-0.18, 0.14, 1.25, 0, 0.66, '#1c6a3b').left(-0.03, -0.01, 1.25, 0, 0.66, INK, null); q.roof(-0.46, 0.5, 0.42, 1.25, 1.95, 0.5, GREEN, '#e8cc9c');
      const [u, v] = at(-0.02, 1.25, 1.36); p.oval(u, v, 8, 8, INK).oval(u, v, 6, 6, '#fffaf0'); p.line([u, v], [u - 4, v], INK).line([u, v], [u + 3, v + 1], INK).set(u, v, '#e2452e'); const [a, b] = at(-0.02, 0.87, 2.5); p.rect(a, b - 18, 2, 19, INK).poly([[a + 2, b - 18], [a + 15, b - 14], [a + 2, b - 9]], '#e2452e'); return p;
    },
  });
  const thing = (k, season, n = 0) => bake(`${k}|${season}|${n}`, () => THINGS[k](season, n));
  const DIGITS = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111' };
  const digits = (p, n, x, y, c) => [...String(n)].forEach((d, k) => [...DIGITS[d]].forEach((b, i) => { if (b === '1') p.rect(x + k * 8 + (i % 3) * 2, y + Math.floor(i / 3) * 2, 2, 2, c); }));
  const sign = (n) => bake(`sign${n}`, () => { const p = new Px(34, 34, 17, 32); p.rect(-9, -12, 3, 13, INK).rect(6, -12, 3, 13, INK).rect(-8, -12, 1, 12, '#c98a4e').rect(7, -12, 1, 12, '#c98a4e'); p.rect(-13, -29, 27, 18, INK).rect(-12, -28, 25, 16, '#1f7a4d').rect(-12, -28, 25, 1, '#63c068').rect(-10, -26, 21, 12, '#fffaf0'); digits(p, n, n > 9 ? -7 : -3, -25, '#a92d22'); return p; });
  const flag = (f) => bake(`flag${f}`, () => { const p = new Px(40, 54, 10, 48), w = [[0, 0, 1, 1, 0, -1], [0, 1, 1, 0, -1, -1], [1, 1, 0, -1, -1, 0], [0, 0, -1, -1, 0, 1]][f]; p.rect(-3, 0, 7, 2, INK).rect(-1, -41, 3, 42, INK).rect(0, -40, 1, 40, '#ffffff'); for (let x = 0; x < 18; x++) { const o = w[Math.floor(x / 3)]; p.rect(2 + x, -41 + o, 1, 14, INK).rect(2 + x, -40 + o, 1, 12, x > 14 ? '#a92d22' : '#e2452e'); } p.rect(3, -40 + w[0], 8, 2, '#ff8a66').rect(19, -40 + w[5], 1, 12, INK); return p; });
  const forSale = () => bake('sale', () => { const p = new Px(64, 46, 32, 44); p.rect(-2, -16, 4, 17, INK).rect(-1, -16, 2, 16, '#c98a4e'); p.rect(-30, -42, 60, 27, INK).rect(-29, -41, 58, 25, '#c98a4e').rect(-27, -39, 54, 21, '#fff3d6'); return p; });
  const ball = () => bake('ball', () => new Px(7, 7, 3, 5).rect(-2, -4, 5, 5, INK).rect(-1, -5, 3, 7, INK).rect(-1, -4, 3, 5, '#ffffff').rect(-2, -3, 5, 3, '#ffffff').rect(0, -1, 2, 1, '#b9c4cb'));
  const ICONS = {
    coin: ['..kkkkkk..', '.kyyyyyyk.', 'kyywwyyyrk', 'kywykkkyrk', 'kyykyyyyrk', 'kyykykkyrk', 'kyykyykyrk', 'kyyykkyyrk', '.krrrrrrk.', '..kkkkkk..'],
    heart: ['.kkk..kkk.', 'krrrkkrrrk', 'krwwrrrrrk', 'krwrrrrrrk', 'krrrrrrrRk', '.krrrrrRk.', '..krrrRk..', '...krRk...', '....kk....', '..........'],
    cap: ['...kkkk...', '..krrrrkk.', '.krrwrrrrk', '.krrrrrrrk', 'kkRRRRRRRk', 'kwwwwwwkk.', '.kkkkkkk..', '..........', '..........', '..........'],
    Spring: ['...kkkk...', '..kssssk..', '.kkswwskk.', 'kssswwsssk', 'kswwyywwsk', 'kswwyywwsk', 'kssswwsssk', '.kkswwskk.', '..kssssk..', '...kkkk...'], Summer: ['....kk....', '.kk.yy.kk.', '.kyyyyyyk.', '..yywwyy..', 'kyywyyyyyk', 'kyyyyyyyyk', '..yyyyyy..', '.kyyyyyyk.', '.kk.yy.kk.', '....kk....'],
    Autumn: ['....kk....', '...kyyk...', '.kkyrrykk.', 'kyyrrrryyk', '.krrrrrrk.', 'kyrrrrrryk', '.kkrrrrkk.', '...krrk...', '....RR....', '....RR....'], Winter: ['....ss....', '.s.sws.s..', '..sswss...', '.s.sws.s..', 'sswwwwwss.', '.s.sws.s..', '..sswss...', '.s.sws.s..', '....s.....', '..........'],
  };
  const badge = (k) => bake(`icon${k}`, () => new Px(10, 10, 0, 0).rows(ICONS[k], 0, 0));
  Object.assign(G, { TW, TH, TZ, INK, Px, ink, noise, golfer, thing, sign, flag, forSale, ball, badge });
})();
