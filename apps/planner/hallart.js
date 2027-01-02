// Clubhouse sprites: roofless stalls, furniture, walls and the porch. Each piece is centred on its own floor space.
(() => {
  const G = globalThis.G, { roomy, TW, TH, Px, INK, noise, spot: at, house, shadow, leafy, bake, KINDS } = G;
  const sheet = (w, h = 1, tall = 56) => { const H = (w + h) * TH + tall; return new Px((w + h) * TW + 40, H, ((w + h) * TW) / 2 + 20, H - ((w + h) * TH) / 2 - 8); };
  const blob = (p, x, y, z, c, r = 3) => { const [u, v] = at(x, y, z); p.rect(u - r - 1, v - r * 2, r * 2 + 2, r * 2, INK).rect(u - r, v - r * 2 - 1, r * 2, r * 2 + 1, INK).rect(u - r, v - r * 2, r * 2, r * 2 - 1, c).rect(u - r, v - r * 2, 1, 1, '#ffffff'); };
  const spread = (w, n, f) => { for (let i = 0; i < n; i++) f(-w / 2 + 0.16 + ((w - 0.3) * (i + 0.5)) / n, i); };

  /** A market stall with no roof, so you can see what it sells. */
  function stall(w, c, goods, back) {
    const p = sheet(w), q = house(p), x0 = -w / 2 + 0.08, x1 = w / 2 - 0.08, y0 = -0.43, y1 = 0.37, [lit, mid, dark] = c.frame, h = 1.3;
    shadow(p, 3, 5, w * 22 + 4, w * 5 + 6); q.top(x0, y0, x1, y1, 0.02, c.floor || '#d8b88a');
    q.right(x0, y0, y1, 0, h - 0.1, c.shade).left(x0, x1, y0, 0, h - 0.1, c.wall); back?.(p, q);
    q.box(x1 - 0.08, y0, x1, y0 + 0.08, h - 0.1, mid, dark); q.box(x0 + 0.03, 0.08, x1 - 0.02, y1, 0.44, c.front, c.side, c.top || '#fff3d6'); goods(p, q);
    for (const x of [x0, x1 - 0.08]) q.box(x, y1 - 0.08, x + 0.08, y1, h - 0.1, lit, dark);
    const beam = (a, b, e, f) => q.box(a, b, e, f, h, mid, dark, lit, h - 0.13); beam(x0, y0, x1, y0 + 0.09); beam(x0, y0, x0 + 0.09, y1); beam(x1 - 0.09, y0, x1, y1); beam(x0, y1 - 0.09, x1, y1);
    if (c.awning) q.awning(x0, x1, y1, h - 0.1, ...c.awning); return p;
  }
  const shelf = (q, w, z) => q.left(-w / 2 + 0.12, w / 2 - 0.08, -0.38, z - 0.05, z, '#8f5c32', null);
  const PINKS = ['#ff8fb8', '#ffffff', '#ffd84a', '#e2452e', '#b96fc4'];
  const stool = (q, x, y) => q.box(x - 0.17, y - 0.17, x + 0.17, y + 0.17, 0.26, '#a8582a', '#7a4022', '#f0a055');
  const plate = (p, x, y, z, food) => { const [u, v] = at(x, y, z); p.oval(u, v, 6, 3, '#9fb0b8').oval(u, v - 1, 5, 2, '#ffffff'); p.rect(u - 2, v - 3, 4, 2, food).rect(u - 9, v - 1, 1, 3, '#8f9ba3').rect(u + 8, v - 1, 1, 3, '#8f9ba3'); };
  const SHOW = {
    soda() {
      const p = sheet(1), q = house(p); shadow(p, 2, 3, 17, 7); q.box(-0.24, -0.2, 0.24, 0.2, 1.3, '#2f8fd6', '#1d5f9c', '#9ad8f7').left(-0.19, 0.11, 0.2, 0.45, 1.18, '#eaf7ff');
      for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) { const [u, v] = at(-0.13 + i * 0.09, 0.2, 0.55 + r * 0.22); p.rect(u - 1, v - 3, 2, 4, ['#e2452e', '#ffb92e', '#2f9150', '#b96fc4'][(i + r) % 4]); }
      q.left(-0.15, 0.07, 0.2, 0.12, 0.3, INK).left(0.15, 0.2, 0.2, 0.6, 1.02, '#ffd84a'); return p;
    },
    cone: () => stall(1, { frame: ['#a5e6f7', '#5cbfe0', '#2f8fb8'], wall: '#eefaff', shade: '#cfeaf5', front: '#ffffff', side: '#cfdfe8', awning: ['#ffffff', '#ff8fb8'] }, (p) => {
      spread(1, 4, (x, i) => blob(p, x, 0.2, 0.44, ['#ff8fb8', '#fff3d6', '#8f5c32', '#9be04f'][i])); const [u, v] = at(-0.05, -0.2, 0.9); p.poly([[u - 6, v], [u + 6, v], [u, v + 14]], '#e0a050').oval(u, v - 5, 8, 7, INK).oval(u, v - 5, 7, 6, '#ff8fb8').rect(u - 4, v - 9, 3, 2, '#ffe2ee');
    }),
    bakery: () => stall(1, { frame: ['#d69a5c', '#a8703a', '#7a4a24'], wall: '#f4deb0', shade: '#e0c08a', front: '#c98a4e', side: '#99622f', awning: ['#fff3d6', '#f0a03a'] }, (p) => spread(1, 4, (x, i) => blob(p, x, 0.18 + (i % 2) * 0.08, 0.44, ['#e0a050', '#c47a34', '#f4c878', '#d08a3e'][i], i % 2 ? 2 : 3)), (p, q) => { shelf(q, 1, 0.72); spread(1, 3, (x) => blob(p, x, -0.34, 0.74, '#d08a3e')); }),
    florist: () => stall(1, { frame: ['#ffc2d8', '#ec7fa6', '#b8507a'], wall: '#f2ffe2', shade: '#d3eec0', front: '#63bd6a', side: '#2f8a4c', awning: ['#ffffff', '#63bd6a'] }, (p) => spread(1, 5, (x, i) => { const [u, v] = at(x, 0.22, 0.44); p.rect(u - 2, v - 4, 4, 5, '#2f8a4c'); blob(p, x, 0.2, 0.6, PINKS[i]); }), (p, q) => { shelf(q, 1, 0.66); spread(1, 4, (x, i) => blob(p, x, -0.34, 0.7, PINKS[(i + 2) % 5])); }),
    books: () => stall(1, { frame: ['#9a6a44', '#6b4326', '#472a18'], wall: '#c99a68', shade: '#a87848', front: '#8f5c32', side: '#63391c', top: '#d9b07a', awning: ['#26527a', '#fff3d6'] }, (p) => spread(1, 3, (x, i) => { const [u, v] = at(x, 0.22, 0.44); p.poly([[u - 6, v], [u, v + 3], [u + 6, v], [u, v - 3]], ['#e2452e', '#ffffff', '#3e9dd0'][i]); }), (p, q) => { for (const z of [0.5, 0.86]) { shelf(q, 1, z); for (let i = 0; i < 9; i++) { const [u, v] = at(-0.34 + i * 0.085, -0.38, z); p.rect(u, v - 7, 2, 7, ['#e2452e', '#ffd84a', '#3e9dd0', '#2f9150', '#fff3d6'][(i + Math.round(z * 10)) % 5]); } } }),
    noodles: () => stall(1, { frame: ['#ff7a5a', '#d63a28', '#962018'], wall: '#f4d08c', shade: '#dcb06c', front: '#b5542c', side: '#7c3419', awning: ['#a92d22', '#fff3d6'] }, (p) => { spread(1, 2, (x) => { const [u, v] = at(x, 0.22, 0.46); p.oval(u, v - 3, 7, 4, INK).oval(u, v - 3, 6, 3, '#ffffff').oval(u, v - 4, 4, 2, '#f4c04a').rect(u, v - 6, 3, 2, '#e2452e'); }); for (const x of [-0.45, 0.43]) { const [u, v] = at(x, 0.52, 0.92); p.oval(u, v, 4, 5, INK).oval(u, v, 3, 4, '#ff6a3a').rect(u - 1, v - 3, 2, 6, '#ffc453'); } }, (p) => { const [u, v] = at(-0.1, -0.24, 0.5); p.rect(u - 7, v - 9, 15, 10, INK).rect(u - 6, v - 8, 13, 8, '#9fb0b8').rect(u - 4, v - 13, 2, 3, '#ffffff').rect(u + 2, v - 15, 2, 4, '#ffffff'); }),
    outfit: () => stall(2, { frame: ['#f4f0e6', '#b9c4cb', '#75848e'], wall: '#fff9e6', shade: '#e8dcc0', front: '#1f7a4d', side: '#14523a', awning: ['#1f7a4d', '#ffffff'] }, (p) => spread(2, 5, (x, i) => { const [u, v] = at(x, 0.22, 0.44), c = ['#e2452e', '#ffffff', '#3e9dd0', '#ffd84a', '#2f9150'][i]; p.rect(u - 5, v - 3, 12, 3, INK).oval(u, v - 4, 5, 4, INK).oval(u, v - 4, 4, 3, c).rect(u - 4, v - 2, 10, 1, c); }), (p, q) => { q.left(-0.86, 0.9, -0.4, 0.98, 1.02, '#75848e', null); spread(2, 6, (x, i) => { const [u, v] = at(x, -0.38, 1), c = ['#e2452e', '#ffd84a', '#3e9dd0', '#ffffff', '#b96fc4', '#2f9150'][i]; p.rect(u - 6, v + 1, 12, 5, INK).rect(u - 4, v + 1, 8, 13, INK).rect(u - 5, v + 2, 10, 3, c).rect(u - 3, v + 2, 6, 11, c).rect(u - 1, v + 2, 2, 2, INK); }); }),
    clubs: () => stall(2, { frame: ['#ffe08a', '#d6a032', '#96691a'], wall: '#2f5a48', shade: '#234638', front: '#6b4326', side: '#472a18', top: '#b57a45', awning: ['#14523a', '#ffd84a'] }, (p) => spread(2, 3, (x, i) => { const [u, v] = at(x, 0.22, 0.44); p.rect(u - 6, v - 6, 13, 7, INK).rect(u - 5, v - 5, 11, 5, i % 2 ? '#e2452e' : '#fff3d6'); for (const d of [-3, 0, 3]) p.rect(u + d, v - 4, 2, 2, i % 2 ? '#ffb0a0' : '#b9c4cb'); }), (p) => { spread(2, 8, (x, i) => { const [u, v] = at(x, -0.4, 0.3); p.line([u, v], [u, v - 16], '#dfe8ec').rect(u - 1, v - 20, 2, 5, '#1c2b2b').rect(u - 3, v - 1, 5, 3, INK).rect(u - 2, v - 1, 3, 1, i % 3 ? '#dfe8ec' : '#c98a4e'); }); }),
    plant() { const p = sheet(1), q = house(p); shadow(p, 2, 3, 13, 5); q.box(-0.2, -0.2, 0.2, 0.2, 0.42, '#fffaf0', '#cfc3ac', '#6b4326'); const [u, v] = at(0, 0, 0.42); for (let i = 0; i < 11; i++) { const a = -3.5 + i * 0.39, r = 13 + (i % 3) * 3, x = u + Math.cos(a) * r, y = v - 9 + Math.sin(a) * r * 0.95, m = [u + Math.cos(a) * r * 0.5, v - 13 + Math.sin(a) * r * 0.6]; for (const d of [-1, 0, 1]) { p.line([u, v - d], [m[0] + d, m[1]], d ? '#1d6b34' : '#53bb45'); p.line([m[0] + d, m[1]], [x, y], d > 0 ? '#1d6b34' : d ? '#2f9440' : '#9be052'); } } return p.outline(INK); },
    table2() { const p = sheet(2, 1, 40), q = house(p); shadow(p, 1, 3, 32, 11); stool(q, -0.78, 0); q.box(-0.08, -0.08, 0.08, 0.08, 0.42, '#8f5c32', '#63391c').box(-0.48, -0.34, 0.48, 0.34, 0.5, '#d99a52', '#a86c30', '#f4cf90', 0.42); plate(p, -0.26, 0, 0.5, '#e2452e'); plate(p, 0.26, 0, 0.5, '#9be04f'); stool(q, 0.78, 0); return p; },
    table4() { const p = sheet(2, 2, 40), q = house(p); shadow(p, 1, 3, 42, 20); for (const x of [-0.4, 0.4]) stool(q, x, -0.8); q.box(-0.1, -0.1, 0.1, 0.1, 0.42, '#8f5c32', '#63391c').box(-0.72, -0.5, 0.72, 0.5, 0.52, '#d99a52', '#a86c30', '#f4cf90', 0.42); [[-0.4, -0.24, '#e2452e'], [0.4, -0.24, '#f4c04a'], [-0.4, 0.24, '#9be04f'], [0.4, 0.24, '#8f5c32']].forEach(([x, y, c]) => plate(p, x, y, 0.52, c)); const [u, v] = at(0, 0, 0.52); p.rect(u - 2, v - 6, 4, 6, INK).rect(u - 1, v - 5, 2, 4, '#ffffff'); blob(p, 0, 0, 0.75, '#ff8fb8'); for (const x of [-0.4, 0.4]) stool(q, x, 0.8); return p; },
    sofa() { const p = sheet(2, 1, 40), q = house(p), a = '#3d9a63', b = '#23663f', c = '#7fd08f'; shadow(p, 2, 4, 38, 13); q.box(-0.92, -0.42, 0.92, -0.2, 0.82, a, b, c).box(-0.92, -0.42, -0.74, 0.32, 0.56, a, b, c).box(-0.74, -0.2, 0, 0.3, 0.36, '#4fb277', b, '#a5e6ad').box(0, -0.2, 0.74, 0.3, 0.36, '#4fb277', b, '#a5e6ad').box(0.74, -0.42, 0.92, 0.32, 0.56, a, b, c); return p; },
    statue() { const p = sheet(1, 1, 70), q = house(p); shadow(p, 2, 4, 23, 9); q.box(-0.36, -0.36, 0.36, 0.36, 0.18, '#dfe8ec', '#9fb0b8', '#f4f8fa').box(-0.27, -0.27, 0.27, 0.27, 0.62, '#c8d2d6', '#8f9ba3', '#eaf0f2', 0.18).left(-0.17, 0.17, 0.27, 0.3, 0.48, '#ffd84a'); const g = G.golferPx('Caddie', 'thru'), [, v] = at(0, 0, 0.62), tone = ['#3a2416', '#6e431f', '#a8702e', '#d6a04a', '#f4d488']; for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const d = g.d[y * g.w + x]; if (d) { const l = ((d & 255) * 0.3 + ((d >> 8) & 255) * 0.59 + ((d >> 16) & 255) * 0.11) / 255; p.set(x - g.ox, y - g.oy + v + 1, tone[Math.min(4, Math.floor(l * 5))]); } } return p; },
    piano() { const p = sheet(2, 1, 50), q = house(p); shadow(p, 2, 4, 38, 13); q.box(-0.8, -0.4, 0.8, 0, 1.05, '#4a2c22', '#2f1a14', '#8a5a44').left(-0.7, 0.7, 0, 0.62, 0.95, '#63391c').box(-0.8, 0, 0.8, 0.24, 0.5, '#4a2c22', '#2f1a14', '#fffaf0'); for (let i = 0; i < 15; i++) { const a = at(-0.74 + i * 0.105, 0.02, 0.5); p.rect(a[0], a[1], 1, i % 7 === 2 || i % 7 === 6 ? 2 : 3, INK); } const [u, v] = at(0, 0, 0.78); p.rect(u - 6, v - 7, 12, 8, '#fffaf0').rect(u - 4, v - 5, 8, 1, INK).rect(u - 4, v - 2, 6, 1, INK); return p; },
    fountain(n) {
      const p = sheet(2, 2, 56), ring = (y, rx, ry, c) => p.oval(0, y, rx, ry, c); shadow(p, 2, 6, 54, 26); ring(4, 52, 26, INK); ring(3, 51, 25, '#8f9ba3'); ring(-1, 51, 25, INK); ring(-1, 50, 24, '#eaf0f2'); ring(-1, 44, 20, INK); ring(0, 43, 19, (i, j) => (noise(i >> 2, j + n * 3, 4) > 0.72 ? '#a5e6f7' : '#3e9dd0'));
      p.rect(-5, -24, 10, 26, INK).rect(-4, -24, 8, 25, '#c8d2d6').rect(2, -24, 2, 25, '#8f9ba3'); ring(-23, 16, 7, INK); ring(-24, 15, 6, '#eaf0f2'); ring(-24, 12, 4, '#58b7e8'); p.rect(-2, -38, 4, 14, '#dff6ff'); blob(p, 0, 0, 1.8, '#ffffff');
      for (let i = 0; i < 26; i++) { const t = (noise(i, 1) + n / 3) % 1, side = i % 2 ? 1 : -1, x = side * (3 + t * (10 + noise(i, 2) * 12)), y = -38 + t * t * 36 + noise(i, 3) * 4; p.rect(x, y, 1, 3, i % 3 ? '#dff6ff' : '#8fd8f4'); } return p;
    },
    mat() { const p = sheet(2, 1, 40), q = house(p); q.box(-0.95, -0.4, 0.95, 0.4, 0.08, '#2f8a4c', '#1c6a3b', '#8fdc5a').top(-0.85, -0.3, 0.85, 0.3, 0.08, '#a5e86a'); const [u, v] = at(0.62, 0, 0.08); p.oval(u, v, 4, 2, INK).rect(u, v - 17, 1, 17, '#ffffff').poly([[u + 1, v - 18], [u + 9, v - 15], [u + 1, v - 12]], '#e2452e'); for (const x of [-0.6, -0.35, -0.1]) { const [a, b] = at(x, (x + 0.35) * 0.4, 0.08); p.rect(a - 1, b - 3, 3, 3, INK).rect(a - 1, b - 3, 2, 2, '#ffffff'); } return p; },
    net() {
      const p = sheet(2, 1, 60), q = house(p), h = 1.55; shadow(p, 2, 4, 36, 12); q.box(-0.95, -0.42, 0.95, 0.42, 0.06, '#2f8a4c', '#1c6a3b', '#63bd45'); const grid = (a, b) => { for (let i = 0; i <= 6; i++) { const t = i / 6, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; if (i % 2 === 0) { p.line(at(x, y, 0.06), at(x, y, h), '#e6ecee'); p.line(at(a[0], a[1], t * h), at(b[0], b[1], t * h), '#e6ecee'); } } };
      grid([-0.1, -0.4], [0.9, -0.4]); q.right(0.9, -0.4, 0.4, 0.08, h, 'glass', null); grid([0.9, -0.4], [0.9, 0.4]); const [u, v] = at(0.9, 0, 0.85); p.oval(u, v, 9, 11, INK).oval(u, v, 8, 10, '#ffffff').oval(u, v, 6, 7, '#e2452e').oval(u, v, 3, 4, '#ffffff'); const bar = (a, b) => { for (const d of [0, 1]) p.line([a[0] + d, a[1]], [b[0] + d, b[1]], d ? INK : '#f0a03a'); };
      for (const [x, y] of [[-0.1, -0.4], [0.9, -0.4], [0.9, 0.4]]) bar(at(x, y, 0.06), at(x, y, h)); bar(at(-0.1, -0.4, h), at(0.9, -0.4, h)); bar(at(0.9, -0.4, h), at(0.9, 0.4, h)); blob(p, -0.5, 0, 0.1, '#ffffff', 1); return p;
    },
    sim() {
      const p = sheet(2, 2, 76), q = house(p), h = 2.1; shadow(p, 2, 6, 44, 20); q.box(-0.95, -0.95, 0.95, 0.95, 0.06, '#26527a', '#183a5a', '#4a6f92').top(-0.6, -0.3, 0.6, 0.7, 0.07, '#63bd45');
      q.box(-0.95, -0.95, 0.95, -0.8, h, '#35424c', '#1f2a32', '#75848e').left(-0.85, 0.85, -0.8, 0.25, h - 0.12, '#8fd8f4').left(-0.85, 0.85, -0.8, 0.25, 0.85, '#63bd45', null).left(-0.5, 0.35, -0.8, 0.25, 0.6, '#9be04f', null); for (const [x, r] of [[-0.66, 6], [-0.5, 5], [0.66, 6]]) { const [u, v] = at(x, -0.8, 0.95); p.oval(u, v, r, r + 1, '#1d6b34').oval(u - 1, v - 2, r - 3, r - 3, '#53bb45'); } const [u, v] = at(0.15, -0.8, 0.6); p.rect(u, v - 15, 1, 15, '#ffffff').rect(u + 1, v - 15, 7, 5, '#e2452e'); const [c, d] = at(-0.25, -0.8, 1.65); p.rect(c - 6, d, 12, 3, '#ffffff').rect(c - 3, d - 2, 7, 2, '#ffffff');
      q.box(0.6, 0.5, 0.86, 0.76, 0.7, '#f0a03a', '#b8651c', '#ffd84a'); blob(p, 0, 0.2, 0.08, '#ffffff', 1); return p;
    },
  };
  Object.assign(SHOW, {
    trophy(n) {
      const p = sheet(2, 1, 60), q = house(p); shadow(p, 2, 4, 38, 13); q.box(-0.85, -0.36, 0.85, 0.2, 1.5, '#8f5c32', '#63391c', '#c98a4e').left(-0.75, 0.75, 0.2, 0.3, 1.4, '#2b3f4a').left(-0.75, 0.75, 0.2, 0.84, 0.88, '#c98a4e', null);
      for (let i = 0; i < 6; i++) { const [u, v] = at(-0.5 + (i % 3) * 0.5, 0.2, i < 3 ? 0.88 : 0.32), c = ['#d8884a', '#dfe8ec', '#ffd84a'][Math.floor(i / 2)]; if (i < n) p.rect(u - 2, v - 2, 5, 2, '#6b4326').rect(u, v - 4, 1, 2, c).rect(u - 2, v - 9, 5, 5, c).rect(u - 3, v - 8, 7, 1, c).rect(u - 1, v - 8, 1, 3, '#ffffff'); else p.rect(u - 2, v - 1, 5, 1, '#4a6270'); } return p;
    },
    aquarium(n) {
      const p = sheet(2, 1, 56), q = house(p); shadow(p, 2, 4, 38, 13); q.box(-0.88, -0.34, 0.88, 0.24, 0.42, '#35424c', '#1f2a32').box(-0.88, -0.34, 0.88, 0.24, 1.3, '#2f9ad6', '#1d6fa8', '#a5e6f7', 0.42).left(-0.84, 0.84, 0.24, 0.44, 0.54, '#e8cd8c', null);
      for (const [x, c] of [[-0.6, '#2f9440'], [-0.1, '#e26aa0'], [0.55, '#53bb45']]) { const [u, v] = at(x, 0.24, 0.5); p.rect(u, v - 8, 2, 8, c).rect(u - 2, v - 5, 2, 2, c).rect(u + 2, v - 7, 2, 2, c); }
      [[-0.5, 0.95, '#ffb92e'], [0.05, 0.75, '#ff6a4a'], [0.4, 1.05, '#ffffff'], [0.6, 0.8, '#ffd84a']].forEach(([x, z, c], i) => { const s = (i % 2 ? 1 : -1), [u, v] = at(x + s * (n - 1) * 0.06, 0.24, z); p.rect(u - 2, v - 1, 5, 3, c).rect(u - 1, v - 2, 3, 5, c).rect(u + s * -4, v - 1, 2, 3, c).set(u + s, v, INK); });
      for (let i = 0; i < 3; i++) { const [u, v] = at(0.25, 0.24, 0.65 + ((i * 3 + n) % 9) * 0.07); p.set(u + i, v, '#ffffff'); } return p;
    },
  });
  const turned = (s) => { const im = document.createElement('canvas'); im.width = s.w; im.height = s.h; const q = im.getContext('2d'); q.translate(s.w, 0); q.scale(-1, 1); q.drawImage(s.im, 0, 0); return { ...s, im, ox: s.w - s.ox }; }, flipped = new Map();
  /** A piece of furniture; flip is its mirror image, which swaps its length and depth. */
  function piece(k, flip, n = 0) { const s = bake(`hall${k}${n}`, () => SHOW[k](n)); if (!flip) return s; const key = k + n; if (!flipped.has(key)) flipped.set(key, turned(s)); return flipped.get(key); }

  // ---- The building. One wall sprite per tile, set on the middle of that tile's edge.
  const CREAM = '#fff3d6', SHADE = '#dcc49a', TRIM = ['#63c068', '#2f9150', '#1c6a3b'], HIGH = 2.1;
  const wall = (side) => bake(`wall-${side}`, () => {
    const p = roomy(60, 84, 30, 66), q = house(p);
    if (side === 'backY') { q.left(-0.5, 0.5, 0, 0.22, HIGH, 'glass', null).left(-0.5, 0.5, 0, 0, 0.22, CREAM).left(-0.5, 0.5, 0, HIGH - 0.12, HIGH, TRIM[1]).left(-0.5, -0.42, 0, 0, HIGH, '#ffffff'); p.line(at(-0.2, 0, 1.7), at(0.1, 0, 0.6), 'gleam').line(at(-0.1, 0, 1.7), at(0.2, 0, 0.6), 'gleam'); }
    if (side === 'backX') { q.right(0, -0.5, 0.5, 0.22, HIGH, 'glass', null).right(0, -0.5, 0.5, 0, 0.22, SHADE).right(0, -0.5, 0.5, HIGH - 0.12, HIGH, TRIM[2]).right(0, -0.5, -0.42, 0, HIGH, '#e6ecee'); p.line(at(0, 0.2, 1.7), at(0, -0.1, 0.6), 'gleam'); }
    if (side === 'frontY') q.left(-0.5, 0.5, 0, 0, 0.34, CREAM).top(-0.5, -0.12, 0.5, 0, 0.34, TRIM[0]).left(-0.5, 0.5, 0, 0.1, 0.14, '#ecd9b0', null);
    if (side === 'frontX') q.right(0, -0.5, 0.5, 0, 0.34, SHADE).top(-0.12, -0.5, 0, 0.5, 0.34, TRIM[0]).right(0, -0.5, 0.5, 0.1, 0.14, '#c9ae80', null);
    return p;
  });
  const mirrored = (key, make) => (turn) => { const s = make(); if (!turn) return s; if (!flipped.has(key)) flipped.set(key, turned(s)); return flipped.get(key); };
  const gate = mirrored('gate', () => bake('gate', () => { const p = roomy(140, 100, 70, 62), q = house(p); for (const x of [-1.06, 0.94]) q.box(x, -0.12, x + 0.12, 0, 1.35, '#ffffff', '#c8d2d6'); q.box(-1.1, -0.14, 1.1, 0.02, 1.62, TRIM[1], TRIM[2], TRIM[0], 1.35); const [u, v] = at(0, 0.02, 1.5); p.rect(u - 5, v - 7, 11, 13, INK).rect(u - 4, v - 6, 9, 11, '#fffaf0').rect(u - 2, v - 4, 1, 8, INK).rect(u - 1, v - 4, 4, 3, '#e2452e'); return p; }));
  // The porch where guests arrive. Its clock has stopped at a quarter to four, as it always has.
  const porch = mirrored('porch', () => bake('porch', () => {
    const p = roomy(190, 180, 95, 126), q = house(p), column = (x, y) => { const [u, v] = at(x, y); p.rect(u - 6, v - 4, 12, 6, INK).rect(u - 5, v - 3, 10, 4, '#eaf0f2').rect(u - 5, v - 36, 10, 33, INK).rect(u - 4, v - 36, 8, 33, '#ffffff').rect(u + 1, v - 36, 3, 33, '#c8d2d6').rect(u - 1, v - 36, 1, 33, '#e6ecee').rect(u - 6, v - 39, 12, 5, INK).rect(u - 5, v - 38, 10, 3, '#eaf0f2'); };
    q.box(-0.85, -1.5, 0.95, 1.5, 0.08, '#c98a62', '#a8704a', '#e3b58b'); column(-0.6, -1.25); column(0.75, -1.25); column(-0.6, 1.25); column(0.75, 1.25);
    q.box(-0.9, -1.5, 0.95, 1.5, 1.9, CREAM, '#f4e6c4', null, 1.66).roof(-0.9, -1.5, 0.95, 1.5, 1.9, 1, TRIM, '#fff9e6'); const [u, v] = at(0.95, 0, 2.28); p.oval(u, v, 7, 8, INK).oval(u, v, 5, 6, '#fffaf0').line([u, v], [u - 3, v], INK).line([u, v], [u + 3, v - 1], INK).set(u, v, '#e2452e'); return p;
  }));
  /** One pixel of hall floor. u and v run 0 to 24 across the tile. */
  const TILES = [['#bdb9e2', '#c6c3e8', '#aeaad6'], ['#a9a4d4', '#b2aedb', '#9b96c8']];
  function floorInk(kind, x, y, u, v, r, edge) {
    if (kind === 'wood') { const row = Math.floor(v / 4); return v % 4 < 0.9 ? '#96602f' : (Math.floor(u + row * 9) % 17 === 0 ? '#96602f' : r > 0.9 ? '#d9a05c' : row & 1 ? '#c98a4a' : '#c08042'); }
    if (kind === 'stone') return u % 12 < 1 || v % 12 < 1 ? '#a9b5bb' : r > 0.85 ? '#eef3f5' : '#d5dee2';
    if (kind === 'rug') return edge < 1.5 ? '#fff3d6' : edge < 3 ? '#b8452e' : (Math.floor(u / 4) + Math.floor(v / 4)) & 1 ? '#d9694a' : '#cf5c3e';
    if (kind === 'mat') return edge < 1.5 ? '#14523a' : (Math.floor(u) + Math.floor(v)) % 3 ? '#2f8a4c' : '#3da35c';
    const t = TILES[(x + y) & 1]; return u < 0.8 || v < 0.8 ? t[2] : r > 0.9 ? t[1] : t[0];
  }
  Object.assign(G, { piece, wall, gate, porchArt: porch, floorInk });
})();
