// Smooth golfers for the holes in 3D: a round body that twists and leans, softly bent arms, rubber-hose legs, and one swing made of overlapping moves.
// The body is bent by the graphics card (see `figure` in look.js). Here we work out how far, and where hands, feet and club are.
// f is towards the ball, y is up and l is towards the hole. Only looks: shots come from ball.js.
(() => {
  const G = globalThis.G, TAU = Math.PI * 2, RAD = Math.PI / 180, clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, n) => { const t = clamp((n - a) / (b - a)); return t * t * (3 - 2 * t); };
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const m = Math.hypot(...a) || 1; return [a[0] / m, a[1] / m, a[2] / m]; }, mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

  // ---- The painted skin. Solid colours are small squares along the bottom
  const INK = { red: '#e0452b', dark: '#123f2b', cream: '#fff7e8', shade: '#efdcb8', black: '#10241b', steel: '#c9d2d8', grip: '#26302c', sole: '#fff3dc', gold: '#f5b63a', wood: '#1a2320' }, NAMES = Object.keys(INK), N = 1024;
  const sw = (name) => [(NAMES.indexOf(name) + 0.5) / 16, 0.97];
  const skin = () => {
    const c = document.createElement('canvas'); c.width = c.height = N; const q = c.getContext('2d'); q.fillStyle = INK.red; q.fillRect(0, 0, N, N);
    // body: 0 to 0.55 of the picture. Across is round the body with the front in the middle; the feet are at the bottom
    const H = N * 0.55, X = (a) => N * (0.5 + a / 360), Y = (y) => H * (1 - (y - 0.34) / 1.3);
    const g = q.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#e9512f'); g.addColorStop(0.6, '#df432a'); g.addColorStop(1, '#c93420'); q.fillStyle = g; q.fillRect(0, 0, N, H);
    q.fillStyle = INK.dark; q.beginPath(); q.moveTo(0, H); q.lineTo(0, Y(0.66)); q.bezierCurveTo(N * 0.2, Y(0.72), X(-75), Y(0.64), X(-45), Y(0.52)); q.quadraticCurveTo(X(0), Y(0.44), X(45), Y(0.52)); q.bezierCurveTo(X(75), Y(0.64), N * 0.8, Y(0.72), N, Y(0.66)); q.lineTo(N, H); q.fill();
    q.fillStyle = INK.cream; q.beginPath(); q.moveTo(X(0), Y(1.13)); q.bezierCurveTo(X(40), Y(1.13), X(66), Y(1.0), X(64), Y(0.8)); q.bezierCurveTo(X(60), Y(0.58), X(30), Y(0.47), X(0), Y(0.47)); q.bezierCurveTo(X(-30), Y(0.47), X(-60), Y(0.58), X(-64), Y(0.8)); q.bezierCurveTo(X(-66), Y(1.0), X(-40), Y(1.13), X(0), Y(1.13)); q.fill();
    q.strokeStyle = INK.red; q.lineWidth = 9; q.lineCap = 'round'; for (const [x, y, n] of [[-24, 0.9, 3], [-16, 0.77, 2], [-24, 0.64, 3]]) for (let i = 0; i < n; i++) { q.beginPath(); q.arc(X(x + 8 + i * 16), Y(y), N * 0.021, 0.15 * Math.PI, 0.85 * Math.PI); q.stroke(); }
    // cap: the next 0.3
    const T = N * 0.57, B = N * 0.3; q.fillStyle = INK.cream; q.fillRect(0, T, N, B); q.fillStyle = INK.red; q.font = `italic 700 ${Math.round(B * 0.46)}px "Brush Script MT", "Segoe Script", "Snell Roundhand", cursive`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.save(); q.translate(N * 0.5, T + B * 0.56); q.scale(0.82, 1.06); q.fillText('Robin', 0, 0); q.restore();
    q.strokeStyle = INK.red; q.lineWidth = 4; q.setLineDash([13, 9]); q.beginPath(); q.moveTo(0, T + B * 0.93); q.lineTo(N, T + B * 0.93); q.stroke(); q.setLineDash([]); q.strokeStyle = '#e6d3ad'; q.lineWidth = 3; for (const a of [-120, -60, 60, 120, 180, -180]) { q.beginPath(); q.moveTo(X(a), T); q.lineTo(X(a), T + B * 0.86); q.stroke(); }
    NAMES.forEach((n, i) => { q.fillStyle = INK[n]; q.fillRect((i * N) / 16, N * 0.9, N / 16 + 1, N * 0.1); }); return c;
  };


  // ---- Solids in their resting place. Each is a net of points with directions; shine runs from 0 to 1
  const parts = [], net = (fn, nu, nv, paint, shine, group) => {
    const e = 1e-3, pos = [], dir = [], uv = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = fn(u, v), w = clamp(v, e * 2, 1 - e * 2), a = sub(fn(u + e, w), fn(u - e, w)), b = sub(fn(u, w + e), fn(u, w - e)); let n = unit(cross(b, a)); if (!isFinite(n[0])) n = [0, 1, 0]; pos.push(p); dir.push(n); uv.push(typeof paint === 'string' ? sw(paint) : paint(u, v)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } const mid = [0, 1, 2].map((k) => pos.reduce((t, p) => t + p[k], 0) / pos.length); if (pos.reduce((t, p, i) => t + dot(sub(p, mid), dir[i]), 0) < 0) dir.forEach((d, i) => (dir[i] = d.map((m) => -m)));
    const o = { pos, dir, uv, idx, shine }; (group || parts).push(o); return o;
  };
  const ball = ([x, y, z], [a, b, c], paint, shine = 0.3, group, tilt = [0, 0], nu = 18, nv = 11) => { const [s, t] = tilt, cs = Math.cos(s), sn = Math.sin(s), ct = Math.cos(t), st = Math.sin(t); return net((u, v) => { const r = Math.sin(v * Math.PI), q = u * TAU; let p = [Math.cos(q) * r * a, -Math.cos(v * Math.PI) * b, Math.sin(q) * r * c]; p = [p[0] * cs - p[1] * sn, p[0] * sn + p[1] * cs, p[2]]; p = [p[0], p[1] * ct - p[2] * st, p[1] * st + p[2] * ct]; return [p[0] + x, p[1] + y, p[2] + z]; }, nu, nv, paint, shine, group); };
  const curve = (pts) => (x) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const p0 = pts[i - 1], p1 = pts[i], h = p1[0] - p0[0], t = (x - p0[0]) / h, m = (k) => { if (k <= 0 || k >= pts.length - 1) return k <= 0 ? (pts[1][1] - pts[0][1]) / (pts[1][0] - pts[0][0]) * 0 : 0; const a = (pts[k][1] - pts[k - 1][1]) / (pts[k][0] - pts[k - 1][0]), b = (pts[k + 1][1] - pts[k][1]) / (pts[k + 1][0] - pts[k][0]); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); }, m0 = m(i - 1) * h, m1 = m(i) * h, t2 = t * t, t3 = t2 * t; return p0[1] * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + p1[1] * (3 * t2 - 2 * t3) + m1 * (t3 - t2); } return pts.at(-1)[1]; };

  // Body: an egg, widest low down. fat(y) is how wide it is at each height
  const PROFILE = [[0.34, 0], [0.352, 0.13], [0.38, 0.235], [0.44, 0.345], [0.54, 0.43], [0.7, 0.475], [0.86, 0.465], [1.02, 0.425], [1.18, 0.385], [1.32, 0.36], [1.44, 0.325], [1.54, 0.25], [1.6, 0.15], [1.63, 0]];
  const arc = []; { let s = 0; PROFILE.forEach((p, i) => { if (i) s += Math.hypot(p[0] - PROFILE[i - 1][0], p[1] - PROFILE[i - 1][1]); arc.push([s, p[0], p[1]]); }); arc.forEach((a) => (a[0] /= s)); }
  const upAt = curve(arc.map((a) => [a[0], a[1]])), wide = curve(arc.map((a) => [a[0], a[2]])), fat = curve(PROFILE);
  const torso = net((u, v) => { const a = (u - 0.5) * TAU, y = upAt(v), r = Math.max(0, wide(v)), belly = 0.05 * smooth(0.4, 0.75, y) * smooth(1.25, 0.8, y); return [Math.cos(a) * r * 0.97 + belly * Math.max(0, Math.cos(a)), y, Math.sin(a) * r]; }, 56, 44, (u, v) => [u, 0.55 * (1 - (upAt(v) - 0.34) / 1.3)], 0.22);
  // Face. 'hold' ties a part to one height of the body so that it turns in one piece
  const face = (o) => ((o.hold = 1.3), o);
  for (const s of [-1, 1]) { const a = s * 0.37, r = 0.345, x = Math.cos(a) * r, z = Math.sin(a) * r, t = [0.12, 0]; face(ball([x + 0.005, 1.275, z], [0.07, 0.137, 0.118], 'black', 0.5, null, t)); face(ball([x + 0.03, 1.277, z + s * 0.002], [0.064, 0.116, 0.097], 'cream', 0.75, null, t)); face(ball([x + 0.064, 1.258, z - s * 0.014], [0.038, 0.074, 0.056], 'black', 0.95, null, t)); const lid = face(ball([x + 0.036, 1.277, z + s * 0.002], [0.072, 0.122, 0.101], 'red', 0.25, null, t)); lid.lid = 1.4; face(ball([x + 0.094, 1.292, z - s * 0.014 + 0.018], [0.01, 0.018, 0.016], 'cream', 0.2, null, t, 8, 6)); }
  const bill = (top, paint) => face(net((u, v) => { const a = u * TAU, s = Math.pow(1 - v, 0.72), x = 0.32 + v * 0.31, droop = -0.055 * v * v, c = Math.cos(a), h = top ? (c > 0 ? 0.098 : 0.018) : c > 0 ? 0.012 : 0.058; return [x, 1.118 + droop + c * h * s + (top ? 0.006 : -0.008), Math.sin(a) * 0.125 * s]; }, 24, 12, paint, 0.45)); bill(true, 'cream'); bill(false, 'shade'); face(ball([0.37, 1.114, 0], [0.19, 0.0125, 0.105], 'dark', 0.2));
  // Cap with a brim, and the feathers that stick out behind it
  const capT = (v) => [lerp(1.395, 1.735, Math.sin((v * Math.PI) / 2)), 0.378 * Math.pow(Math.cos((v * Math.PI) / 2), 0.62)];
  face(net((u, v) => { const a = (u - 0.5) * TAU, [y, r] = capT(v), b = 1 + 0.03 * Math.cos(a * 3); return [Math.cos(a) * r * 1.03 * b, y + 0.02 * Math.cos(a) * (1 - v), Math.sin(a) * r * b]; }, 44, 14, (u, v) => [u, 0.57 + 0.3 * (1 - v * 0.98)], 0.15));
  face(ball([0, 1.738, 0], [0.032, 0.018, 0.032], 'red', 0.3, null, [0, 0], 10, 6));
  const brim = (dy, paint) => face(net((u, v) => { const a = (u - 0.5) * 2.5, r = 0.36 + v * (0.225 * Math.pow(Math.max(0, Math.cos(a * 1.2)), 0.55)), x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, 1.408 + dy * (1 - v * 0.7) - v * 0.045 - z * z * 0.32, z]; }, 28, 8, paint, 0.2)).dir.forEach((d, i, all) => { if (d[1] * dy < 0) all[i] = d.map((m) => -m); }); brim(0.014, 'cream'); brim(-0.014, 'dark');
  for (const [z, len, paint, t] of [[0, 0.2, 'red', 0.5], [0.075, 0.16, 'cream', 0.72], [-0.07, 0.15, 'dark', 0.8]]) face(ball([-0.3 - len * 0.45, 1.55 + len * 0.75, z], [0.045, len, 0.05], paint, 0.2, null, [t, z * 2]));
  for (const [z, y, len, paint, t] of [[0, 0.76, 0.3, 'red', 1.0], [0.11, 0.7, 0.27, 'cream', 1.15], [-0.11, 0.7, 0.27, 'cream', 1.15], [0.05, 0.62, 0.25, 'dark', 1.35], [-0.07, 0.61, 0.24, 'red', 1.4]]) { const o = ball([-0.4 - Math.sin(t) * len * 0.75, y + Math.cos(t) * len * 0.85, z * 1.6], [0.045, len, 0.085], paint, 0.2, null, [t, z * 1.6]); o.hold = 0.62; o.tail = true; }

  // Shoes, gloves and clubs are built round their own middle and then set in place
  const shoe = [], glove = [], iron = [];
  const plate = (x0, x1, w0, w1, y0, y1, paint, shine, g) => net((u, v) => { const a = u * TAU, c = Math.cos(a), s = Math.sin(a), t = (c + 1) / 2, w = lerp(w0, w1, smooth(0, 0.75, t)), P = (k) => Math.sign(k) * Math.pow(Math.abs(k), 0.82), r = v < 0.12 ? v / 0.12 : v > 0.88 ? (1 - v) / 0.12 : 1, y = lerp(y0, y1, clamp((v - 0.12) / 0.76)); return [lerp(x0, x1, 0.5) + (P(c) * (x1 - x0) * 0.5) * lerp(0.0, 1, Math.sqrt(r)), y, P(s) * w * Math.sqrt(r)]; }, 28, 12, paint, shine, g);
  plate(-0.135, 0.315, 0.085, 0.118, 0, 0.055, 'sole', 0.2, shoe); ball([0.12, 0.065, 0], [0.18, 0.085, 0.106], 'dark', 0.3, shoe); ball([0.215, 0.062, 0], [0.093, 0.071, 0.104], 'cream', 0.4, shoe); ball([-0.03, 0.1, 0], [0.108, 0.11, 0.092], 'dark', 0.3, shoe);
  net((u, v) => { const a = u * TAU, r = 0.082 + 0.008 * Math.cos(v * 3); return [-0.035 + Math.cos(a) * r, 0.1 + v * 0.15, Math.sin(a) * r * 0.95]; }, 18, 6, 'dark', 0.3, shoe); net((u, v) => { const a = u * TAU, b = v * TAU, r = 0.082 + Math.cos(b) * 0.024; return [-0.035 + Math.cos(a) * r, 0.262 + Math.sin(b) * 0.032, Math.sin(a) * r]; }, 18, 8, 'cream', 0.1, shoe);
  for (let i = 0; i < 4; i++) ball([0.092 - i * 0.03, 0.137 + i * 0.033, 0], [0.011, 0.012, 0.052], 'cream', 0.2, shoe, [0, 0], 8, 6); for (const s of [-1, 1]) for (const i of [0, 1]) ball([0.03 + i * 0.03, 0.095, s * 0.096], [0.009, 0.034, 0.007], 'red', 0.2, shoe, [-0.45, 0], 8, 6);
  // Glove, closed round a shaft. y runs down the shaft, x is the side the fingers show on, z is the back of the hand; the other hand is its mirror image
  const RG = 0.044; ball([-0.004, -0.004, 0.052], [0.049, 0.066, 0.031], 'cream', 0.15, glove); ball([-0.02, -0.06, 0.044], [0.041, 0.045, 0.036], 'cream', 0.15, glove);
  for (let f = 0; f < 3; f++) { const y0 = -0.043 + f * 0.042, fr = [0.0245, 0.027, 0.0255][f]; ball([0.018, y0, 0.056], [0.0265, 0.0235, 0.0225], 'cream', 0.15, glove, [0, 0], 12, 8); net((u, v) => { const a = (1.35 - v * 3.55), b = u * TAU, e = v > 0.9 ? Math.sqrt(Math.max(0, 1 - ((v - 0.9) / 0.1) ** 2)) : 1, R = RG + Math.cos(b) * fr * e; return [Math.cos(a) * R, y0 + (v - 0.3) * 0.02 + Math.sin(b) * fr * 0.9 * e, Math.sin(a) * R]; }, 10, 16, 'cream', 0.15, glove); }
  ball([-0.041, 0.02, 0.02], [0.0205, 0.056, 0.0215], 'cream', 0.15, glove, [0, -0.36], 12, 10);
  const cuff = []; net((u, v) => { const a = u * TAU, b = v * TAU, r = 0.05 + Math.cos(b) * 0.018; return [0.03 + Math.sin(b) * 0.021, Math.cos(a) * r, Math.sin(a) * r]; }, 16, 8, 'cream', 0.1, cuff); ball([0, 0, 0], [0.045, 0.043, 0.043], 'cream', 0.1, cuff, [0, 0], 12, 8);
  // club: y runs down the shaft from the hands. LEN is set by where the ball is
  const LEN = 0.78, rod = (y0, y1, r0, r1, paint, s) => net((u, v) => { const a = u * TAU, r = lerp(r0, r1, v); return [Math.cos(a) * r, lerp(y0, y1, v), Math.sin(a) * r]; }, 10, 4, paint, s, iron); rod(-0.12, 0.25, 0.0215, 0.0165, 'red', 0.2); rod(0.25, 0.268, 0.0185, 0.0175, 'cream', 0.3); rod(0.26, LEN - 0.02, 0.0105, 0.009, 'steel', 0.95); ball([0, -0.12, 0], [0.0215, 0.011, 0.0215], 'cream', 0.2, iron, [0, 0], 10, 6); rod(LEN - 0.1, LEN - 0.02, 0.013, 0.015, 'black', 0.5);
  const head = []; net((u, v) => { const r = Math.sin(v * Math.PI), q = u * TAU, z = Math.sin(q) * r * 0.112; return [0.055 + Math.cos(q) * r * 0.084, 0.008 - Math.cos(v * Math.PI) * 0.042, z > 0 ? z * 0.19 : z]; }, 28, 14, 'dark', 0.95, head); ball([0.055, 0.009, 0.019], [0.073, 0.033, 0.0085], 'steel', 0.85, head, [0, 0], 22, 10); for (const y of [-0.004, 0.01, 0.024]) ball([0.055, y, 0.0265], [0.034, 0.0017, 0.0022], 'black', 0.2, head, [0, 0], 8, 6); ball([0.055, -0.032, -0.014], [0.006, 0.0045, 0.022], 'cream', 0.3, head, [0, 0], 8, 6);
  // The other heads. x runs to the toe, y down to the sole, and z is the way the face looks
  const heads = [head, [], [], [], []], pow = (k, n) => Math.sign(k) * Math.pow(Math.abs(k), n);
  net((u, v) => { const r = Math.sin(v * Math.PI), q = u * TAU, z = Math.sin(q) * r * 0.088; return [0.048 + Math.cos(q) * r * 0.07, 0.016 - Math.cos(v * Math.PI) * 0.034, z > 0 ? z * 0.2 : z]; }, 24, 12, 'red', 0.9, heads[1]); ball([0.048, 0.017, 0.0155], [0.06, 0.027, 0.0075], 'steel', 0.85, heads[1], [0, 0], 18, 8);
  const blade = (g, long, tall, loft, deep) => { const t = Math.tan(loft * RAD), at = (x, y, z) => [x, y, z - (0.05 - y) * t]; net((u, v) => { const a = u * TAU, r = Math.pow(Math.max(0, Math.sin(v * Math.PI)), 0.35), c = pow(Math.cos(a), 0.7), s = pow(Math.sin(a), 0.7), x = long / 2 + (c * long * r) / 2, h = tall * lerp(0.55, 1, smooth(0, long, x)); return at(x - 0.008, 0.05 - h / 2 + (s * h * r) / 2, -Math.cos(v * Math.PI) * deep); }, 28, 10, 'steel', 0.95, g); for (let i = 0; i < 4; i++) { const y = 0.036 - i * 0.012; ball(at(long * 0.5, y, deep + 0.001), [long * 0.3, 0.0016, 0.0022], 'black', 0.2, g, [0, 0], 8, 6); } net((u, v) => { const a = u * TAU, y = lerp(0.045, -0.035, v); return [Math.cos(a) * 0.0135, y, Math.sin(a) * 0.0135 - 0.004]; }, 10, 4, 'steel', 0.95, g); };
  blade(heads[2], 0.118, 0.082, 27, 0.0085); blade(heads[3], 0.122, 0.096, 50, 0.0095);
  net((u, v) => { const a = u * TAU, r = Math.pow(Math.max(0, Math.sin(v * Math.PI)), 0.4); return [0.055 + pow(Math.cos(a), 0.6) * 0.078 * r, 0.034 - Math.cos(v * Math.PI) * 0.016, -0.022 + pow(Math.sin(a), 0.6) * 0.03 * r]; }, 28, 10, 'dark', 0.7, heads[4]); ball([0.055, 0.0175, -0.02], [0.0035, 0.0015, 0.026], 'cream', 0.3, heads[4], [0, 0], 8, 6);

  // ---- The swing. Each line is one part of the body; the hips start down before the shoulders, and the hands come last
  const K = {
    arm: [[0, 0], [0.18, 12], [0.55, 74], [0.88, 116], [1.0, 119], [1.13, 74], [1.25, 0], [1.34, -58], [1.52, -112], [1.85, -136], [2.5, -132]],
    cock: [[0, 0], [0.2, 3], [0.55, 44], [0.92, 74], [1.07, 80], [1.17, 50], [1.25, 2], [1.33, -14], [1.5, -58], [1.85, -76], [2.5, -70]],
    chest: [[0, 0], [0.55, 46], [0.92, 76], [1.02, 72], [1.25, -14], [1.48, -66], [1.85, -98], [2.5, -94]],
    hips: [[0, 0], [0.6, 24], [0.88, 36], [1.03, 12], [1.25, -36], [1.5, -74], [1.85, -90], [2.5, -86]],
    shift: [[0, 0], [0.7, -0.075], [0.9, -0.06], [1.08, 0.04], [1.25, 0.1], [1.85, 0.15], [2.5, 0.14]],
    lean: [[0, 18], [0.95, 16], [1.25, 19], [1.5, 9], [1.85, -3], [2.5, 0]], side: [[0, -2], [0.9, 3], [1.25, -9], [1.55, -7], [1.9, 3], [2.5, 1]],
    look: [[0, 0], [0.9, 8], [1.28, 3], [1.5, -22], [1.9, -82], [2.5, -84]], nod: [[0, 15], [1.3, 15], [1.6, 3], [1.9, -9], [2.5, -6]],
    reach: [[0, 0.7], [0.95, 0.68], [1.25, 0.71], [1.5, 0.69], [1.85, 0.6], [2.5, 0.58]], heel: [[0, 0], [1.05, 0.05], [1.3, 0.5], [1.6, 0.95], [2.5, 1]], lift: [[0, 0], [0.9, 0.1], [1.15, 0.02], [1.45, 0.02], [1.9, 0.12], [2.5, 0.1]],
    wrap: [[0, 0], [1.42, 0], [1.9, 1], [2.5, 1]],
    dip: [[0, 0], [0.7, -0.01], [1.1, -0.045], [1.27, -0.01], [1.5, 0.02], [1.9, 0], [2.5, 0]], big: [[0, 1], [0.95, 0.985], [1.12, 0.96], [1.3, 1.035], [1.6, 1.0], [2.5, 1]],
  }; const T = Object.fromEntries(Object.entries(K).map(([k, v]) => [k, curve(v)]));
  const turnY = ([f, y, l], a) => { const c = Math.cos(a), s = Math.sin(a); return [f * c + l * s, y, l * c - f * s]; }; // a above 0 turns the front away from the hole

  // ---- One golfer as points for the graphics card: place 3, direction 3, skin 2, shine, which bone, which height it turns with, and what it does
  const FLOATS = 12, BONES = { shoe: 1, glove: 3, cuff: 5, iron: 7, head: 8, placed: 9 }, S = 14, Q = 12, HOSES = 4, RING = Q + 1;
  let mesh = null;
  function build() {
    if (mesh) return mesh; const v = [], idx = [], from = [], put = (group, bone) => { for (const o of group) { const n0 = v.length / FLOATS; o.pos.forEach((p, i) => v.push(...p, ...o.dir[i], ...o.uv[i], o.shine, bone, o.hold || 0, o.tail ? 1 : o.lid ? 2 : 0)); for (const i of o.idx) idx.push(n0 + i); } };
    put(parts, 0); for (const k of [0, 1]) { put(shoe, BONES.shoe + k); put(glove, BONES.glove + k); put(cuff, BONES.cuff + k); } put(iron, BONES.iron); const body = idx.length; for (const h of heads) { from.push(idx.length); put(h, BONES.head); } from.push(idx.length);
    const hose = []; for (let h = 0; h < HOSES; h++) for (let i = 0; i < S; i++) for (let j = 0; j < Q; j++) for (const [x, y] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) hose.push((h * (S + 1) + i + x) * RING + j + y);
    return (mesh = { v: new Float32Array(v), idx: new Uint32Array(idx), body, heads: from, hose: new Uint16Array(hose), hoses: HOSES * (S + 1) * RING });
  }

  // How far the feet are from the ball with each club, and how big a golfer is beside everything else in play
  const REACH = [1.42, 1.4, 1.34, 1.29, 1.2], SIZE = 0.62, IMPACT = 1.25, REST = {}; for (const k in T) REST[k] = T[k](0);
  /** How every part of the body is turned at this moment of a full swing. back: how far up the club went, down: 0 to 1 on the way to the ball, after: seconds since it was hit. */
  function swung({ back = 0, down = 0, after = null, power = 1 }) {
    const v = {}, top = clamp(back, 0, 1.03); if (after !== null) { const t = IMPACT + after, k = lerp(0.25, 1, clamp(power * 1.15)); for (const n in T) { const hit = T[n](IMPACT); v[n] = hit + (T[n](t) - hit) * k; } return [v, Math.min(2.5, t)]; }
    if (!down) { for (const n in T) v[n] = T[n](Math.min(1, top)); return [v, Math.min(1, top)]; }
    const t = 1 + 0.25 * down, k = T.arm(Math.min(1, top)) / T.arm(1), left = 1 - smooth(0, 0.55, down); for (const n in T) { const hit = T[n](IMPACT), a = hit + (T[n](t) - hit) * k, b = hit + (T[n](1) - hit) * k; v[n] = a + (T[n](Math.min(1, top)) - b) * left; } return [v, t];
  }
  /** A putt: arms and shoulders move as one and the head stays still. */
  const stroke = (a) => [{ ...REST, arm: a / RAD, cock: 0, chest: (a / RAD) * 0.6, hips: (a / RAD) * 0.08, shift: 0, lean: 25, side: -2, look: 0, nod: 21, reach: 0.62, heel: 0, lift: 0, wrap: 0, dip: 0, big: 1 }, 0];

  const hoses = new Float32Array(HOSES * (S + 1) * RING * FLOATS);
  /**
   * Poses a golfer. clock: real time, for breathing and blinking. club: 0 to 4. putt: how far the putter is swung, in radians, or null for a full swing, described by `swing` (see `swung`).
   * mood: 'cheer', 'sad', 'wait', or '' when standing to the ball. ballY: how far the ball is above the body's spot on the ground. feet: the same for the foot at the back and the one at the front. r: its size. Returns what `figure` in look.js asks for, with the arms and legs as points.
   */
  function pose({ clock, club = 0, putt = null, swing = {}, mood = '', ballY = 0, r = 0.06, feet = [0, 0] }) {
    const putting = putt !== null && !mood, [v, time] = mood ? [{ ...REST, arm: 0, cock: 0 }, 0] : putting ? stroke(putt) : swung(swing), cheer = mood === 'cheer' ? 1 : 0, loose = mood ? 1 : 0, stand = loose - cheer, ballF = REACH[club] ?? REACH[0];
    const idle = mood || putting ? 0 : 1 - smooth(0, 0.3, time), breath = Math.sin(clock * 1.9), glance = smooth(0.55, 0.9, Math.sin(clock * 0.9)), bounce = Math.abs(Math.sin(clock * 5.2)); v.cock += idle * Math.max(0, Math.sin(clock * 2.1)) * 5; v.big += breath * 0.006; v.chest += idle * Math.sin(clock * 1.3) * 1.5; v.nod -= idle * glance * 17; v.look -= idle * glance * 60; if (putting) { const g = putt ? 0 : glance; v.look -= g * 45; v.nod -= g * 12; }
    if (cheer) Object.assign(v, { big: v.big - (0.5 - bounce) * 0.08, lean: 0, side: 0, chest: 0, hips: 0, look: 0, nod: -14 + Math.sin(clock * 5.2) * 5, heel: 0 });
    if (stand) { const sad = mood === 'sad'; Object.assign(v, { big: v.big - (sad ? 0.045 : 0), lean: sad ? 5 : 1, side: Math.sin(clock * 0.7) * 1.2, chest: 0, hips: 0, look: sad ? Math.sin(clock * 2.3) * 13 : Math.sin(clock * 0.6) * 16, nod: (sad ? -5 : -4) + breath, heel: 0, shift: Math.sin(clock * 0.7) * 0.02, dip: 0 }); }
    const hop = cheer * bounce * 0.2;
    const yaw = (y) => lerp(lerp(v.hips, v.chest, smooth(0.5, 1.05, y)), v.look, smooth(1.08, 1.34, y)) * RAD, tip = (w, ang, py) => { const c = Math.cos(ang), s = Math.sin(ang), h = w[1] - py; return [w[0] * c + h * s, py + h * c - w[0] * s, w[2]]; };
    // The same bending as on the graphics card, for the few places the arms and legs start from
    const bend = (p, y, isDir) => { let q = p; const zero = isDir ? 0 : 1; if (!isDir) { const s = Math.sqrt(v.big); q = [p[0] / s, 0.34 + (p[1] - 0.34) * v.big, p[2] / s]; } q = tip(turnY(q, yaw(y)), (v.nod - v.lean * 0.5) * smooth(1.1, 1.36, y) * RAD, 1.12 * zero); q = tip(q, v.lean * smooth(0.34, 1.0, y) * RAD, 0.5 * zero); const b = v.side * smooth(0.34, 1.1, y) * RAD, c = Math.cos(b), s = Math.sin(b), h = q[1] - 0.5 * zero; q = [q[0], 0.5 * zero + h * c - q[2] * s, q[2] * c + h * s]; return isDir ? q : [q[0] - v.lean * 0.0045, q[1] + v.dip + hop, q[2] + v.shift]; };
    const shut = time > 0.15 || cheer ? 0 : smooth(0.975, 0.99, Math.sin(clock * 1.27) * 0.5 + 0.5) + smooth(0.985, 0.995, Math.sin(clock * 0.77 + 2) * 0.5 + 0.5), blink = Math.min(1, Math.max(shut, mood === 'sad' ? 0.72 : 0)), wag = Math.sin(clock * (cheer ? 14 : 2.2)) * (cheer ? 0.16 : 0.03) + (mood || putting ? 0 : (T.chest(time) - T.chest(Math.max(0, time - 0.09))) * 0.004);
    const bones = new Float32Array(8 * 16), set = (i, at, x, y, z, k = 1) => bones.set([x[0] * k, x[1] * k, x[2] * k, 0, y[0] * k, y[1] * k, y[2] * k, 0, z[0] * k, z[1] * k, z[2] * k, 0, ...at, 1], (i - 1) * 16);
    let n = 0; const hose = (a, b, c, d, r0, r1, clear) => {
      const [u0, v0] = sw('red'); let side = null;
      for (let i = 0; i <= S; i++) {
        const t = clear ? (i < 4 ? 0.012 * i * i : lerp(0.108, 1, (i - 3) / (S - 3))) : i / S, u = 1 - t, p = [0, 1, 2].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]), g = unit([0, 1, 2].map((k) => 3 * u * u * (b[k] - a[k]) + 6 * u * t * (c[k] - b[k]) + 3 * t * t * (d[k] - c[k])));
        side = unit(side ? sub(side, g.map((m) => m * dot(side, g))) : cross(g, Math.abs(g[1]) > 0.8 ? [1, 0, 0.1] : [0, 1, 0])); const w = cross(g, side), rr = lerp(r0, r1, t) * (clear ? Math.sqrt(1 - Math.pow(1 - Math.min(1, t / 0.108), 2) * 0.96) : 1);
        if (clear) { const y = clamp(p[1], 0.45, 1.5), m0 = bend([0, y, 0], y), q = [p[0] - m0[0], p[2] - m0[2]], far = Math.hypot(...q) || 1, want = (fat(y) - rr * 0.6) * lerp(0.9, 1, smooth(0, 0.3, t)), k = Math.max(0, want - far); p[0] += (q[0] / far) * k; p[2] += (q[1] / far) * k; }
        for (let j = 0; j < RING; j++) { const m = (j / Q) * TAU, cs = Math.cos(m), sn = Math.sin(m), e0 = side[0] * cs + w[0] * sn, e1 = side[1] * cs + w[1] * sn, e2 = side[2] * cs + w[2] * sn, o = n * FLOATS; hoses[o] = p[0] + e0 * rr; hoses[o + 1] = p[1] + e1 * rr; hoses[o + 2] = p[2] + e2 * rr; hoses[o + 3] = e0; hoses[o + 4] = e1; hoses[o + 5] = e2; hoses[o + 6] = u0; hoses[o + 7] = v0; hoses[o + 8] = 0.2; hoses[o + 9] = BONES.placed; n++; }
      }
    };
    // Legs and shoes. The back foot comes up on its toe as the weight moves through
    for (const s of [-1, 1]) { const back = s < 0, heel = back ? v.heel : 0, spin = mood ? -s * 14 * RAD : (back ? -heel * 48 : -8 - 10 * smooth(1.2, 1.7, time)) * RAD, up = heel * 52 * RAD, l = s * 0.205, x0 = turnY([1, 0, 0], spin), x = [x0[0] * Math.cos(up), -Math.sin(up), x0[2] * Math.cos(up)], z = turnY([0, 0, 1], spin), y = cross(z, x), toe = add([0, 0, l + (back ? heel * 0.05 : 0)], x0, 0.2), at = [0, 1, 2].map((k) => toe[k] - x[k] * 0.2 + (k === 1 ? hop + heel * 0.01 + feet[back ? 0 : 1] : 0)), ank = add(add(at, y, 0.25), x, -0.035), hip = bend([0.0, 0.47, s * 0.17], 0.45); set(BONES.shoe + (back ? 0 : 1), at, x, y, z); hose(hip, add(hip, [0.02, -0.07, 0]), add(ank, y, 0.07), ank, 0.066, 0.058); }
    // Arms and club. The hands run round a tilted circle, kept clear of the body
    const C0 = [0.2, 1.0, 0], HANG = putting ? [0.66, 0.66, 0] : [0.78, 0.61, 0], arms = unit(sub(HANG, C0)), heelAt = [ballF - 0.055, 0.058 + ballY, -0.04 - r], down = unit(sub([heelAt[0], heelAt[1], 0], HANG)), a = v.arm * RAD, b = (v.arm + v.cock) * RAD, C = add(C0, [0, v.dip, v.shift * 0.8]);
    const clear = (H) => { const y = clamp(H[1], 0.45, 1.5), mid = bend([0, y, 0], y), q = [H[0] - mid[0], H[2] - mid[2]], room = fat(y) + 0.27, m = Math.hypot(...q) || 1; return m < room ? [mid[0] + (q[0] / m) * room, H[1], mid[2] + (q[1] / m) * room] : H; };
    let H = add(add(C, arms, Math.cos(a) * v.reach), [0, 0, -Math.sin(a)], v.reach); H[1] += v.lift; H = clear(mix3(H, [-0.36, 1.12, 0.56], v.wrap * (1 - loose)));
    // To the ball and at the strike the face is square behind it, with the shaft just long enough to reach
    const H0 = putting ? add(C, arms, v.reach) : add(add(C0, arms, REST.reach), [0, REST.lift, 0]), long = Math.hypot(...sub(heelAt, H0)) / LEN; let dir = unit(add(down.map((k) => k * Math.cos(b)), [0, 0, -Math.sin(b)])), LENK = long; { const near = putting ? 1 - smooth(0, 0.12, Math.abs(putt)) : time < 0.25 ? 1 - smooth(0.05, 0.25, time) : 1 - smooth(0, 0.06, Math.abs(time - IMPACT)), k = near * (1 - loose), to = sub(heelAt, H); if (k > 0) { dir = unit(mix3(dir, unit(to), k)); LENK = lerp(long, Math.hypot(...to) / LEN, k); } }
    if (cheer) { H = [-0.5, 1.22 + hop, 0.62]; dir = unit([-0.35, 0.9, 0.2]); } else if (stand) { H = clear([0.42, 0.83 - (mood === 'sad' ? 0.03 : 0), 0.56]); dir = unit([0.12, -1, 0.1]); LENK = (H[1] - 0.05) / -dir[1] / LEN; }
    // The club's own sides: cx towards the toe, cz the way the face looks. The forearms roll it, so the toe points up at waist height
    const lean0 = Math.atan2(down[0], -down[1]), n0 = [Math.cos(lean0), Math.sin(lean0), 0], sx = unit(sub(n0, dir.map((k) => k * dot(n0, dir)))), sz = cross(dir, sx), roll = putting || loose ? 0 : clamp(v.arm / 74, -1, 1) * 50 * RAD, cx = add(sx.map((k) => k * Math.cos(roll)), sz, -Math.sin(roll)), cz = add(sz.map((k) => k * Math.cos(roll)), sx, Math.sin(roll)), flat = unit(sub(heelAt, H0)), lie = Math.atan2(flat[0], -flat[1]);
    const end = add(H, dir, LEN * LENK), hx = add(cx.map((k) => k * Math.cos(lie)), dir, Math.sin(lie)), hy = add(dir.map((k) => k * Math.cos(lie)), cx, -Math.sin(lie)); set(BONES.iron, H, cx, dir.map((k) => k * LENK), cz); set(BONES.head, end, hx, hy, cz);
    // Where an arm joins the body: as near the side as it can while a straight arm still clears the belly
    const seat = (s, to) => { let best = null, low = 1e9; for (let g = 10; g <= 36; g += 2) { const c = Math.sin(g * RAD), e = Math.cos(g * RAD), y = 1.06, R = fat(y) * 0.98, a = bend([R * c, y, s * R * e], y); let deep = 0; for (let t = 0.25; t < 0.95; t += 0.1) { const p = mix3(a, to, t), h = clamp(p[1], 0.45, 1.5), m = bend([0, h, 0], h); deep = Math.max(deep, fat(h) + 0.02 - Math.hypot(p[0] - m[0], p[2] - m[2])); } const cost = deep + g * g * 1.5e-5; if (cost < low) { low = cost; best = a; } } return best; };
    // Left hand above, right hand below it, backs outward and thumbs down the shaft. The wrist leads up towards the shoulder
    const hand = (at, s, shoulder, out, free, up) => { const i = s > 0 ? 0 : 1, to = unit(sub(shoulder, at)), y = free ? to.map((k) => -k) : dir, x = free ? unit(cross(y, [0.3, 0, 1])) : cx, z = (free ? cross(x, y) : cz).map((k) => k * s), wrist = [0, 1, 2].map((k) => at[k] + x[k] * -0.02 + y[k] * -0.092 + z[k] * 0.046); { const h = clamp(wrist[1], 0.45, 1.5), c = bend([0, h, 0], h), q = [wrist[0] - c[0], wrist[2] - c[2]], far = Math.hypot(...q) || 1, gap = Math.max(0, fat(h) + 0.085 - far); wrist[0] += (q[0] / far) * gap; wrist[2] += (q[1] / far) * gap; }
      if (!loose) shoulder = seat(s, wrist); const along = unit(sub(wrist, shoulder)), side = unit(sub(out, along.map((k) => k * dot(out, along)))), soft = loose ? 0.05 * stand : s > 0 ? 0.06 : 0.085, w = unit(sub(add(mix3(shoulder, wrist, 0.6), side, soft), wrist)), p = unit(cross(w, Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])); set(BONES.glove + i, at, x, y, z); set(BONES.cuff + i, wrist, w, p, cross(w, p)); const wr = add(wrist, w, 0.04), far = Math.hypot(...sub(shoulder, wr)); hose(shoulder, add(add(mix3(shoulder, wr, 1 / 3), side, soft), out, 0.13 * up), add(wr, w, far / 3), wr, 0.06, 0.05, true); };
    const sh = (s, y = 0.99) => bend([fat(y) * 0.06, y, s * fat(y) * 0.9], y), outOf = (s) => bend(unit([0.5, -0.4, s * 0.85]), 1.0, true), low = add(H, dir, 0.045);
    hand(add(H, dir, -0.03), 1, sh(1), outOf(1), false, cheer); hand(cheer ? [0.28, 1.52 + hop + Math.sin(clock * 10.4) * 0.05, -0.62] : stand ? clear([0.16, 0.66, -0.7 + Math.sin(clock * 1.9) * 0.012]) : low, -1, sh(-1), cheer ? [0.2, 0.1, -1] : outOf(-1), !!loose, cheer);
    return { twist: [v.hips * RAD, v.chest * RAD, v.look * RAD, v.nod * RAD], tilt: [v.lean * RAD, v.side * RAD, v.big, blink], move: [v.dip + hop, v.shift, wag, v.lean * 0.0045], sad: mood === 'sad' ? 1 : 0, bones, hoses, tip: end };
  }

  G.figure = { SIZE, FLOATS, pose, skin, mesh: () => build(), has: (name) => name === 'Birdie', reach: (club) => (REACH[club] ?? REACH[0]) * SIZE };
})();
