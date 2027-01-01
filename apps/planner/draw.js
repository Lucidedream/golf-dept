// The scene. Everything is painted small, then enlarged by a whole number so each pixel stays a crisp square.
(() => {
  const G = globalThis.G, { N, PLOT, DEEP, KINDS, TW, TH, TZ, INK, ink, noise, kind, mid } = G;
  const iso = (x, y, z = 0) => [(x - y) * TW, (x + y) * TH - z * TZ], unIso = (u, v) => [(u / TW + v / TH) / 2, (v / TH - u / TW) / 2];
  const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'], season = (s) => SEASONS[Math.floor((s.month % 12) / 3)];
  const LAND = {
    Spring: ['#63bd45', '#57b03d', '#479c36', '#8ad65a'], Summer: ['#52ad3c', '#479f36', '#38892f', '#77c94b'], Autumn: ['#a5a843', '#95993b', '#7d8232', '#c9c55c'], Winter: ['#dfeef0', '#cfe3e8', '#b3cfd8', '#ffffff'],
  };
  const TURF = { Spring: ['#9be04f', '#8ad445', '#6fbe3a'], Summer: ['#8fd848', '#7dca3e', '#63b134'], Autumn: ['#c3d052', '#b3c247', '#96a53b'], Winter: ['#a6d99a', '#95cb8c', '#7bb277'] };

  // ---- Ground: painted once, then only where tiles change.
  const PAD = 40, GW = (N * 2 + DEEP) * TW + PAD * 2, GH = (N * 2 + DEEP) * TH + PAD * 2, OX = N * TW + PAD, OY = PAD + DEEP * TH;
  const base = document.createElement('canvas'); base.width = GW; base.height = GH; const bc = base.getContext('2d');
  let drawn = null, drawnKey = '';
  const HOLE = new Set(['fairway', 'green', 'tee']);
  const land = (x, y) => x >= 0 && x < N && y >= -DEEP && y < N;
  /** What is underfoot, counting the clubhouse strip: its floor, the forecourt and the drive to the road. */
  function under(s, x, y) { if (y >= 0) return kind(s, x, y); if (G.inHall(s, x, y)) return 'hall'; const w = G.hallSize(s)[0]; return land(x, y) && ((x >= w && x < w + 3 && y >= -5 && y <= -2) || (x >= w && (y === -4 || y === -3))) ? 'path' : 'rough'; }
  function patch(x, y, n) { const a = Math.floor(x / n), b = Math.floor(y / n), f = x / n - a, g = y / n - b, l = (p, q, t) => p + (q - p) * t; return l(l(noise(a, b, 3), noise(a + 1, b, 3), f), l(noise(a, b + 1, 3), noise(a + 1, b + 1, 3), f), g); }
  function pixel(s, px, py, soil, turf, set) {
    const [fx, fy] = unIso(px + 0.5, py + 0.5), x = Math.floor(fx), y = Math.floor(fy);
    if (!land(x, y)) return null;
    const k = under(s, x, y), u = (fx - x) * 24, v = (fy - y) * 24, r = noise(px, py), same = (a, b) => { const q = under(s, x + a, y + b); return land(x + a, y + b) && (q === k || (HOLE.has(k) && HOLE.has(q))); };
    if (k === 'hall') return G.floorInk(set.get(`${x},${y}`), x, y, u, v, r, Math.min(u, v, 24 - u, 24 - v));
    // Distance in pixels to the nearest side where this ground ends: back sides are above, front sides below.
    const back = Math.min(same(-1, 0) ? 99 : u, same(0, -1) ? 99 : v), front = Math.min(same(1, 0) ? 99 : 24 - u, same(0, 1) ? 99 : 24 - v);
    if (k === 'pond') {
      if (back < 1.5) return soil[2]; if (front < 1.5) return '#f0d79a'; if (back < 3) return '#5a3820'; if (back < 7) return (px & 3) === 0 ? '#6b4326' : back < 4 ? '#c98a4e' : '#a06a3a'; if (front < 3) return '#8f5c32';
      if (back < 10) return '#1b6fb0'; const w = patch(px, py * 2, 9); return w > 0.66 ? '#54bdf2' : w < 0.3 ? '#2383cc' : '#349fe2';
    }
    if (k === 'bunker') { if (back < 1.5) return '#8a6230'; if (front < 1.5) return '#fff1c2'; if (back < 5) return r > 0.5 ? '#cfa763' : '#c39a57'; return r > 0.93 ? '#c9a566' : r < 0.1 ? '#fff3cf' : patch(px, py, 14) > 0.55 ? '#efd79b' : '#e8cd8c'; }
    if (k === 'path') {
      if (back < 1.5 || front < 1.5) return '#a8744a'; const row = Math.floor(fy * 5), c = fx * 2.5 + (row & 1) * 0.5, col = Math.floor(c);
      if (fy * 5 - row < 0.2 || c - col < 0.09) return '#b98358'; const t = noise(col, row, 5); return r > 0.94 ? '#c8946a' : t > 0.66 ? '#edc49b' : t > 0.33 ? '#e3b58b' : '#d9a77c';
    }
    if (k === 'tee') return u < 2 || v < 2 || u > 22 || v > 22 ? '#ffffff' : (px + py) % 4 === 0 ? '#8fe3d4' : '#79d6c6';
    if (k === 'green') { const edge = [[-1, 0, u], [0, -1, v], [1, 0, 24 - u], [0, 1, 24 - v]].some(([a, b, d]) => d < 2 && kind(s, x + a, y + b) !== 'green'); if (edge) return '#7cc23f'; return (Math.floor(fx * 2) + Math.floor(fy * 2)) & 1 ? (r > 0.92 ? '#cdf282' : '#c2ec74') : r > 0.92 ? '#bbe66c' : '#b2e062'; }
    if (k === 'fairway') { if (back < 1.5 || front < 1.5) return turf[2]; const a = Math.floor(fx) & 1 ? turf[0] : turf[1]; return r > 0.95 ? turf[2] : r < 0.06 ? '#b5f06a' : a; }
    // Rough, and the grass under everything that stands on it
    const tuft = noise(px >> 1, py >> 2, 9); if (tuft > 0.93 && (py & 3) !== 3) return (px & 1) === ((py & 3) > 1 ? 1 : 0) ? soil[2] : soil[3];
    const m = patch(px, py, 22); return m > 0.56 + (r - 0.5) * 0.12 ? soil[0] : soil[1];
  }
  /** Which hall tiles have a floor of their own. */
  function carpet(s) {
    const set = new Map(), [w] = G.hallSize(s); for (const [x, y] of [[3, -1], [4, -1], [w - 1, -4], [w - 1, -3]]) set.set(`${x},${y}`, 'mat');
    for (const i of s.hall.items) { const f = KINDS[i.k].floor, [a, b] = G.sizeOf(i); if (f) for (let y = i.y; y < i.y + b; y++) for (let x = i.x; x < i.x + a; x++) set.set(`${x},${y}`, f); } return set;
  }
  function region(s, x0, y0, w, h) {
    const soil = LAND[season(s)], set = carpet(s), turf = TURF[season(s)], im = bc.createImageData(w, h), d = new Uint32Array(im.data.buffer);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const px = x0 + i - OX, py = y0 + j - OY; let c = pixel(s, px, py, soil, turf, set);
      if (!c) continue;
      const [fx, fy] = unIso(px + 0.5, py + 0.5), x = Math.floor(fx), y = Math.floor(fy);
      if (y >= 0 && !G.owned(s, x, y)) { const q = ink(c), f = (px + py) & 1 ? 0.62 : 0.72; d[j * w + i] = (0xff000000 | (((q >> 16) & 255) * (f + 0.06) << 16) | (((q >> 8) & 255) * f << 8) | (q & 255) * f) >>> 0; continue; }
      d[j * w + i] = ink(c);
    }
    bc.putImageData(im, x0, y0);
  }
  function ground(s) {
    const key = `${season(s)}|${s.plots.join('')}|${s.hall.level}`; let rim = false;
    if (!drawn || key !== drawnKey) { region(s, 0, 0, GW, GH); cliff(); } else if (drawn.rev !== s.rev || drawn.from !== s.grid) { for (let i = 0; i < s.grid.length; i++) if (s.grid[i] !== drawn.grid[i]) { const x = i % N, y = Math.floor(i / N), [u, v] = iso(x, y); region(s, u + OX - TW * 2, v + OY - TH, TW * 4, TH * 4); rim = rim || x > N - 3 || y > N - 3; }
      const now = carpet(s); for (const key of new Set([...now.keys(), ...drawn.set.keys()])) if (now.get(key) !== drawn.set.get(key)) { const [u, v] = iso(...key.split(',').map(Number)); region(s, u + OX - TW, v + OY, TW * 2, TH * 2); } if (rim) cliff(); }
    if (!drawn || drawn.rev !== s.rev || drawn.from !== s.grid || key !== drawnKey) { drawn = { rev: s.rev, from: s.grid, grid: [...s.grid], set: carpet(s) }; drawnKey = key; things = list(s); }
  }
  /** The two front edges of the island. */
  function cliff() {
    const im = bc.createImageData(GW, GH), old = bc.getImageData(0, 0, GW, GH), d = new Uint32Array(im.data.buffer); d.set(new Uint32Array(old.data.buffer));
    for (let i = 0; i < (N * 2 + DEEP) * TW; i++) { const px = i - N * TW, edge = Math.floor(N * 2 * TH - Math.abs(px + 0.5) / 2), x = i + PAD; for (let h = 0; h < 22; h++) { const y = edge + h + OY; if (y >= GH) break; const n = noise(px >> 2, h >> 2, 8); d[y * GW + x] = ink(h === 0 ? INK : h > 19 ? INK : h < 4 ? (noise(px >> 1, 1) > h / 5 ? '#479f36' : '#6b4326') : px < 0 ? (n > 0.7 ? '#c08a52' : n < 0.2 ? '#8f5c32' : '#a8753f') : n > 0.7 ? '#9a683a' : n < 0.2 ? '#6b4326' : '#835630'); } }
    bc.putImageData(im, 0, 0);
  }
  let things = [];
  const SHOPS = (k) => KINDS[k].group === 'Nature' || KINDS[k].group === 'Shops';
  const list = (s) => { const out = [], [w, d] = G.hallSize(s); s.grid.forEach((k, i) => { if (SHOPS(k)) { const x = i % N, y = Math.floor(i / N); out.push({ d: x + y + 1, k, x, y, n: Math.floor(noise(x, y, 2) * 4) }); } });
    // The clubhouse, and the trees on the land it has yet to grow into
    for (let x = 0; x < w; x++) { out.push({ d: x + 0.5 - d, art: G.wall('backY'), x: x + 0.5, y: -d }); if (x < 3 || x > 4) out.push({ d: x + 0.5, art: G.wall('frontY'), x: x + 0.5, y: 0 }); }
    for (let y = -d; y < 0; y++) { out.push({ d: y + 0.5, art: G.wall('backX'), x: 0, y: y + 0.5 }); if (y !== -4 && y !== -3) out.push({ d: w + y + 0.5, art: G.wall('frontX'), x: w, y: y + 0.5 }); }
    out.push({ d: 4.01, art: G.gate(), x: 4, y: 0 }, { d: w - 2.15, art: G.porchArt(), x: w + 0.85, y: -3, soft: true });
    for (const i of s.hall.items) { const [x, y] = G.middle(i); out.push({ d: x + y, item: i, x, y }); }
    for (let y = -DEEP; y < 0; y++) for (let x = 0; x < N; x++) { if (G.inHall(s, x, y) || under(s, x, y) === 'path' || (x < w + 1 && y > -d - 1) || (x < w + 4 && y < -5 && y > -9)) continue; const r = noise(x, y, 12), verge = y === -5 || y === -2; if (x < w + 4 && verge) { out.push({ d: x + y + 1, k: 'flowers', x, y, n: 1 }); continue; } if (verge ? x % 3 === 0 : r > 0.84) out.push({ d: x + y + 1, k: verge ? 'maple' : r > 0.95 ? 'heather' : 'pine', x, y, n: Math.floor(r * 97) % 4 }); }
    return out; };

  // ---- Little helpers that draw straight onto the small canvas
  const lo = document.createElement('canvas'), c = lo.getContext('2d'); let sx = 0, sy = 0;
  const at = (x, y, z = 0) => { const [u, v] = iso(x, y, z); return [Math.round(u) + sx, Math.round(v) + sy]; };
  const put = (sp, x, y) => c.drawImage(sp.im, x - sp.ox, y - sp.oy);
  function dots(points, colour, on = 1, off = 0, thick = 1, edge) { let n = 0; for (let i = 1; i < points.length; i++) { const [a, b] = points[i - 1], [u, v] = points[i], len = Math.max(Math.abs(u - a), Math.abs(v - b), 1); for (let t = 0; t < len; t++, n++) { if (n % (on + off) >= on) continue; const x = Math.round(a + ((u - a) * t) / len), y = Math.round(b + ((v - b) * t) / len); if (edge) { c.fillStyle = edge; c.fillRect(x - 1, y - 1, thick + 2, thick + 2); } c.fillStyle = colour; c.fillRect(x, y, thick, thick); } } }
  function diamond(x, y, colour, line) { const [u, v] = at(x, y); if (u < -TW || v < -TH * 2 || u > lo.width + TW || v > lo.height) return; if (colour) { c.fillStyle = colour; for (let j = 0; j < 24; j++) { const w = j < 12 ? (j + 1) * 2 : (24 - j) * 2; c.fillRect(u - w, v + j, w * 2, 1); } } if (line) { c.fillStyle = line; for (let j = 0; j < 12; j++) for (const q of [-1, 1]) { const o = (j + 1) * 2; c.fillRect(u + (q < 0 ? -o : o - 2), v + j, 2, 1); c.fillRect(u + (q < 0 ? -o : o - 2), v + 23 - j, 2, 1); } } }
  function hoop(x, y, r, colour, fill, thick = 1) { const [u, v] = at(x, y), rx = Math.max(2, r * TW * 1.41), ry = rx / 2; if (fill) { c.fillStyle = fill; for (let j = -Math.floor(ry); j <= ry; j++) { const w = Math.round(rx * Math.sqrt(1 - (j / ry) ** 2)); c.fillRect(u - w, v + j, w * 2, 1); } } c.fillStyle = colour; const n = Math.ceil(rx * 7); for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; c.fillRect(Math.round(u + Math.cos(a) * rx), Math.round(v + Math.sin(a) * ry), thick, thick); } }

  const art = (i) => G.GUESTS[i].art;
  const swing = (p) => !p.pose && !!p.ball && (p.mode === 'aim' || p.mode === 'fly');
  function pose(p, s) {
    if (p.pose) return p.pose; if (p.inside || p.y < 0) { if (p.mode === 'practice' && p.item?.k === 'mat') return ['puttthru', 'puttthru', 'puttback', 'putt'][Math.min(3, Math.floor((p.left % 1.6) * 2.5))]; if (p.mode === 'practice') return ['thru', 'hit', 'back', 'aim'][Math.min(3, Math.floor((p.left % 1.6) * 2.5))]; return p.mode === 'walk' ? (Math.floor(p.stride * 7) % 2 ? 'stroll1' : 'stroll2') : 'idle'; }
    if (swing(p) && G.kindAt(s, ...p.ball) === 'green') return p.mode === 'fly' ? (p.frame < 16 ? 'puttthru' : 'putt') : p.left > 0.4 || p.left < 0.06 ? 'putt' : 'puttback';
    if (p.mode === 'walk') return Math.floor(p.stride * 7) % 2 ? 'walk1' : 'walk2'; if (p.mode === 'aim') return p.left > 0.45 ? 'aim' : p.left > 0.08 ? 'back' : 'hit';
    if (p.mode === 'fly') return p.frame < 4 ? 'hit' : p.frame < 26 ? 'thru' : 'stand'; if (p.mode === 'cheer' && p.say?.good) return Math.floor(p.left * 7) % 2 ? 'cheer1' : 'cheer2'; return 'stand';
  }
  function facing(p) { if (p.pose || swing(p)) return !!p.lefty; const w = p.way && p.way[0]; if (p.mode === 'walk' && w) { const d = w[0] - p.x - (w[1] - p.y); if (Math.abs(d) > 0.05) p.left2 = d < 0; } return p.mode === 'walk' ? p.left2 : p.mode === 'sit' ? p.seat?.left : false; }

  /** cam = { x, y, z } with z the size of one pixel on screen; extra = what the app wants drawn on top. */
  function scene(out, size, cam, w, extra) {
    const s = w.s, [ww, hh, dpr] = size, big = Math.max(1, Math.round(cam.z * dpr)), time = extra.time || 0, now = season(s); ground(s);
    const lw = Math.ceil((ww * dpr) / big), lh = Math.ceil((hh * dpr) / big); if (lo.width !== lw || lo.height !== lh) { lo.width = lw; lo.height = lh; }
    sx = Math.round((ww * dpr) / 2 / big - cam.x); sy = Math.round((hh * dpr) / 2 / big - cam.y);
    // Sea
    c.fillStyle = '#2b8fd0'; c.fillRect(0, 0, lw, lh); const beat = Math.floor(time * 2);
    for (let y = -((((-sy) % 20) + 20) % 20); y < lh; y += 10) for (let x = -40; x < lw + 40; x += 34) { const a = Math.floor((x - sx) / 34), b = Math.floor((y - sy) / 10), r = noise(a, b, 4); if (r < 0.45) continue; const q = a * 34 + sx + Math.floor(r * 30), k = (beat + Math.floor(r * 8)) % 4; c.fillStyle = r > 0.8 ? '#7fd0f5' : '#4aa9e2'; c.fillRect(q + k, y, 9 - k, 1); c.fillRect(q + 3 + k, y + 1, 5 - k, 1); }
    c.drawImage(base, sx - OX, sy - OY);
    const wash = Math.floor(time * 1.5) % 2, foam = (a, b) => dots([a, b], '#d8f4ff', 7, 4); { const q = 21 + wash, L = at(0, N), B = at(N, N), R = at(N, -DEEP); foam([L[0], L[1] + q], [B[0], B[1] + q]); foam([B[0], B[1] + q], [R[0], R[1] + q]); }
    // Worn turf: bare patches between tee and flag, more of them the longer it is left
    for (const h of s.holes) for (let i = 0; i < ((h.wear || 0) - 12) / 1.6; i++) { const t = noise(i, h.id, 21), o = (noise(i, h.id, 22) - 0.5) * 2.6, a = mid(h.tee), b = mid(h.cup), l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = a[0] + (b[0] - a[0]) * t - ((b[1] - a[1]) / l) * o, y = a[1] + (b[1] - a[1]) * t + ((b[0] - a[0]) / l) * o, k = G.kindAt(s, x, y); if (k !== 'fairway' && k !== 'green') continue; const [u, v] = at(x, y); c.fillStyle = '#a8914a'; c.fillRect(u - 3, v - 1, 7, 2); c.fillRect(u - 1, v - 2, 4, 4); c.fillStyle = '#8a6f38'; c.fillRect(u - 1, v, 3, 1); }
    // Glints on the ponds
    c.fillStyle = '#c9f1ff'; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (s.grid[y * N + x] === 'pond') { const [u, v] = at(x, y); if (u < -30 || v < -30 || u > lw + 30 || v > lh) continue; const f = (beat + Math.floor(noise(x, y, 6) * 6)) % 6; if (f < 3) { c.fillRect(u - 9 + f, v + 11, 5, 1); c.fillRect(u + 3 + f, v + 16, 4, 1); } }
    for (let p = 0; p < 9; p++) if (!s.plots[p]) { const x = (p % 3) * PLOT, y = Math.floor(p / 3) * PLOT, e = 0.2, q = PLOT - 0.2; dots([at(x + e, y + e), at(x + q, y + e), at(x + q, y + q), at(x + e, y + q), at(x + e, y + e)], extra.plot === p ? '#ffe36a' : '#f4e9c4', 6, 4, extra.plot === p ? 2 : 1); }
    if (extra.next) { const [a, b] = extra.next; dots([at(0, 0), at(0, -b), at(a, -b), at(a, 0), at(0, 0)], '#ffe36a', 6, 4, 2); }
    if (extra.grid) for (let y = extra.indoors ? -DEEP : 0; y < (extra.indoors ? 0 : N); y++) for (let x = 0; x < N; x++) if (extra.indoors ? G.inHall(s, x, y) : G.owned(s, x, y)) { const [u, v] = at(x, y); if (u < -24 || v < -24 || u > lw + 24 || v > lh) continue; c.fillStyle = '#1c2b2b38'; for (let j = 0; j < 12; j += 2) { c.fillRect(u - j * 2 - 2, v + j, 2, 1); c.fillRect(u + j * 2, v + j, 2, 1); } }
    for (const t of extra.tiles || []) diamond(t.x, t.y, t.fill, t.line);
    for (const l of extra.lines || []) dots(l.points.map((p) => at(...p)), l.colour, l.on || 1, l.off || 0, l.thick || 1, l.edge);
    if (extra.slope) { const { cup, tilt } = extra.slope, m = Math.hypot(...tilt) || 1, len = 3 + Math.round(m * 55), step = Math.floor(time * 6); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const x = cup[0] + a * 0.52, y = cup[1] + b * 0.52; if (G.kindAt(s, x, y) !== 'green' || (!a && !b)) continue; const [du, dv] = iso(tilt[0] / m, tilt[1] / m), h = Math.hypot(du, dv), [u, v] = at(x, y), q = step % 4, p = [Math.round(u + (du / h) * (q - 2)), Math.round(v + (dv / h) * (q - 2))], e = [Math.round(p[0] + (du / h) * len), Math.round(p[1] + (dv / h) * len)]; dots([p, e], '#3d8f3a'); c.fillStyle = '#1f6b33'; c.fillRect(e[0] - 1, e[1] - 1, 2, 2); } }
    for (const r of extra.rings || []) hoop(r.x, r.y, r.r, r.colour, r.fill, r.thick);

    // Standing things, back to front
    const all = things.slice(), play = !!extra.people, team = extra.people || w.on;
    s.holes.forEach((h, i) => { all.push({ d: h.cup[0] + h.cup[1] + 1.02, flag: h }); all.push({ d: h.tee[0] + h.tee[1] + 0.95, sign: h, n: i + 1 }); });
    for (const p of team) { const i = p.mode === 'sit' && p.seat?.item, m = i && G.middle(i); all.push({ d: m ? m[0] + m[1] + (p.seat.front ? 0.01 : -0.01) : p.x + p.y, p }); }
    if (extra.ghost) { const g = extra.ghost, [x, y] = G.middle(g); all.push({ d: x + y + 0.02, item: g, x, y, ghost: true }); }
    const balls = [...(extra.balls || [])]; if (!play) for (const p of w.on) { const b = p.shot ? p.shot.path[Math.min(p.shot.path.length - 1, Math.floor(p.frame))] : p.ball && p.mode !== 'queue' && p.then !== 'queue' ? [...p.ball, 0] : null; if (b) balls.push(b); }
    for (const b of balls) all.push({ d: b[0] + b[1] + 0.05, b });
    for (let p = 0; p < 9; p++) if (!s.plots[p] && !extra.quiet) all.push({ d: (p % 3) * PLOT + Math.floor(p / 3) * PLOT + 12, sale: p });
    const more = !extra.quiet && G.nextSize(s), post = G.signpost(s); if (more) all.push({ d: post[0] + post[1], board: post });
    all.sort((a, b) => a.d - b.d);
    for (const q of all) {
      if (q.art || q.item) { const [u, v] = at(q.x, q.y); if (u < -130 || u > lw + 130 || v < -60 || v > lh + 130) continue; if (q.item && !q.ghost && q.item === extra.hide) continue; c.globalAlpha = q.ghost ? 0.7 : q.soft && extra.indoors ? 0.3 : 1; put(q.art || G.piece(q.item.k, q.item.flip, q.item.k === 'fountain' ? Math.floor(time * 6) % 3 : q.item.k === 'aquarium' ? Math.floor(time * 2) % 3 : q.item.k === 'trophy' ? Object.values(s.won).filter(Boolean).length : 0), u, v); c.globalAlpha = 1; continue; }
      if (q.k) {
        const [u, v] = at(q.x + 0.5, q.y + 0.5); if (u < -120 || u > lw + 120 || v < -40 || v > lh + 120) continue;
        const f = extra.focus, near = f && KINDS[q.k].tall > 0.6 && q.x + q.y + 1 > f[0] + f[1] && q.x + q.y + 1 - f[0] - f[1] < 4.5 && Math.abs(q.x - q.y - f[0] + f[1]) < 1.5; if (near) c.globalAlpha = 0.35; put(G.thing(q.k, now, q.n), u, v); c.globalAlpha = 1;
      } else if (q.flag) { const [u, v] = at(...mid(q.flag.cup)); c.fillStyle = INK; c.fillRect(u - 3, v - 1, 6, 3); if (extra.noFlag !== q.flag.id) put(G.flag(Math.floor(time * 5 + q.d) % 4), u, v); }
      else if (q.sign) { const [x, y] = q.sign.tee, [u, v] = at(x + 1.12, y - 0.12); put(G.sign(q.n), u, v + 1); for (const o of [0.22, 0.78]) { const [a, b] = at(x + 0.75, y + o); c.fillStyle = INK; c.fillRect(a - 2, b - 3, 5, 4); c.fillStyle = '#e2452e'; c.fillRect(a - 1, b - 3, 3, 3); } }
      else if (q.sale !== undefined) { const [u, v] = at((q.sale % 3) * PLOT + 6, Math.floor(q.sale / 3) * PLOT + 6); put(G.forSale(), u, v); }
      else if (q.board) { const [u, v] = at(...q.board); put(G.forSale(), u, v); }
      else if (q.b) { const [u, v] = at(q.b[0], q.b[1]), b = at(...q.b); c.fillStyle = '#1c2b2b80'; c.fillRect(u - 2, v, 4, 2); put(G.ball(), b[0], b[1]); }
      else if (q.p.mode === 'sit') { const p = q.p, [u, v] = at(p.x, p.y, 0.28), g = G.golfer(art(p.i), 'idle', facing(p)), h = g.oy - 4; c.drawImage(g.im, 0, 0, g.w, h, u - g.ox, v - h + 2, g.w, h); }
      else { const p = q.p, [u, v] = at(p.x, p.y); c.fillStyle = '#1c2b2b50'; c.fillRect(u - 8, v - 2, 16, 4); c.fillRect(u - 6, v - 3, 12, 6); put(G.golfer(art(p.i), pose(p, s), facing(p)), u, v + 1); }
    }
    // Petals, leaves and snow
    if (now !== 'Summer') { const n = now === 'Winter' ? 110 : 26, tones = { Spring: ['#ffd3e3', '#ffa9c8'], Autumn: ['#f0692c', '#ffc453'], Winter: ['#ffffff', '#e6f5fb'] }[now]; for (let i = 0; i < n; i++) { const fall = 9 + (i % 5) * 4, x = Math.floor((((noise(i, 1, 7) * lw + Math.sin(time * 0.8 + i) * 12 + time * (now === 'Winter' ? 3 : 9)) % lw) + lw) % lw), y = Math.floor((noise(i, 2, 7) * lh + time * fall) % lh); c.fillStyle = tones[i % 2]; c.fillRect(x, y, i % 3 ? 2 : 1, i % 2 ? 2 : 1); } }

    out.setTransform(1, 0, 0, 1, 0, 0); out.imageSmoothingEnabled = false; out.drawImage(lo, 0, 0, lw * big, lh * big);
    // Words go on afterwards at full size, or they would be unreadable.
    const on = (x, y, z) => at(x, y, z).map((q) => q * big), u1 = Math.max(1, Math.min(big, Math.round(2 * dpr))), font = (n) => `${n * u1}px "Jersey 15", sans-serif`; out.textAlign = 'center'; out.textBaseline = 'alphabetic';
    if (!extra.quiet && big >= 2) for (let p = 0; p < 9; p++) if (!s.plots[p]) { const [x, y] = on((p % 3) * PLOT + 6, Math.floor(p / 3) * PLOT + 6); out.fillStyle = INK; out.font = `${10 * big}px "Jersey 15", sans-serif`; out.fillText('For sale', x, y - 31 * big); out.fillStyle = '#a92d22'; out.fillText(`${G.plotPrice(s).toLocaleString('en-US')} G`, x, y - 21 * big); }
    if (more && big >= 2) { const [x, y] = on(...post), short = more.why.startsWith('Needs') ? more.why : `${more.cost.toLocaleString('en-US')} G`; out.fillStyle = INK; out.font = `${10 * big}px "Jersey 15", sans-serif`; out.fillText('Extend', x, y - 31 * big); out.fillStyle = '#a92d22'; out.fillText(short, x, y - 21 * big); }
    for (const p of team) if (p.say) { const [x, y] = on(p.x, p.y), top = y - (29 + 3) * big, h = 14 * u1; out.font = font(11); const tw = Math.ceil(out.measureText(p.say.text).width / u1 / 2) * u1 + 6 * u1, box = (dx, dy, col) => { out.fillStyle = col; out.fillRect(x - tw - dx, top - h - dy + u1, (tw + dx) * 2, h + dy * 2 - u1 * 2); out.fillRect(x - tw - dx + u1, top - h - dy, (tw + dx) * 2 - u1 * 2, h + dy * 2); }; box(u1, u1, INK); box(0, 0, '#ffffff'); out.fillStyle = INK; out.fillRect(x - 3 * u1, top, 6 * u1, 2 * u1); out.fillRect(x - 2 * u1, top + 2 * u1, 4 * u1, u1); out.fillRect(x - u1, top + 3 * u1, 2 * u1, u1); out.fillStyle = '#ffffff'; out.fillRect(x - 2 * u1, top - u1, 4 * u1, 2 * u1 + u1); out.fillRect(x - u1, top + 2 * u1, 2 * u1, u1); out.fillStyle = p.say.good ? '#2f49c9' : '#c02f2f'; out.fillText(p.say.text, x, top - 4 * u1); }
    for (const q of w.pops) { if (q.age < 0 || play) continue; const [x, y] = on(q.x, q.y), rise = Math.round(q.age * 14) * big; out.globalAlpha = q.age > 1.1 ? 0.5 : 1; if (q.heart) { const im = G.badge('heart').im; out.drawImage(im, x - 7 * big, y - 42 * big - rise, 10 * big, 10 * big); } else { out.font = font(12); out.lineJoin = 'miter'; out.lineWidth = 3 * u1; out.strokeStyle = INK; out.strokeText(q.text, x, y - 34 * big - rise); out.fillStyle = '#ffe36a'; out.fillText(q.text, x, y - 34 * big - rise); } out.globalAlpha = 1; }
  }
  /** Pictures for the menus. The canvas is small and CSS enlarges it. */
  function icon(canvas, k, s) {
    if (KINDS[k].hall) {
      const t = G.piece(k), px = t.im.getContext('2d').getImageData(0, 0, t.w, t.h).data; let x0 = t.w, y0 = t.h, x1 = 0, y1 = 0; for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) if (px[(y * t.w + x) * 4 + 3] > 200) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
      const n = x1 - x0 <= 52 && y1 - y0 <= 40 ? 1 : 2; canvas.width = 52 * n; canvas.height = 40 * n; canvas.getContext('2d').drawImage(t.im, x0, y0, x1 - x0, y1 - y0, Math.round((52 * n - x1 + x0) / 2), Math.round((40 * n - y1 + y0) / 2), x1 - x0, y1 - y0); return;
    }
    const q = canvas.getContext('2d'); canvas.width = 52; canvas.height = 40; const h = THUMB[k] || 0; q.drawImage(swatch(k, s), 2, 14 + (h ? 2 : -4)); if (SHOPS(k)) { const t = G.thing(k, season(s), 1); q.drawImage(t.im, 26 - t.ox, 27 - t.oy + h); }
  }
  const THUMB = { pine: 9, maple: 7, bell: 7, vending: 2, restroom: 5, cafe: 4, proshop: 6, restaurant: 6, lodge: 12, bench: 0, flowers: 0, heather: 0, rock: 0 };
  const swatches = new Map();
  function swatch(k, s) {
    const key = `${k}|${season(s)}`; if (swatches.has(key)) return swatches.get(key); const g = { ...s, grid: Array(N * N).fill('rough'), plots: Array(9).fill(1) }; if (!SHOPS(k)) g.grid[5 * N + 5] = k; const im = document.createElement('canvas'); im.width = 48; im.height = 24; const q = im.getContext('2d'), d = q.createImageData(48, 24), o = new Uint32Array(d.data.buffer);
    for (let j = 0; j < 24; j++) for (let i = 0; i < 48; i++) { const px = i - 24, py = j + 120, [x, y] = unIso(px + 0.5, py + 0.5); if (Math.floor(x) === 5 && Math.floor(y) === 5) o[j * 48 + i] = ink(pixel(g, px, py, LAND[season(s)], TURF[season(s)])); } q.putImageData(d, 0, 0); swatches.set(key, im); return im;
  }
  function face(canvas, i) { canvas.width = 24; canvas.height = 24; const sp = G.golfer(art(i), 'stand', true), b = G.BODIES[art(i)], w = b.art.trim().split('\n'); canvas.getContext('2d').drawImage(sp.im, 12 - sp.ox + b.legs - Math.round(w[0].length / 2), 3 - (sp.oy - 5 - w.length)); }
  function badge(canvas, k) { canvas.width = canvas.height = 10; canvas.getContext('2d').drawImage(G.badge(k).im, 0, 0); }
  Object.assign(G, { iso, unIso, scene, icon, face, drawBadge: badge, season });
})();
