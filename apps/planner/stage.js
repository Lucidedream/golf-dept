// The course in 3D, for playing on. It draws the same land, holes and shots as the map does, and decides nothing itself.
// One tile is one unit. x runs east, z runs south (the map's y) and y is up.
(() => {
  const G = globalThis.G, { KINDS, TREES, mid } = G;
  const STEP = 0.14, CELLS = 12, GRID = 4, STRIP = 10, BEACH = 2, FRINGE = 14, TILT = 0.6; // STEP: height of one step of land. CELLS: samples of turf to a tile. GRID: corners to a tile
  const TAU = Math.PI * 2, clamp = (n, a, b) => Math.max(a, Math.min(b, n)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, n) => { const t = Math.max(0, Math.min(1, (n - a) / (b - a))); return t * t * (3 - 2 * t); };
  const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), hash = (x, y, n = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); };
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const m = Math.hypot(...a) || 1; return a.map((n) => n / m); };
  const times = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };

  // ---- Colours. Brighter and smoother than the map's
  const TURF = {
    spring: { rough: '#46a945', deep: '#35933f', fair: '#6fcb50', green: '#98e070', leaf: '#35a24a', blossom: '#ffa6c9', sky: '#3f9df0', low: '#cfeeff' }, summer: { rough: '#3f9f41', deep: '#2f8a3b', fair: '#66c34a', green: '#8fdb66', leaf: '#2b9644', blossom: '#4db457', sky: '#2f90ee', low: '#c4e9ff' },
    autumn: { rough: '#9aa53f', deep: '#838f37', fair: '#b4cc50', green: '#c9e06a', leaf: '#4c8a3a', blossom: '#ee6b35', sky: '#4f9fe0', low: '#ffe9cf' }, winter: { rough: '#dcebee', deep: '#c6dbe2', fair: '#b9dfae', green: '#c9eebc', leaf: '#3f7f5a', blossom: '#e9eef2', sky: '#8fc0e6', low: '#f2f8fc' },
  }, PLACE = {
    links: { rough: '#c4b367', deep: '#aa944e', fair: '#97b858', green: '#b7d872', sky: '#759bc3', low: '#dbe6eb' },
    heron: { rough: '#549447', deep: '#346f44', fair: '#79c147', green: '#a4dd68', leaf: '#24724a', sky: '#36a0d6', low: '#cefbf0' },
    pines: { rough: '#b9a461', deep: '#94854e', fair: '#81b152', green: '#a8cf69', leaf: '#246340', sky: '#569dcc', low: '#ffefd3' },
    pacific: { rough: '#94aa59', deep: '#738d47', fair: '#72b957', green: '#a7d873', leaf: '#28684e', sky: '#428fd2', low: '#d6edf2' }, dunes: { rough: '#cdbf78', deep: '#b9aa68' }, highland: { rough: '#6a9f50', deep: '#568744' }, azalea: { rough: '#379a42', deep: '#2b8339', fair: '#62c34b', green: '#93df69' } };
  const paletteOf = (s) => ({ ...TURF[['spring', 'summer', 'autumn', 'winter'][Math.floor((s.month % 12) / 3)]], ...(PLACE[s.site] || {}) });

  // ---- Shapes, built from a few solids. Each corner has a place, a direction and a colour; alpha 0 takes the colour of its copy
  class Shape {
    constructor() { this.v = []; }
    corner(p, n, c) { this.v.push(...p, ...n, c[0], c[1], c[2], c[3] ?? 1); }
    face(a, b, c, k) { const n = unit(cross(sub(b, a), sub(c, a))); for (const p of [a, b, c]) this.corner(p, n, k); }
    ball([x, y, z], [rx, ry, rz], k, seg = 9, rough = 0) {
      const at = (i, j) => { const u = (i % seg) / seg * TAU, v = j / (seg - 3) * Math.PI, n = [Math.cos(u) * Math.sin(v), Math.cos(v), Math.sin(u) * Math.sin(v)], r = 1 + (hash(i % seg, j, rx * 9) - 0.5) * rough; return [[x + n[0] * rx * r, y + n[1] * ry * r, z + n[2] * rz * r], unit([n[0] / rx, n[1] / ry, n[2] / rz])]; };
      for (let j = 0; j < seg - 3; j++) for (let i = 0; i < seg; i++) { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; for (const t of [[0, 1, 2], [0, 2, 3]]) for (const m of t) this.corner(...q[m], k); } return this;
    }
    tube([x, y, z], [u, v, w], r0, r1, k, seg = 7) {
      const d = unit([u - x, v - y, w - z]), a = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), b = cross(d, a), at = (i, end) => { const t = (i % seg) / seg * TAU, n = [0, 1, 2].map((m) => a[m] * Math.cos(t) + b[m] * Math.sin(t)); return [add(end ? [u, v, w] : [x, y, z], n, end ? r1 : r0), n]; };
      for (let i = 0; i < seg; i++) { const q = [at(i, 0), at(i, 1), at(i + 1, 1), at(i + 1, 0)]; for (const t of [[0, 1, 2], [0, 2, 3]]) for (const m of t) this.corner(...q[m], k); for (const [end, r] of [[0, r0], [1, r1]]) if (r > 0) for (const p of [end ? [u, v, w] : [x, y, z], at(i, end)[0], at(i + 1, end)[0]]) this.corner(p, d.map((n) => (end ? n : -n)), k); } return this;
    }
    box([x, y, z], [w, h, d], k) { const P = (i) => [x + (i & 1 ? w : -w) / 2, y + (i & 2 ? h : 0), z + (i & 4 ? d : -d) / 2]; for (const [a, b, c, e] of [[0, 2, 3, 1], [4, 5, 7, 6], [0, 4, 6, 2], [1, 3, 7, 5], [2, 6, 7, 3], [0, 1, 5, 4]]) { this.face(P(a), P(b), P(c), k); this.face(P(a), P(c), P(e), k); } return this; }
    roof([x, y, z], [w, h, d], k) { const a = [x - w / 2, y, z - d / 2], b = [x + w / 2, y, z - d / 2], c = [x + w / 2, y, z + d / 2], e = [x - w / 2, y, z + d / 2], p = [x - w / 2 + d * 0.15, y + h, z], q = [x + w / 2 - d * 0.15, y + h, z]; for (const t of [[a, p, q], [a, q, b], [c, q, p], [c, p, e], [e, p, a], [b, q, c]]) this.face(...t, k); return this; }
  }
  const LEAF = [1, 1, 1, 0], leaf = (n) => [n, n, n, 0], BARK = rgb('#8a5a35'), WHITE = rgb('#fffaf0'), INK = rgb('#26343a');
  const MODELS = {
    // Trunks and limbs only: look.js puts the leaves on
    pine: () => { const q = new Shape().tube([0, -0.05, 0], [0.012, 0.6, 0], 0.046, 0.032, BARK, 9).tube([0.012, 0.6, 0], [0, 1.22, 0], 0.032, 0.014, BARK, 8); for (const [y, a, b, c] of [[0.66, 0.17, 1.02, 0.06], [0.6, -0.17, 0.95, -0.05], [0.5, 0.03, 0.81, 0.17], [0.52, -0.03, 0.77, -0.18]]) q.tube([0.01, y, 0], [a, b, c], 0.018, 0.008, BARK, 5); return q; },
    maple: () => { const q = new Shape().tube([0, -0.05, 0], [0.005, 0.3, 0], 0.052, 0.034, BARK, 9).tube([0.005, 0.3, 0], [0, 0.9, 0], 0.034, 0.012, BARK, 8); for (const [a, b, c] of [[0.2, 0.72, 0.06], [-0.2, 0.74, 0.04], [0.02, 0.69, -0.2], [0.02, 0.67, 0.2]]) q.tube([0, 0.32, 0], [a, b, c], 0.022, 0.009, BARK, 6); return q; },
    birch: () => { const q = new Shape().tube([0, -0.05, 0], [0.03, 1.12, 0], 0.03, 0.012, WHITE, 9); for (let i = 1; i < 9; i++) { const y = i * 0.085 + hash(i, 4) * 0.03, a = 0.0265 - y * 0.014, x = (y + 0.05) * 0.0256; q.tube([x, y, 0], [x, y + 0.007 + hash(i, 5) * 0.008, 0], a + 0.0025, a + 0.0025, INK, 9); } for (const [y, a, b, c] of [[0.56, 0.12, 0.88, 0.05], [0.5, -0.09, 0.9, -0.04]]) q.tube([0.018, y, 0], [a, b, c], 0.012, 0.006, WHITE, 5); return q; },
    ginkgo: () => new Shape().tube([0, -0.05, 0], [0, 0.5, 0], 0.044, 0.028, BARK, 9).tube([0, 0.5, 0], [0, 1.3, 0], 0.028, 0.008, BARK, 7),
    hedge: () => new Shape().tube([-0.2, -0.05, 0], [-0.2, 0.1, 0], 0.02, 0.01, BARK, 5).tube([0.2, -0.05, 0], [0.2, 0.1, 0], 0.02, 0.01, BARK, 5),
    rock: () => new Shape().ball([0.02, 0.07, 0], [0.25, 0.23, 0.21], [...rgb('#8b9491'), 0], 12, 0.2).ball([-0.24, 0.03, 0.12], [0.15, 0.13, 0.14], [...rgb('#7b8583'), 0], 10, 0.22).ball([0.24, 0.02, 0.15], [0.12, 0.1, 0.12], [...rgb('#98a09b'), 0], 10, 0.22),
    flowers: () => new Shape().ball([0, -0.006, 0], [0.5, 0.03, 0.47], rgb('#3a7a2c'), 14, 0.06), bloom: () => new Shape().tube([0, -0.02, 0], [0, 0.02, 0], 0.01, 0.01, BARK, 4), heather: () => new Shape().ball([0, -0.006, 0], [0.5, 0.022, 0.48], rgb('#4c6b34'), 14, 0.08),
    reeds: () => { const q = new Shape(); for (let i = 0; i < 64; i++) { const x = hash(i, 1) * 0.84 - 0.42, z = hash(i, 2) * 0.84 - 0.42, h = 0.09 + hash(i, 3) * 0.1, X = x + (hash(i, 4) - 0.5) * 0.07; q.tube([x, 0, z], [X, h, z], 0.008, 0.0015, [...rgb(i % 2 ? '#7cb84c' : '#5fa043'), 0], 4); if (i % 6 === 0) q.ball([X, h, z], [0.009, 0.024, 0.009], rgb('#9a6a3c'), 6); } return q; },
    lantern: () => new Shape().box([0, 0, 0], [0.16, 0.05, 0.16], rgb('#9aa5aa')).box([0, 0.05, 0], [0.07, 0.15, 0.07], rgb('#aab4b9')).box([0, 0.2, 0], [0.13, 0.09, 0.13], rgb('#ffe28a')).roof([0, 0.29, 0], [0.22, 0.08, 0.22], rgb('#8f9ba1')),
    bell: () => new Shape().box([-0.16, 0, 0], [0.04, 0.42, 0.04], rgb('#c0452e')).box([0.16, 0, 0], [0.04, 0.42, 0.04], rgb('#c0452e')).roof([0, 0.42, 0], [0.5, 0.11, 0.24], rgb('#2f6f4f')).ball([0, 0.27, 0], [0.09, 0.12, 0.09], rgb('#e3ab35')),
    bench: () => new Shape().box([0, 0.045, 0], [0.24, 0.018, 0.08], rgb('#c98b4a')).box([0, 0.08, -0.04], [0.24, 0.045, 0.014], rgb('#c98b4a')).box([-0.09, 0, 0], [0.02, 0.05, 0.07], INK).box([0.09, 0, 0], [0.02, 0.05, 0.07], INK),
    bridge: () => new Shape().box([0, 0.03, 0], [1, 0.035, 0.42], rgb('#b9824a')).box([0, 0.06, 0.2], [1, 0.05, 0.03], rgb('#8f5d32')).box([0, 0.06, -0.2], [1, 0.05, 0.03], rgb('#8f5d32')),
    monument: () => new Shape().box([0, 0, 0], [0.3, 0.14, 0.3], rgb('#c3ccd0')).tube([0, 0.14, 0], [0, 0.4, 0], 0.07, 0.05, rgb('#b98335')).ball([0, 0.46, 0], [0.08, 0.09, 0.08], rgb('#c9933f')),
    peg: () => new Shape().ball([0, 0.012, 0], [0.011, 0.01, 0.011], rgb('#e2452e'), 9),
    ...G.buildings(Shape, rgb), // the clubhouse and the stalls
  };
  const ANY = MODELS.any, OF_TILE = (k) => (MODELS[k] ? k : KINDS[k]?.group === 'Shops' ? 'any' : KINDS[k]?.tall ? 'lantern' : null);

  // ---- Shaders for flat marks and the hole. Light, grass, leaves and sky are in look.js
  const SKY_V = `#version 300 es
    in vec2 pos; out vec2 v; void main(){ v = pos; gl_Position = vec4(pos, .9999, 1.); }`;
  const FLAT_V = `#version 300 es
    in vec3 pos; in vec4 col; uniform mat4 cam; out vec4 vC; void main(){ vC = col; gl_Position = cam * vec4(pos, 1.); }`;
  const FLAT_F = `#version 300 es
    precision mediump float; in vec4 vC; out vec4 o; void main(){ o = vec4(vC.rgb * vC.a, vC.a); }`;

  const WIPE_F = `#version 300 es
    precision lowp float; in vec2 v; out vec4 o; void main(){ o = vec4(v, 0., 1.); }`;

  // ---- The hole. At putting scale the opening matches the capture radius, about 2.53 ball widths.
  const PUTT_SCALE = 0.3, CUP = { wide: G.CUP / PUTT_SCALE, deep: 0.2, ball: 0.042 }, sunk = new WeakMap();
  /** How a holed ball goes in: over the edge, down, off the far wall and to rest on the bottom. One place for each thirtieth of a second. */
  function sink(shot, cup, K) {
    if (sunk.has(shot)) return sunk.get(shot); const R = K * CUP.wide, r = K * CUP.ball, D = K * CUP.deep, p = shot.path, a = p.at(-2) || p.at(-1), b = p.at(-3) || a, out = []; let x = a[0] - cup[0], y = a[1] - cup[1], z = 0, vx = a[0] - b[0], vy = a[1] - b[1], vz = 0, over = false; const pace = clamp(Math.hypot(vx, vy), K * 0.035, R - r);
    for (let i = 0; i < 46; i++) {
      const d = Math.hypot(x, y);
      if (!over && d > R - r) {
        const m = Math.hypot(vx, vy) || 1;
        vx = (vx / m) * 0.35 - (x / d) * 0.65; vy = (vy / m) * 0.35 - (y / d) * 0.65;
        const n = Math.hypot(vx, vy); vx *= pace / n; vy *= pace / n;
      } else {
        over = true; vz -= K * 0.013; z += vz;
        if (z < -D) { z = -D; vz = vz < -K * 0.03 ? -vz * 0.32 : 0; vx *= 0.6; vy *= 0.6; }
      }
      x += vx; y += vy;
      const wall = Math.hypot(x, y);
      if (over && wall > R - r) {
        const nx = x / wall, ny = y / wall, speed = vx * nx + vy * ny;
        x = nx * (R - r); y = ny * (R - r);
        vx = (vx - 1.6 * speed * nx) * 0.6; vy = (vy - 1.6 * speed * ny) * 0.6;
      }
      out.push([cup[0] + x, cup[1] + y, z]);
    } sunk.set(shot, out); return out;
  }
  /** How far a ball has turned by each moment of a shot, so that you can see it spin: backwards in the air, forwards as it rolls. */
  const turned = new WeakMap(); function turning(shot, size) {
    if (turned.has(shot)) return turned.get(shot); const c = G.CLUBS[shot.club], down = G.landing(shot), back = c.putt ? 0 : (0.16 + Math.min(1, c.spin / 1.6) * 0.3) * (1 + (shot.spin || 0) * 0.75), o = new Float32Array(shot.path.length); for (let i = 1; i < o.length; i++) { const p = shot.path[i], q = shot.path[i - 1], d = Math.hypot(p[0] - q[0], p[1] - q[1]), roll = Math.min(0.6, (d / size) * 0.22), t = i < down ? 0 : Math.min(1, (i - down) / 14); o[i] = o[i - 1] + lerp(-back, roll, c.putt ? 1 : t); } turned.set(shot, o); return o;
  }
  /** Heights on a green as colours: blue is low, red is high. t runs from -1 to 1, and 0 is level with the hole. */
  const HEAT = [[0.1, 0.3, 0.95], [0.1, 0.72, 0.98], [0.72, 0.95, 0.42], [1, 0.68, 0.12], [0.93, 0.16, 0.12]], heatOf = (t) => { const v = clamp(t, -1, 1) * 2 + 2, i = Math.min(3, Math.floor(v)); return [0, 1, 2].map((n) => lerp(HEAT[i][n], HEAT[i + 1][n], v - i)); };

  const WATER_DROP = 0.065;
  /** How high the water of each pond lies: level from bank to bank, unless the land falls too far for that, as along a creek. */
  function flood(s, N, lift) {
    const wet = (x, y) => x >= 0 && y >= 0 && x < N && y < N && (s.grid[G.at(x, y)] === 'pond' || s.grid[G.at(x, y)] === 'bridge'), low = new Float32Array(N * N).fill(NaN);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { if (!wet(x, y) || !Number.isNaN(low[y * N + x])) continue; const all = [[x, y]]; low[y * N + x] = 0; let least = 1e9; for (const [a, b] of all) { for (const [u, v] of [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]]) least = Math.min(least, lift(a + u, b + v)); for (const [u, v] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (wet(u, v) && Number.isNaN(low[v * N + u])) { low[v * N + u] = 0; all.push([u, v]); } } for (const [a, b] of all) low[b * N + a] = least; }
    const ponds = new Map(); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = low[y * N + x]; if (Number.isNaN(k)) continue; const id = k.toFixed(3); if (!ponds.has(id)) ponds.set(id, { level: k - WATER_DROP, at: [] }); ponds.get(id).at.push([x + 0.5, y + 0.5]); }
    return Object.assign((x, y, land) => { let best = NaN, near = 9; for (let b = Math.floor(y) - 1; b <= y + 1; b++) for (let a = Math.floor(x) - 1; a <= x + 1; a++) { if (a < 0 || b < 0 || a >= N || b >= N || Number.isNaN(low[b * N + a])) continue; const d = Math.hypot(a + 0.5 - x, b + 0.5 - y); if (d < near) { near = d; best = low[b * N + a]; } } return Math.max(Number.isNaN(best) ? land : best, land - 0.16) - WATER_DROP; }, { ponds: [...ponds.values()] });
  }

  /** Sets the stage on a canvas. Returns null where the browser can't draw in 3D. */
  function stage(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) return null;
    const SLOTS = ['pos', 'dir', 'col', 'put', 'dye'];
    const program = (v, f) => { const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, src); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } SLOTS.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const at = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; at[n] = gl.getUniformLocation(p, n); } return { p, at }; };
    // finish.js keeps the picture while it's being drawn, and smooths its edges, so the screen needs none of that itself
    const look3 = G.look(gl), last = G.finish(gl, look3), blank = look3.tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)), flat = program(FLAT_V, FLAT_F), wipe = program(SKY_V, WIPE_F); let now = null, pass = null; // now: the program that solids go through, for the picture or for a shadow
    const buffer = (data, kind = gl.ARRAY_BUFFER, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, use); return b; }, wire = (slot, n, stride, off, each = 0) => { gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, n, gl.FLOAT, false, stride * 4, off * 4); gl.vertexAttribDivisor(slot, each); };
    const ready = new Map(); // shapes already sent to the graphics card, with room for their copies
    function model(id, make) { if (ready.has(id)) return ready.get(id); const v = new Float32Array(make().v), vao = gl.createVertexArray(); gl.bindVertexArray(vao); buffer(v); wire(0, 3, 10, 0); wire(1, 3, 10, 3); wire(2, 4, 10, 6); const copies = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, copies); wire(3, 4, 8, 0, 1); wire(4, 4, 8, 4, 1); gl.bindVertexArray(null); const m = { vao, copies, n: v.length / 10 }; ready.set(id, m); return m; }
    const skyVao = gl.createVertexArray(); gl.bindVertexArray(skyVao); buffer(new Float32Array([-1, -1, 3, -1, -1, 3])); wire(0, 2, 2, 0); const flatVao = gl.createVertexArray(); gl.bindVertexArray(flatVao); const flatBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, flatBuf); wire(0, 3, 7, 0); wire(2, 4, 7, 3); gl.bindVertexArray(null);
    const EYE4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

    // ---- The course, built when it changes
    let built = null;
    function build(s) {
      const N = G.N, W = N * CELLS, H = (N + STRIP) * CELLS, A = new Uint8Array(W * H * 4), B = new Uint8Array(W * H * 4), raw = Array.from({ length: 7 }, () => new Float32Array(W * H)), slot = { fairway: 0, green: 1, bunker: 2, pond: 3, tee: 4, path: 5, bridge: 3 };
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = (i + 0.5) / CELLS, y = (j + 0.5) / CELLS - STRIP, k = y < 0 ? (x >= G.hallSize(s)[0] && y > -4.2 && y < -2.8 && !s.away ? 'path' : 'rough') : G.lieAt(s, x, y), n = slot[k]; if (n !== undefined) raw[n][j * W + i] = 1; if (y < 0 || G.owned(s, Math.floor(x), Math.floor(y))) raw[6][j * W + i] = 1; }
      // Under a tree or a flower bed the grass is whatever is round it. Then soften, so edges come out as curves
      const blur = (v, r) => { const t = new Float32Array(W * H), o = new Float32Array(W * H), k = 1 / (2 * r + 1); for (let j = 0; j < H; j++) { let n = 0; for (let i = -r; i < W; i++) { n += i + r < W ? v[j * W + i + r] : 0; if (i - r - 1 >= 0) n -= v[j * W + i - r - 1]; if (i >= 0) t[j * W + i] = n * k; } } for (let i = 0; i < W; i++) { let n = 0; for (let j = -r; j < H; j++) { n += j + r < H ? t[(j + r) * W + i] : 0; if (j - r - 1 >= 0) n -= t[(j - r - 1) * W + i]; if (j >= 0) o[j * W + i] = n * k; } } return o; };
      const soft = raw.map((v, n) => blur(blur(v, n === 4 || n === 5 ? 2 : 1), 1)), shade = new Float32Array(W * H), put = {}, drop = (x, y, r, k) => { const cx = x * CELLS, cy = (y + STRIP) * CELLS, R = Math.ceil(r * CELLS); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const a = Math.floor(cx + i), b = Math.floor(cy + j), d = Math.hypot(i, j) / (r * CELLS); if (a < 0 || b < 0 || a >= W || b >= H || d >= 1) continue; const q = b * W + a; shade[q] = Math.max(shade[q], k * (1 - d * d)); } };
      const swell = blur(blur(raw[1], 5), 4), tilted = (x, y) => { const m = sample(swell, x, y); if (m < 0.03) return 0; let best = null, near = 5; for (const h of s.holes) { const c = mid(h.cup), d = Math.hypot(c[0] - x, c[1] - y); if (d < near) { near = d; best = h; } } return best ? clamp(G.elev(s, best, x, y, best.contour?.shared ? best.contour.at : undefined), -0.3, 0.3) * TILT * m * m * (3 - 2 * m) : 0; }; // greens lean the way putts roll, only more so, to be seen
      const sample = (v, x, y) => { const i = clamp(Math.floor(x * CELLS), 0, W - 1), j = clamp(Math.floor((y + STRIP) * CELLS), 0, H - 1); return x < 0 || x >= N || y < -STRIP || y >= N ? 0 : v[j * W + i]; };
      const low = s.away ? 0 : 1, lift = (x, y) => (y < 0 && !s.away ? 0 : G.lift(s, clamp(x, 0, N - 0.01), clamp(y, 0, N - 0.01))) * STEP;
      // How far in from the edge of the water and of the sand each spot is. Both get deeper from there
      const inward = (m) => { const o = new Float32Array(W * H), far = 99, D2 = Math.SQRT2; for (let i = 0; i < W * H; i++) o[i] = m[i] > 0.5 ? far : 0; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const q = j * W + i; if (!o[q]) continue; let n = o[q]; if (i) n = Math.min(n, o[q - 1] + 1); if (j) { n = Math.min(n, o[q - W] + 1); if (i) n = Math.min(n, o[q - W - 1] + D2); if (i < W - 1) n = Math.min(n, o[q - W + 1] + D2); } o[q] = n; } for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) { const q = j * W + i; if (!o[q]) continue; let n = o[q]; if (i < W - 1) n = Math.min(n, o[q + 1] + 1); if (j < H - 1) { n = Math.min(n, o[q + W] + 1); if (i) n = Math.min(n, o[q + W - 1] + D2); if (i < W - 1) n = Math.min(n, o[q + W + 1] + D2); } o[q] = n; } for (let i = 0; i < W * H; i++) o[i] /= CELLS; return blur(o, 1); };
      const lake = inward(soft[3]), pit3 = inward(soft[2]), lip = blur(blur(raw[2], 2), 2), level = flood(s, N, lift);
      const height = (x, y) => {
        const e = Math.max(-x, x - N, y - N, -STRIP - y), wet = clamp(sample(soft[3], x, y) * 1.6 - 0.3, 0, 1), rim = sample(lip, x, y), land = lift(x, y) + tilted(x, y);
        const sand = smooth(0, 0.42, sample(pit3, x, y)) * 0.08 - smooth(0.03, 0.3, rim) * (1 - smooth(0.42, 0.7, rim)) * (1 - clamp(sample(soft[1], x, y) * 3, 0, 1)) * 0.022;
        return lerp(land - sand, wet > 0 ? level(x, y, land) : 0, wet) - (low && e > 0 ? Math.min(0.5, e * 0.07 + Math.max(0, e - 1.5) * 0.6) : 0);
      };
      const edge = s.coast ? 0 : s.away ? FRINGE : BEACH, WILD = s.site === 'links' ? 0 : edge;
      const stand = (id, x, y, turn, size, dye = [1, 1, 1]) => (put[id] ||= []).push({ x, z: y, y: height(x, y), turn, size, dye }), C = paletteOf(s), coat = G.coatOf(s);
      const plant = (k, x, y, px, py) => { const v = 0.9 + hash(px, py) * 0.22, sunny = TREES.has(k) && !coat.snow && coat.leaf[k] !== '#ff9dbd' ? hash(px, py, 13) ** 1.5 : 0, leaf = G.lin(coat.leaf[k]).map((c, i) => c * (0.92 + hash(py, px) * 0.28) * (1 + sunny * [0.75, 0.22, -0.15][i])); stand(k, x, y, hash(px, py, 2) * TAU, TREES.has(k) ? v * (KINDS[k].tall / 1.4) : 1); put[k].at(-1).leaf = leaf; put[k].at(-1).form = hash(px, py, 11) < 0.55 ? 1 : 0; drop(x + 0.1, y + 0.08, TREES.has(k) ? 0.6 : 0.5, TREES.has(k) ? 1 : 0.55); };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = s.grid[G.at(x, y)], id = OF_TILE(k); if (!id) continue; if (TREES.has(k) || k === 'hedge') plant(k, x + 0.5, y + 0.5, x, y); else { const side = k === 'bridge' && s.grid[G.at(x, Math.max(0, y - 1))] === 'bridge' ? Math.PI / 2 : 0; if (k === 'flowers') for (let i = 0; i < 9; i++) { const a = i * 2.4 + hash(x, y, 8) * 6, r = Math.sqrt(i / 9) * 0.38; stand('bloom', x + 0.5 + Math.cos(a) * r, y + 0.5 + Math.sin(a) * r * 0.92, a, 0.85 + hash(x + i, y) * 0.4); put.bloom.at(-1).leaf = G.BLOOMS[(i + Math.floor(hash(x, y, 9) * 5)) % 5].map((c) => c * (coat.snow ? 0.8 : 1)); } stand(id, x + 0.5, y + 0.5, k === 'bridge' ? side : KINDS[k].group === 'Shops' ? 0 : Math.floor(hash(x, y) * 4) * Math.PI / 2, 1); if (coat.tint[id]) put[id].at(-1).dye = coat.tint[id]; if (k === 'heather') put[id].at(-1).leaf = G.lin(coat.leaf.heather); if (KINDS[k].tall) drop(x + 0.58, y + 0.56, 0.5, 0.8); } }
      if (s.away) for (let y = -WILD; y < N + WILD; y++) for (let x = -WILD; x < N + WILD; x++) if ((x < 0 || y < (s.away ? -1 : 0) || x >= N || y >= N) && hash(x, y, 5) < 0.62) plant('pine', x + 0.3 + hash(x, y, 6) * 0.4, y + 0.3 + hash(x, y, 7) * 0.4, x, y);
      const [hw, hd] = G.hallSize(s); stand('club', hw / 2, -Math.min(hd, 6) / 2 - 0.6, 0, clamp(hw / 3.4, 1, 2.2)); for (const h of s.holes) for (const i of [-1, 1]) { const [x, y] = mid(h.tee), p = G.pointOn(h, 0.06), a = Math.atan2(p[1] - y, p[0] - x); stand('peg', x + Math.cos(a) * 0.06 - Math.sin(a) * 0.31 * i, y + Math.sin(a) * 0.06 + Math.cos(a) * 0.31 * i, 0, 1); }
      const dark = blur(shade, 1); for (let i = 0; i < W * H; i++) { const p = i * 4; A[p] = soft[0][i] * 255; A[p + 1] = soft[1][i] * 255; A[p + 2] = soft[2][i] * 255; A[p + 3] = soft[3][i] * 255; B[p] = soft[4][i] * 255; B[p + 1] = soft[5][i] * 255; B[p + 2] = Math.min(1, dark[i]) * 255; B[p + 3] = soft[6][i] * 255; }
      const deep = new Uint8Array(W * H * 4); for (let i = 0; i < W * H; i++) { deep[i * 4] = Math.min(1, lake[i] / 1.5) * 255; deep[i * 4 + 1] = Math.min(1, pit3[i] / 1.5) * 255; }
      const sheet = (data, old) => { const t = old || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
      const x0 = -edge, y0 = -STRIP - edge, w = (N + edge * 2) * GRID + 1, h = (N + STRIP + edge * 2) * GRID + 1, v = new Float32Array(w * h * 6), z = new Float32Array(w * h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) z[j * w + i] = height(x0 + i / GRID, y0 + j / GRID); for (let j = 0, p = 0; j < h; j++) for (let i = 0; i < w; i++, p += 6) { const q = j * w + i, n = unit([(z[j * w + Math.max(0, i - 1)] - z[j * w + Math.min(w - 1, i + 1)]) * GRID / 2, 1, (z[Math.max(0, j - 1) * w + i] - z[Math.min(h - 1, j + 1) * w + i]) * GRID / 2]); v.set([x0 + i / GRID, z[q], y0 + j / GRID, ...n], p); }
      const net = G.patches(v, w - 1, h - 1, 16, 16, (i, j) => { const q = j * w + i; return [q, q + w, q + 1, q + 1, q + w, q + w + 1]; });
      const old = built, vao = old?.vao || gl.createVertexArray(); gl.bindVertexArray(vao); if (old) { gl.deleteBuffer(old.vb); gl.deleteBuffer(old.ib); } const vb = buffer(v); wire(0, 3, 6, 0); wire(1, 3, 6, 3); const ib = buffer(net.idx, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null);
      const ground = (x, y) => { const a = clamp((x - x0) * GRID, 0, w - 1.001), b = clamp((y - y0) * GRID, 0, h - 1.001), i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, q = j * w + i; return f + g < 1 ? z[q] + (z[q + 1] - z[q]) * f + (z[q + w] - z[q]) * g : z[q + w + 1] + (z[q + w] - z[q + w + 1]) * (1 - f) + (z[q + 1] - z[q + w + 1]) * (1 - g); };
      if (old?.sheet) { gl.deleteBuffer(old.sheet.vb); gl.deleteVertexArray(old.sheet.vao); } built = { s, rev: s.rev, sheet: null, cups: String(s.holes.map((h) => h.cup)), month: s.month, N, W, H, turf: sheet(A, old?.turf), more: sheet(B, old?.more), bed: sheet(deep, old?.bed), A, B, vao, vb, ib, pieces: net.pieces, put, ground, C, coat, plan: null, ponds: s.coast ? [] : level.ponds, hill: look3.hills(z, w, h, old?.hill), lay: [x0, y0, GRID, 0], box: [x0, y0, N + edge, N + edge], dark: null };
    }
    const fresh = (s) => { if (!built || built.s !== s || built.rev !== s.rev || Math.floor(built.month / 3) !== Math.floor(s.month / 3) || built.N !== G.N || built.cups !== String(s.holes.map((h) => h.cup))) build(s); return built; };
    /** The green you're on, coloured by height with a grid laid over it. Kept until the course changes. */
    function sheetOf(b, e) {
      if (b.sheet?.id === e.hole) return b.sheet; if (b.sheet) { gl.deleteBuffer(b.sheet.vb); gl.deleteVertexArray(b.sheet.vao); } const C2 = 0.1, M = 90, x0 = Math.round(e.cup[0] / 0.3) * 0.3 - (M * C2) / 2, y0 = Math.round(e.cup[1] / 0.3) * 0.3 - (M * C2) / 2, on = (x, y) => { const a = x * CELLS - 0.5, c = (y + STRIP) * CELLS - 0.5, i = Math.floor(a), j = Math.floor(c), f = a - i, g = c - j, A = (p, q) => (p < 0 || q < 0 || p >= b.W || q >= b.H ? 0 : b.A[(q * b.W + p) * 4 + 1]); const v = (lerp(lerp(A(i, j), A(i + 1, j), f), lerp(A(i, j + 1), A(i + 1, j + 1), f), g) / 255 - 0.42) / 0.2; return clamp(v, 0, 1); };
      const grid = [], v = []; let most = 0.03; for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { const x = x0 + i * C2, y = y0 + j * C2, a = on(x, y), z = a > 0 ? e.elev(x, y) : 0; if (a > 0.5) most = Math.max(most, Math.abs(z)); grid.push([x, y, a, z]); } { const mine = new Uint8Array(grid.length), mid2 = (M / 2) * (M + 2), todo = [mid2]; mine[mid2] = 1; while (todo.length) { const i = todo.pop(), x = i % (M + 1); for (const [n, ok] of [[i - 1, x > 0], [i + 1, x < M], [i - M - 1, i > M], [i + M + 1, i < grid.length - M - 1]]) if (ok && !mine[n] && grid[n][2] > 0) { mine[n] = 1; todo.push(n); } } most = 0.03; grid.forEach((q, i) => { if (!mine[i]) q[2] = 0; else if (q[2] > 0.5) most = Math.max(most, Math.abs(q[3])); }); } // only the green round this hole, not the one next door
      const im = document.createElement('canvas'); im.width = im.height = M + 1; const q = im.getContext('2d'), d = q.createImageData(M + 1, M + 1);
      const points = grid.map(([x, y, a, z], i) => { const c = heatOf(z / most); d.data.set([c[0] * 255, c[1] * 255, c[2] * 255, a * 205], i * 4); return [x, b.ground(x, y) + 0.003, y, ...c, a * 0.66]; }); q.putImageData(d, 0, 0);
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const p = [0, 1, M + 1, M + 2].map((n) => points[j * (M + 1) + i + n]); if (!p.some((n) => n[6] > 0)) continue; v.push(...p[0], ...p[1], ...p[2], ...p[1], ...p[3], ...p[2]); }
      const thin = 0.007; for (let j = 0; j <= M; j += 3) for (let i = 0; i < M; i++) for (const k of [0, 1]) { const at = (n) => (k ? points[n * (M + 1) + j] : points[j * (M + 1) + n]), a = at(i), c = at(i + 1); if (a[6] + c[6] < 0.2) continue; const w = (p, o) => [p[0] + (k ? o : 0), p[1] + 0.002, p[2] + (k ? 0 : o), 1, 1, 1, p[6] * 0.75]; v.push(...w(a, thin), ...w(a, -thin), ...w(c, -thin), ...w(a, thin), ...w(c, -thin), ...w(c, thin)); }
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = buffer(new Float32Array(v)); wire(0, 3, 7, 0); wire(2, 4, 7, 3); gl.bindVertexArray(null); return (b.sheet = { id: e.hole, vao, vb, n: v.length / 7, im, x0: x0 - C2 / 2, y0: y0 - C2 / 2, wide: (M + 1) * C2 });
    }

    // ---- The camera
    const view = { eye: [0, 1, 0], at: [1, 0, 0], set: false, held: 0 }; let proj, sight = EYE4, size = [1, 1], flatList = [];
    const look = (eye, at) => { const f = unit(sub(at, eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f); view.f = f; view.r = r; view.u = u; return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1]); };
    /** Where a point in the world falls on the screen, or null when it's behind us. */
    const spot = (x, y, z) => { const c = [0, 1, 3].map((r) => sight[r] * x + sight[4 + r] * y + sight[8 + r] * z + sight[12 + r]); return c[2] > 0 ? [(c[0] / c[2] * 0.5 + 0.5) * size[0], (0.5 - c[1] / c[2] * 0.5) * size[1], c[2]] : null; };
    function film(e, dt, ground, put) {
      const was = view.set && { eye: view.eye, at: view.at, lens: view.lens, up: view.up }; view.moving = false;
      const cup0 = e.cup, F = [Math.cos(e.angle), 0, Math.sin(e.angle)], R = [-F[2], 0, F[0]], K = e.scale, near = Math.pow(0.8, e.closer || 0), [bx, by] = e.from, wide = size[0] / size[1], tall = wide < 0.8 ? 1.5 : 1; let eye, at, pace = 5;
      const field = Math.tan(0.44 * (wide < 0.8 ? 1.15 : 1));
      const behind = () => {
        // Keep tails and wings inside a narrow view and the cap below the scorecard on short screens.
        const room = e.floor && wide >= 0.8 ? clamp((e.floor - 6) / size[1], 0.16, 1) : 1;
        const fit = e.player ? Math.max(1.5 / wide, 0.56 / room) / field : 0;
        if (e.putt) {
          // Sight straight down the putter face. Keep the framing steady when only power changes.
          const zoom = clamp(near, 0.7, 1.5), back = K * Math.max(wide < 0.8 ? 3.6 : 2.9, fit) * zoom;
          const eye = add([bx, 0, by], F, -back), at = add([bx, 0, by], F, Math.min(G.span(e.from, cup0), K * 3));
          eye[1] = Math.max(ground(bx, by), ground(eye[0], eye[2])) + back * 0.42;
          at[1] = ground(at[0], at[2]) + K * 0.09;
          return [eye, at];
        }
        const distance = wide < 0.8 ? 3.1 : 2.85, back = K * Math.max(distance * tall, fit) * near;
        const side = K * (wide < 0.8 ? -0.02 : 0.5), p = [bx - F[0] * back + R[0] * side, 0, by - F[2] * back + R[2] * side];
        p[1] = Math.max(ground(bx, by), ground(p[0], p[2])) + back * 1.6 / distance;
        const on = Math.min(e.far, K * 9), t = [bx + F[0] * on, 0, by + F[2] * on]; t[1] = lerp(ground(bx, by), ground(t[0], t[2]), 0.75) - K * 0.35;
        return [p, t];
      };
      // A cut of its own, or null for the usual view. We jump when a cut starts or ends, and glide everywhere else
      e.near = near; const clear = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1; for (const id in put) { const tree = TREES.has(id), wide2 = tree ? 0.4 : id === 'club' ? 2.4 : KINDS[id]?.group === 'Shops' || KINDS[id]?.tall > 0.4 ? 0.45 : 0; if (wide2) for (const q of put[id]) { const x = q.x - a[0], y = q.z - a[1], t = clamp((x * dx + y * dy) / l, 0, 1); if (Math.hypot(x - dx * t, y - dy * t) < wide2) return false; } } return true; };
      const bare = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; for (const id in put) if (id !== 'bloom') for (const q of put[id]) { const x = q.x - a[0], y = q.z - a[1], on = x * u[0] + y * u[1]; if (on > -0.3 && on < d * 0.75 && Math.abs(y * u[0] - x * u[1]) < 0.35 + on * 0.3) return false; } return true; };
      const cut = G.cameras?.pick(e, { ground, field, wide, clear, bare }) || null, jump = (cut?.id || '') !== (view.cut?.id || '') && !!(cut?.hard || view.cut?.hard); view.cut = cut; if (jump) { view.set = false; view.up = undefined; view.lens = cut?.lens || 1; }
      if (cut) { ({ eye, at, pace } = cut); } else if (e.fixedPutt) {
        // Keep the entire address view, including its HUD offset, unless the viewport changes.
        if (view.set && view.wide === wide) return;
        view.set = false;
        [eye, at] = behind();
      } else if (e.eyes) { // looking about: from where you stand, or round the flag
        const { yaw, pitch, far } = e.eyes, D = [Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)]; pace = 9;
        if (e.eyes.at === 'green') { const d = 2.1 * far * (wide < 0.8 ? 1.4 : 1); eye = [cup0[0] - D[0] * d, ground(...cup0) + D[1] * d, cup0[1] - D[2] * d]; at = [cup0[0], ground(...cup0), cup0[1]]; } else { eye = [bx, ground(bx, by) + K * 1.9, by]; at = add(eye, D, 2); }
      } else if (e.ball && e.putt) {
        // Hold through impact, then track along the stroke axis so a break or lip-out never spins the camera.
        [eye, at] = behind();
        const [x, y] = e.ball, follow = ease((e.strokeAt - 4) / 20);
        const ahead = (cup0[0] - x) * F[0] + (cup0[1] - y) * F[2];
        const close = ease(1 - Math.max(0, ahead) / (K * 3.5)), zoom = clamp(near, 0.8, 1.35);
        const back = K * lerp(2.55 * zoom, 1.8, close);
        const chase = add([x, 0, y], F, -back);
        chase[1] = Math.max(ground(x, y), ground(chase[0], chase[2])) + K * lerp(0.95 * zoom, 1.05, close);
        const target = add([x, 0, y], F, K * lerp(1.65, 0.1, close));
        target[1] = ground(target[0], target[2]) + K * lerp(0.08, 0, close);
        eye = eye.map((v, i) => lerp(v, chase[i], follow));
        at = at.map((v, i) => lerp(v, target[i], follow));
        pace = 7;
      } else if (e.ball && e.shot && e.at >= 0) { // hold the eye through impact, but follow the launch immediately
        const [x, y, z] = e.ball, g = ground(x, y) + z, p = e.shot.path, a = p[0], b = p.at(-1), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, back2 = e.shot.events.some(([f, what]) => f < 16 && ['knock', 'tree'].includes(what)), U = back2 ? F : [(b[0] - a[0]) / d, 0, (b[1] - a[1]) / d]; // off a tree it may come back past us: keep looking the way it was hit
        if (e.at < 16) { [eye] = behind(); at = [x + U[0] * 0.45, g, y + U[2] * 0.45]; pace = 9; }
        else { const back = 1.15 * near * tall, end = clamp((e.at - p.length * 0.55) / (p.length * 0.45), 0, 1), q = back * (1 - end * 0.35); eye = [x - U[0] * q + U[2] * 0.12, 0, y - U[2] * q - U[0] * 0.12]; eye[1] = Math.max(ground(eye[0], eye[2]) + 0.16, lerp(g + 0.3, ground(x, y) + 0.55, end)); at = [x + U[0] * 0.5, lerp(g, ground(x, y), 0.4), y + U[2] * 0.5]; pace = 3.2; }
      } else [eye, at] = behind();
      if (!view.set || Math.hypot(...sub(view.eye, eye)) > (e.ball ? 99 : 14)) { view.eye = eye; view.at = at; view.set = true; } const k = 1 - Math.exp(-dt * pace); view.eye = view.eye.map((n, i) => n + (eye[i] - n) * k); view.at = view.at.map((n, i) => n + (at[i] - n) * Math.min(1, k * 1.25)); view.eye[1] = Math.max(view.eye[1], ground(view.eye[0], view.eye[2]) + 0.06);
      view.lens = lerp(view.lens || 1, e.eyes?.at === 'ball' ? e.eyes.far * 1.15 : cut?.lens || 1, k); const t = field * view.lens, n = 0.02, f = 420; proj = new Float32Array([1 / (t * wide), 0, 0, 0, 0, 1 / t, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]); const place = look(view.eye, view.at); sight = times(proj, place);
      // Release the panel offset at impact. A steep launch can outrun the smoothed camera.
      const flying = !cut?.hard && e.ball && e.shot && !e.putt && e.at >= 0, [hx, hy, height = 0] = e.ball || e.from;
      const here = spot(hx, ground(hx, hy) + (flying ? height : 0), hy);
      const want = !flying && !cut?.hard && here && e.floor && !e.eyes ? clamp((here[1] - e.floor) / size[1] * 2, 0, 0.9) : 0;
      view.up = lerp(view.up ?? want, want, 1 - Math.exp(-dt * 4));
      if (flying && here) view.up = Math.min(view.up, 2 * (here[1] / size[1] - 0.12));
      proj[9] = -view.up; sight = times(proj, place); view.t = t; view.wide = wide;
      // Still on its way? A few thousandths of a tile a second can't be seen
      view.moving = !!was && (Math.hypot(...sub(view.eye, was.eye)) + Math.hypot(...sub(view.at, was.at)) + Math.abs(view.lens - was.lens) + Math.abs(view.up - was.up)) / Math.max(dt, 1e-3) > 0.02;
    }

    // ---- Flat things lying on the grass or hanging in the air
    const tri = (a, b, c, k) => { for (const p of [a, b, c]) flatList.push(...p, ...k); };
    function ribbon(points, width, colour) {
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i], t = i / points.length;
        const side = unit(cross(sub(b, a), sub(view.eye, a))), w = width * (0.25 + 0.75 * t) / 2;
        const k = [colour[0], colour[1], colour[2], colour[3] * t];
        tri(add(a, side, w), add(a, side, -w), add(b, side, -w), k);
        tri(add(a, side, w), add(b, side, -w), add(b, side, w), k);
      }
    }
    /** A streak of light: bright along its middle and soft at the edges, thinner towards its tail. wide: how wide it is at a point. */
    function streak(points, wide, [r, g, b, a]) {
      const last2 = points.length - 1, edge = points.map((p, i) => { const q = points[Math.min(last2, i + 1)], o = points[Math.max(0, i - 1)], t = i / last2; return [p, unit(cross(sub(q, o), sub(view.eye, p))), (wide(p) * (0.2 + 0.8 * t)) / 2, a * Math.pow(t, 1.3)]; });
      for (let i = 1; i <= last2; i++) { const [p, u, w, k] = edge[i - 1], [q, v, x, m] = edge[i]; for (const s of [-1, 1]) flatList.push(...p, r, g, b, k, ...q, r, g, b, m, ...add(p, u, w * s), r, g, b, 0, ...add(p, u, w * s), r, g, b, 0, ...q, r, g, b, m, ...add(q, v, x * s), r, g, b, 0); }
    }
    const ring = (x, y, r, ground, up, n = 40) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, p = x + Math.cos(a) * r, q = y + Math.sin(a) * r; return [p, ground(p, q) + up, q]; });
    function disc(x, y, r, k, ground, up, n = 20, soft = false) { const e = ring(x, y, r, ground, up, n), c = [x, ground(x, y) + up, y]; e.forEach((p, i) => { const q = e[(i + 1) % n]; if (!soft) return tri(c, q, p, k); flatList.push(...c, ...k, ...q, k[0], k[1], k[2], 0, ...p, k[0], k[1], k[2], 0); }); }
    function flush(bright) { if (!flatList.length) return; const v = new Float32Array(flatList); gl.useProgram(flat.p); gl.uniformMatrix4fv(flat.at.cam, false, sight); gl.bindVertexArray(flatVao); gl.bindBuffer(gl.ARRAY_BUFFER, flatBuf); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, bright ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, v.length / 7); gl.depthMask(true); gl.disable(gl.BLEND); flatList = []; }

    /** Cuts the hole into the green: a way through the grass, then the walls and the floor below it. */
    function pit([x, y], R, D, ground, up) {
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); gl.colorMask(false, false, false, false); disc(x, y, R, [0, 0, 0, 1], ground, up, 36); flush();
      gl.stencilFunc(gl.EQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.depthFunc(gl.ALWAYS); gl.useProgram(wipe.p); gl.bindVertexArray(skyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS); gl.colorMask(true, true, true, true);
      const n = 36, g = ground(x, y), floor2 = g - D, lip = 0.2, P = (i, h) => { const a = (i / n) * TAU, u = x + Math.cos(a) * R, v = y + Math.sin(a) * R; return [u, h > 0 ? ground(u, v) + up : lerp(g, floor2, -h), v]; }, paint = (a, b, c, d, k, m) => { for (const [p, q] of [[a, k], [b, k], [c, m], [b, k], [d, m], [c, m]]) flatList.push(...p, ...q); };
      for (let i = 0; i < n; i++) flatList.push(x, floor2, y, 0.16, 0.19, 0.2, 1, ...P(i, -1), 0.07, 0.09, 0.1, 1, ...P(i + 1, -1), 0.07, 0.09, 0.1, 1);
      for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TAU, cos = Math.cos(a), sin = Math.sin(a); if ((view.eye[0] - x - cos * R) * cos + (view.eye[2] - y - sin * R) * sin > 0) continue; const s = 0.62 + 0.38 * clamp(cos * 0.7 + sin * 0.7, -0.6, 1), E = [0.36 * s, 0.25 * s, 0.14 * s, 1], W = [0.97 * s, 0.97 * s, 0.94 * s, 1], B = [0.34 * s, 0.37 * s, 0.38 * s, 1]; paint(P(i, 1), P(i + 1, 1), P(i, -lip), P(i + 1, -lip), E, E); paint(P(i, -lip), P(i + 1, -lip), P(i, -1), P(i + 1, -1), W, B); }
      flush(); gl.disable(gl.STENCIL_TEST);
      const rim = ring(x, y, R * 1.08, ground, up, n), white = [1, 1, 1, 0.95];
      for (let i = 0; i < n; i++) paint(P(i, 1), P(i + 1, 1), rim[i], rim[(i + 1) % n], white, white);
      flush();
    }

    // ---- Drawing solids
    function copies(m, list, own = EYE4, sway = 0) { if (!list.length) return; const v = new Float32Array(list.length * 8); list.forEach((q, i) => v.set([q.x, q.y, q.z, q.turn || 0, q.dye[0], q.dye[1], q.dye[2], q.size], i * 8)); gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.copies); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); gl.uniformMatrix4fv(now.at.own, false, own); gl.uniform1f(now.at.sway, sway); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, list.length); }
    const ROD = model('rod', () => new Shape().tube([0, 0, 0], [0, 1, 0], 1, 1, LEAF, 9)), BALL = model('ball', () => new Shape().ball([0, 0, 0], [1, 1, 1], LEAF, 14)), MARKED = model('marked', () => { const q = new Shape().ball([0, 0, 0], [1, 1, 1], LEAF, 20); for (let i = 0; i < q.v.length; i += 10) { const [a, b, c] = q.v.slice(i + 3, i + 6); if (Math.abs(b) < 0.17) q.v.splice(i + 6, 4, 0.93, 0.22, 0.18, 1); else if (b > 0.9 || Math.hypot(a - 0.7, c) < 0.35) q.v.splice(i + 6, 4, 0.13, 0.42, 0.85, 1); } return q; }), CLOTH = model('cloth', () => { const q = new Shape(); for (let i = 0; i < 8; i++) for (const s of [1, -1]) { const a = i / 8, b = (i + 1) / 8, P = (t, v) => [t, v ? 1 - t * 0.28 : t * 0.28, 0]; const v = s > 0 ? [P(a, 0), P(b, 0), P(b, 1), P(a, 0), P(b, 1), P(a, 1)] : [P(a, 0), P(b, 1), P(b, 0), P(a, 0), P(a, 1), P(b, 1)]; for (const p of v) q.corner(p, [0, 0.2, s], LEAF); } return q; });
    const blob = (p, [rx, ry, rz], dye, turn = 0) => { const c = Math.cos(turn), s = Math.sin(turn); copies(BALL, [{ ...HERE[0], dye }], new Float32Array([rx * c, 0, -rx * s, 0, 0, ry, 0, 0, rz * s, 0, rz * c, 0, ...p, 1])); };
    const HERE = [{ x: 0, y: 0, z: 0, turn: 0, size: 1, dye: [1, 1, 1] }];
    /** A rod between two points, and a ball at one. */
    function rod(a, b, r, dye, r2 = r) { const d = sub(b, a), len = Math.hypot(...d) || 1e-5, u = d.map((n) => n / len), s = unit(cross(u, Math.abs(u[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])), t = cross(s, u); copies(ROD, [{ ...HERE[0], dye }], new Float32Array([s[0] * r, s[1] * r, s[2] * r, 0, ...d, 0, t[0] * r2, t[1] * r2, t[2] * r2, 0, ...a, 1])); }
    /** The ball, turned by an angle about the way it's going, with a stripe round it that shows the spin. */
    const ballAt = (p, r, way, a) => { const X = [-Math.sin(way), 0, Math.cos(way)], c = Math.cos(a), s = Math.sin(a), Y = [Math.cos(way) * s, c, Math.sin(way) * s], Z = cross(X, Y), o = (q) => q.map((n) => n * r); copies(MARKED, HERE, new Float32Array([...o(Y), 0, ...o(X), 0, ...o(Z), 0, ...p, 1])); };
    function translucentGolfer(draw) {
      // Blend only the nearest surface so overlapping limbs and the back of the cap don't darken the figure.
      gl.colorMask(false, false, false, false); draw();
      gl.colorMask(true, true, true, true); gl.depthFunc(gl.EQUAL);
      gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 0.45); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
      draw();
      gl.disable(gl.BLEND); gl.depthFunc(gl.LESS);
    }
    /**
     * A golfer. p: feet. front: the way the body points. aimed: the way the shot goes, or null when not standing to the ball.
     * how: the putter's swing, the full swing and where the feet are, see `pose` in figure.js.
     */
    const poses = new Map(), met = new Set(); // poses: worked out once for each picture, though shadows, water and the picture itself all ask. Far off, one does for two pictures. met: everyone ready to be drawn
    function golfer(name, p, K, front, aimed, mood, time, club = 0, how = {}) {
      const F = G.figure, size = K * F.size(name), from = Math.hypot(...sub(view.eye, p)), far = !how.feet && from > K * 5, putting = aimed && club === G.PUTTER && how.putt !== null;
      const key = how.feet ? 'player' : `${name}|${p[0]}|${p[2]}|${far}`, had = poses.get(key); let pose = had && had.mood === mood && Math.abs(time - had.time) < (far ? 0.03 : 1e-9) ? had : null; if (!pose) { pose = F.pose({ who: name, far, clock: time + (how.feet ? 0 : p[0] * 3.1 + p[2] * 1.7), club, putt: putting ? how.putt : null, swing: how.swing, mood: aimed ? '' : mood || 'wait', ballY: aimed ? clamp((how.ballY || 0) / size, -0.35, 0.35) : 0, r: (how.r || K * 0.042) / size, feet: how.feet?.map((y) => clamp(y / size, -0.3, 0.3)) }); Object.assign(pose, { hoses: pose.hoses.slice(), mood, time }); poses.set(key, pose); }
      const draw = () => { if (look3.figure(name, far, pass, pose, club, p, aimed ? [-aimed[2], 0, aimed[0]] : front, size)) met.add(`${name}|${far}`); }; if (putting && pass[0] === 'figure') translucentGolfer(draw); else draw(); now = look3.use(pass[0] === 'figure' ? 'solid' : 'solidDark', ...pass.slice(1)); if (how.feet && aimed) view.club = add(add([p[0], p[1] + pose.tip[1] * size, p[2]], [-aimed[2], 0, aimed[0]], pose.tip[0] * size), [aimed[0], 0, aimed[2]], pose.tip[2] * size);
    }
    const seaAt = (s) => (s.coast ? -5 * STEP - WATER_DROP - 0.005 : -0.11), FAR = G.landmarks(Shape, rgb);
    /** The course itself, or as much of it as is in the picture. */
    function turf(b, sets, cam) { look3.use('land', ...sets); gl.bindVertexArray(b.vao); for (const [at, n] of G.inView(cam, b.pieces)) gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, at * 4); }
    /** Lighthouses, villages and boats beyond the course. Boats ride the swell and windmills turn. */
    function landmarks(marks, sets, time) {
      now = look3.use('solid', ...sets); for (const [id, list] of Object.entries(marks)) { const seen = list.filter((q) => (q.x - view.eye[0]) * view.f[0] + (q.z - view.eye[2]) * view.f[2] > -3); if (!seen.length) continue; if (id === 'boat') { copies(model('far boat', FAR.boat), seen.map((q) => ({ ...q, y: q.y + Math.sin(time * 0.9 + q.x) * 0.03, turn: q.turn + Math.sin(time * 0.35 + q.z) * 0.12 }))); continue; } copies(model(`far ${id}`, FAR[id]), seen); if (id === 'windmill') { const a = time * 0.5, c = Math.cos(a), n = Math.sin(a); copies(model('far sails', FAR.sails), seen, new Float32Array([c, n, 0, 0, -n, c, 0, 0, 0, 0, 1, 0, 0, 1.72, 0.6, 1])); } }
    }
    /** Flashes of light: the path of the club, the strike, and where the ball comes down. */
    const still = matchMedia('(prefers-reduced-motion: reduce)'), swish = []; function lights(e, K, ground, time) {
      const at = e.at, from = e.from, flash = (p, r, k, points = 0) => { const n = points ? points * 2 : 20; for (let i = 0; i < n; i++) { const P = (j) => { const a = (j / n) * TAU + 0.4, q = points && j % 2 ? r * 0.22 : r; return p.map((v, m) => v + (view.r[m] * Math.cos(a) + view.u[m] * Math.sin(a)) * q); }; flatList.push(...p, ...k, ...P(i), k[0], k[1], k[2], 0, ...P(i + 1), k[0], k[1], k[2], 0); } };
      const hoop = ([x, y], r, w, k) => { const a = ring(x, y, Math.max(0.001, r - w), ground, K * 0.03), b = ring(x, y, r, ground, K * 0.03), c = ring(x, y, r + w, ground, K * 0.03), o = [k[0], k[1], k[2], 0]; for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; for (const q of [a, c]) flatList.push(...q[i], ...o, ...b[i], ...k, ...q[j], ...o, ...q[j], ...o, ...b[i], ...k, ...b[j], ...k); } };
      if (e.shot && !e.putt && view.club && at > -7 && at < 9) { swish.push([time, view.club]); while (swish.length && time - swish[0][0] > 0.11) swish.shift(); if (swish.length > 2 && (e.full?.down > 0.45 || at >= 0)) { const pts = [], N2 = swish.length - 1; for (let i = 0; i < N2; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map((k) => swish[clamp(i + k, 0, N2)][1]); for (let t = 0; t < 1; t += 0.25) pts.push(b.map((v, m) => 0.5 * (2 * v + (c[m] - a[m]) * t + (2 * a[m] - 5 * v + 4 * c[m] - d[m]) * t * t + (3 * v - a[m] - 3 * c[m] + d[m]) * t * t * t))); } ribbon(pts, K * 0.16, [1, 0.97, 0.8, 0.42 * clamp(1.5 - at / 6, 0, 1)]); } } else swish.length = 0;
      if (e.shot && !e.putt && at >= 0 && at < 10) { const k = at / 10, p = [from[0], ground(...from) + K * 0.04, from[1]]; flash(p, K * (0.1 + k * 0.45), [1, 0.86, 0.7, (1 - k) ** 1.5], 8); flash(p, K * (0.16 + k * 0.26), [1, 0.8, 0.4, (1 - k) * 0.6]); hoop(from, K * (0.1 + k * 0.6), K * 0.06, [1, 0.9, 0.85, (1 - k) * 0.5]); }
      if (e.shot && !e.putt) { const d = e.shot.events.find(([, what]) => what === 'land'), t = d ? (at - d[0]) / 17 : -1; if (t > 0 && t < 1) { const p = e.shot.path[Math.min(d[0], e.shot.path.length - 1)]; hoop(p, K * (0.15 + t * 0.9), K * 0.1, [1, 1, 0.78, (1 - t) * 0.7]); } }
      if (flatList.length) flush(true);
    }

    // ---- One frame
    // extras: 2 for everything in finish.js, 1 without the mirror, 0 for none. A device that couldn't keep up starts lower for the next week
    const KEY = 'bellwick-planner-extras', remember = (n) => { try { localStorage.setItem(KEY, `${n} ${Date.now()}`); } catch { /* private browsing */ } }, remembered = () => { try { const [n, t] = (localStorage.getItem(KEY) || '').split(' ').map(Number); return t && Date.now() - t < 6048e5 ? clamp(n, 0, 2) : 2; } catch { return 2; } };
    /** Keeps the picture smooth: when frames have been slow for a while, it's drawn a little smaller and with less grass. */
    let slow = 0, seenFor = 0, step = 0, extras = last ? remembered() : 0; const glad = new Map(); // when each onlooker last cheered, so that nobody drops their arms between two cheers
    const pace = (dt) => { seenFor += dt; if (seenFor > 3) { slow = dt > 1 / 42 ? slow + dt : Math.max(0, slow - dt * 2); if (slow > 1.5 && extras > 0) { extras--; slow = 0; remember(extras); } else if (slow > 1.5 && step < 3) { step++; slow = 0; look3.slower([1, 0.7, 0.45, 0.25][step]); } } return [1, 0.85, 0.72, 0.6][step]; };
    /** e: everything about this moment of play. See `solidScene` in app.js. */
    function draw(s, e, dt) {
      poses.delete('player'); if (poses.size > 120) poses.clear();
      const b = fresh(s), dpr = Math.min(devicePixelRatio || 1, 2) * pace(e.beat ?? dt); size = [innerWidth, innerHeight]; const w = Math.round(size[0] * dpr), h = Math.round(size[1] * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const { ground, C } = b, time = e.time, K = e.scale; film(e, dt, ground, b.put); const [ax, az] = e.mow, S = G.sunOf(e.hour), sun = unit([-az * S[0] - ax * S[2], S[1], ax * S[0] - az * S[2]]), ex = view.eye[0], ez = view.eye[2], F = view.f, flatF = Math.hypot(F[0], F[2]) || 1, site = s.away ? 'azalea' : s.site || 'harbour', skyPic = look3.paintSky(e.cover, e.hour), long = Math.max(2.2, 1.6 * Math.hypot(S[0], S[2]) / S[1]); // long: how far the shadow of a tree can reach
      const [fx, fy] = e.from, up = K * 0.012 + 0.0015, cup = e.cup, ball = e.ball || [fx, fy, 0], stance = add([fx, ground(fx, fy), fy], [Math.sin(e.angle), 0, -Math.cos(e.angle)], K * (e.player ? G.figure.reach(e.player, e.club) : 0.66));
      // Each foot finds its own ground. At the edge of a pond it goes in over the sole
      let wading = null; const feet = e.player ? [-1, 1].map((i) => { const q = K * G.figure.size(e.player), x = stance[0] + (Math.cos(e.angle) * 0.205 * i - Math.sin(e.angle) * 0.1) * q, y = stance[2] + (Math.sin(e.angle) * 0.205 * i + Math.cos(e.angle) * 0.1) * q, wet = G.lieAt(s, x, y) === 'pond'; if (wet) wading = [x, y]; return ground(x, y) - (wet ? K * 0.07 : 0); }) : [0, 0]; if (e.player) stance[1] = (feet[0] + feet[1]) / 2;
      const grip = { putt: e.putt ? e.swing : null, swing: e.full, ballY: ground(fx, fy) - stance[1], r: K * CUP.ball, feet: feet.map((y) => y - stance[1]) };
      const hit = e.shot?.events.find(([, what]) => what === 'water'), splash = hit && e.at >= hit[0] ? { f: hit[0], p: e.shot.path[Math.min(hit[0], e.shot.path.length - 1)] } : null, under = !!splash;
      const light = { ...G.moodOf(e.cover, e.hour), ...b.coat, leaf: undefined, time, sun, eye: view.eye, cam: sight, ahead: [ax, az], mow: [ax, az], skyPic, grain: look3.grainT, leafPic: look3.leafPic, turf: b.turf, more: b.more, bed: b.bed, rain: e.cover > 0.8 ? 1 : 0, ring: splash ? [splash.p[0], splash.p[1], (e.at - splash.f) / 30, 1] : wading ? [...wading, 0.15 + (time * 0.55) % 1.3, 1] : [0, 0, 0, 0], hill: b.hill, lay: b.lay, area: [b.N, b.N + STRIP, STRIP], shore: s.away ? 0 : 1, wind: 0.5 + Math.min(1.5, Math.hypot(...(e.wind || [0, 0])) * 0.12), ball: [ball[0], ball[1], K * 0.5], right: view.r, top: view.u, mirror: blank, pane: [0, 0, w, h], sh0: look3.wide.t, sh1: look3.near.t, ways: look3.ways };
      // The player, and everyone watching. near: only those close to this place, for its shadows
      const T = [Math.cos(e.angle), 0, Math.sin(e.angle)], turned = e.angle + Math.PI / 2 + 1.2, player = () => { if (e.player && e.eyes?.at !== 'ball') golfer(e.player, stance, K, [Math.cos(turned), 0, Math.sin(turned)], e.mood ? null : T, e.mood, time, e.club, grip); };
      for (const q of e.people) if (q.mood === 'cheer') glad.set(q.art, time);
      const people = (near, r) => { for (const q of e.people) { const x = q.x - ex, z = q.y - ez; if (near ? Math.hypot(q.x - near[0], q.y - near[2]) > r : x * F[0] + z * F[2] < -K) continue; if (!near) { const r = K * G.figure.size(q.art), g = ground(q.x, q.y); if (met.has(`${q.art}|true`) && !G.sees(pass.at(-1).cam, [q.x - r * 1.8, g - r * 0.2, q.y - r * 1.8, q.x + r * 1.8, g + r * 2.6, q.y + r * 1.8])) continue; } const d = Math.hypot(fx - q.x, fy - q.y) || 1; golfer(q.art, [q.x, ground(q.x, q.y), q.y], K, [(fx - q.x) / d, 0, (fy - q.y) / d], null, q.mood || (Math.abs(time - (glad.get(q.art) ?? -9)) < 0.5 ? 'cheer' : ''), time); } };

      // Shadows. The whole hole's are drawn once; only those round the golfer are drawn again for every frame
      const casts = (view2, at, r, flat2, then) => { const u = { cam: view2.cam, right: view2.right, top: view2.top }; gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); for (const [id, list] of Object.entries(b.put)) { const close = list.filter((q) => Math.abs(q.x - at[0]) < r && Math.abs(q.z - at[2]) < r); if (!close.length) continue; now = look3.use('solidDark', light, u); copies(model(id, MODELS[id] || ANY), close, EYE4, TREES.has(id) ? 1 : 0); look3.leaves('leafDark', id, close, view.eye, [light, u], flat2); } now = look3.use('solidDark', light, u); pass = ['figureDark', light, u]; then?.(); };
      const spanned = Math.hypot(cup[0] - e.tee[0], cup[1] - e.tee[1]), darkKey = `${e.hole}|${ax.toFixed(3)}|${e.cup}|${e.hour}`; if (b.dark?.key !== darkKey) { const r = clamp(spanned / 2 + 12, 16, 30), x = (cup[0] + e.tee[0]) / 2, y = (cup[1] + e.tee[1]) / 2, at = [x, ground(x, y), y], q = look3.fromSun(sun, at, r, 60, look3.wide.n); look3.shading(look3.wide, () => casts(q, at, r + Math.max(3, long), 1)); b.dark = { key: darkKey, tex: q.tex }; }
      const gaze = view.cut?.hard ? view.cut.about : e.eyes?.at === 'green' ? [cup[0], cup[1]] : e.eyes ? [ex + F[0] * 1.4, ez + F[2] * 1.4] : e.ball ? ball : [fx + F[0] * 0.7, fy + F[2] * 0.7], reach = e.ball && !e.putt ? 3.2 : 2.3, mid3 = [gaze[0], ground(gaze[0], gaze[1]), gaze[1]], close3 = look3.fromSun(sun, mid3, reach, 20, look3.near.n); light.sv0 = b.dark.tex; light.sv1 = close3.tex;
      look3.shading(look3.near, () => casts(close3, mid3, reach + long, undefined, () => { people(mid3, reach + 1); player(); }));

      const rich = e.rich === false ? 0 : extras, pond = rich > 1 && G.pondIn(b.ponds, view.eye, F, view.t * view.wide), sky = { fwd: add(view.f, view.u, -view.t * view.up), right: view.r.map((n) => n * view.t * view.wide), top: view.u.map((n) => n * view.t) };
      if (pond) { // the far bank, trees, buildings and golfers, upside down
        const turn = ([x, y, z]) => [x, -y, z], over = { cam: G.mirrored(sight, pond.level), eye: [ex, 2 * pond.level - view.eye[1], ez], right: turn(view.r), top: turn(view.u) }, both = [light, over];
        light.mirror = last.mirror(w, h, () => {
          gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); look3.dome(both, { fwd: turn(sky.fwd), right: turn(sky.right), top: turn(sky.top) }); turf(b, both, over.cam); landmarks(look3.distance(s.site || site, b.box, [0, 0, seaAt(s)], both, true), both, time);
          for (const [id, list] of Object.entries(b.put)) { if (id === 'bloom') continue; const tree = TREES.has(id), seen = list.filter((q) => { const x = q.x - ex, z = q.z - ez, d = (x * F[0] + z * F[2]) / flatF; return d > -1 && x * x + z * z < (tree ? 1600 : id === 'club' ? 9999 : 300) && Math.abs(x * F[2] - z * F[0]) / flatF < (d + 1) * view.t * view.wide * 1.2 + 1.2; }); if (!seen.length) continue; now = look3.use('solid', ...both); copies(model(id, MODELS[id] || ANY), tree ? seen.filter((q) => Math.hypot(q.x - ex, q.z - ez) < 20) : seen, EYE4, tree ? 1 : 0); if (G.LEAFY.has(id)) look3.leaves('leaf', id, seen, view.eye, both, look3.small ? 2 : 1); }
          pass = ['figure', ...both]; if (e.people.length < 9) people(); player();
        }); light.pane = [pond.level, 1, w, h];
      }
      const own = rich > 0; last.begin(w, h); view.extras = [extras, own, !!pond];
      gl.viewport(0, 0, w, h); gl.clearColor(0.6, 0.75, 0.9, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      if (s.coast) light.shore = -1;
      // Everything standing. It comes first, then the land, the country beyond and the sky, as each is only coloured where nothing hides it
      if (view.eye[1] - ground(ex, ez) < 3) look3.blades([light], view.eye, F);
      const [sx, sz] = view.cut?.hard ? view.cut.about : ball, bx = sx - ex, bz = sz - ez, bl = bx * bx + bz * bz || 1, leafy = [], hides = (q) => { const x = q.x - ex, z = q.z - ez, t = clamp((x * bx + z * bz) / bl, 0, 1); return Math.hypot(x - bx * t, z - bz * t) < 0.42; };
      for (const [id, list] of Object.entries(b.put)) { const tree = TREES.has(id), seen = list.filter((q) => { const x = q.x - ex, z = q.z - ez, d = (x * F[0] + z * F[2]) / flatF; if (d < -1.5 || x * x + z * z > (tree ? 4900 : id === 'club' ? 9999 : 700)) return false; const o = Math.abs(x * F[2] - z * F[0]) / flatF; return o < (d + 1.5) * view.t * view.wide * 1.25 + 1.5 && !(KINDS[id]?.tall > 0.4 && hides(q)); }); if (!seen.length) continue; if (G.LEAFY.has(id)) leafy.push([id, seen]); if (id === 'bloom') continue; now = look3.use('solid', light); copies(model(id, MODELS[id] || ANY), tree ? seen.filter((q) => Math.hypot(q.x - ex, q.z - ez) < 34) : seen, EYE4, tree ? 1 : 0); }
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); for (const [id, seen] of leafy) look3.leaves('leaf', id, seen, view.eye, [light]); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); now = look3.use('solid', light);
      turf(b, [light], sight);
      // Keep the distant sea just below the playable water so it cannot hide the surf or splash rings.
      landmarks(look3.distance(s.site || site, b.box, [b.N / 2, (b.N - STRIP) / 2, seaAt(s)], [light]), [light], time);
      look3.dome([light], sky);

      // Marks on the grass
      if (e.heat) { const q = sheetOf(b, e); gl.useProgram(flat.p); gl.uniformMatrix4fv(flat.at.cam, false, sight); gl.bindVertexArray(q.vao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, q.n); gl.depthMask(true); gl.disable(gl.BLEND); }
      if (e.slope && (!e.shot || e.putt)) for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) { const g = 0.36, x = (Math.floor(cup[0] / g) + i + 0.5) * g, y = (Math.floor(cup[1] / g) + j + 0.5) * g; if (![[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]].every(([p, q]) => G.lieAt(s, x + p, y + q) === 'green')) continue; const t = e.slope(x, y), m = Math.hypot(...t); if (m < 0.015 || Math.hypot(x - view.eye[0], y - view.eye[2]) < 0.75) continue; const u = [t[0] / m, t[1] / m], f = (time * (0.4 + m * 3) + hash(i, j)) % 1, px = x + u[0] * (f - 0.5) * 0.2, py = y + u[1] * (f - 0.5) * 0.2, r = Math.max(0.045, K * 0.2) * (e.heat ? 0.62 : 1), a = Math.min(1, Math.sin(f * Math.PI) * 1.6) * 0.95, k = e.heat ? [1, 1, 1, a * 0.9] : m < 0.07 ? [1, 1, 1, a * 0.85] : m < 0.14 ? [1, 0.82, 0.2, a] : [1, 0.38, 0.16, a], P = (q, o) => { const X = px + u[0] * q * r - u[1] * o * r, Y = py + u[1] * q * r + u[0] * o * r; return [X, ground(X, Y) + up, Y]; }; tri(P(1, 0), P(-0.7, 0.62), P(-0.25, 0), k); tri(P(1, 0), P(-0.25, 0), P(-0.7, -0.62), k.map((n, z) => (z < 3 ? n * 0.86 : n))); }
      if (e.puttAim) {
        const dx = Math.cos(e.angle), dy = Math.sin(e.angle), dash = K * 0.16, half = K * 0.035, colour = [1, 1, 1, 0.9];
        const point = (d, side) => {
          const x = fx + dx * d - dy * side, y = fy + dy * d + dx * side;
          return [x, ground(x, y) + up * 1.4, y];
        };
        for (let d = 0; d < e.puttAim; d += 2 * dash) {
          const end = Math.min(d + dash, e.puttAim), a = point(d, -half), b = point(d, half), c = point(end, -half), f = point(end, half);
          tri(a, b, c, colour); tri(b, c, f, colour);
        }
      }
      const bg = ground(ball[0], ball[1]), far = Math.hypot(ball[0] - view.eye[0], bg + ball[2] - view.eye[1], ball[1] - view.eye[2]), R0 = K * CUP.wide, br = Math.min(Math.max(K * CUP.ball, far * 0.0052), e.sunk ? R0 * 0.6 : 9), by = bg + ball[2] + br; if (!e.sunk && !under) disc(ball[0], ball[1], br * 1.5, [0, 0.08, 0.04, clamp(0.55 - ball[2] * 0.3, 0.22, 0.55)], ground, up * 1.2, 16, true);
      for (const q of e.people) disc(q.x, q.y, K * 0.42, [0, 0.08, 0.04, 0.24], ground, up * 1.1, 18, true); if (e.player && e.eyes?.at !== 'ball') disc(stance[0], stance[2], K * 0.44, [0, 0.08, 0.04, 0.24], ground, up * 1.1, 18, true); flush(); pit(cup, R0, K * CUP.deep, ground, up * 2);

      now = look3.use('solid', light);
      const pinDistance = Math.hypot(cup[0] - ex, cup[1] - ez);
      view.pinHeight = Math.max(e.putt ? Math.min(K * 1.45, pinDistance * 0.18) : K * 1.45, pinDistance * 0.062);
      for (const h2 of s.holes) { const [x, y] = mid(h2.cup), mine = h2.id === e.hole; if (mine && e.noFlag) continue; const d = Math.hypot(x - ex, y - ez); if (!mine && d > 26) continue; const k = mine ? view.pinHeight : Math.max(K * 1.45, d * 0.03), g = ground(x, y), blow = Math.atan2(-e.wind[1], e.wind[0]) + Math.sin(time * 4 + x) * 0.16; rod([x, mine ? g - K * CUP.deep * 0.9 : g, y], [x, g + k, y], k * 0.011, WHITE); const c = Math.cos(blow) * k * 0.36, n = Math.sin(blow) * k * 0.36; copies(CLOTH, [{ ...HERE[0], dye: mine ? rgb('#f0402c') : rgb('#ffb3a6') }], new Float32Array([c, 0, -n, 0, 0, k * 0.27, 0, 0, n, 0, c, 0, x, g + k * 0.72, y, 1])); }
      pass = ['figure', light]; people();
      { let a = 0, way = e.angle; if (e.shot && e.ball) { const q = turning(e.shot, Math.max(K * CUP.ball, 0.008)), k = clamp(e.at, 0, q.length - 1), i = Math.floor(k), p = e.shot.path, v = p[Math.min(p.length - 1, i + 1)], u = p[Math.max(0, i - 1)]; a = lerp(q[i], q[i + 1] ?? q[i], k - i); way = Math.hypot(v[0] - u[0], v[1] - u[1]) > 1e-4 ? Math.atan2(v[1] - u[1], v[0] - u[0]) : e.angle; } if (!under) ballAt([ball[0], by, ball[1]], br, way, a); }
      // Turf, sand and water thrown up where the ball comes down
      if (e.shot) for (const [f, what] of e.shot.events) { const t = (e.at - f) / 30; if (t < 0 || t > 0.6 || !['land', 'hop', 'sand', 'check', 'water'].includes(what)) continue; const p = e.shot.path[Math.min(f, e.shot.path.length - 1)], g = ground(p[0], p[1]), d = Math.hypot(p[0] - view.eye[0], g - view.eye[1], p[1] - view.eye[2]), big = Math.max(K * 0.03, d * 0.0045) * (what === 'hop' ? 0.6 : 1), dye = what === 'sand' ? [0.97, 0.88, 0.66] : what === 'water' ? [0.85, 0.96, 1] : rgb(C.fair).map((n) => n * 0.72); for (let i = 0; i < (what === 'water' || what === 'sand' ? 14 : 8); i++) { const a = hash(i, f) * TAU, v = (0.5 + hash(f, i) * 0.8) * (what === 'check' ? 1.5 : 1), y = v * big * 26 * t - big * 75 * t * t; if (y > -big) blob([p[0] + Math.cos(a) * v * big * 9 * t, g + y, p[1] + Math.sin(a) * v * big * 9 * t], [big * 0.6, big * 0.6, big * 0.6], dye); } }

      if (e.trail) {
        const trail = e.trail.map(([x, y, z]) => [x, ground(x, y) + z + br, y]);
        const spin = e.shot.spin || 0, hue = e.over ? [1, 0.45, 0.2, 0.95] : spin > 0.2 ? [0.5, 0.86, 1, 0.95] : spin < -0.2 ? [1, 0.78, 0.3, 0.95] : [1, 0.96, 0.66, 0.95], girth = (p) => Math.max(br * 1.5, Math.hypot(...sub(p, view.eye)) * 0.011);
        streak(trail, girth, hue); streak(trail, (p) => girth(p) * 0.55, [1, 1, 1, 0.9]);
        if (spin > 0.3 && ball[2] > 0.02 && trail.length > 4) for (const offset of [0, Math.PI]) {
          ribbon(trail.map(([x, y, z], i) => {
            const a = i * 0.75 + offset - time * 9, w = br * 2.1;
            return [x - Math.sin(e.angle) * Math.cos(a) * w, y + Math.sin(a) * w, z + Math.cos(e.angle) * Math.cos(a) * w];
          }), br * 0.5, [1, 1, 1, 0.8]);
        }
        flush(); if (rich) { streak(trail, (p) => girth(p) * 2.4, [hue[0], hue[1], hue[2], 0.3]); flush(true); }
      }
      player(); lights(e, K, ground, time); gl.bindVertexArray(null);
      // On the wind: only when you stand to the ball or in a close-up of the golfer, never where it could be taken for the ball
      const aiming = !e.putt && !e.eyes && !e.ball && !e.mood, close4 = ['strike', 'face'].includes(view.cut?.id); view.air = e.rich !== false && !still.matches && (aiming || close4) && e.cover < 0.8 ? look3.motes([light], { season: b.coat.season, snow: b.coat.snow, wind: e.wind || [0, 0], dt, scale: h / view.t }) : 0; gl.bindVertexArray(null);
      // The hills beyond the hole go a little soft while you aim. The first thing to go when a device can't keep up
      view.haze = own && extras > 1 && !view.cut?.hard ? lerp(view.haze || 0, aiming ? 1 : 0, 1 - Math.exp(-dt * 6)) : 0;
      if (own && view.haze > 0.08 && !view.cut?.hard) last.end({ range: [0.02, 420], past: Math.max(12, pinDistance * 1.35), blur: 1.9 * view.haze * h / 900 }); else if (!own) last.show(); else { const c = view.cut?.hard && view.cut; last.end({ range: [0.02, 420], focus: c ? Math.hypot(c.about[0] - view.eye[0], ground(...c.about) + K * 0.5 - view.eye[1], c.about[1] - view.eye[2]) : 1, blur: c ? { strike: 9, face: 11, green: 5 }[c.id] * h / 900 : 0 }); }
    }

    /** The hole from above, turned so that play runs up the picture. Returns how to read a point on it. */
    function plan(c, s, e) {
      const b = fresh(s), q = c.getContext('2d'), M = 12; if (!b.plan) { const im = document.createElement('canvas'), W = b.N * M, n = CELLS / M; im.width = im.height = W; const x = im.getContext('2d'), d = x.createImageData(W, W), K2 = { r: rgb(b.C.deep), f: rgb(b.C.fair), g: rgb(b.C.green), s: [0.98, 0.9, 0.7], w: [0.2, 0.6, 0.9], t: rgb(b.C.leaf).map((v) => v * 0.8) }; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const p = ((j * n + STRIP * CELLS) * b.W + i * n) * 4, A = b.A, k = A[p + 3] > 127 ? K2.w : A[p + 2] > 127 ? K2.s : A[p + 1] > 127 ? K2.g : A[p] > 127 || b.B[p] > 127 ? K2.f : b.B[p + 2] > 110 ? K2.t : K2.r; d.data.set([k[0] * 255, k[1] * 255, k[2] * 255, 255], (j * W + i) * 4); } x.putImageData(d, 0, 0); b.plan = im; }
      const k = e.k || 1, [tx, ty] = e.near ? e.from : e.tee, [cx, cy] = e.cup, W = c.width, H = c.height, dx = cx - tx, dy = cy - ty, L = Math.hypot(dx, dy) || 1, turn = -Math.PI / 2 - Math.atan2(dy, dx), cos = Math.cos(turn), sin = Math.sin(turn), mx = (tx + cx) / 2, my = (ty + cy) / 2;
      let z = e.near ? Math.min((H - 96 * k) / Math.max(L, 0.8), 105 * k) : Math.min((H - 52 * k) / Math.max(L, 2), e.wide ? (W / 2 - 16 * k) / Math.max(e.wide, 0.8) : 99 * k, 60 * k);
      // Fit the current stroke, not the last five practice shots or the part still to come.
      const fit = ([x, y]) => {
        const across = Math.abs((x - mx) * cos - (y - my) * sin), along = Math.abs((x - mx) * sin + (y - my) * cos);
        z = Math.min(z, (W / 2 - 16 * k) / across, (H / 2 - 24 * k) / along);
      };
      e.lines[0]?.points.forEach(fit); if (e.ball) fit(e.ball);
      const to = (x, y) => [W / 2 + ((x - mx) * cos - (y - my) * sin) * z, H / 2 + 6 + ((x - mx) * sin + (y - my) * cos) * z];
      q.setTransform(1, 0, 0, 1, 0, 0); q.fillStyle = b.s.coast ? '#197fa3' : b.s.away ? b.C.deep : '#2f9be0'; q.fillRect(0, 0, W, H); q.translate(W / 2, H / 2 + 6); q.rotate(turn); q.scale(z, z); q.translate(-mx, -my); q.imageSmoothingEnabled = true; q.drawImage(b.plan, 0, 0, b.N, b.N); if (e.heat && b.sheet) q.drawImage(b.sheet.im, b.sheet.x0, b.sheet.y0, b.sheet.wide, b.sheet.wide); q.setTransform(1, 0, 0, 1, 0, 0);
      q.lineCap = q.lineJoin = 'round';
      // Paint older practice shots underneath the current preview or the ball's actual path.
      for (let i = e.lines.length - 1; i >= 0; i--) {
        const line = e.lines[i], live = i === 0;
        q.beginPath(); line.points.forEach(([x, y], j) => q[j ? 'lineTo' : 'moveTo'](...to(x, y)));
        if (live && e.ball) q.lineTo(...to(...e.ball));
        q.setLineDash(live ? [] : [2 * k, 6 * k]); if (live) { q.lineWidth = 6.5 * k; q.strokeStyle = '#0b3b3266'; q.stroke(); } q.lineWidth = (live ? 4 : 3) * k; q.strokeStyle = live ? '#12e2bd' : line.colour; q.stroke();
      }
      q.setLineDash([]);
      // The same four marks as the power bar: a quarter, half, three quarters and a full swing
      const round = (p, r, fill, edge, wide) => { q.beginPath(); q.arc(...to(...p), r * k, 0, TAU); if (fill) { q.fillStyle = fill; q.fill(); } q.strokeStyle = edge; q.lineWidth = wide * k; q.stroke(); };
      (e.dots || []).forEach((p, i) => round(p, i === 3 ? 5.5 : 4, i === 3 ? '#ffc91f' : '#ffffff', '#0b3b32aa', 1.5)); for (const r of e.rings) round([r.x, r.y], Math.max(9, (r.r * z) / k), '#ffffff2e', '#ffffff', 2.5);
      const [a, d] = to(cx, cy); q.fillStyle = '#16241f'; q.beginPath(); q.ellipse(a, d, 6 * k, 3.5 * k, 0, 0, TAU); q.fill(); q.fillRect(a - 1.25 * k, d - 20 * k, 2.5 * k, 20 * k); q.fillStyle = '#f5278d'; q.fillRect(a, d - 21 * k, 16 * k, 11 * k);
      if (e.ball || !e.face) round(e.ball || e.from, 6, '#ffffff', '#16241f', 2);
      else { const [u, v] = to(...e.from), r = 12 * k; q.save(); q.beginPath(); q.arc(u, v, r, 0, TAU); q.clip(); q.drawImage(e.face, u - r, v - r, r * 2, r * 2); q.restore(); round(e.from, 12, '', '#ffffff', 2.2); }
      return (x, y) => { const X = (x - W / 2) / z, Y = (y - H / 2 - 6) / z; return [mx + X * cos + Y * sin, my - X * sin + Y * cos]; };
    }
    return { draw, plan, spot, ground: (x, y) => (built ? built.ground(x, y) : 0), cut: () => { view.set = false; }, view, get size() { return { models: ready.size, land: built?.n || 0 }; } };
  }
  Object.assign(G, { stage, sink, PUTT_SCALE });
})();
