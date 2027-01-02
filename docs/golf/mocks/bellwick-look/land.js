// The mock hole: a par 3 over a lake, with hills and mountains behind. Shapes, heights, textures and where things grow.
// One unit is about a metre. x runs right, y up, and the hole runs towards -z.
(() => {
  const M = (globalThis.M = {});
  const clamp = (M.clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n)));
  const lerp = (M.lerp = (a, b, t) => a + (b - a) * t);
  const smooth = (M.smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); });
  const lin = (M.lin = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2));
  let seed = 7; const rnd = (M.rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; });

  // ---- Noise
  const P = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
  for (let i = 0; i < 256; i++) { P[i] = i; const a = rnd() * 6.283; GX[i] = Math.cos(a); GY[i] = Math.sin(a); }
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [P[i], P[j]] = [P[j], P[i]]; } for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  const noise = (M.noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = i & 255, b = j & 255;
    const g = (n, m, p, q) => { const h = P[P[(a + n) & 255] + ((b + m) & 255)]; return GX[h] * p + GY[h] * q; };
    const s = u * u * u * (u * (u * 6 - 15) + 10), t = v * v * v * (v * (v * 6 - 15) + 10);
    return 1.5 * lerp(lerp(g(0, 0, u, v), g(1, 0, u - 1, v), s), lerp(g(0, 1, u, v - 1), g(1, 1, u - 1, v - 1), s), t);
  });
  const fbm = (x, y, n = 4) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * noise(x, y); x = x * 2.03 + 17; y = y * 2.03 - 9; a *= 0.5; } return s; };
  const ridge = (x, y, n = 5) => { let s = 0, a = 0.5, w = 1; for (let i = 0; i < n; i++) { let r = 1 - Math.abs(noise(x, y)); r *= r * w; w = clamp(r * 1.6); s += a * r; x = x * 2.07 + 31; y = y * 2.07 + 11; a *= 0.48; } return s; };

  // ---- Where things are: distances to the edge of each shape, negative inside
  const smin = (a, b, k) => { const h = clamp(0.5 + (0.5 * (b - a)) / k); return lerp(b, a, h) - k * h * (1 - h); };
  const blob = (list, k) => (x, z) => { let d = 1e3; for (const [a, b, r] of list) { const e = Math.hypot(x - a, z - b) - r; d = d > 900 ? e : smin(d, e, k); } return d; };
  const lake = blob([[-12, -58, 17], [-30, -72, 24], [-2, -84, 17], [-62, -84, 26], [-22, -98, 13]], 12), run = blob([[13, -25, 7], [26, -42, 9], [35, -62, 10], [35, -84, 10], [27, -103, 10], [13, -118, 11]], 9);
  const putting = blob([[0, -124, 9.5], [10, -130, 8.5], [5, -126, 9]], 6), sand = blob([[21, -117, 4.2], [25, -121, 3.4]], 3), sand2 = blob([[-14.5, -126, 3.6], [-16, -131.5, 4.2]], 3), sand3 = blob([[3, -145, 3.6], [9.5, -146, 4]], 3), sand4 = blob([[47, -66, 4.5], [49, -72, 3.5]], 3);
  const wob = (x, z) => noise(x * 0.11, z * 0.11) * 1.3;
  const lakeAt = (M.lakeAt = (x, z) => lake(x, z) + wob(x, z) * 1.6), fairAt = (M.fairAt = (x, z) => run(x, z) + wob(x + 40, z)), greenAt = (M.greenAt = (x, z) => putting(x, z) + wob(x, z + 70) * 0.5), sandAt = (M.sandAt = (x, z) => Math.min(sand(x, z), sand2(x, z), sand3(x, z), sand4(x, z)) + noise(x * 0.35, z * 0.35) * 0.55);
  const teeAt = (M.teeAt = (x, z) => { const a = Math.abs(x) - 3.2, b = Math.abs(z) - 4.2; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 1.6; });
  M.PIN = [4, -126];

  /** How high the ground is. The water lies at 0. */
  const high = (M.high = (x, z) => {
    const w = lakeAt(x, z), far = Math.hypot(x * 1.05, z + 90), side = Math.abs(x + 4);
    let h = 1.7 + fbm(x * 0.022, z * 0.022, 3) * 3.2 + smooth(46, 130, side) * 9 + smooth(150, 240, -z) * 6;
    if (far > 120) { // hills with woods on, then mountains
      const hill = smooth(120, 330, far), peak = smooth(330, 820, far), back = 0.55 + 0.45 * smooth(-0.35, 0.75, -(z + 90) / far);
      h += hill * (18 + 40 * (fbm(x * 0.006 + 3, z * 0.006, 4) + 0.35)) * lerp(0.7, 1, back);
      if (peak > 0) h += peak * (ridge(x * 0.00175 + 1.7, z * 0.00175 + 0.4, 5) ** 1.5 * 330 - 20) * (0.45 + 0.55 * back);
    }
    h = lerp(h, 3.1, smooth(5.5, 0, teeAt(x, z)));
    const g = greenAt(x, z); h = lerp(h, 2.5 + (-(z + 126)) * 0.045 + Math.sin(x * 0.19) * 0.28, smooth(7, -1, g));
    const b = sandAt(x, z); if (b < 1.6) h += 0.32 * smooth(1.6, 0.35, b) * smooth(-0.35, 0.3, b) - 0.85 * smooth(0.15, -1.9, b);
    if (w < 9) h = w > 0 ? lerp(w * 0.2, h, smooth(0, 9, w)) : Math.max(w * 0.26, -3.4);
    return h;
  });

  // ---- The ground as one net of points, close together in the middle and far apart at the mountains
  M.ground = () => {
    const W = 440, H = 560, X = 1500, K = 5.1, v = new Float32Array((W + 1) * (H + 1) * 6), at = (u, k) => (X * Math.sinh(k * u)) / Math.sinh(k);
    const xs = [], zs = []; for (let i = 0; i <= W; i++) xs.push(at((i / W) * 2 - 1, K)); for (let j = 0; j <= H; j++) zs.push(-66 + at((j / H) * 2 - 1, K));
    for (let j = 0, n = 0; j <= H; j++) for (let i = 0; i <= W; i++, n += 6) { v[n] = xs[i]; v[n + 1] = high(xs[i], zs[j]); v[n + 2] = zs[j]; }
    const y = (i, j) => v[(clamp(j, 0, H) * (W + 1) + clamp(i, 0, W)) * 6 + 1];
    for (let j = 0, n = 0; j <= H; j++) for (let i = 0; i <= W; i++, n += 6) {
      const a = Math.max(0, i - 1), b = Math.min(W, i + 1), c = Math.max(0, j - 1), d = Math.min(H, j + 1), nx = -(y(b, j) - y(a, j)) / (xs[b] - xs[a]), nz = -(y(i, d) - y(i, c)) / (zs[d] - zs[c]), m = Math.hypot(nx, 1, nz);
      v[n + 3] = nx / m; v[n + 4] = 1 / m; v[n + 5] = nz / m;
    }
    const idx = new Uint32Array(W * H * 6); for (let j = 0, n = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = j * (W + 1) + i, b = a + W + 1; idx[n++] = a; idx[n++] = b; idx[n++] = a + 1; idx[n++] = a + 1; idx[n++] = b; idx[n++] = b + 1; }
    return { v, idx };
  };

  // ---- Two pictures of the ground for the graphics card: the edges of each shape, and the heights
  M.AREA = [-160, -240, 320]; // left, far edge, size
  M.maps = () => {
    const N = 640, T = 512, [X, Z, S] = M.AREA, mask = new Float32Array(N * N * 4), hill = new Float32Array(T * T);
    for (let j = 0, n = 0; j < N; j++) for (let i = 0; i < N; i++, n += 4) { const x = X + ((i + 0.5) / N) * S, z = Z + ((j + 0.5) / N) * S; mask[n] = fairAt(x, z); mask[n + 1] = greenAt(x, z); mask[n + 2] = sandAt(x, z); mask[n + 3] = lakeAt(x, z); }
    for (let j = 0, n = 0; j < T; j++) for (let i = 0; i < T; i++) hill[n++] = high(X + ((i + 0.5) / T) * S, Z + ((j + 0.5) / T) * S);
    return { mask, N, hill, T };
  };
  /** Four kinds of repeating noise in one picture: soft, medium, fine grain and grass-like streaks. */
  M.grain = () => {
    const N = 256, d = new Uint8Array(N * N * 4), lay = (cells, n) => { const g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = rnd(); return (x, y) => { const u = (x / N) * cells, v = (y / N) * (n || cells), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, a = s * s * (3 - 2 * s), b = t * t * (3 - 2 * t), G = (p, q) => g[((q % (n || cells)) % cells) * cells + (p % cells)]; return lerp(lerp(G(i, j), G(i + 1, j), a), lerp(G(i, j + 1), G(i + 1, j + 1), a), b); }; };
    const a = lay(8), b = lay(16), c = lay(32), e = lay(64), f = lay(128), g = lay(128, 24);
    for (let y = 0, n = 0; y < N; y++) for (let x = 0; x < N; x++) { d[n++] = 255 * (a(x, y) * 0.55 + b(x, y) * 0.3 + c(x, y) * 0.15); d[n++] = 255 * (c(x, y) * 0.5 + e(x, y) * 0.5); d[n++] = 255 * (f(x, y) * 0.55 + rnd() * 0.45); d[n++] = 255 * (g(x, y) * 0.75 + f(x, y) * 0.25); }
    return { d, N };
  };

  // ---- Trees. Trunks are tubes; the crown is a few hundred small bunches of leaves set on round clumps
  const tube = (out, pts, rad, sides = 8) => {
    const ring = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = [0, 1, 2].map((k) => b[k] - a[k]), m = Math.hypot(...d), t = d.map((n) => n / m), q = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], s = [t[1] * q[2] - t[2] * q[1], t[2] * q[0] - t[0] * q[2], t[0] * q[1] - t[1] * q[0]], sm = Math.hypot(...s), u = s.map((n) => n / sm), w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]]; return Array.from({ length: sides + 1 }, (_, k) => { const c = Math.cos((k / sides) * 6.2832), e = Math.sin((k / sides) * 6.2832), n = [0, 1, 2].map((x) => u[x] * c + w[x] * e); return [...[0, 1, 2].map((x) => p[x] + n[x] * rad[i]), ...n]; }); });
    for (let i = 0; i < ring.length - 1; i++) for (let k = 0; k < sides; k++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) out.push(...ring[i + a][k + b]);
  }; M.tube = tube;
  const crown = (clumps, count, size, mid) => {
    const out = [], total = clumps.reduce((s, c) => s + c[3] ** 2, 0), low = Math.min(...clumps.map((c) => c[1] - c[3])), top = Math.max(...clumps.map((c) => c[1] + c[3]));
    for (const [cx, cy, cz, r, flat = 1] of clumps) { const n = Math.ceil((count * r * r) / total); for (let i = 0; i < n; i++) {
      const y = 1 - ((i + 0.5) / n) * 2, a = i * 2.39996 + cx * 9, s = Math.sqrt(1 - y * y), d = [Math.cos(a) * s, y, Math.sin(a) * s], k = r * (0.8 + rnd() * 0.24), p = [cx + d[0] * k, cy + d[1] * k * flat, cz + d[2] * k];
      if (clumps.some((c) => c[0] !== cx && Math.hypot(p[0] - c[0], (p[1] - c[1]) / (c[4] || 1), p[2] - c[2]) < c[3] * 0.62)) continue;
      const o = [p[0] - mid[0], (p[1] - mid[1]) * 0.9 + 0.3, p[2] - mid[2]], m = Math.hypot(...o) || 1, nn = d.map((v, q) => v * 0.8 + (o[q] / m) * 0.2), nm = Math.hypot(...nn), ao = 0.42 + 0.58 * smooth(low - 0.2, lerp(low, top, 0.75), p[1]) * (0.5 + 0.5 * smooth(-0.75, 0.55, d[1]));
      const turn = rnd() * 6.283, big = size * (0.75 + rnd() * 0.55); for (const q of [0, 1, 2, 0, 2, 3]) { const t = turn + q * 1.5708; out.push(...p, ...nn.map((v) => v / nm), Math.cos(t) * big, Math.sin(t) * big, [0, 1, 1, 0][q], [0, 0, 1, 1][q], ao, rnd() * 0 + i % 7 / 7); } } }
    return new Float32Array(out);
  };
  M.trees = () => {
    const kinds = {
      oak: { clumps: [[0, 5.6, 0, 1.9], [1.7, 4.5, 0.5, 1.5], [-1.7, 4.6, 0.2, 1.55], [0.2, 4.3, 1.6, 1.4], [-0.3, 4.4, -1.6, 1.45], [0.9, 6.3, -0.5, 1.2], [-0.9, 6.0, 0.7, 1.25]], wood: [[[0, -0.4, 0], [0.05, 1.2, 0], [0, 2.6, 0.05], [0.1, 4.6, 0]], [0.46, 0.27, 0.22, 0.1]], limbs: [[[0, 2.2, 0], [0.8, 3.2, 0.25], [1.5, 4.2, 0.4]], [[0, 2.4, 0], [-0.8, 3.3, 0.1], [-1.5, 4.3, 0.2]], [[0, 2.3, 0], [0.1, 3.2, 0.8], [0.2, 4.1, 1.4]]], size: 0.72, n: 620 },
      elm: { clumps: [[0, 6.6, 0, 1.5], [0.5, 5.2, 0.3, 1.5], [-0.7, 5.4, -0.2, 1.4], [0.1, 4.0, -0.3, 1.35], [0, 7.7, 0, 1.0]], wood: [[[0, -0.4, 0], [0, 1.6, 0], [0.05, 3.4, 0], [0, 5.6, 0]], [0.34, 0.2, 0.15, 0.06]], limbs: [[[0, 2.6, 0], [0.4, 3.6, 0.2], [0.6, 4.6, 0.3]]], size: 0.66, n: 520 },
      pine: { clumps: [[0, 2.5, 0, 1.75, 0.5], [0, 3.6, 0, 1.5, 0.55], [0, 4.7, 0, 1.22, 0.6], [0, 5.8, 0, 0.94, 0.7], [0, 6.8, 0, 0.64, 0.85], [0, 7.6, 0, 0.34, 1.3]], wood: [[[0, -0.4, 0], [0, 2, 0], [0, 6.5, 0]], [0.28, 0.2, 0.05]], limbs: [], size: 0.56, n: 640 },
      bush: { clumps: [[0, 0.55, 0, 0.8, 0.8], [0.8, 0.42, 0.1, 0.6, 0.8], [-0.75, 0.45, 0.15, 0.65, 0.8]], wood: [[[0, -0.2, 0], [0, 0.4, 0]], [0.1, 0.05]], limbs: [], size: 0.4, n: 200 },
    };
    for (const k of Object.values(kinds)) { const mid = [0, k.clumps.reduce((s, c) => s + c[1], 0) / k.clumps.length, 0]; k.near = crown(k.clumps, k.n, k.size, mid); k.far = crown(k.clumps, Math.round(k.n * 0.3), k.size * 1.75, mid); const b = []; tube(b, ...k.wood, 9); for (const l of k.limbs) tube(b, l, [0.15, 0.1, 0.05], 6); k.bark = new Float32Array(b); }
    return kinds;
  };
  M.LEAVES = { oak: ['#43923a', '#4c9e40', '#3c8738', '#57a842'], elm: ['#5fa842', '#6cb548', '#519c3e'], pine: ['#2f7f4a', '#2a7344', '#3a8c50'], pink: ['#ff9dbd', '#ffb3cb', '#f98bb0'], bush: ['#43903a', '#4f9e40'], azalea: ['#e64c8f', '#f277a6', '#f3bcd0', '#d63a74'] };
  /** Where each tree stands: a few placed by hand to frame the views, the rest scattered clear of play. */
  M.plant = () => {
    const out = [], put = (kind, x, z, s, leaf = kind) => out.push({ kind, x, z, y: high(x, z) - 0.06, s, turn: rnd() * 6.28, tint: lin(M.LEAVES[leaf][Math.floor(rnd() * M.LEAVES[leaf].length)]).map((n) => n * (0.9 + rnd() * 0.2)) });
    put('oak', -11.5, -13, 1.25); put('elm', -17, -24, 1.2); put('oak', 14.5, -12, 1.1); put('pine', 19, -19, 1.25); put('elm', -14, 3, 1.1); put('pine', -24, -14, 1.35); put('oak', 23, -5, 1.2); put('oak', 9, 13, 1.1); put('elm', -9, 15, 1.1); put('pine', 17, 20, 1.3); put('oak', -20, 20, 1.2);
    put('oak', -26, -128, 1.15, 'pink'); put('oak', 25, -140, 1.15, 'pink'); put('elm', -21, -143, 1.1); put('oak', -8, -157, 1.2); put('pine', 6, -161, 1.4); put('oak', 18, -156, 1.15); put('pine', 31, -150, 1.3); put('elm', 34, -130, 1.15); put('oak', -34, -140, 1.2); put('oak', -31, -117, 0.9, 'pink');
    for (let i = 0; i < 4200 && out.length < 330; i++) { const x = (rnd() - 0.5) * 290, z = 50 - rnd() * 280; if (lakeAt(x, z) < 4 || fairAt(x, z) < 6 || greenAt(x, z) < 13 || sandAt(x, z) < 3.5 || teeAt(x, z) < 9) continue; if (Math.abs(x - 2) < 13 - z * 0.02 && z > -60) continue; if (fbm(x * 0.03, z * 0.03, 2) < -0.06) continue; if (out.some((t) => Math.hypot(t.x - x, t.z - z) < 4.6)) continue; const r = rnd(); put(r < 0.45 ? 'oak' : r < 0.68 ? 'elm' : 'pine', x, z, 0.85 + rnd() * 0.6); }
    for (const [x, z, n, r] of [[-7.5, -6.5, 5, 2], [8, -8, 5, 2.2], [-20, -121, 8, 3.5], [-4, -152, 9, 5], [15, -151, 8, 4], [29, -125, 6, 3], [-9, 7, 4, 2]]) for (let i = 0; i < n; i++) put('bush', x + (rnd() - 0.5) * r * 2, z + (rnd() - 0.5) * r * 1.3, 0.8 + rnd() * 0.5, 'azalea');
    for (let i = 0; i < 900 && i >= 0; i++) { const x = (rnd() - 0.5) * 200, z = 30 - rnd() * 220; if (lakeAt(x, z) < 2 || fairAt(x, z) < 5 || greenAt(x, z) < 11 || sandAt(x, z) < 3 || teeAt(x, z) < 6 || rnd() > 0.12 || (Math.abs(x - 1) < 15 && z > -60)) continue; put('bush', x, z, 0.8 + rnd() * 0.7); }
    return out;
  };
  /** Woods on the hills: thousands of flat pictures of trees, far enough away that nobody can tell. */
  M.woods = () => { const o = []; for (let i = 0; i < 60000 && o.length < 9000 * 5; i++) { const a = rnd() * 6.283, r = 135 + rnd() ** 1.3 * 420, x = Math.cos(a) * r, z = -90 + Math.sin(a) * r, y = high(x, z); if (y < 1.5 || y > 105 || (r < 190 && Math.abs(x) < 120 && z > -170 && z < 30) || noise(x * 0.012, z * 0.012) < -0.3 + (y / 105) * 0.5) continue; o.push(x, y, z, 5.5 + rnd() * 4.5, rnd()); } return new Float32Array(o); };
  /** Flowers, in drifts. */
  M.flowers = () => { const o = [], C = ['#ffffff', '#ffd84a', '#ff7fae', '#b48cff', '#ff6a55'].map(lin); for (let c = 0; c < 150; c++) { const near = c < 62, bx = near ? (rnd() - 0.5) * 42 : (rnd() - 0.5) * 90, bz = c < 34 ? 7 - rnd() * 30 : near ? -108 - rnd() * 44 : -rnd() * 150, k = C[Math.floor(rnd() * 5)], r = 0.8 + rnd() * 2; for (let i = 0; i < 46; i++) { const a = rnd() * 6.28, q = Math.sqrt(rnd()) * r, x = bx + Math.cos(a) * q * 1.5, z = bz + Math.sin(a) * q; if (lakeAt(x, z) < 1 || fairAt(x, z) < 1.6 || greenAt(x, z) < 3 || sandAt(x, z) < 1.2 || teeAt(x, z) < 0.9) continue; o.push(x, high(x, z), z, 0.75 + rnd() * 0.6, ...(rnd() < 0.85 ? k : C[0])); } } return new Float32Array(o); };
})();
