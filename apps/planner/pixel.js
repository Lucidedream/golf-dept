// A tiny pixel painter and every sprite made with it. No smoothing, no image files.
(() => {
  const G = globalThis.G, TW = 32, TH = 16, TZ = 22, cache = new Map([['shade', 0x5c2b2b1c], ['shade2', 0x402b2b1c], ['glass', 0x66fbe9c9], ['gleam', 0xaaffffff]]); // these four are see-through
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
  /** A picture with room to spare, for anything measured in tiles. */
  const roomy = (w, h, ox, oy) => new Px(w + 28, h + 24, ox + 14, oy + 12);
  const baked = new Map(), bake = (key, make) => { let s = baked.get(key); if (!s) baked.set(key, (s = make().done())); return s; };

  // ---- Golfers
  const LEG = ['.kwk..', '.kwk..', '.krk..', 'kkkkkk', 'kgwwwk', 'kkkkkk'];
  /** See POSES for the names. Bodies are drawn facing left, so they are mirrored to face right. Feet are at 0, 0. */
  const POSES = {
    stand: { l: [-11, -11], r: [10, -10], club: [-12, -1] }, walk1: { l: [-11, -12], r: [10, -9], club: [-13, -2], lift: 1 }, walk2: { l: [-10, -10], r: [11, -12], club: [-11, -1], lift: 2 },
    aim: { l: [8, -9], r: [11, -10], club: [17, -1] }, back: { l: [-9, -20], r: [-6, -22], club: [-3, -35], tilt: -1 }, hit: { l: [10, -10], r: [12, -11], club: [20, -2], tilt: 1 }, thru: { l: [10, -21], r: [7, -23], club: [-1, -35], tilt: 1 },
    // A short pendulum for the greens: the hands barely move and the head stays low
    putt: { l: [7, -10], r: [9, -9], club: [13, -1] }, puttback: { l: [5, -10], r: [7, -9], club: [5, -2] }, puttthru: { l: [9, -10], r: [11, -9], club: [20, -3] },
    cheer1: { l: [-12, -23], r: [11, -23] }, cheer2: { l: [-12, -26], r: [11, -26], up: 2 },
    // Watching: hands on the head, and shoulders down
    gasp: { l: [-7, -25], r: [7, -25] }, sad: { l: [-7, -7], r: [7, -7], up: -1 },
    // No club in the clubhouse
    idle: { l: [-10, -10], r: [10, -10] }, stroll1: { l: [-11, -12], r: [9, -9], lift: 1 }, stroll2: { l: [-9, -10], r: [11, -12], lift: 2 },
  };
  /** A star after the name puts the golfer in the champion's blazer: azalea pink, with a shirt front and a gold crest. */
  const golferPx = (name, pose, left) => {
    const coat = name.endsWith('*'); if (coat) name = name.slice(0, -1);
    const b = G.BODIES[name], q = POSES[pose], turned = left && q.club && q.l[0] * q.r[0] > 0, side2 = ([x, y]) => [turned ? -x : x, y], p = turned ? { ...q, l: side2(q.l), r: side2(q.r), club: side2(q.club), tilt: -(q.tilt || 0) } : q, p0 = new Px(64, 56, 32, 50), rows = b.art.trim().split('\n'), flip = !left && !b.text, w = rows[0].length, mid = flip ? w - 1 - b.legs : b.legs, top = -5 - rows.length - (p.up || 0), tilt = p.tilt || 0;
    LEG.forEach((r, j) => { p0.rows([r], -6, -6 + j - (p.lift === 1 ? 2 : 0) - (p.up || 0), false); p0.rows([r], 1, -6 + j - (p.lift === 2 ? 2 : 0) - (p.up || 0), false); });
    const arm = (from, to) => { for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) p0.line([from[0] + dx, from[1] + dy], [to[0] + dx, to[1] + dy], INK); p0.line(from, to, coat ? '#e0569a' : G.INKS[b.sleeve || 'r']); };
    const glove = ([x, y]) => { p0.rect(x - 2, y - 1, 5, 3, INK).rect(x - 1, y - 2, 3, 5, INK).rect(x - 1, y - 1, 3, 3, G.INKS.w); };
    const shaft = () => { if (!p.club) return; const hand = q.r[0] > 0 && pose !== 'stand' && !pose.startsWith('walk') ? p.r : p.l; p0.line([hand[0] + 1, hand[1]], [p.club[0] + 1, p.club[1]], INK); p0.line(hand, p.club, G.INKS.s); p0.rect(p.club[0] - 1, p.club[1] - 1, 4, 3, INK).rect(p.club[0], p.club[1], 2, 1, G.INKS.s); };
    const both = p.l[0] * p.r[0] > 0, side = p.l[0] > 0 ? 6 : -6;
    if (both && p.tilt) { shaft(); arm([side, -15], p.l); arm([side, -15], p.r); }
    if (!b.wings || p.club) { if (!both) { arm([-6, -14], p.l); arm([6, -14], p.r); } }
    rows.forEach((r, j) => p0.rows([r], -mid + Math.round(tilt * (1 - j / rows.length) * 2), top + j, flip));
    if (coat) { const low = Math.min(8, Math.round(rows.length * 0.42)); for (let j = rows.length - low; j < rows.length; j++) { const r = flip ? [...rows[j]].reverse().join('') : rows[j], dx = -mid + Math.round(tilt * (1 - j / rows.length) * 2), m = b.legs, c0 = flip ? w - 1 - m : m, k = j - (rows.length - low); [...r].forEach((q, i) => { if (q === '.' || q === 'k') return; const d = Math.abs(i - c0), open = Math.max(0, 2 - Math.floor(k / 2)); p0.set(dx + i, top + j, d < open ? '#fffaf0' : d === open ? '#a83268' : i > c0 + 3 && k === 2 && i === c0 + 4 ? '#ffc42e' : '#e0569a'); }); } }
    if (both && !p.tilt) { arm(side2([4, -13]), p.l); arm(side2([6, -13]), p.r); }
    if (!(both && p.tilt)) shaft(); if (!b.wings || p.club) { glove(p.l); glove(p.r); } return p0;
  };
  const golfer = (name, pose, left) => bake(`${name}|${pose}|${left}`, () => golferPx(name, pose, left));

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
    birch(s, n) {
      const p = new Px(44, 70, 22, 62), t = { Spring: ['#3f7d2e', '#6fb53c', '#a2d957', '#dcf59a'], Summer: ['#2f7a34', '#55a83f', '#86cc55', '#c8ee8a'], Autumn: ['#a0641a', '#d9982a', '#f5c444', '#fff09a'], Winter: ['#5d7f8a', '#a2c2cc', '#e2f1f5', '#ffffff'] }[s]; shadow(p, 2, 1, 11, 4);
      for (const [x, lean, h] of [[-4, -3, 30], [3, 3, 36]]) { for (let i = -1; i <= 3; i++) p.line([x + i, 0], [x + lean + i, -h], i < 0 || i > 2 ? INK : i === 2 ? '#c3ccd0' : '#ffffff'); for (let j = 5; j < h; j += 6) { const q = x + (lean * j) / h; p.rect(q + (j % 4 ? 0 : 1), -j, 2, 1, INK); } }
      leafy(p, [[-8, -32, 7, 7], [7, -36, 8, 8], [-2, -44, 9, 8], [3, -52, 6, 6]], t, n + 21); return p.outline(INK);
    },
    ginkgo(s, n) { const p = new Px(48, 70, 24, 62), t = { Spring: ['#4f8a2a', '#86c043', '#b9e462', '#ecffaa'], Summer: ['#3a7c2c', '#64ae3b', '#9bd552', '#d4f58c'], Autumn: ['#b8740c', '#f0ae16', '#ffd93a', '#fff7a8'], Winter: ['#6b7f86', '#aebfc6', '#e8f2f5', '#ffffff'] }[s]; shadow(p, 2, 1, 13, 5); trunk(p, 18); leafy(p, [[-9, -23, 8, 6], [9, -24, 8, 6], [0, -28, 11, 8], [-5, -38, 9, 8], [6, -39, 8, 8], [0, -49, 7, 7]], t, n + 33); return p.outline(INK); },
    hedge(s, n) { const j = n >> 2, e = 0.36, x0 = j & 2 ? -0.5 : -e, x1 = j & 1 ? 0.5 : e, y0 = j & 8 ? -0.5 : -e, y1 = j & 4 ? 0.5 : e, H = 0.5, p = roomy(60, 48, 30, 28), q = house(p), w = s === 'Winter', a = s === 'Autumn'; shadow(p, 2, 3, 24, 9); q.left(x0, x1, y1, 0, H, a ? '#8a8a2e' : '#2f8a3c', null).right(x1, y0, y1, 0, H, a ? '#6d6c22' : '#1f6b30', null); p.poly([at(x0, y0, H), at(x1, y0, H), at(x1, y1, H), at(x0, y1, H)], w ? '#eef7fa' : a ? '#b5b245' : '#57b84a', null); const rim = (a1, b1) => p.line(a1, b1, INK);
      if (!(j & 4)) { rim(at(x0, y1, H), at(x1, y1, H)); rim(at(x0, y1), at(x1, y1)); if (!(j & 2)) rim(at(x0, y1), at(x0, y1, H)); } if (!(j & 1)) { rim(at(x1, y0, H), at(x1, y1, H)); rim(at(x1, y0), at(x1, y1)); if (!(j & 8)) rim(at(x1, y0), at(x1, y0, H)); } if (!(j & 5)) rim(at(x1, y1), at(x1, y1, H)); if (!(j & 8)) rim(at(x0, y0, H), at(x1, y0, H)); if (!(j & 2)) rim(at(x0, y0, H), at(x0, y1, H));
       for (let i = 0; i < 70; i++) { const e = 0.04 + noise(i, n, 1) * 0.92, f = noise(i, n, 2) * (H - 0.1) + 0.04, [u, v] = i % 3 ? at(x0 + e * (x1 - x0), y1, f) : at(x1, y0 + e * (y1 - y0), f); if (j & (i % 3 ? 4 : 1)) continue; p.rect(u, v, 2, 1, i % 2 ? (a ? '#a7a53c' : '#49ab4a') : a ? '#57571c' : '#18582a'); } for (let i = 0; i < 24 && !w; i++) { const [u, v] = at(x0 + (0.08 + noise(i, n, 3) * 0.84) * (x1 - x0), y0 + (0.08 + noise(i, n, 4) * 0.84) * (y1 - y0), H); p.rect(u, v, 2, 1, a ? '#d6d25c' : '#86d862'); } return p; },
    reeds(s, n) { const p = roomy(56, 50, 28, 32), c = s === 'Autumn' || s === 'Winter' ? ['#9a7a34', '#d0ad5a'] : ['#2f8a3c', '#7cc84e']; for (let i = 0; i < 30; i++) { const [u, v] = at(noise(i, n, 5) * 0.84 - 0.42, noise(i, n, 6) * 0.84 - 0.42), h = 12 + noise(i, n, 7) * 10, lean = noise(i, n, 8) * 6 - 3; p.line([u + 1, v], [u + 1 + lean, v - h], INK); p.line([u, v], [u + lean, v - h], c[i % 2]); if (i % 3 === 0) p.rect(u + lean - 1, v - h - 5, 3, 6, INK).rect(u + lean, v - h - 4, 1, 4, s === 'Winter' ? '#ffffff' : '#a8612a'); } return p; },
    lantern(s) { const p = new Px(40, 54, 20, 46), g = '#b7c2c6', d = '#7f8d94', l = '#dfe7e9'; shadow(p, 1, 1, 12, 4); p.rect(-8, -4, 17, 6, INK).rect(-7, -3, 15, 4, g).rect(-7, -3, 15, 1, l); p.rect(-4, -17, 9, 14, INK).rect(-3, -17, 7, 14, g).rect(2, -17, 2, 14, d).rect(-3, -17, 1, 14, l); p.rect(-8, -20, 17, 4, INK).rect(-7, -19, 15, 2, g); p.rect(-6, -29, 13, 10, INK).rect(-5, -29, 11, 9, g).rect(-3, -27, 7, 6, '#ffb92e').rect(-2, -26, 4, 4, '#fff6b0'); p.poly([[-13, -29], [14, -29], [5, -37], [-4, -37]], s === 'Winter' ? '#ffffff' : g); p.rect(-2, -41, 5, 5, INK).rect(-1, -40, 3, 4, l); return p; },
    flowers(s, n) {
      const joins = n >> 2; n = joins ? 0 : n & 3; const p = roomy(56, 44, 28, 24), sets = [['#ffffff', '#ffd84a'], ['#ff5a4a', '#ffd0a8'], ['#ffc02e', '#fff0a0'], ['#ff8fb8', '#ffe2ee']], lot = s === 'Winter' ? [['#ffffff', '#bfe0ee'], ['#a8d4ec', '#ffffff']] : sets;
      // Leaves first, then the blooms in front of them, so a bed is solid green with rows of colour
      for (const bloom of [false, true]) for (let y = 0; y < 4; y++) for (let x = 0; x < 7; x++) {
        const P = (x + 0.5) / 7 - 0.5, Q = (y + 0.5) / 4 - 0.5, openX = !(joins & (P > 0 ? 1 : 2)), openY = !(joins & (Q > 0 ? 4 : 8)), block = joins & (P > 0 ? 2 : 1) && joins & (Q > 0 ? 8 : 4);
        if (openX && openY && Math.abs(P) + Math.abs(Q) > (block ? 0.3 : 0.7)) continue; // round off the outer corners
        const [u, v] = at((x + 0.35 + noise(x, y, n + 31) * 0.3) / 7 - 0.5, (y + 0.4 + noise(x, y, n + 41) * 0.2) / 4 - 0.5).map(Math.round), [a, b] = lot[(y + n) % lot.length];
        if (!bloom) { p.rect(u - 5, v - 5, 11, 7, '#1e7a36').rect(u - 4, v - 1, 2, 2, '#4dbb46').rect(u + 2, v, 2, 1, '#4dbb46').rect(u - 1, v + 1, 1, 1, '#2f9440'); continue; } p.rect(u - 2, v - 8, 5, 5, INK).rect(u - 1, v - 9, 3, 7, INK); p.rect(u - 1, v - 8, 3, 5, a).rect(u - 2, v - 7, 5, 3, a).set(u, v - 6, b); p.set(u - 1, v - 8, '#ffffff');
      } return p;
    },
    heather(s, n) { const p = roomy(56, 40, 28, 24), t = s === 'Winter' ? ['#5f5a7d', '#9a93b8', '#d6d2e6', '#ffffff'] : ['#5b2a66', '#8a449a', '#b96fc4', '#eeb2ec']; [[-13, -1], [0, -8], [13, -1], [0, 6], [-2, -1]].forEach(([x, y], i) => leafy(p, [[x, y - 3, 8, 6]], t, n * 9 + i)); return p.outline('#2b1a38'); },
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
  const small = () => roomy(64, 90, 32, 58);
  Object.assign(THINGS, {
    bench() { const p = roomy(52, 40, 26, 24), q = house(p); shadow(p, 1, 3, 17, 5); q.box(-0.32, 0.02, -0.24, 0.16, 0.22, INK, INK).box(0.24, 0.02, 0.32, 0.16, 0.22, INK, INK); q.left(-0.4, 0.4, -0.08, 0.3, 0.6, '#d97b3a').left(-0.4, 0.4, -0.08, 0.44, 0.47, '#8f4a20', null); q.top(-0.4, -0.08, 0.4, 0.2, 0.25, '#f0a055').left(-0.4, 0.4, 0.2, 0.18, 0.25, '#a8582a'); return p; },
    vending() { const p = small(), q = house(p); shadow(p, 2, 4, 22, 8); q.box(-0.34, -0.3, 0.34, 0.26, 0.5, '#e2452e', '#a92d22', '#fff3d6').left(-0.26, 0.26, 0.26, 0.12, 0.38, '#fff3d6'); for (const [x, c] of [[-0.16, '#ffb92e'], [0, '#49ad5c'], [0.16, '#58b7e8']]) { const [u, v] = at(x, -0.02, 0.5); p.rect(u - 2, v - 7, 4, 7, INK).rect(u - 1, v - 6, 2, 5, c); } for (const x of [-0.36, 0.36]) p.line(at(x, 0.26), at(x, 0.26, 1.12), INK); p.line(at(0.36, -0.34, 0.5), at(0.36, -0.34, 1.12), INK); q.top(-0.42, -0.4, 0.42, 0.2, 1.16, '#2f9150').awning(-0.42, 0.42, 0.2, 1.16, '#fffaf0', '#e2452e'); return p; },
    restroom() { const p = small(), q = house(p); shadow(p, 2, 4, 24, 9); q.box(-0.38, -0.34, 0.38, 0.34, 0.75, WALL, SIDE).boards(-0.38, 0.38, 0.34, 0.75, LAP).left(-0.28, -0.08, 0.34, 0, 0.54, '#3e9dd0').left(0.08, 0.28, 0.34, 0, 0.54, '#e2452e').roof(-0.38, -0.34, 0.38, 0.34, 0.75, 0.5, BLUE, SIDE); return p; },
    cafe() { const p = small(), q = house(p); shadow(p, 2, 5, 27, 10); q.box(-0.44, -0.4, 0.42, 0.34, 0.9, WALL, SIDE, '#c9a06a').pane(-0.36, 0.04, 0.34, 0.2, 0.62).left(0.14, 0.34, 0.34, 0, 0.6, '#8f4a20').paneR(0.42, -0.24, 0.12, 0.26, 0.62).awning(-0.46, 0.44, 0.34, 0.9, '#fffaf0', '#e2452e'); const [u, v] = at(-0.02, -0.05, 0.95); p.rect(u - 6, v - 11, 12, 10, INK).rect(u - 5, v - 10, 10, 8, '#fffaf0').rect(u - 4, v - 9, 8, 3, '#8f4a20').rect(u + 6, v - 9, 4, 6, INK).rect(u + 6, v - 8, 2, 4, '#fffaf0'); return p; },
    proshop() { const p = small(), q = house(p); shadow(p, 2, 5, 28, 10); q.box(-0.45, -0.4, 0.43, 0.38, 0.78, WALL, SIDE).boards(-0.45, 0.43, 0.38, 0.78, LAP).pane(-0.37, 0.02, 0.38, 0.2, 0.58).left(0.14, 0.34, 0.38, 0, 0.58, '#e2452e').paneR(0.43, -0.2, 0.16, 0.24, 0.58).roof(-0.45, -0.4, 0.43, 0.38, 0.78, 0.55, GREEN, SIDE); const [u, v] = at(-0.36, 0, 1.28); p.rect(u, v - 16, 2, 17, INK).poly([[u + 2, v - 16], [u + 13, v - 12], [u + 2, v - 7]], '#ffb92e'); return p; },
    restaurant() { const p = small(), q = house(p); shadow(p, 2, 5, 29, 11); q.box(-0.47, -0.44, 0.45, 0.42, 0.88, '#f4d08c', '#cf9c56').boards(-0.47, 0.45, 0.42, 0.88, '#e0b56c'); for (const a of [-0.4, -0.13]) q.left(a, a + 0.2, 0.42, 0.24, 0.62, '#ffdf6a'); q.left(0.18, 0.36, 0.42, 0, 0.6, '#1c6a3b').right(0.45, -0.16, 0.18, 0.26, 0.62, '#ffdf6a').box(-0.3, -0.3, -0.14, -0.14, 1.75, '#c26a4a', '#8a4029', '#5a2a1c', 1).roof(-0.47, -0.44, 0.45, 0.42, 0.88, 0.58, RED, '#cf9c56'); return p; },
    lodge() { const p = roomy(64, 92, 32, 60), q = house(p); shadow(p, 2, 5, 29, 11); q.box(-0.47, -0.44, 0.46, 0.43, 1.45, WALL, SIDE).boards(-0.47, 0.46, 0.43, 1.45, LAP); for (const z of [0.22, 0.88]) { for (const a of [-0.4, -0.1, 0.2]) if (z > 0.5 || a !== -0.1) q.pane(a, a + 0.18, 0.43, z, z + 0.38); q.paneR(0.46, -0.16, 0.18, z, z + 0.38); } q.left(-0.1, 0.1, 0.43, 0, 0.52, '#e2452e').roof(-0.47, -0.44, 0.46, 0.43, 1.45, 0.58, GREEN, SIDE); return p; },
  });
  const thing = (k, season, n = 0) => bake(`${k}|${season}|${n}`, () => THINGS[k](season, n));
  const DIGITS = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111' };
  const digits = (p, n, x, y, c) => [...String(n)].forEach((d, k) => [...DIGITS[d]].forEach((b, i) => { if (b === '1') p.rect(x + k * 8 + (i % 3) * 2, y + Math.floor(i / 3) * 2, 2, 2, c); }));
  const sign = (n) => bake(`sign${n}`, () => { const p = new Px(34, 34, 17, 32); p.rect(-9, -12, 3, 13, INK).rect(6, -12, 3, 13, INK).rect(-8, -12, 1, 12, '#c98a4e').rect(7, -12, 1, 12, '#c98a4e'); p.rect(-13, -29, 27, 18, INK).rect(-12, -28, 25, 16, '#1f7a4d').rect(-12, -28, 25, 1, '#63c068').rect(-10, -26, 21, 12, '#fffaf0'); digits(p, n, n > 9 ? -7 : -3, -25, '#a92d22'); return p; });
  const flag = (f) => bake(`flag${f}`, () => { const p = new Px(40, 48, 10, 42), w = [[0, 0, 1, 1, 0, -1], [0, 1, 1, 0, -1, -1], [1, 1, 0, -1, -1, 0], [0, 0, -1, -1, 0, 1]][f]; p.rect(-3, 0, 7, 2, INK).rect(-1, -36, 3, 37, INK).rect(0, -35, 1, 35, '#ffffff'); for (let x = 0; x < 15; x++) { const o = w[Math.floor(x / 3)]; p.rect(2 + x, -36 + o, 1, 12, INK).rect(2 + x, -35 + o, 1, 10, x > 11 ? '#a92d22' : '#e2452e'); } p.rect(3, -35 + w[0], 7, 2, '#ff8a66').rect(16, -35 + w[4], 1, 10, INK); return p; });
  const forSale = () => bake('sale', () => { const p = new Px(64, 46, 32, 44); p.rect(-2, -16, 4, 17, INK).rect(-1, -16, 2, 16, '#c98a4e'); p.rect(-30, -42, 60, 27, INK).rect(-29, -41, 58, 25, '#c98a4e').rect(-27, -39, 54, 21, '#fff3d6'); return p; });
  const mower = (left) => bake(`mower${left}`, () => { const p = new Px(40, 30, 20, 24), m = (x, w = 0) => (left ? -x - w : x); p.line([m(-8), -13], [m(3), -5], INK).line([m(-8), -14], [m(3), -6], '#c8d2d6'); p.rect(m(1, 14), -9, 14, 8, INK).rect(m(2, 12), -8, 12, 6, '#e2452e').rect(m(2, 12), -8, 12, 2, '#ff8a66').rect(m(5, 5), -12, 5, 4, INK).rect(m(6, 3), -11, 3, 3, '#77868f'); for (const x of [2, 10]) p.rect(m(x, 4), -3, 4, 4, INK).rect(m(x + 1, 2), -2, 2, 2, '#b9c4cb'); return p; });
  /** A golf cart, seen from the side. The driver is drawn first and shows through the middle. */
  const cart = (left) => bake(`cart${left}`, () => { const p = new Px(48, 44, 24, 40), m = (x, w) => (left ? -x - w : x); p.rect(m(-15, 30), -34, 30, 4, INK).rect(m(-14, 28), -33, 28, 2, '#fffaf0'); p.rect(m(-14, 2), -31, 2, 22, INK).rect(m(12, 2), -31, 2, 20, INK); p.rect(m(-17, 35), -12, 35, 9, INK).rect(m(-16, 33), -11, 33, 7, '#2f8f5b').rect(m(-16, 33), -11, 33, 2, '#63c068').rect(m(14, 4), -16, 4, 6, INK).rect(m(15, 2), -15, 2, 4, '#63c068').rect(m(16, 2), -9, 2, 2, '#ffe36a'); p.rect(m(-19, 5), -20, 5, 10, INK).rect(m(-18, 3), -19, 3, 8, '#c98a4e').rect(m(-18, 1), -23, 1, 4, '#c8d2d6').rect(m(-16, 1), -24, 1, 5, '#c8d2d6'); for (const x of [-12, 8]) p.rect(m(x, 7), -6, 7, 7, INK).rect(m(x + 2, 3), -4, 3, 3, '#b9c4cb'); return p; });
  /** A pole with a string of little flags, for festivals. */
  const bunting = (n) => bake(`bunting${n}`, () => { const p = new Px(56, 62, 8, 56), t = [['#e2452e', '#ffd84a', '#3e9dd0'], ['#63c068', '#ff8fb8', '#ffd84a'], ['#8a70cf', '#fffaf0', '#e2452e']][n]; p.rect(-1, -46, 3, 46, INK).rect(0, -45, 1, 45, '#c98a4e').rect(-2, -49, 5, 4, INK).rect(-1, -48, 3, 2, '#ffd84a'); for (let x = 2; x < 44; x++) { const y = -44 + Math.round(Math.sin((x / 44) * 3.1) * 7 + x * 0.22); p.set(x, y, INK); if (x % 7 === 4) for (let j = 0; j < 6; j++) p.rect(x - 2 + Math.floor(j / 2), y + 1 + j, Math.max(1, 5 - Math.floor(j / 2) * 2), 1, t[Math.floor(x / 7) % 3]); } return p; });
  const crate = () => bake('crate', () => { const p = new Px(20, 16, 10, 14); p.rect(-7, -11, 15, 11, INK).rect(-6, -10, 13, 9, '#c98a4e').rect(-6, -10, 13, 1, '#f0b878').rect(-6, -6, 13, 1, '#8f5c32').rect(-4, -13, 3, 3, '#e2452e').rect(0, -13, 3, 3, '#63c068').rect(4, -13, 2, 3, '#ffd84a'); return p; });
  // ---- Festivals: what each group puts out, and what its people carry
  const TONES = [['#3e9dd0', '#d6f3ff'], ['#63c068', '#d9f5a0'], ['#ff8fb8', '#ffe2ee'], ['#ffb92e', '#fff3c0'], ['#f0692c', '#ffd0a8'], ['#e2452e', '#ffd84a']];
  const balloon = (p, x, y, c, l) => { p.oval(x, y, 5, 6, INK).oval(x, y, 4, 5, c); p.rect(x - 2, y - 3, 2, 2, l); };
  const festive = (n) => bake(`festive${n}`, () => {
    const p = new Px(56, 64, 28, 54), [a, b] = TONES[n], post = (x, h) => p.rect(x - 1, -h, 4, h + 1, INK).rect(x, -h, 2, h, '#c98a4e');
    if (n === 0) { p.poly([[-13, -4], [13, -4], [8, 3], [-9, 3]], '#e2452e', INK); p.rect(-10, -3, 20, 1, '#fffaf0').rect(0, -30, 2, 27, INK); p.poly([[3, -28], [3, -7], [14, -7]], '#fffaf0', INK); p.poly([[-2, -25], [-2, -7], [-10, -7]], a, INK); p.rect(-15, 4, 9, 1, '#c9f1ff').rect(6, 5, 10, 1, '#c9f1ff'); }
    else if (n === 1) { shadow(p, 0, 1, 12, 4); post(-1, 34); for (const [y, d, c] of [[-32, 1, a], [-21, -1, '#ffd84a']]) p.poly(d > 0 ? [[-9, y], [11, y], [17, y + 4], [11, y + 8], [-9, y + 8]] : [[9, y], [-11, y], [-17, y + 4], [-11, y + 8], [9, y + 8]], c, INK); p.rect(-5, -28, 10, 1, INK).rect(-5, -17, 10, 1, INK); p.rect(8, -10, 11, 11, INK).rect(9, -9, 9, 9, '#c9442b').rect(10, -5, 7, 3, '#ff8a66').rect(11, -12, 5, 3, '#8f5c32'); }
    else if (n === 2) { shadow(p, 0, 1, 17, 5); for (let i = 0; i <= 26; i++) { const t = Math.PI * (i / 26), x = Math.round(-Math.cos(t) * 15), y = Math.round(-16 - Math.sin(t) * 20); p.rect(x - 3, y - 3, 7, 7, '#1e7a36'); } for (const x of [-15, 15]) p.rect(x - 3, -16, 7, 17, '#1e7a36').rect(x - 2, -15, 2, 15, '#4dbb46'); for (let i = 0; i <= 13; i++) { const t = Math.PI * (i / 13), x = Math.round(-Math.cos(t) * 15), y = Math.round(-16 - Math.sin(t) * 20); p.rect(x - 2, y - 2, 4, 4, INK).rect(x - 1, y - 2, 3, 3, ['#ff8fb8', '#ffffff', '#ffc02e'][i % 3]); } for (const x of [-15, 15]) for (const y of [-11, -4]) p.rect(x - 1, y, 3, 3, y < -5 ? '#ff5a4a' : '#ffffff'); }
    else if (n === 3) { shadow(p, 0, 1, 10, 4); post(-8, 40); p.rect(-8, -41, 15, 3, INK).rect(-7, -40, 13, 1, '#c98a4e').rect(4, -38, 1, 4, INK); p.oval(4, -26, 8, 9, INK).oval(4, -26, 7, 8, a).oval(3, -27, 4, 5, '#ffe78a'); p.rect(0, -36, 9, 2, '#a92d22').rect(0, -18, 9, 2, '#a92d22').rect(-3, -26, 15, 1, '#d98a1a').rect(3, -16, 3, 4, '#a92d22'); }
    else if (n === 4) { shadow(p, 0, 1, 13, 4); for (const [x, y] of [[-9, 0], [9, 0], [1, -4]]) for (let i = 0; i < 3; i++) p.line([i, -38], [x + i, y], i === 1 ? '#c98a4e' : INK); p.rect(-13, -33, 27, 20, INK).rect(-12, -32, 25, 18, '#fffaf0').rect(-11, -31, 23, 8, '#a8dcf5').rect(-11, -23, 23, 8, '#8fd848').rect(4, -29, 4, 4, '#ffd84a').rect(-7, -27, 6, 6, a).rect(-5, -21, 2, 4, '#6b4326'); p.rect(-13, -12, 27, 3, INK).rect(-12, -11, 25, 1, '#c98a4e'); }
    else { shadow(p, 0, 1, 7, 3); post(-1, 22); for (const [x, y] of [[-9, -36], [9, -38], [0, -45]]) p.line([0, -21], [x, y + 6], INK); balloon(p, -9, -37, '#3e9dd0', '#d6f3ff'); balloon(p, 9, -39, '#ffd84a', '#fffbe0'); balloon(p, 0, -46, '#e2452e', '#ffc0b0'); }
    return p;
  });
  const held = (n) => bake(`held${n}`, () => {
    const p = new Px(20, 34, 10, 30), [a, b] = TONES[n];
    if (n === 5) { p.line([0, 0], [0, -14], INK); balloon(p, 0, -20, a, b); } else if (n === 3) { p.rect(0, -6, 1, 6, INK).oval(0, -1, 4, 5, INK).oval(0, -1, 3, 4, a).rect(-1, -3, 2, 3, '#ffe78a'); } else if (n === 2) { p.rect(-1, -5, 3, 7, '#1e7a36'); for (const [x, y, c] of [[-4, -9, a], [0, -12, '#ffffff'], [3, -9, '#ffc02e']]) p.rect(x - 1, y - 1, 5, 5, INK).rect(x, y, 3, 3, c); } else if (n === 4) { p.oval(0, -5, 6, 5, INK).oval(0, -5, 5, 4, '#e3b58b'); for (const [x, y, c] of [[-3, -6, '#e2452e'], [0, -8, '#3e9dd0'], [2, -5, '#ffd84a']]) p.rect(x, y, 2, 2, c); } else { p.rect(0, -18, 1, 20, INK); p.poly([[1, -18], [9, -15], [1, -11]], a, INK); p.rect(2, -16, 3, 2, b); }
    return p;
  });
  /** A winners' step and the cup itself, in bronze, silver or gold. */
  const podium = (n) => bake(`podium${n}`, () => { const p = roomy(64, 60, 32, 44), h = [0.75, 0.48, 0.3][n - 1]; house(p).box(-0.42, -0.42, 0.42, 0.42, h, '#fffaf0', '#dcc49a', '#ffe08a'); const [u, v] = at(0, 0.42, h / 2); digits(p, n, u - 3, v - 4, '#a92d22'); return p; });
  const cup = (n) => bake(`cup${n}`, () => {
    if (n === 5) {
      const jug = new Px(26, 26, 13, 24);
      jug.rect(2, -19, 8, 10, INK).rect(3, -18, 6, 8, '#b2c4d3').rect(4, -17, 4, 6, null);
      jug.poly([[-7, -22], [3, -22], [2, -16], [6, -11], [5, -7], [2, -4], [-3, -4], [-6, -8], [-5, -13], [-3, -16]], '#cddbe6');
      return jug.rect(-4, -12, 2, 5, '#ffffff').rect(-3, -20, 2, 4, '#ffffff').rect(-5, -4, 10, 2, INK).rect(-6, -2, 12, 3, '#7c3e32');
    }
    const c = [['#d8884a', '#8f4a20', '#ffc79a'], ['#c8d2d6', '#77868f', '#ffffff'], ['#ffc42e', '#b8740c', '#fff6b0'], ['#49ad5c', '#1f7a4d', '#d6ffd9'], ['#f5769b', '#b93565', '#ffe0ea']][n], p = new Px(26, 26, 13, 24); p.rect(-5, -3, 11, 4, INK).rect(-4, -2, 9, 2, '#6b4326').rect(-1, -8, 3, 6, INK).rect(0, -8, 1, 5, c[0]).rect(-10, -19, 21, 8, INK).rect(-9, -18, 19, 6, c[1]).rect(-7, -17, 15, 4, INK).rect(-6, -21, 13, 14, INK).rect(-5, -20, 11, 11, c[0]).rect(-5, -20, 11, 2, c[1]).rect(-4, -17, 2, 6, c[2]).rect(3, -18, 2, 8, c[1]); return p; });
  const umbrella = (n) => bake(`umbrella${n}`, () => { const p = new Px(28, 26, 14, 24), [a, b] = [['#e2452e', '#fffaf0'], ['#3e9dd0', '#fffaf0'], ['#ffc42e', '#1f7a4d'], ['#63c068', '#fffaf0']][n]; p.rect(0, -12, 1, 12, INK); for (let j = 0; j < 8; j++) { const w = [3, 6, 8, 9, 10, 11, 11, 11][j]; for (let x = -w; x <= w; x++) p.set(x, -20 + j, Math.abs(x) === w || !j ? INK : Math.floor((x + 11) / 5.5) % 2 ? a : b); } for (const x of [-8, -3, 3, 8]) p.set(x, -13, INK); p.rect(0, -22, 1, 2, INK); return p; });
  const duck = (left) => bake(`duck${left}`, () => new Px(14, 12, 7, 9).rows(['....kkk...', '...kGgkk..', '...kggyyk.', '.k.kgkkk..', 'knkkwwk...', 'knnccwwk..', '.knnccck..', '..kkkkk...'], -5, -7, left));
  const SKY = { sun: ['....y....', '.y.....y.', '...yyy...', '..yyyyy..', 'y.yywyy.y', '..yyyyy..', '...yyy...', '.y.....y.', '....y....'], cloud: ['.........', '...sss...', '..swwws..', '.swwwwss.', 'swwwwwwws', 'swwwwwwws', '.sssssss.'], wind: ['.........', '..sss....', '.....s...', 'ssssss...', '.........', 'sssssss..', '.......s.', '..sss..s.', '.....ss..'], rain: ['...sss...', '..swwwss.', '.swwwwwws', '.ssssssss', '.........', '.b..b..b.', 'b..b..b..', '.........'], storm: ['...SSS...', '..SsssSS.', '.SsssssssS', '.SSSSSSSS', '....yy...', '...yy....', '..yyyy...', '....y....', '...y.....'], heat: ['..o...o..', '...yyy...', '..yyyyy..', 'o.yyryy.o', '..yyyyy..', '...yyy...', '..o...o..', '.........'], frost: ['....b....', '.b..b..b.', '..b.b.b..', '...bbb...', 'bbbbwbbbb', '...bbb...', '..b.b.b..', '.b..b..b.', '....b....'] };
  const skyIcon = (k) => bake(`sky${k}`, () => new Px(12, 12, 1, 1).rows(SKY[k], 0, 0).outline());
  const ball = () => bake('ball', () => new Px(7, 7, 3, 5).rect(-2, -4, 5, 5, INK).rect(-1, -5, 3, 7, INK).rect(-1, -4, 3, 5, '#ffffff').rect(-2, -3, 5, 3, '#ffffff').rect(0, -1, 2, 1, '#b9c4cb'));
  const ICONS = {
    home: ['....kk....', '...krrk...', '..krrrrk..', '.krrrrrrk.', 'krrrrrrrrk', 'kkwwwwwwkk', '.kwwkkwwk.', '.kwkNNkwk.', '.kwkNNkwk.', '.kkkkkkkk.'],
    flag: ['..kkk.....', '..krrkk...', '..krrrrk..', '..krrrrrk.', '..krrrkk..', '..kkkk....', '..k.......', '.gkggggg..', 'gGGGGGGGGg', '.gggggggg.'],
    hall: ['...kkkk...', '.kkGGGGkk.', 'kGGGGGGGGk', 'kggggggggk', 'kkkkkkkkkk', '.kwkwwkwk.', '.kwkwwkwk.', '.kwkwwkwk.', 'kcccccccck', 'kkkkkkkkkk'],
    folk: ['..kkk.kk..', '.kooOkoOk.', '.kooOkoOk.', '.kooOkoOk.', '..kkkkkk..', '.krrrkbbk.', 'krrrRkbbBk', 'krrrRkbbBk', 'kkkkkkkkkk', '..........'],
    cup: ['.kkkkkkkk.', 'kkywyyyrkk', 'k.kwyyrk.k', 'kkkwyyrkkk', '..kyyyrk..', '...kyrk...', '....kk....', '...kyrk...', '..kNNNNk..', '..kkkkkk..'],
    menu: ['..........', '.kkkkkkkk.', '.kwwwwwwk.', '.kkkkkkkk.', '.kwwwwwwk.', '.kkkkkkkk.', '.kwwwwwwk.', '.kkkkkkkk.', '..........', '..........'],
    save: ['kkkkkkkk..', 'krkwwkskk.', 'krksskskrk', 'krkkkkkkrk', 'krrrrrrrrk', 'krkkkkkkrk', 'krkwwwwkrk', 'krksssskrk', 'kRkwwwwkRk', 'kkkkkkkkkk'],
    saved: ['..........', '........k.', '.......kwk', '......kwwk', '.kk..kwwk.', 'kwwkkwwk..', 'kwwwwwk...', '.kwwwk....', '..kwk.....', '...k......'],
    coin: ['..kkkkkk..', '.kyyyyyyk.', 'kyywwyyyrk', 'kywykkkyrk', 'kyykyyyyrk', 'kyykykkyrk', 'kyykyykyrk', 'kyyykkyyrk', '.krrrrrrk.', '..kkkkkk..'],
    heart: ['.kkk..kkk.', 'krrrkkrrrk', 'krwwrrrrrk', 'krwrrrrrrk', 'krrrrrrrRk', '.krrrrrRk.', '..krrrRk..', '...krRk...', '....kk....', '..........'],
    cap: ['...kkkk...', '..krrrrkk.', '.krrwrrrrk', '.krrrrrrrk', 'kkRRRRRRRk', 'kwwwwwwkk.', '.kkkkkkk..', '..........', '..........', '..........'],
    Spring: ['...kkkk...', '..kssssk..', '.kkswwskk.', 'kssswwsssk', 'kswwyywwsk', 'kswwyywwsk', 'kssswwsssk', '.kkswwskk.', '..kssssk..', '...kkkk...'], Summer: ['....kk....', '.kk.yy.kk.', '.kyyyyyyk.', '..yywwyy..', 'kyywyyyyyk', 'kyyyyyyyyk', '..yyyyyy..', '.kyyyyyyk.', '.kk.yy.kk.', '....kk....'],
    Autumn: ['....kk....', '...kyyk...', '.kkyrrykk.', 'kyyrrrryyk', '.krrrrrrk.', 'kyrrrrrryk', '.kkrrrrkk.', '...krrk...', '....RR....', '....RR....'], Winter: ['....ss....', '.s.sws.s..', '..sswss...', '.s.sws.s..', 'sswwwwwss.', '.s.sws.s..', '..sswss...', '.s.sws.s..', '....s.....', '..........'],
  };
  const badge = (k) => bake(`icon${k}`, () => new Px(10, 10, 0, 0).rows(ICONS[k], 0, 0));
  /** A golfer at the top of their swing, in bronze on a plinth. */
  const casts = new Map(), METAL = ['#2b1a10', '#6b3f1d', '#a0652f', '#cf9450', '#f0c889'].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  function bronze(name) {
    if (casts.has(name)) return casts.get(name); const base = bake('statuebase', () => { const p = roomy(64, 70, 32, 50); p.oval(0, 2, 20, 9, '#1c2b2b40'); house(p).box(-0.3, -0.3, 0.3, 0.3, 0.5, '#dfe8ec', '#a9b8bf', '#ffffff'); const [u, v] = at(0, 0.3, 0.25); p.rect(u - 5, v - 3, 9, 5, INK).rect(u - 4, v - 2, 7, 3, '#ffc42e'); return p; }), g = golfer(name, 'thru', false), up = 16, im = document.createElement('canvas'), ox = Math.max(base.ox, g.ox), oy = Math.max(base.oy, g.oy + up); im.width = ox + Math.max(base.im.width - base.ox, g.im.width - g.ox); im.height = oy + Math.max(base.im.height - base.oy, 4); const q = im.getContext('2d'); q.drawImage(g.im, ox - g.ox, oy - g.oy - up);
    const d = q.getImageData(0, 0, im.width, im.height); for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3]) { const l = d.data[i] * 0.3 + d.data[i + 1] * 0.59 + d.data[i + 2] * 0.11, c = METAL[l < 45 ? 0 : l < 100 ? 1 : l < 160 ? 2 : l < 225 ? 3 : 4]; d.data.set(c, i); } q.putImageData(d, 0, 0); q.globalCompositeOperation = 'destination-over'; q.drawImage(base.im, ox - base.ox, oy - base.oy); const s = { im, ox, oy, w: im.width, h: im.height }; casts.set(name, s); return s;
  }
  Object.assign(G, { bronze, TW, TH, TZ, INK, Px, roomy, ink, noise, spot: at, house, shadow, leafy, bake, golfer, golferPx, thing, sign, flag, forSale, mower, cart, bunting, festive, held, crate, podium, cup, umbrella, duck, skyIcon, ball, badge });
})();
