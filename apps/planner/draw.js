// Everything on the canvas. World units are tiles; iso() turns them into pixels at zoom 1.
(() => {
  const G = globalThis.G, { N, PLOT, KINDS, at, kind, mid } = G;
  const INK = '#0f332f', W = 32, H = 16;
  const iso = (x, y, z = 0) => [(x - y) * W, (x + y) * H - z * 30];
  const ART = {};
  for (const n of [...G.GUESTS.map((g) => `${g.art}Figure`), 'EstatePineSpring', 'EstatePineSummer', 'EstatePineAutumn', 'EstatePineWinter', 'EstatePavilion']) { ART[n] = new Image(); ART[n].src = `art/${n}.png`; }
  const figure = (i) => ART[`${G.GUESTS[i].art}Figure`];

  const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
  const season = (s) => SEASONS[Math.floor((s.month % 12) / 3)];
  const LAND = {
    Spring: { rough: '#5fa35b', tuft: '#4d9150', maple: '#f2a5a0', maple2: '#d97f7c' }, Summer: { rough: '#4c9457', tuft: '#3c8049', maple: '#8cbf4d', maple2: '#5d9a43' },
    Autumn: { rough: '#96984f', tuft: '#818443', maple: '#e0752f', maple2: '#b9492a' }, Winter: { rough: '#cfe0d8', tuft: '#b5ccc2', maple: '#f6fbf6', maple2: '#c2d6cf' },
  };
  const GROUND = { path: '#e3c48d', fairway: '#8cc152', green: '#c3e27a', bunker: '#f8dc9c', pond: '#2c8fa3' };
  const chance = (x, y, n = 1) => { const v = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); };

  // ---- Ground shapes, rebuilt only when the course changes.
  let shapes = null, shapeKey = '';
  function ground(s) {
    const key = `${s.rev}|${s.nextId}`;
    if (key === shapeKey && shapes && shapes.grid === s.grid) return shapes;
    const like = { tee: 'fairway' }, is = (x, y, k) => { const q = kind(s, x, y); return G.inside(x, y) && (like[q] || q) === k; };
    shapes = { grid: s.grid, fill: {}, stripe: new Path2D(), check: new Path2D(), things: [] }; shapeKey = key;
    for (const k of Object.keys(GROUND)) {
      const p = (shapes.fill[k] = new Path2D());
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (is(x, y, k)) {
        p.roundRect(x, y, 1, 1, 0.4);
        if (is(x + 1, y, k)) p.rect(x + 0.5, y, 1, 1);
        if (is(x, y + 1, k)) p.rect(x, y + 0.5, 1, 1);
        if (k === 'fairway' && x % 2) shapes.stripe.rect(x, y, 1, 1);
        if (k === 'green' && (x + y) % 2) shapes.check.rect(x, y, 1, 1);
      }
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = kind(s, x, y);
      if (KINDS[k].group === 'Nature' || KINDS[k].group === 'Shops') shapes.things.push({ x, y, k });
    }
    shapes.things.push({ x: 3, y: 3, k: 'club' });
    return shapes;
  }

  // ---- Small building kit
  const poly = (c, pts, fill, line = 1.6) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.lineWidth = line; c.stroke(); } };
  function walls(c, x0, y0, x1, y1, h, left, right, top) {
    poly(c, [iso(x0, y1), iso(x1, y1), iso(x1, y1, h), iso(x0, y1, h)], left);
    poly(c, [iso(x1, y1), iso(x1, y0), iso(x1, y0, h), iso(x1, y1, h)], right);
    if (top) poly(c, [iso(x0, y0, h), iso(x1, y0, h), iso(x1, y1, h), iso(x0, y1, h)], top);
  }
  function roof(c, x0, y0, x1, y1, h, r, colour, gable) {
    const o = 0.07, m = (y0 + y1) / 2;
    poly(c, [iso(x1, y1, h), iso(x1, y0, h), iso(x1, m, h + r)], gable);
    poly(c, [iso(x0 - o, y1 + o, h - 0.05), iso(x1 + o, y1 + o, h - 0.05), iso(x1 + o, m, h + r), iso(x0 - o, m, h + r)], colour);
    poly(c, [iso(x1 + o, m, h + r), iso(x1 + o, y0 - o, h - 0.05), iso(x1 + o, y0 - o, h + 0.06), iso(x1 + o, m, h + r + 0.1)], colour, 1);
  }
  const onLeft = (c, a, b, y, lo, hi, fill) => poly(c, [iso(a, y, lo), iso(b, y, lo), iso(b, y, hi), iso(a, y, hi)], fill, 1.1);
  const onRight = (c, x, a, b, lo, hi, fill) => poly(c, [iso(x, a, lo), iso(x, b, lo), iso(x, b, hi), iso(x, a, hi)], fill, 1.1);
  function shade(c, x, y, rx, ry) { c.fillStyle = '#0f332f2e'; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); }
  function awning(c, x0, x1, y, h, a, b) { for (let i = 0; i < 4; i++) { const p = x0 + ((x1 - x0) * i) / 4, q = x0 + ((x1 - x0) * (i + 1)) / 4; poly(c, [iso(p, y, h), iso(q, y, h), iso(q, y + 0.17, h - 0.17), iso(p, y + 0.17, h - 0.17)], i % 2 ? a : b, 1); } }

  const THING = {
    pine(c, x, y, s) {
      const [u, v] = iso(x + 0.5, y + 0.5), size = 56 + chance(x, y) * 14, im = ART[`EstatePine${season(s)}`];
      shade(c, u + 3, v + 1, 17, 7); if (im.complete) c.drawImage(im, u - size / 2, v - size + 4, size, size);
    },
    maple(c, x, y, s) {
      const [u, v] = iso(x + 0.5, y + 0.5), l = LAND[season(s)];
      shade(c, u + 2, v + 1, 15, 6); c.lineWidth = 5; c.beginPath(); c.moveTo(u, v); c.lineTo(u, v - 20); c.stroke();
      const puff = () => { c.beginPath(); for (const [a, b, r] of [[-9, -27, 11], [9, -26, 11], [0, -38, 12], [0, -26, 11]]) { c.moveTo(u + a + r, v + b); c.arc(u + a, v + b, r, 0, 7); } };
      puff(); c.lineWidth = 3.6; c.stroke(); c.fillStyle = l.maple2; c.fill();
      c.fillStyle = l.maple; c.beginPath(); c.arc(u - 7, v - 31, 7, 0, 7); c.arc(u + 2, v - 41, 7.5, 0, 7); c.fill();
    },
    flowers(c, x, y) {
      const tones = [['#f6f0df', '#e9b04a'], ['#e56b5a', '#fbe3c0'], ['#f3b9c2', '#c9442b']][Math.floor(chance(x, y, 3) * 3)];
      for (let i = 0; i < 9; i++) {
        const [u, v] = iso(x + 0.15 + chance(x, y, i + 9) * 0.7, y + 0.15 + ((i * 0.37) % 0.75));
        c.strokeStyle = '#14503f'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(u, v); c.lineTo(u, v - 7); c.stroke();
        c.strokeStyle = INK; c.lineWidth = 1; c.fillStyle = tones[0]; c.beginPath(); c.arc(u, v - 9, 3.6, 0, 7); c.fill(); c.stroke(); c.fillStyle = tones[1]; c.beginPath(); c.arc(u, v - 9, 1.4, 0, 7); c.fill();
      }
    },
    heather(c, x, y) {
      for (let i = 0; i < 7; i++) {
        const [u, v] = iso(x + 0.2 + chance(x, y, i) * 0.65, y + 0.15 + i * 0.11), r = 6 + chance(x, y, i + 20) * 3;
        c.fillStyle = i % 2 ? '#9a5f8c' : '#7b4a78'; c.lineWidth = 1.1; c.beginPath(); c.ellipse(u, v - 4, r, r * 0.7, 0, 0, 7); c.fill(); c.stroke();
        c.fillStyle = '#d6a3c6'; c.fillRect(u - 2, v - 7, 2, 2); c.fillRect(u + 2, v - 5, 2, 2);
      }
    },
    rock(c, x, y) {
      for (const [a, b, r] of [[0.35, 0.4, 11], [0.68, 0.5, 8], [0.48, 0.78, 9]]) {
        const [u, v] = iso(x + a, y + b); poly(c, [[u - r, v + 2], [u - r * 0.7, v - r * 0.8], [u + r * 0.1, v - r * 1.2], [u + r * 0.9, v - r * 0.5], [u + r, v + 3]], '#8d9c98', 1.5);
        poly(c, [[u - r * 0.7, v - r * 0.8], [u + r * 0.1, v - r * 1.2], [u + r * 0.2, v - r * 0.5], [u - r * 0.4, v - r * 0.3]], '#c5cfc8', 0);
      }
    },
    bell(c, x, y) {
      const [u, v] = iso(x + 0.5, y + 0.5); shade(c, u, v, 18, 7); c.lineWidth = 4; c.beginPath(); c.moveTo(u - 14, v); c.lineTo(u - 11, v - 36); c.lineTo(u + 11, v - 36); c.lineTo(u + 14, v); c.stroke();
      c.lineWidth = 1.6; c.fillStyle = '#e9b04a'; c.beginPath(); c.moveTo(u - 10, v - 10); c.quadraticCurveTo(u - 7, v - 15, u - 6, v - 24); c.arc(u, v - 26, 6, Math.PI, 0); c.quadraticCurveTo(u + 7, v - 15, u + 10, v - 10); c.closePath(); c.fill(); c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(u, v - 8, 2.6, 0, 7); c.fill();
    },
    bench(c, x, y) {
      walls(c, x + 0.2, y + 0.42, x + 0.28, y + 0.62, 0.2, INK, INK); walls(c, x + 0.72, y + 0.42, x + 0.8, y + 0.62, 0.2, INK, INK);
      poly(c, [iso(x + 0.12, y + 0.38, 0.55), iso(x + 0.88, y + 0.38, 0.55), iso(x + 0.88, y + 0.38, 0.3), iso(x + 0.12, y + 0.38, 0.3)], '#b9492a');
      poly(c, [iso(x + 0.12, y + 0.38, 0.24), iso(x + 0.88, y + 0.38, 0.24), iso(x + 0.88, y + 0.68, 0.24), iso(x + 0.12, y + 0.68, 0.24)], '#d9683f');
    },
    vending(c, x, y) {
      walls(c, x + 0.2, y + 0.25, x + 0.8, y + 0.8, 0.5, '#c9442b', '#9f3320', '#fbf3df'); onLeft(c, x + 0.28, x + 0.72, y + 0.8, 0.14, 0.4, '#fbf3df');
      for (const a of [0.22, 0.78]) { const [u, v] = iso(x + a, y + 0.8), t = iso(x + a, y + 0.8, 1.05); c.lineWidth = 2; c.beginPath(); c.moveTo(u, v); c.lineTo(...t); c.stroke(); }
      awning(c, x + 0.1, x + 0.9, y + 0.72, 1.15, '#fbf3df', '#c9442b'); poly(c, [iso(x + 0.1, y + 0.2, 1.15), iso(x + 0.9, y + 0.2, 1.15), iso(x + 0.9, y + 0.72, 1.15), iso(x + 0.1, y + 0.72, 1.15)], '#14503f');
    },
    restroom(c, x, y) {
      walls(c, x + 0.16, y + 0.18, x + 0.86, y + 0.84, 0.7, '#fbf3df', '#dcc79d'); onLeft(c, x + 0.24, x + 0.42, y + 0.84, 0, 0.5, '#14503f'); onLeft(c, x + 0.58, x + 0.76, y + 0.84, 0, 0.5, '#c9442b'); roof(c, x + 0.16, y + 0.18, x + 0.86, y + 0.84, 0.7, 0.4, '#2c8fa3', '#dcc79d');
    },
    cafe(c, x, y) {
      walls(c, x + 0.08, y + 0.1, x + 0.9, y + 0.8, 0.85, '#fbf3df', '#dcc79d', '#14503f'); onLeft(c, x + 0.16, x + 0.52, y + 0.8, 0.22, 0.62, '#2c8fa3'); onLeft(c, x + 0.62, x + 0.82, y + 0.8, 0, 0.58, '#14503f'); onRight(c, x + 0.9, y + 0.25, y + 0.62, 0.25, 0.62, '#2c8fa3'); awning(c, x + 0.08, x + 0.9, y + 0.8, 0.8, '#fbf3df', '#c9442b');
      const [u, v] = iso(x + 0.45, y + 0.4, 1.02); c.fillStyle = '#fffaf0'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(u - 7, v - 9, 13, 10, 3); c.fill(); c.stroke(); c.beginPath(); c.arc(u + 7, v - 5, 3, -1.4, 1.4); c.stroke();
    },
    proshop(c, x, y) {
      walls(c, x + 0.06, y + 0.1, x + 0.92, y + 0.88, 0.75, '#fbf3df', '#dcc79d'); onLeft(c, x + 0.14, x + 0.5, y + 0.88, 0.2, 0.58, '#2c8fa3'); onLeft(c, x + 0.62, x + 0.82, y + 0.88, 0, 0.55, '#c9442b'); roof(c, x + 0.06, y + 0.1, x + 0.92, y + 0.88, 0.75, 0.45, '#14503f', '#dcc79d');
      const [u, v] = iso(x + 0.12, y + 0.5, 1.2); c.lineWidth = 2; c.beginPath(); c.moveTo(u, v); c.lineTo(u, v - 20); c.stroke(); poly(c, [[u, v - 20], [u + 13, v - 15], [u, v - 10]], '#e9b04a', 1.3);
    },
    restaurant(c, x, y) {
      walls(c, x + 0.04, y + 0.06, x + 0.94, y + 0.92, 0.85, '#f0d9ab', '#cfae78'); for (const a of [0.1, 0.36]) onLeft(c, x + a, x + a + 0.18, y + 0.92, 0.25, 0.64, '#e9b04a'); onLeft(c, x + 0.66, x + 0.86, y + 0.92, 0, 0.6, '#14503f'); onRight(c, x + 0.94, y + 0.3, y + 0.66, 0.28, 0.64, '#e9b04a');
      walls(c, x + 0.2, y + 0.2, x + 0.34, y + 0.34, 1.7, '#9f3320', '#7f2918', INK); roof(c, x + 0.04, y + 0.06, x + 0.94, y + 0.92, 0.85, 0.5, '#c9442b', '#cfae78');
    },
    lodge(c, x, y) {
      walls(c, x + 0.03, y + 0.05, x + 0.96, y + 0.94, 1.45, '#fbf3df', '#dcc79d'); for (const z of [0.2, 0.85]) for (const a of [0.1, 0.4, 0.7]) onLeft(c, x + a, x + a + 0.17, y + 0.94, z, z + 0.38, z < 0.5 && a === 0.4 ? '#c9442b' : '#2c8fa3');
      for (const z of [0.2, 0.85]) onRight(c, x + 0.96, y + 0.3, y + 0.62, z, z + 0.38, '#2c8fa3'); roof(c, x + 0.03, y + 0.05, x + 0.96, y + 0.94, 1.45, 0.5, '#14503f', '#dcc79d');
    },
    club(c) { const [u, v] = iso(2, 2); shade(c, u, v + 30, 118, 34); const im = ART.EstatePavilion; if (im.complete) c.drawImage(im, u - 124, v - 50, 248, 93); },
  };

  /** One item on its own, for the build bar. */
  function icon(canvas, k, s) {
    const c = canvas.getContext('2d'), r = canvas.width / 64; c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, 64, 48); c.strokeStyle = INK; c.lineJoin = 'round';
    const tall = THING[k] && !['flowers', 'heather', 'rock', 'bench'].includes(k), z = tall ? 0.62 : 0.86;
    c.translate(32, tall ? 24 : 9); c.scale(z, z); poly(c, [iso(0, 0), iso(1, 0), iso(1, 1), iso(0, 1)], GROUND[k] || LAND[season(s)].rough, 2); c.strokeStyle = INK; if (THING[k]) THING[k](c, 0, 0, s);
  }

  /** cam = { x, y, z } in zoom-1 pixels. extra = what the app wants drawn on top. */
  function scene(c, size, cam, w, extra) {
    const s = w.s, g = ground(s), land = LAND[season(s)], [ww, hh, dpr] = size;
    const base = [cam.z * dpr, 0, 0, cam.z * dpr, (ww / 2 - cam.x * cam.z) * dpr, (hh / 2 - cam.y * cam.z) * dpr];
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = season(s) === 'Winter' ? '#4f93a5' : '#2b7f8c'; c.fillRect(0, 0, ww, hh);
    const flat = () => c.setTransform(base[0] * W, base[0] * H, -base[0] * W, base[0] * H, base[4], base[5]), up = () => c.setTransform(...base);
    c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = INK; up();
    const edge = 0.9;
    c.fillStyle = '#ffffff30'; poly(c, [iso(-0.9, -0.9), iso(N + 0.9, -0.9), iso(N + 0.9, N + 0.9, -edge), iso(-0.9, N + 0.9, -edge)], '#ffffff2e', 0);
    poly(c, [iso(0, N), iso(N, N), iso(N, N, -edge), iso(0, N, -edge)], '#b98d55', 2); poly(c, [iso(N, N), iso(N, 0), iso(N, 0, -edge), iso(N, N, -edge)], '#946b3e', 2);
    poly(c, [iso(0, 0), iso(N, 0), iso(N, N), iso(0, N)], land.rough, 2.4);
    flat(); c.fillStyle = land.tuft; c.beginPath();
    for (let i = 0; i < 420; i++) { const x = chance(i, 1) * N, y = chance(i, 2) * N; c.rect(x, y, 0.28, 0.06); } c.fill();
    for (const k of ['path', 'fairway', 'pond', 'bunker', 'green']) { c.strokeStyle = INK; c.lineWidth = 0.11; c.stroke(g.fill[k]); c.fillStyle = GROUND[k]; c.fill(g.fill[k]); }
    c.save(); c.clip(g.fill.fairway); c.fillStyle = '#a3d266'; c.fill(g.stripe); c.restore(); c.save(); c.clip(g.fill.green); c.fillStyle = '#d2ee8f'; c.fill(g.check); c.restore();
    c.save(); c.clip(g.fill.pond); c.strokeStyle = '#8fd3d6'; c.lineWidth = 0.05; c.beginPath();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (kind(s, x, y) === 'pond' && chance(x, y, 5) > 0.35) { const o = ((extra.time || 0) * 0.12 + chance(x, y)) % 0.6; c.moveTo(x + 0.1 + o, y + 0.35); c.lineTo(x + 0.35 + o, y + 0.35); c.moveTo(x + o, y + 0.72); c.lineTo(x + 0.2 + o, y + 0.72); }
    c.stroke(); c.restore();

    // Land for sale
    for (let p = 0; p < 9; p++) if (!s.plots[p]) { const x = (p % 3) * PLOT, y = Math.floor(p / 3) * PLOT; c.fillStyle = extra.plot === p ? '#0f332f33' : '#0f332f66'; c.fillRect(x, y, PLOT, PLOT); c.setLineDash([0.4, 0.3]); c.strokeStyle = '#fbf3df99'; c.lineWidth = 0.06; c.strokeRect(x + 0.15, y + 0.15, PLOT - 0.3, PLOT - 0.3); c.setLineDash([]); }
    if (extra.grid) { c.strokeStyle = '#0f332f22'; c.lineWidth = 0.025; c.beginPath(); for (let i = 1; i < N; i++) { c.moveTo(i, 0); c.lineTo(i, N); c.moveTo(0, i); c.lineTo(N, i); } c.stroke(); }
    for (const t of extra.tiles || []) { c.fillStyle = t.fill; c.fillRect(t.x, t.y, 1, 1); if (t.line) { c.strokeStyle = t.line; c.lineWidth = 0.07; c.strokeRect(t.x + 0.03, t.y + 0.03, 0.94, 0.94); } }
    for (const l of extra.lines || []) { c.strokeStyle = l.colour; c.lineWidth = l.width || 0.1; c.setLineDash(l.dash || []); c.beginPath(); l.points.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.stroke(); c.setLineDash([]); }
    for (const r of extra.rings || []) { c.strokeStyle = r.colour; c.lineWidth = r.width || 0.07; c.beginPath(); c.arc(r.x, r.y, r.r, 0, 7); c.stroke(); if (r.fill) { c.fillStyle = r.fill; c.fill(); } }
    if (extra.slope) { const { cup, tilt } = extra.slope, m = Math.hypot(...tilt) || 1, [dx, dy] = [tilt[0] / m, tilt[1] / m]; c.strokeStyle = '#14503faa'; c.lineWidth = 0.035; c.beginPath(); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const q = cup[0] + a * 0.55, r = cup[1] + b * 0.55; if (G.kindAt(s, q, r) !== 'green' || (!a && !b)) continue; const l = 0.1 + m * 0.9, e = [q + dx * l, r + dy * l]; c.moveTo(q - dx * l, r - dy * l); c.lineTo(...e); c.lineTo(e[0] - dx * 0.1 - dy * 0.07, e[1] - dy * 0.1 + dx * 0.07); c.moveTo(...e); c.lineTo(e[0] - dx * 0.1 + dy * 0.07, e[1] - dy * 0.1 - dx * 0.07); } c.stroke(); }
    c.strokeStyle = INK; up();
    for (let p = 0; p < 9; p++) if (!s.plots[p] && !extra.quiet) { const [u, v] = iso((p % 3) * PLOT + 6, Math.floor(p / 3) * PLOT + 6); c.lineWidth = 4; c.beginPath(); c.moveTo(u, v); c.lineTo(u, v - 30); c.stroke(); c.lineWidth = 2; c.fillStyle = '#fbf3df'; c.beginPath(); c.roundRect(u - 46, v - 58, 92, 32, 5); c.fill(); c.stroke(); c.fillStyle = INK; c.textAlign = 'center'; c.font = '600 12px Bahnschrift, sans-serif'; c.fillText('Land for sale', u, v - 45); c.fillText(`${G.plotPrice(s).toLocaleString('en-US')} G`, u, v - 31); }

    // Standing things, back to front
    const list = g.things.map((t) => ({ d: t.x + t.y + (t.k === 'club' ? 0.6 : 1), t }));
    s.holes.forEach((h, i) => { list.push({ d: h.cup[0] + h.cup[1] + 1.02, flag: h, n: i + 1 }); list.push({ d: h.tee[0] + h.tee[1] + 0.5, tee: h, n: i + 1 }); });
    for (const p of extra.people || w.on) list.push({ d: p.x + p.y, p });
    for (const b of extra.balls || []) list.push({ d: b[0] + b[1] + 0.05, b });
    if (!extra.people) for (const p of w.on) { const b = p.shot ? p.shot.path[Math.min(p.shot.path.length - 1, Math.floor(p.frame))] : p.ball && p.mode !== 'queue' ? [...p.ball, 0] : null; if (b) list.push({ d: b[0] + b[1] + 0.05, b }); }
    list.sort((a, b) => a.d - b.d);
    for (const q of list) {
      c.strokeStyle = INK;
      if (q.t) {
        const f = extra.focus, near = f && KINDS[q.t.k].tall > 0.6 && q.t.x + q.t.y + 1 > f[0] + f[1] && Math.abs(q.t.x + 0.5 - q.t.y - 0.5 - f[0] + f[1]) < 1.6 && q.t.x + q.t.y + 1 - f[0] - f[1] < 4;
        if (near) c.globalAlpha = 0.35; THING[q.t.k](c, q.t.x, q.t.y, s); c.globalAlpha = 1;
      } else if (q.flag) flag(c, q.flag, q.n, extra);
      else if (q.tee) { for (const o of [0.22, 0.78]) { const [u, v] = iso(q.tee.tee[0] + 0.72, q.tee.tee[1] + o); c.fillStyle = '#c9442b'; c.lineWidth = 1.3; c.beginPath(); c.arc(u, v - 3, 3.4, 0, 7); c.fill(); c.stroke(); } }
      else if (q.b) ball(c, q.b); else person(c, q.p);
    }
    for (const p of extra.people || w.on) if (p.say) bubble(c, p);
    for (const q of w.pops) { if (q.age < 0 || extra.people) continue; const [u, v] = iso(q.x, q.y, 1.6 + q.age); c.globalAlpha = Math.min(1, 3 - q.age * 2.1); c.textAlign = 'center'; c.font = `700 ${q.heart ? 20 : 14}px Bahnschrift, sans-serif`; c.lineWidth = 3.5; c.strokeStyle = '#fffaf0'; c.strokeText(q.text, u, v); c.fillStyle = q.heart ? '#c9442b' : INK; c.fillText(q.text, u, v); c.globalAlpha = 1; }
    if (season(s) === 'Winter' && !extra.still) { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#ffffffcc'; for (let i = 0; i < 90; i++) { const x = (chance(i, 7) * ww + Math.sin(extra.time + i) * 14 + ww) % ww, y = (chance(i, 8) * hh + extra.time * (22 + (i % 5) * 7)) % hh; c.beginPath(); c.arc(x, y, 1.4 + (i % 3) * 0.6, 0, 7); c.fill(); } }
  }
  function flag(c, h, n, extra) {
    const [u, v] = iso(...mid(h.cup)), up = extra.quiet ? 0.8 : 1; c.fillStyle = INK; c.beginPath(); c.ellipse(u, v, 4, 2.2, 0, 0, 7); c.fill();
    if (extra.noFlag === h.id) return;
    c.lineWidth = 2; c.beginPath(); c.moveTo(u, v); c.lineTo(u, v - 40 * up); c.stroke(); const wave = Math.sin((extra.time || 0) * 3 + n) * 2;
    c.lineWidth = 1.4; c.fillStyle = '#c9442b'; c.beginPath(); c.moveTo(u, v - 40 * up); c.quadraticCurveTo(u + 10, v - 43 * up + wave, u + 21, v - 37 * up); c.lineTo(u + 20, v - 24 * up); c.quadraticCurveTo(u + 10, v - 29 * up + wave, u, v - 25 * up); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#fffaf0'; c.textAlign = 'center'; c.font = '700 11px Bahnschrift, sans-serif'; c.fillText(n, u + 10, v - 30 * up);
  }
  function ball(c, [x, y, z]) { const [u, v] = iso(x, y); c.fillStyle = '#0f332f55'; c.beginPath(); c.ellipse(u, v, 3, 1.6, 0, 0, 7); c.fill(); const [p, q] = iso(x, y, z); c.fillStyle = '#fff'; c.lineWidth = 1; c.beginPath(); c.arc(p, q - 2, 2.9, 0, 7); c.fill(); c.stroke(); }
  function person(c, p) {
    const im = figure(p.i), [u, v] = iso(p.x, p.y); shade(c, u, v, 11, 4.5); if (!im.complete || !im.height) return;
    const h = 50, w = (h * im.width) / im.height, step = p.mode === 'walk' ? p.stride * 11 : 0;
    let lean = Math.sin(step) * 0.09, jump = Math.abs(Math.sin(step)) * 2.5;
    if (p.mode === 'aim') lean = -0.22 * Math.max(0, 1 - Math.abs(p.left - 0.25) * 3); if (p.mode === 'fly' && p.frame < 9) lean = 0.3 * (1 - p.frame / 9); if (p.swing) lean = p.swing;
    if (p.mode === 'cheer' && p.say?.good) jump = Math.abs(Math.sin(p.left * 9)) * 9;
    c.save(); c.translate(u, v + 2 - jump); c.rotate(lean); c.drawImage(im, -w / 2, -h, w, h); c.restore();
  }
  function bubble(c, p) {
    const [u, v] = iso(p.x, p.y, 1.85); c.font = '600 12px Bahnschrift, sans-serif'; const w = c.measureText(p.say.text).width + 14; c.fillStyle = p.say.good ? '#fffaf0' : '#f5cfc2'; c.strokeStyle = INK; c.lineWidth = 1.5;
    c.beginPath(); c.roundRect(u - w / 2, v - 19, w, 19, 6); c.fill(); c.stroke(); c.beginPath(); c.moveTo(u - 4, v - 1); c.lineTo(u, v + 5); c.lineTo(u + 4, v - 1); c.fill(); c.fillStyle = INK; c.textAlign = 'center'; c.fillText(p.say.text, u, v - 5);
  }
  Object.assign(G, { iso, scene, icon, season, ART, unIso: (u, v) => [(u / W + v / H) / 2, (v / H - u / W) / 2] });
})();
